import type { IncomingMessage, ServerResponse } from 'node:http';
import {
  decodeHtmlEntities,
  fetchBinaryWithProxy,
  fetchTextWithProxy,
  sendSafeMediaResponse,
} from '../proxyFetch.ts';

type RedditKind = 'user' | 'subreddit' | 'post';

interface RedditPost {
  id: string;
  title: string;
  subreddit?: string;
  score?: number;
  comments?: number;
  image?: string;
  url?: string;
}

interface RedditWidgetData {
  url: string;
  kind?: RedditKind;
  name: string;
  handle?: string;
  bio?: string;
  metric?: number;
  posts?: RedditPost[];
}

const REDDIT_UA = 'web:openbento:v1.0 (by /u/openbento)';

let cachedOAuthToken: { token: string; expiresAt: number } | null = null;

async function getRedditOAuthToken(): Promise<string | null> {
  const clientId = process.env.REDDIT_CLIENT_ID;
  const clientSecret = process.env.REDDIT_CLIENT_SECRET;
  if (!clientId || !clientSecret) return null;

  if (cachedOAuthToken && Date.now() < cachedOAuthToken.expiresAt - 60_000) {
    return cachedOAuthToken.token;
  }

  try {
    const auth = Buffer.from(`${clientId}:${clientSecret}`).toString('base64');
    const res = await fetch('https://www.reddit.com/api/v1/access_token', {
      method: 'POST',
      headers: {
        Authorization: `Basic ${auth}`,
        'Content-Type': 'application/x-www-form-urlencoded',
        'User-Agent': REDDIT_UA,
      },
      body: 'grant_type=client_credentials',
      signal: AbortSignal.timeout(7000),
    });
    if (!res.ok) return null;
    const json = (await res.json()) as {
      access_token?: string;
      expires_in?: number;
    };
    if (!json.access_token) return null;
    cachedOAuthToken = {
      token: json.access_token,
      expiresAt: Date.now() + (json.expires_in ?? 3600) * 1000,
    };
    return cachedOAuthToken.token;
  } catch {
    return null;
  }
}

function isAllowedImageHost(hostname: string): boolean {
  const host = hostname.toLowerCase();
  return (
    host === 'i.redd.it' ||
    host === 'preview.redd.it' ||
    host === 'styles.redditmedia.com' ||
    host === 'b.thumbs.redditmedia.com' ||
    host === 'a.thumbs.redditmedia.com' ||
    host.endsWith('.redditmedia.com') ||
    host.endsWith('.redd.it')
  );
}

function decodeText(input: string): string {
  return decodeHtmlEntities(input)
    .replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(Number(code)))
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => String.fromCodePoint(parseInt(hex, 16)));
}

