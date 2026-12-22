import type { IncomingMessage, ServerResponse } from 'node:http';
import { sendSafeMediaResponse } from '../proxyFetch.ts';

interface XiaohongshuNote {
  id: string;
  title: string;
  image?: string;
  likes?: number;
  isVideo?: boolean;
  url?: string;
}

interface XiaohongshuWidgetData {
  url: string;
  userId?: string;
  redId?: string;
  name: string;
  bio?: string;
  followers?: number;
  notes?: XiaohongshuNote[];
}

const DESKTOP_UA =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36';

function isAllowedImageHost(hostname: string): boolean {
  const host = hostname.toLowerCase();
  return (
    host.endsWith('.xhscdn.com') ||
    host === 'xhscdn.com' ||
    host.endsWith('.xiaohongshu.com') ||
    host === 'xiaohongshu.com'
  );
}

function normalizeImageUrl(raw?: string): string | undefined {
  if (!raw) return undefined;
  let u = raw.trim();
  if (u.startsWith('//')) u = `https:${u}`;
  if (!/^https?:\/\//i.test(u)) return undefined;
  return u.replace(/^http:\/\//i, 'https://');
}

function proxyImageUrl(raw?: string): string | undefined {
  const normalized = normalizeImageUrl(raw);
  if (!normalized) return undefined;
  try {
    const parsed = new URL(normalized);
    if (!isAllowedImageHost(parsed.hostname)) return undefined;
    return `/__bento/xiaohongshu?img=${encodeURIComponent(normalized)}`;
  } catch {
    return undefined;
  }
}

function extractUrlFromText(input: string): string | null {
  const match = input.match(/https?:\/\/[^\s"'<>()（）【】《》，。！？、]+/i);
  if (!match) return null;
  return match[0].replace(/[.,;!?】）》]+$/g, '');
}

function parseChineseCount(value: unknown): number | undefined {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value !== 'string') return undefined;
  const clean = value.trim().replace(/,/g, '');
  if (!clean) return undefined;
  const match = clean.match(/^([\d.]+)\s*(亿|万|w|k)?$/i);
  if (!match) return undefined;
  const num = parseFloat(match[1]);
  if (!Number.isFinite(num)) return undefined;
  const unit = (match[2] || '').toLowerCase();
  if (unit === '亿') return Math.round(num * 100_000_000);
  if (unit === '万' || unit === 'w') return Math.round(num * 10_000);
  if (unit === 'k') return Math.round(num * 1_000);
  return Math.round(num);
}

function parseMetaTag(html: string, property: string): string | undefined {
  const escaped = property.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const re = new RegExp(
    `<meta[^>]+(?:property|name)=["']${escaped}["'][^>]+content=["']([^"']+)["']`,
    'i',
  );
  const reRev = new RegExp(
    `<meta[^>]+content=["']([^"']+)["'][^>]+(?:property|name)=["']${escaped}["']`,
    'i',
  );
  return html.match(re)?.[1] ?? html.match(reRev)?.[1];
}

interface XhsInitialState {
  user?: {
    userPageData?: {
      basicInfo?: {
        nickname?: string;
        desc?: string;
        redId?: string;
      };
      interactions?: Array<{
        type?: string;
        count?: string | number;
      }>;
    };
    notes?: Array<
      Array<{
        id?: string;
        noteId?: string;
        noteCard?: {
          noteId?: string;
          displayTitle?: string;
          type?: string;
          cover?: {
            urlDefault?: string;
            urlPre?: string;
            infoList?: Array<{ url?: string }>;
          };
          interactInfo?: {
            likedCount?: string | number;
          };
        };
      }>
    >;
  };
  note?: {
    noteDetailMap?: Record<
      string,
      {
        note?: {
          noteId?: string;
          title?: string;
          desc?: string;
          type?: string;
          user?: {
            userId?: string;
            nickname?: string;
          };
          imageList?: Array<{
            urlDefault?: string;
            urlPre?: string;
          }>;
          interactInfo?: {
            likedCount?: string | number;
          };
        };
      }
    >;
  };
}

function parseInitialState(html: string): XhsInitialState | null {
  const m = html.match(
    /window\.__INITIAL_STATE__\s*=\s*(\{[\s\S]*?\})\s*<\/script>/,
  );
  if (!m) return null;
  try {
    const sanitized = m[1].replace(/:\s*undefined\b/g, ':null');
    return JSON.parse(sanitized) as XhsInitialState;
  } catch {
    return null;
  }
}

export async function handleXiaohongshuRequest(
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
          Referer: 'https://www.xiaohongshu.com/',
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
  if (
    host !== 'xiaohongshu.com' &&
    !host.endsWith('.xiaohongshu.com') &&
    host !== 'xhslink.com' &&
    !host.endsWith('.xhslink.com')
  ) {
    res.statusCode = 200;
    res.end(JSON.stringify({ ok: false, error: 'Not a Xiaohongshu URL' }));
    return;
  }

  let canonicalUrl = parsed.toString();
  let userId = canonicalUrl.match(/\/user\/profile\/([a-f0-9]+)/i)?.[1];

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

    if (pageRes.url && pageRes.url.includes('xiaohongshu.com')) {
      canonicalUrl = pageRes.url;
      userId =
        canonicalUrl.match(/\/user\/profile\/([a-f0-9]+)/i)?.[1] ?? userId;
    }

    if (pageRes.ok) {
      const html = await pageRes.text();
      const state = parseInitialState(html);

      // 1) User profile page
      const basic = state?.user?.userPageData?.basicInfo;
      if (basic?.nickname) {
        const fansRaw = state?.user?.userPageData?.interactions?.find(
          (item) => item.type === 'fans',
        )?.count;
        const notesRaw = state?.user?.notes?.[0] ?? [];
        const notes: XiaohongshuNote[] = notesRaw
          .slice(0, 4)
          .map((item) => {
            const card = item.noteCard;
            const id = card?.noteId || item.noteId || item.id || '';
            const rawCover =
              card?.cover?.urlDefault ||
              card?.cover?.urlPre ||
              card?.cover?.infoList?.[0]?.url;
            return {
              id,
              title: card?.displayTitle?.trim() || '',
              image: proxyImageUrl(rawCover),
              likes: parseChineseCount(card?.interactInfo?.likedCount),
              isVideo: card?.type === 'video',
              url: id
                ? `https://www.xiaohongshu.com/explore/${id}`
                : undefined,
            };
          })
          .filter((n) => n.id && (n.title || n.image));

        const data: XiaohongshuWidgetData = {
          url: userId
            ? `https://www.xiaohongshu.com/user/profile/${userId}`
            : canonicalUrl,
          userId,
          redId: basic.redId?.trim() || undefined,
          name: basic.nickname.trim(),
          bio: basic.desc?.trim() || undefined,
          followers: parseChineseCount(fansRaw),
          notes: notes.length > 0 ? notes : undefined,
        };
        res.statusCode = 200;
        res.end(JSON.stringify({ ok: true, data }));
        return;
      }

      // 2) Single note page
      const noteMap = state?.note?.noteDetailMap;
      if (noteMap) {
        const firstNote = Object.values(noteMap).find((v) => v?.note?.title || v?.note?.desc)?.note;
        if (firstNote) {
          const noteId = firstNote.noteId || '';
          const rawCover =
            firstNote.imageList?.[0]?.urlDefault ||
            firstNote.imageList?.[0]?.urlPre;
          const noteTitle =
            firstNote.title?.trim() || firstNote.desc?.trim() || '';
          const data: XiaohongshuWidgetData = {
            url: noteId
              ? `https://www.xiaohongshu.com/explore/${noteId}`
              : canonicalUrl,
            userId: firstNote.user?.userId || userId,
            name: firstNote.user?.nickname?.trim() || '小红书',
            bio: firstNote.desc?.trim() || undefined,
            notes: [
              {
                id: noteId || 'note',
                title: noteTitle,
                image: proxyImageUrl(rawCover),
                likes: parseChineseCount(firstNote.interactInfo?.likedCount),
                isVideo: firstNote.type === 'video',
                url: noteId
                  ? `https://www.xiaohongshu.com/explore/${noteId}`
                  : canonicalUrl,
              },
            ],
          };
          res.statusCode = 200;
          res.end(JSON.stringify({ ok: true, data }));
          return;
        }
      }

      // 3) Check OG metadata if meaningful (ignore generic site title)
      const ogTitle = parseMetaTag(html, 'og:title')?.trim();
      if (ogTitle && !ogTitle.includes('小红书 - 你的生活兴趣社区')) {
        const ogDesc = parseMetaTag(html, 'og:description')?.trim();
        const ogImage = parseMetaTag(html, 'og:image');
        const data: XiaohongshuWidgetData = {
          url: canonicalUrl,
          userId,
          name: ogTitle.replace(/\s*[-–|]\s*小红书.*$/, '').trim() || '小红书',
          bio: ogDesc || undefined,
          notes: ogImage
            ? [
                {
                  id: 'og',
                  title: ogDesc || ogTitle,
                  image: proxyImageUrl(ogImage),
                  url: canonicalUrl,
                },
              ]
            : undefined,
        };
        res.statusCode = 200;
        res.end(JSON.stringify({ ok: true, data }));
        return;
      }
    }
  } catch {
    // Respect Xiaohongshu login wall / anti-scraping and return partial fallback
  }

  res.statusCode = 200;
  res.end(
    JSON.stringify({
      ok: true,
      partial: true,
      data: {
        url: userId
          ? `https://www.xiaohongshu.com/user/profile/${userId}`
          : canonicalUrl,
        userId,
        name: '小红书',
      } satisfies XiaohongshuWidgetData,
    }),
  );
}
