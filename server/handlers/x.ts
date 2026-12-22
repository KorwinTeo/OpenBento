import type { IncomingMessage, ServerResponse } from 'node:http';
import { fetchTextWithProxy } from '../proxyFetch.ts';

export async function handleXTimelineRequest(req: IncomingMessage, res: ServerResponse) {
  res.setHeader('Content-Type', 'application/json');
  const reqUrl = new URL(req.url || '', 'http://localhost');
  const handle = (reqUrl.searchParams.get('handle') || '')
    .replace(/^@/, '')
    .replace(/[^a-zA-Z0-9_]/g, '');
  if (!handle) {
    res.statusCode = 400;
    res.end(JSON.stringify({ ok: false, error: 'Missing handle' }));
    return;
  }

  try {
    const upstream = await fetchTextWithProxy(
      `https://syndication.twitter.com/srv/timeline-profile/screen-name/${handle}`,
      { 'User-Agent': 'Mozilla/5.0' },
      6000,
    );
    if (!upstream.ok) {
      res.statusCode = 200;
      res.end(JSON.stringify({ ok: false }));
      return;
    }
    const match = upstream.text.match(
      /<script id="__NEXT_DATA__" type="application\/json">(.+?)<\/script>/,
    );
    if (!match) {
      res.statusCode = 200;
      res.end(JSON.stringify({ ok: false }));
      return;
    }
    const payload = JSON.parse(match[1]) as {
      props?: {
        pageProps?: {
          timeline?: {
            entries?: Array<{
              type?: string;
              content?: {
                tweet?: {
                  id_str?: string;
                  full_text?: string;
                  created_at?: string;
                  favorite_count?: number;
                  retweeted_status?: unknown;
                };
              };
            }>;
          };
        };
      };
    };
    const entries = payload.props?.pageProps?.timeline?.entries ?? [];
    const first = entries
      .map((e) => e.content?.tweet)
      .find((t) => t && !t.retweeted_status && t.full_text);

    if (!first || !first.full_text) {
      res.statusCode = 200;
      res.end(JSON.stringify({ ok: false }));
      return;
    }

    res.statusCode = 200;
    res.end(
      JSON.stringify({
        ok: true,
        post: {
          text: first.full_text,
          url: first.id_str
            ? `https://x.com/${handle}/status/${first.id_str}`
            : `https://x.com/${handle}`,
          createdAt: first.created_at,
          likes: first.favorite_count,
        },
      }),
    );
  } catch {
    res.statusCode = 200;
    res.end(JSON.stringify({ ok: false }));
  }
}
