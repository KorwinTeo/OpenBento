import type { IncomingMessage, ServerResponse } from 'node:http';
import { sendSafeMediaResponse } from '../proxyFetch.ts';

type DoubanSubjectKind = 'movie' | 'book' | 'music';

interface DoubanSubject {
  id: string;
  title: string;
  kind: DoubanSubjectKind;
  cover: string;
  url: string;
}

interface DoubanWidgetData {
  url: string;
  handle?: string;
  name: string;
  bio?: string;
  followers?: number;
  items?: DoubanSubject[];
}

const DESKTOP_UA =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36';

function isAllowedImageHost(hostname: string): boolean {
  const host = hostname.toLowerCase();
  return (
    host.endsWith('.doubanio.com') ||
    host === 'doubanio.com' ||
    host.endsWith('.douban.com') ||
    host === 'douban.com'
  );
}

function proxyImageUrl(raw?: string): string | undefined {
  if (!raw) return undefined;
  const normalized = raw.startsWith('//')
    ? `https:${raw}`
    : raw.replace(/^http:\/\//i, 'https://');
  if (!/^https?:\/\//i.test(normalized)) return undefined;
  try {
    const parsed = new URL(normalized);
    if (!isAllowedImageHost(parsed.hostname)) return undefined;
    return `/__bento/douban?img=${encodeURIComponent(normalized)}`;
  } catch {
    return undefined;
  }
}

function extractUrlFromText(input: string): string | null {
  const match = input.match(/https?:\/\/[^\s"'<>()（）【】《》，。！？、]+/i);
  if (!match) return null;
  return match[0].replace(/[.,;!?】）》]+$/g, '');
}

function decodeHtml(input: string): string {
  return input
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(Number(code)))
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) =>
      String.fromCodePoint(parseInt(hex, 16)),
    );
}

function extractSectionSubjects(
  html: string,
  sectionId: DoubanSubjectKind,
  limit = 4,
): DoubanSubject[] {
  const sectionRe = new RegExp(
    `id=["']${sectionId}["'][\\s\\S]*?(?=<div\\s+id=["'](?:movie|book|music|game|drama|review|board)["']|$)`,
    'i',
  );
  const sectionHtml = html.match(sectionRe)?.[0] || '';
  if (!sectionHtml) return [];

  const itemRe = new RegExp(
    `<a[^>]+href=["'](https?:\\/\\/${sectionId}\\.douban\\.com\\/subject\\/(\\d+)\\/[^"']*)["'][^>]*title=["']([^"']+)["'][^>]*>[\\s\\S]*?<img[^>]+src=["']([^"']+)["']`,
    'gi',
  );

  const seen = new Set<string>();
  const results: DoubanSubject[] = [];

  for (const m of sectionHtml.matchAll(itemRe)) {
    const url = m[1];
    const id = m[2];
    if (seen.has(id)) continue;
    seen.add(id);

    const rawTitle = decodeHtml(m[3]).split(/\r?\n/)[0]?.trim() || '';
    const cover = proxyImageUrl(m[4]);
    if (!rawTitle || !cover) continue;

    results.push({ id, title: rawTitle, kind: sectionId, cover, url });
    if (results.length >= limit) break;
  }

  return results;
}

function interleaveSubjects(groups: DoubanSubject[][], maxTotal = 4): DoubanSubject[] {
  const out: DoubanSubject[] = [];
  const seen = new Set<string>();
  let idx = 0;

  while (out.length < maxTotal) {
    let added = false;
    for (const g of groups) {
      const item = g[idx];
      if (!item) continue;
      const key = `${item.kind}:${item.id}`;
      if (seen.has(key)) continue;
      seen.add(key);
      out.push(item);
      added = true;
      if (out.length >= maxTotal) break;
    }
    if (!added) break;
    idx += 1;
  }

  return out;
}

export async function handleDoubanRequest(
  req: IncomingMessage,
  res: ServerResponse,
) {
  const reqUrl = new URL(req.url || '', 'http://localhost');

  // Image proxy mode
  const imgParam = reqUrl.searchParams.get('img');
  if (imgParam) {
    try {
      const target = new URL(imgParam);
      if (!isAllowedImageHost(target.hostname)) {
        res.statusCode = 403;
        res.end('Forbidden host');
        return;
      }
      const imgRes = await fetch(imgParam, {
        headers: {
          'User-Agent': DESKTOP_UA,
          Referer: 'https://www.douban.com/',
          Accept: 'image/*',
        },
        signal: AbortSignal.timeout(8000),
      });
      if (!imgRes.ok) {
        res.statusCode = imgRes.status || 502;
        res.end('Image fetch failed');
        return;
      }
      const ab = await imgRes.arrayBuffer();
      sendSafeMediaResponse(res, {
        status: imgRes.status,
        contentType: imgRes.headers.get('content-type') || 'image/jpeg',
        body: Buffer.from(ab),
      });
    } catch {
      res.statusCode = 502;
      res.end('Image proxy error');
    }
    return;
  }

  res.setHeader('Content-Type', 'application/json');
  const rawInput = (reqUrl.searchParams.get('url') || '').trim();
  const extracted = extractUrlFromText(rawInput) ?? rawInput;

  if (!extracted) {
    res.statusCode = 200;
    res.end(JSON.stringify({ ok: false, error: 'Missing url' }));
    return;
  }

  let parsed: URL;
  try {
    parsed = new URL(
      /^https?:\/\//i.test(extracted) ? extracted : `https://${extracted}`,
    );
  } catch {
    res.statusCode = 200;
    res.end(JSON.stringify({ ok: false, error: 'Invalid URL' }));
    return;
  }

  const host = parsed.hostname.toLowerCase();
  if (host !== 'douban.com' && !host.endsWith('.douban.com')) {
    res.statusCode = 200;
    res.end(JSON.stringify({ ok: false, error: 'Not a Douban URL' }));
    return;
  }

  const peopleMatch = parsed.pathname.match(/\/people\/([^/?#]+)/i);
  const handle = peopleMatch?.[1] ? decodeURIComponent(peopleMatch[1]) : undefined;
  const canonicalUrl = handle
    ? `https://www.douban.com/people/${encodeURIComponent(handle)}/`
    : parsed.toString();

  try {
    const pageRes = await fetch(canonicalUrl, {
      redirect: 'follow',
      headers: {
        'User-Agent': DESKTOP_UA,
        Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        'Accept-Language': 'zh-CN,zh;q=0.9,en;q=0.8',
      },
      signal: AbortSignal.timeout(7000),
    });

    if (pageRes.ok) {
      const html = await pageRes.text();
      const rawTitle = decodeHtml(
        html.match(/<title>([\s\S]*?)<\/title>/i)?.[1]?.trim() || '',
      );
      const name = rawTitle
        .replace(/的豆瓣$/i, '')
        .replace(/\s*[-–|]\s*豆瓣.*$/i, '')
        .trim();

      const introRaw = html.match(
        /id=["']intro_display["'][^>]*>([\s\S]*?)<\/span>/i,
      )?.[1];
      const intro = introRaw
        ? decodeHtml(
            introRaw
              .replace(/<br\s*\/?>/gi, ' ')
              .replace(/<[^>]+>/g, '')
              .replace(/\s+/g, ' ')
              .trim(),
          )
        : undefined;

      const followersStr = html.match(/被(\d+)人关注/)?.[1];
      const followers = followersStr ? parseInt(followersStr, 10) : undefined;

      const movieItems = extractSectionSubjects(html, 'movie', 4);
      const bookItems = extractSectionSubjects(html, 'book', 4);
      const musicItems = extractSectionSubjects(html, 'music', 4);
      const items = interleaveSubjects([movieItems, bookItems, musicItems], 4);

      if ((name && name !== '豆瓣') || items.length > 0) {
        const data: DoubanWidgetData = {
          url: canonicalUrl,
          handle,
          name: name && name !== '豆瓣' ? name : handle || '豆瓣',
          bio: intro || undefined,
          followers: Number.isFinite(followers) ? followers : undefined,
          items: items.length > 0 ? items : undefined,
        };
        res.statusCode = 200;
        res.end(JSON.stringify({ ok: true, data }));
        return;
      }
    }
  } catch {
    // Fall through to partial fallback
  }

  res.statusCode = 200;
  res.end(
    JSON.stringify({
      ok: true,
      partial: true,
      data: {
        url: canonicalUrl,
        handle,
        name: handle || '豆瓣',
      } satisfies DoubanWidgetData,
    }),
  );
}
