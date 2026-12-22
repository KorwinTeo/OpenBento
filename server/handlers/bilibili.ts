import type { IncomingMessage, ServerResponse } from 'node:http';

interface BilibiliVideo {
  bvid: string;
  title: string;
  thumbnail: string;
  url: string;
}

interface BilibiliWidgetData {
  url: string;
  mid: string;
  name: string;
  sign?: string;
  followers?: number;
  likes?: number;
  videos?: BilibiliVideo[];
}

const DESKTOP_UA =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36';

function toHttps(url?: string): string {
  if (!url) return '';
  if (url.startsWith('//')) return `https:${url}`;
  return url.replace(/^http:\/\//i, 'https://');
}

function extractUrlFromText(input: string): string | null {
  const match = input.match(/https?:\/\/[^\s"'<>()（）【】《》，。！？、]+/i);
  if (!match) return null;
  return match[0].replace(/[.,;!?】）》]+$/g, '');
}

async function resolveShortLink(rawUrl: string): Promise<string> {
  let curr = rawUrl;
  for (let i = 0; i < 4; i++) {
    try {
      const res = await fetch(curr, {
        method: 'GET',
        redirect: 'manual',
        headers: { 'User-Agent': DESKTOP_UA },
        signal: AbortSignal.timeout(5000),
      });
      const loc = res.headers.get('location');
      res.body?.cancel().catch(() => {});
      if (!loc || res.status < 300 || res.status >= 400) break;
      const next = new URL(loc, curr).toString();
      if (next === curr) break;
      curr = next;
    } catch {
      break;
    }
  }
  return curr;
}

async function fetchBiliJson<T>(url: string, referer: string): Promise<T | null> {
  try {
    const res = await fetch(url, {
      headers: {
        'User-Agent': DESKTOP_UA,
        Referer: referer,
      },
      signal: AbortSignal.timeout(7000),
    });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

export async function handleBilibiliRequest(
  req: IncomingMessage,
  res: ServerResponse,
) {
  res.setHeader('Content-Type', 'application/json');
  const reqUrl = new URL(req.url || '', 'http://localhost');
  const rawInput = (reqUrl.searchParams.get('url') || '').trim();
  const extracted = extractUrlFromText(rawInput) ?? rawInput;

  if (!extracted) {
    res.statusCode = 200;
    res.end(JSON.stringify({ ok: false, error: 'Missing url' }));
    return;
  }

  try {
    let parsed = new URL(
      /^https?:\/\//i.test(extracted) ? extracted : `https://${extracted}`,
    );

    if (parsed.hostname.toLowerCase() === 'b23.tv') {
      const resolved = await resolveShortLink(parsed.toString());
      parsed = new URL(resolved);
    }

    const host = parsed.hostname.toLowerCase();
    const path = parsed.pathname;

    // 1. UP 主主页: space.bilibili.com/{mid} or m.bilibili.com/space/{mid}
    const midMatch =
      (host === 'space.bilibili.com' && path.match(/^\/(\d+)/)) ||
      path.match(/^\/space\/(\d+)/);

    if (midMatch) {
      const mid = midMatch[1];
      const referer = `https://space.bilibili.com/${mid}`;
      const [cardJson, mediaJson] = await Promise.all([
        fetchBiliJson<{
          code?: number;
          data?: {
            card?: { name?: string; sign?: string };
            follower?: number;
            like_num?: number;
          };
        }>(`https://api.bilibili.com/x/web-interface/card?mid=${mid}`, referer),
        fetchBiliJson<{
          code?: number;
          data?: {
            media_list?: Array<{
              bv_id?: string;
              bvid?: string;
              title?: string;
              cover?: string;
              pic?: string;
            }>;
          };
        }>(
          `https://api.bilibili.com/x/v2/medialist/resource/list?type=1&biz_id=${mid}&ps=4`,
          'https://www.bilibili.com/',
        ),
      ]);

      const name = cardJson?.data?.card?.name;
      if (!name) {
        res.statusCode = 200;
        res.end(JSON.stringify({ ok: false, error: 'UP profile not found' }));
        return;
      }

      const videos: BilibiliVideo[] = (mediaJson?.data?.media_list ?? [])
        .map((a) => ({
          bvid: a.bv_id || a.bvid || '',
          title: a.title || '',
          thumbnail: toHttps(a.cover || a.pic),
          url: a.bv_id || a.bvid ? `https://www.bilibili.com/video/${a.bv_id || a.bvid}` : '',
        }))
        .filter((v) => v.bvid && v.title && v.thumbnail)
        .slice(0, 4);

      const data: BilibiliWidgetData = {
        url: `https://space.bilibili.com/${mid}`,
        mid,
        name,
        sign: cardJson?.data?.card?.sign?.trim() || undefined,
        followers: cardJson?.data?.follower,
        likes: cardJson?.data?.like_num,
        videos: videos.length > 0 ? videos : undefined,
      };

      res.statusCode = 200;
      res.end(JSON.stringify({ ok: true, data }));
      return;
    }

    // 2. 视频链接: bilibili.com/video/BV... or av...
    const bvidMatch = path.match(/\/video\/(BV[A-Za-z0-9]+)/i);
    const aidMatch = path.match(/\/video\/av(\d+)/i);
    if (bvidMatch || aidMatch) {
      const query = bvidMatch
        ? `bvid=${encodeURIComponent(bvidMatch[1])}`
        : `aid=${encodeURIComponent(aidMatch![1])}`;
      const viewJson = await fetchBiliJson<{
        code?: number;
        data?: {
          bvid?: string;
          title?: string;
          pic?: string;
          owner?: { mid?: number; name?: string };
        };
      }>(
        `https://api.bilibili.com/x/web-interface/view?${query}`,
        'https://www.bilibili.com/',
      );

      const v = viewJson?.data;
      if (!v?.bvid || !v?.title) {
        res.statusCode = 200;
        res.end(JSON.stringify({ ok: false, error: 'Video not found' }));
        return;
      }

      const mid = String(v.owner?.mid ?? '');
      const cardJson = mid
        ? await fetchBiliJson<{
            data?: {
              card?: { name?: string; sign?: string };
              follower?: number;
              like_num?: number;
            };
          }>(
            `https://api.bilibili.com/x/web-interface/card?mid=${mid}`,
            `https://space.bilibili.com/${mid}`,
          )
        : null;

      const videoUrl = `https://www.bilibili.com/video/${v.bvid}`;
      const data: BilibiliWidgetData = {
        url: videoUrl,
        mid,
        name: v.owner?.name || cardJson?.data?.card?.name || '哔哩哔哩',
        sign: cardJson?.data?.card?.sign?.trim() || undefined,
        followers: cardJson?.data?.follower,
        likes: cardJson?.data?.like_num,
        videos: [
          {
            bvid: v.bvid,
            title: v.title,
            thumbnail: toHttps(v.pic),
            url: videoUrl,
          },
        ],
      };

      res.statusCode = 200;
      res.end(JSON.stringify({ ok: true, data }));
      return;
    }

    res.statusCode = 200;
    res.end(JSON.stringify({ ok: false, error: 'Unsupported Bilibili URL' }));
  } catch {
    res.statusCode = 200;
    res.end(JSON.stringify({ ok: false, error: 'Request failed' }));
  }
}
