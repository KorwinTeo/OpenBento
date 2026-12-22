import type { IncomingMessage, ServerResponse } from 'node:http';
import { sendSafeMediaResponse } from '../proxyFetch.ts';

interface XiaoyuzhouEpisode {
  id: string;
  title: string;
  duration?: number;
  audioUrl?: string;
  cover?: string;
  url: string;
}

interface XiaoyuzhouWidgetData {
  url: string;
  kind?: 'podcast' | 'episode';
  title: string;
  author?: string;
  brief?: string;
  cover?: string;
  subscribers?: number;
  episodes?: XiaoyuzhouEpisode[];
}

const DESKTOP_UA =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36';

function isAllowedImageHost(hostname: string): boolean {
  const host = hostname.toLowerCase();
  return (
    host.endsWith('.xyzcdn.net') ||
    host === 'xyzcdn.net' ||
    host.endsWith('.xiaoyuzhoufm.com') ||
    host === 'xiaoyuzhoufm.com'
  );
}

function proxyImageUrl(raw?: string): string | undefined {
  if (!raw || !/^https?:\/\//i.test(raw)) return undefined;
  try {
    const parsed = new URL(raw);
    if (!isAllowedImageHost(parsed.hostname)) return undefined;
    return `/__bento/xiaoyuzhou?img=${encodeURIComponent(raw)}`;
  } catch {
    return undefined;
  }
}

function extractUrlFromText(input: string): string | null {
  const match = input.match(/https?:\/\/[^\s"'<>()（）【】《》，。！？、]+/i);
  if (!match) return null;
  return match[0].replace(/[.,;!?】）》]+$/g, '');
}

interface RawEpisode {
  eid?: string;
  title?: string;
  duration?: number;
  enclosure?: { url?: string };
  media?: { source?: { url?: string } };
  image?: { picUrl?: string; smallPicUrl?: string };
  podcast?: RawPodcast;
}

interface RawPodcast {
  pid?: string;
  title?: string;
  author?: string;
  brief?: string;
  description?: string;
  subscriptionCount?: number;
  image?: { picUrl?: string; smallPicUrl?: string };
  episodes?: RawEpisode[];
}

function mapEpisode(ep: RawEpisode, fallbackCover?: string): XiaoyuzhouEpisode | null {
  if (!ep.eid || !ep.title) return null;
  const rawCover = ep.image?.smallPicUrl || ep.image?.picUrl;
  return {
    id: ep.eid,
    title: ep.title.trim(),
    duration: typeof ep.duration === 'number' ? ep.duration : undefined,
    audioUrl: ep.enclosure?.url || ep.media?.source?.url || undefined,
    cover: proxyImageUrl(rawCover) || fallbackCover,
    url: `https://www.xiaoyuzhoufm.com/episode/${ep.eid}`,
  };
}

export async function handleXiaoyuzhouRequest(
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
  if (host !== 'xiaoyuzhoufm.com' && !host.endsWith('.xiaoyuzhoufm.com')) {
    res.statusCode = 200;
    res.end(JSON.stringify({ ok: false, error: 'Not a Xiaoyuzhou URL' }));
    return;
  }

  const isEpisode = parsed.pathname.toLowerCase().includes('/episode/');
  const canonicalUrl = parsed.toString();

  try {
    const pageRes = await fetch(canonicalUrl, {
      redirect: 'follow',
      headers: {
        'User-Agent': DESKTOP_UA,
        Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
      },
      signal: AbortSignal.timeout(8000),
    });

    if (pageRes.ok) {
      const html = await pageRes.text();
      const match = html.match(
        /<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/i,
      );
      if (match?.[1]) {
        const json = JSON.parse(match[1]) as {
          props?: {
            pageProps?: {
              podcast?: RawPodcast;
              episode?: RawEpisode;
            };
          };
        };
        const pp = json.props?.pageProps;

        if (isEpisode && pp?.episode?.title) {
          const ep = pp.episode;
          const pod = ep.podcast;
          const podCover = proxyImageUrl(
            pod?.image?.smallPicUrl || pod?.image?.picUrl,
          );
          const mapped = mapEpisode(ep, podCover);
          const data: XiaoyuzhouWidgetData = {
            url: canonicalUrl,
            kind: 'episode',
            title: pod?.title?.trim() || ep.title.trim(),
            author: pod?.author?.trim() || undefined,
            brief: pod?.brief?.trim() || undefined,
            cover: mapped?.cover || podCover,
            subscribers:
              typeof pod?.subscriptionCount === 'number'
                ? pod.subscriptionCount
                : undefined,
            episodes: mapped ? [mapped] : undefined,
          };
          res.statusCode = 200;
          res.end(JSON.stringify({ ok: true, data }));
          return;
        }

        if (pp?.podcast?.title) {
          const pod = pp.podcast;
          const podCover = proxyImageUrl(
            pod.image?.smallPicUrl || pod.image?.picUrl,
          );
          const episodes = (pod.episodes ?? [])
            .map((ep) => mapEpisode(ep, podCover))
            .filter((ep): ep is XiaoyuzhouEpisode => Boolean(ep))
            .slice(0, 5);

          const data: XiaoyuzhouWidgetData = {
            url: canonicalUrl,
            kind: 'podcast',
            title: pod.title.trim(),
            author: pod.author?.trim() || undefined,
            brief: pod.brief?.trim() || undefined,
            cover: podCover,
            subscribers:
              typeof pod.subscriptionCount === 'number'
                ? pod.subscriptionCount
                : undefined,
            episodes: episodes.length > 0 ? episodes : undefined,
          };
          res.statusCode = 200;
          res.end(JSON.stringify({ ok: true, data }));
          return;
        }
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
        kind: isEpisode ? 'episode' : 'podcast',
        title: '小宇宙',
      } satisfies XiaoyuzhouWidgetData,
    }),
  );
}