function proxyImageUrl(raw?: string): string | undefined {
  if (!raw || !/^https?:\/\//i.test(raw)) return undefined;
  const clean = decodeText(raw);
  try {
    const parsed = new URL(clean);
    if (!isAllowedImageHost(parsed.hostname)) return undefined;
    return `/__bento/reddit?img=${encodeURIComponent(clean)}`;
  } catch {
    return undefined;
  }
}

function extractUrlFromText(input: string): string | null {
  const match = input.match(/https?:\/\/[^\s"'<>()（）【】《》，。！？、]+/i);
  if (!match) return null;
  return match[0].replace(/[.,;!?】）》]+$/g, '');
}

interface ParsedTarget {
  kind: RedditKind;
  name: string;
  handle?: string;
  canonicalUrl: string;
  username?: string;
  subreddit?: string;
  postId?: string;
}

function parseRedditTarget(rawInput: string): ParsedTarget | null {
  const trimmed = rawInput.trim();
  if (!trimmed) return null;

  const shortUser = trimmed.match(/^\/?u\/([A-Za-z0-9_-]+)\/?$/i);
  if (shortUser) {
    const username = shortUser[1];
    return {
      kind: 'user',
      name: `u/${username}`,
      handle: `u/${username}`,
      canonicalUrl: `https://www.reddit.com/user/${username}/`,
      username,
    };
  }

  const shortSub = trimmed.match(/^\/?r\/([A-Za-z0-9_]+)\/?$/i);
  if (shortSub) {
    const subreddit = shortSub[1];
    return {
      kind: 'subreddit',
      name: `r/${subreddit}`,
      handle: `r/${subreddit}`,
      canonicalUrl: `https://www.reddit.com/r/${subreddit}/`,
      subreddit,
    };
  }

  const extracted = extractUrlFromText(trimmed) ?? trimmed;
  let parsed: URL;
  try {
    parsed = new URL(/^https?:\/\//i.test(extracted) ? extracted : `https://${extracted}`);
  } catch {
    return null;
  }

  const host = parsed.hostname.toLowerCase();
  if (host === 'redd.it' || host === 'www.redd.it') {
    const postId = parsed.pathname.split('/').filter(Boolean)[0];
    if (!postId) return null;
    return {
      kind: 'post',
      name: 'Reddit',
      canonicalUrl: `https://redd.it/${postId}`,
      postId,
    };
  }

  if (host !== 'reddit.com' && !host.endsWith('.reddit.com')) {
    return null;
  }

  const parts = parsed.pathname.split('/').filter(Boolean);
  // /r/{sub}/comments/{id}/...
  if (parts[0]?.toLowerCase() === 'r' && parts[1]) {
    const subreddit = parts[1];
    if (parts[2]?.toLowerCase() === 'comments' && parts[3]) {
      const postId = parts[3];
      return {
        kind: 'post',
        name: `r/${subreddit}`,
        handle: `r/${subreddit}`,
        canonicalUrl: `https://www.reddit.com${parsed.pathname.replace(/\/?$/, '/')}`,
        subreddit,
        postId,
      };
    }
    return {
      kind: 'subreddit',
      name: `r/${subreddit}`,
      handle: `r/${subreddit}`,
      canonicalUrl: `https://www.reddit.com/r/${subreddit}/`,
      subreddit,
    };
  }

  // /user/{username} or /u/{username}
  if ((parts[0]?.toLowerCase() === 'user' || parts[0]?.toLowerCase() === 'u') && parts[1]) {
    const username = parts[1];
    return {
      kind: 'user',
      name: `u/${username}`,
      handle: `u/${username}`,
      canonicalUrl: `https://www.reddit.com/user/${username}/`,
      username,
    };
  }

  return null;
}

interface RawRedditChildData {
  id?: string;
  title?: string;
  subreddit?: string;
  score?: number;
  num_comments?: number;
  permalink?: string;
  url?: string;
  thumbnail?: string;
  stickied?: boolean;
  preview?: {
    images?: Array<{
      source?: { url?: string };
    }>;
  };
}

function mapChildToPost(d: RawRedditChildData): RedditPost | null {
  if (!d.id || !d.title) return null;
  const previewUrl = d.preview?.images?.[0]?.source?.url;
  const rawImg =
    previewUrl ||
    (d.url && /\.(jpe?g|png|webp|gif)(\?|$)/i.test(d.url) ? d.url : undefined) ||
    (d.thumbnail && /^https?:\/\//i.test(d.thumbnail) ? d.thumbnail : undefined);

  return {
    id: d.id,
    title: decodeText(d.title),
    subreddit: d.subreddit || undefined,
    score: typeof d.score === 'number' ? d.score : undefined,
    comments: typeof d.num_comments === 'number' ? d.num_comments : undefined,
    image: proxyImageUrl(rawImg),
    url: d.permalink ? `https://www.reddit.com${d.permalink}` : d.url || undefined,
  };
}

async function fetchJsonSafely<T>(url: string): Promise<T | null> {
  const token = await getRedditOAuthToken();
  const targetUrl =
    token && url.startsWith('https://www.reddit.com/')
      ? url
          .replace('https://www.reddit.com/', 'https://oauth.reddit.com/')
          .replace(/\.json(\?|$)/, '$1')
      : url;
  const headers: Record<string, string> = {
    'User-Agent': REDDIT_UA,
    Accept: 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };

  try {
    const res = await fetchTextWithProxy(targetUrl, headers, 7000);
    if (!res.ok) return null;
    const trimmed = res.text.trim();
    if (!trimmed.startsWith('{') && !trimmed.startsWith('[')) return null;
    return JSON.parse(trimmed) as T;
  } catch {
    return null;
  }
}

export async function handleRedditRequest(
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
      const img = await fetchBinaryWithProxy(imgParam);
      sendSafeMediaResponse(res, img);
    } catch {
      res.statusCode = 502;
      res.end('Image proxy error');
    }
    return;
  }

  res.setHeader('Content-Type', 'application/json');
  const rawInput = (reqUrl.searchParams.get('url') || '').trim();
  const target = parseRedditTarget(rawInput);

  if (!target) {
    res.statusCode = 200;
    res.end(JSON.stringify({ ok: false, error: 'Invalid Reddit URL' }));
    return;
  }

  try {
    if (target.kind === 'post') {
      let title = '';
      let author = '';
      let subreddit = target.subreddit || '';
      let canonicalUrl = target.canonicalUrl;
      let score: number | undefined;
      let comments: number | undefined;
      let image: string | undefined;

      // 1) Official oEmbed endpoint (works reliably even behind proxies)
      const oembed = await fetchJsonSafely<{ html?: string }>(
        `https://www.reddit.com/oembed?url=${encodeURIComponent(target.canonicalUrl)}`,
      );
      if (oembed?.html) {
        const links = Array.from(
          oembed.html.matchAll(/<a[^>]+href="([^"]*)"[^>]*>([\s\S]*?)<\/a>/gi),
        );
        if (links[0]) {
          canonicalUrl = decodeText(links[0][1]) || canonicalUrl;
          title = decodeText(links[0][2].replace(/<[^>]+>/g, '').trim());
        }
        if (links[1]) {
          author = decodeText(links[1][2].replace(/<[^>]+>/g, '').trim());
        }
        if (links[2]) {
          subreddit =
            decodeText(links[2][2].replace(/<[^>]+>/g, '').trim()) ||
            subreddit;
        }
      }

      // 2) Optionally enrich via public .json endpoint if reachable
      if (target.subreddit && target.postId) {
        const postJson = await fetchJsonSafely<
          Array<{ data?: { children?: Array<{ data?: RawRedditChildData }> } }>
        >(
          `https://www.reddit.com/r/${encodeURIComponent(target.subreddit)}/comments/${encodeURIComponent(target.postId)}.json?raw_json=1`,
        );
        const child = postJson?.[0]?.data?.children?.[0]?.data;
        if (child) {
          const mapped = mapChildToPost(child);
          if (mapped) {
            title = title || mapped.title;
            subreddit = subreddit || mapped.subreddit || '';
            score = mapped.score;
            comments = mapped.comments;
            image = mapped.image;
            canonicalUrl = mapped.url || canonicalUrl;
          }
        }
      }

      if (title) {
        const data: RedditWidgetData = {
          url: canonicalUrl,
          kind: 'post',
          name: subreddit ? `r/${subreddit}` : 'Reddit',
          handle: author
            ? `u/${author.replace(/^u\//i, '')}`
            : subreddit
              ? `r/${subreddit}`
              : undefined,
          bio: title,
          metric: score,
          posts: [
            {
              id: target.postId || 'post',
              title,
              subreddit: subreddit || undefined,
              score,
              comments,
              image,
              url: canonicalUrl,
            },
          ],
        };
        res.statusCode = 200;
        res.end(JSON.stringify({ ok: true, data }));
        return;
      }
    }

    if (target.kind === 'user' && target.username) {
      const [about, submitted] = await Promise.all([
        fetchJsonSafely<{
          data?: {
            name?: string;
            link_karma?: number;
            comment_karma?: number;
            total_karma?: number;
            subreddit?: { title?: string; public_description?: string };
          };
        }>(
          `https://www.reddit.com/user/${encodeURIComponent(target.username)}/about.json?raw_json=1`,
        ),
        fetchJsonSafely<{
          data?: { children?: Array<{ data?: RawRedditChildData }> };
        }>(
          `https://www.reddit.com/user/${encodeURIComponent(target.username)}/submitted.json?limit=4&raw_json=1`,
        ),
      ]);

      const u = about?.data;
      const posts = (submitted?.data?.children ?? [])
        .map((c) => (c.data ? mapChildToPost(c.data) : null))
        .filter((p): p is RedditPost => Boolean(p))
        .slice(0, 4);

      if (u?.name || posts.length > 0) {
        const karma =
          typeof u?.total_karma === 'number'
            ? u.total_karma
            : (u?.link_karma ?? 0) + (u?.comment_karma ?? 0);
        const data: RedditWidgetData = {
          url: target.canonicalUrl,
          kind: 'user',
          name: u?.subreddit?.title?.trim() || u?.name || target.name,
          handle: `u/${u?.name || target.username}`,
          bio: u?.subreddit?.public_description?.trim() || undefined,
          metric: karma > 0 ? karma : undefined,
          posts: posts.length > 0 ? posts : undefined,
        };
        res.statusCode = 200;
        res.end(JSON.stringify({ ok: true, data }));
        return;
      }
    }

    if (target.kind === 'subreddit' && target.subreddit) {
      const [about, hot] = await Promise.all([
        fetchJsonSafely<{
          data?: {
            display_name?: string;
            title?: string;
            public_description?: string;
            subscribers?: number;
          };
        }>(
          `https://www.reddit.com/r/${encodeURIComponent(target.subreddit)}/about.json?raw_json=1`,
        ),
        fetchJsonSafely<{
          data?: { children?: Array<{ data?: RawRedditChildData }> };
        }>(
          `https://www.reddit.com/r/${encodeURIComponent(target.subreddit)}/hot.json?limit=6&raw_json=1`,
        ),
      ]);

      const s = about?.data;
      const posts = (hot?.data?.children ?? [])
        .filter((c) => c.data && !c.data.stickied)
        .map((c) => (c.data ? mapChildToPost(c.data) : null))
        .filter((p): p is RedditPost => Boolean(p))
        .slice(0, 4);

      if (s?.display_name || posts.length > 0) {
        const display = s?.display_name || target.subreddit;
        const data: RedditWidgetData = {
          url: target.canonicalUrl,
          kind: 'subreddit',
          name: s?.title?.trim() || `r/${display}`,
          handle: `r/${display}`,
          bio: s?.public_description?.trim() || undefined,
          metric: typeof s?.subscribers === 'number' ? s.subscribers : undefined,
          posts: posts.length > 0 ? posts : undefined,
        };
        res.statusCode = 200;
        res.end(JSON.stringify({ ok: true, data }));
        return;
      }
    }

    // Graceful partial fallback when .json endpoints return 403/429/HTML
    res.statusCode = 200;
    res.end(
      JSON.stringify({
        ok: true,
        partial: true,
        data: {
          url: target.canonicalUrl,
          kind: target.kind,
          name: target.name,
          handle: target.handle,
        } satisfies RedditWidgetData,
      }),
    );
  } catch {
    res.statusCode = 200;
    res.end(
      JSON.stringify({
        ok: true,
        partial: true,
        data: {
          url: target.canonicalUrl,
          kind: target.kind,
          name: target.name,
          handle: target.handle,
        } satisfies RedditWidgetData,
      }),
    );
  }
}
