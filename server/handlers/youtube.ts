import type { IncomingMessage, ServerResponse } from 'node:http';
import { decodeHtmlEntities, fetchTextWithProxy } from '../proxyFetch.ts';

export async function handleYoutubeRequest(req: IncomingMessage, res: ServerResponse) {
  res.setHeader('Content-Type', 'application/json');
  const reqUrl = new URL(req.url || '', 'http://localhost');
  const rawInput = (reqUrl.searchParams.get('url') || '').trim();
  if (!rawInput) {
    res.statusCode = 400;
    res.end(JSON.stringify({ ok: false, error: 'Missing url' }));
    return;
  }

  let channelUrl = rawInput;
  if (rawInput.startsWith('@')) {
    channelUrl = `https://www.youtube.com/${rawInput}`;
  } else if (!/^https?:\/\//i.test(rawInput)) {
    channelUrl = `https://${rawInput}`;
  }

  try {
    const parsed = new URL(channelUrl);
    if (!/(?:^|\.)youtube\.com$/i.test(parsed.hostname)) {
      res.statusCode = 400;
      res.end(JSON.stringify({ ok: false, error: 'Invalid YouTube URL' }));
      return;
    }

    const pageRes = await fetchTextWithProxy(channelUrl, {
      'User-Agent':
        'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
      'Accept-Language': 'en-US,en;q=0.9',
    });
    if (!pageRes.ok) {
      res.statusCode = 200;
      res.end(JSON.stringify({ ok: false, error: 'Channel unreachable' }));
      return;
    }

    const html = pageRes.text;
    const channelId =
      html.match(/"externalId":"(UC[a-zA-Z0-9_-]{22})"/)?.[1] ||
      html.match(/channel_id=(UC[a-zA-Z0-9_-]{22})/)?.[1];
    const ogTitle = html.match(/<meta property="og:title" content="([^"]+)"/)?.[1];
    const rawSub =
      html.match(
        /"subscriberCountText":\{"accessibility":\{"accessibilityData":\{"label":"([^"]+)"\}\},"simpleText":"([^"]+)"\}/,
      )?.[2] ||
      html.match(/"content":"(\d+(?:\.\d+)?[KMB]?\s+subscribers)"/i)?.[1] ||
      html.match(/(\d+(?:\.\d+)?[KMB]?)\s+subscribers/i)?.[1] ||
      undefined;
    const subscribers = rawSub
      ? rawSub.replace(/\s*subscribers?/i, '').trim()
      : undefined;

    let videos: Array<{
      id: string;
      title: string;
      url: string;
      thumbnail: string;
    }> = [];

    if (channelId) {
      try {
        const rssRes = await fetchTextWithProxy(
          `https://www.youtube.com/feeds/videos.xml?channel_id=${channelId}`,
          {},
          6000,
        );
        if (rssRes.ok) {
          const entries = [...rssRes.text.matchAll(/<entry>([\s\S]*?)<\/entry>/g)];
          videos = entries
            .map((m) => m[1])
            .map((entry) => {
              const id = entry.match(/<yt:videoId>([^<]+)<\/yt:videoId>/)?.[1];
              const rawTitle = entry.match(/<title>([^<]+)<\/title>/)?.[1] || '';
              if (!id) return null;
              return {
                id,
                title: decodeHtmlEntities(rawTitle),
                url: `https://www.youtube.com/watch?v=${id}`,
                thumbnail: `https://i.ytimg.com/vi/${id}/mqdefault.jpg`,
              };
            })
            .filter((v): v is NonNullable<typeof v> => v !== null)
            .slice(0, 4);
        }
      } catch {
        // Keep channel info even if RSS fails
      }
    }

    res.statusCode = 200;
    res.end(
      JSON.stringify({
        ok: true,
        channelName: ogTitle ? decodeHtmlEntities(ogTitle) : 'YouTube',
        url: channelUrl,
        subscribers,
        videos,
      }),
    );
  } catch {
    res.statusCode = 200;
    res.end(JSON.stringify({ ok: false, error: 'Fetch failed' }));
  }
}
