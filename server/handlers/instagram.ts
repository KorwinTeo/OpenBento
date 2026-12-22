import type { IncomingMessage, ServerResponse } from 'node:http';
import {
  fetchBinaryWithProxy,
  fetchTextWithProxy,
  sendSafeMediaResponse,
} from '../proxyFetch.ts';

interface InstagramPost {
  id: string;
  shortcode: string;
  isVideo: boolean;
  thumbnail: string;
  url: string;
}

interface InstagramWidgetData {
  url: string;
  username: string;
  fullName: string;
  followers?: number;
  postsCount?: number;
  posts?: InstagramPost[];
}

const DESKTOP_UA =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36';

function isAllowedImageHost(hostname: string): boolean {
  const host = hostname.toLowerCase();
  return (
    host.endsWith('.cdninstagram.com') ||
    host === 'cdninstagram.com' ||
    host.endsWith('.fbcdn.net') ||
    host === 'fbcdn.net'
  );
}

function extractUsername(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed) return null;

  if (trimmed.startsWith('@')) {
    const u = trimmed.slice(1).split(/[/?#\s]/)[0];
    return /^[A-Za-z0-9._]{1,30}$/.test(u) ? u : null;
  }

  try {
    const parsed = new URL(
      /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`,
    );
    const host = parsed.hostname.replace(/^www\./i, '').toLowerCase();
    if (host === 'instagram.com' || host === 'instagr.am') {
      const firstSeg = parsed.pathname.split('/').filter(Boolean)[0];
      if (
        firstSeg &&
        !['p', 'reel', 'reels', 'stories', 'explore', 'accounts'].includes(
          firstSeg.toLowerCase(),
        )
      ) {
        return firstSeg.replace(/^@/, '');
      }
      return null;
    }
  } catch {
    // Plain username fallback
  }

  return /^[A-Za-z0-9._]{1,30}$/.test(trimmed) ? trimmed : null;
}

export async function handleInstagramRequest(
  req: IncomingMessage,
  res: ServerResponse,
) {
  const reqUrl = new URL(req.url || '', 'http://localhost');

  // Image proxy to bypass Instagram CDN CORP (`same-origin`) restriction
  const imgUrl = (reqUrl.searchParams.get('img') || '').trim();
  if (imgUrl) {
    try {
      const parsed = new URL(imgUrl);
      if (parsed.protocol !== 'https:' || !isAllowedImageHost(parsed.hostname)) {
        res.statusCode = 403;
        res.end('Forbidden');
        return;
      }
      const img = await fetchBinaryWithProxy(parsed.toString());
      sendSafeMediaResponse(res, img, { maxAge: 3600 });
      return;
    } catch {
      res.statusCode = 502;
      res.end('Image proxy failed');
      return;
    }
  }

  res.setHeader('Content-Type', 'application/json');
  const rawInput = (reqUrl.searchParams.get('url') || '').trim();
  const username = extractUsername(rawInput);
  if (!username) {
    res.statusCode = 200;
    res.end(JSON.stringify({ ok: false, error: 'Invalid Instagram username or URL' }));
    return;
  }

  try {
    const embedRes = await fetchTextWithProxy(
      `https://www.instagram.com/${encodeURIComponent(username)}/embed/`,
      {
        'User-Agent': DESKTOP_UA,
        'Accept-Language': 'en-US,en;q=0.9',
      },
      8000,
    );
    if (!embedRes.ok) {
      res.statusCode = 200;
      res.end(JSON.stringify({ ok: false, error: 'Failed to load profile' }));
      return;
    }

    const ctxMatch = embedRes.text.match(/"contextJSON":"((?:[^"\\]|\\.)+)"/);
    if (!ctxMatch) {
      res.statusCode = 200;
      res.end(JSON.stringify({ ok: false, error: 'Profile data unavailable' }));
      return;
    }

    const parsed = JSON.parse(JSON.parse(`"${ctxMatch[1]}"`)) as {
      context?: {
        username?: string;
        full_name?: string;
        followers_count?: number;
        posts_count?: number;
        graphql_media?: Array<{
          shortcode_media?: {
            id?: string;
            shortcode?: string;
            is_video?: boolean;
            display_url?: string;
            thumbnail_src?: string;
          };
        }>;
      };
    };

    const ctx = parsed.context;
    if (!ctx?.username) {
      res.statusCode = 200;
      res.end(JSON.stringify({ ok: false, error: 'Profile not found' }));
      return;
    }

    const posts: InstagramPost[] = (ctx.graphql_media ?? [])
      .slice(0, 6)
      .map((entry) => entry.shortcode_media)
      .filter((m): m is NonNullable<typeof m> => Boolean(m?.shortcode && (m.display_url || m.thumbnail_src)))
      .map((m) => {
        const rawThumb = m.thumbnail_src || m.display_url || '';
        return {
          id: m.id || m.shortcode || '',
          shortcode: m.shortcode || '',
          isVideo: Boolean(m.is_video),
          thumbnail: `/__bento/instagram?img=${encodeURIComponent(rawThumb)}`,
          url: `https://www.instagram.com/p/${m.shortcode}/`,
        };
      });

    const data: InstagramWidgetData = {
      url: `https://www.instagram.com/${ctx.username}/`,
      username: ctx.username,
      fullName: ctx.full_name || ctx.username,
      followers: ctx.followers_count,
      postsCount: ctx.posts_count,
      posts: posts.length > 0 ? posts : undefined,
    };

    res.statusCode = 200;
    res.end(JSON.stringify({ ok: true, data }));
  } catch {
    res.statusCode = 200;
    res.end(JSON.stringify({ ok: false, error: 'Request failed' }));
  }
}
