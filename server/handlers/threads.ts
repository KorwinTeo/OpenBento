import type { IncomingMessage, ServerResponse } from 'node:http';
import {
  decodeHtmlEntities,
  fetchBinaryWithProxy,
  fetchTextWithProxy,
  sendSafeMediaResponse,
} from '../proxyFetch.ts';

interface ThreadsPost {
  id: string;
  text: string;
  image?: string;
  likeCount?: number;
  replyCount?: number;
  url?: string;
}

interface ThreadsWidgetData {
  url: string;
  username: string;
  name: string;
  bio?: string;
  avatar?: string;
  followers?: number;
  threadsCount?: number;
  posts?: ThreadsPost[];
}

const BOT_UA = 'facebookexternalhit/1.1';

function isAllowedImageHost(hostname: string): boolean {
  const host = hostname.toLowerCase();
  return (
    host.endsWith('.cdninstagram.com') ||
    host === 'cdninstagram.com' ||
    host.endsWith('.fbcdn.net') ||
    host === 'fbcdn.net'
  );
}

function decodeAllEntities(str: string): string {
  return decodeHtmlEntities(str)
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) =>
      String.fromCodePoint(Number.parseInt(hex, 16)),
    )
    .replace(/&#(\d+);/g, (_, dec) =>
      String.fromCodePoint(Number.parseInt(dec, 10)),
    );
}

function parseCompactCount(raw?: string): number | undefined {
  if (!raw) return undefined;
  const cleaned = raw.replace(/,/g, '').trim();
  const m = cleaned.match(/^([\d.]+)\s*([kmb])?$/i);
  if (!m) return undefined;
  const base = Number(m[1]);
  if (!Number.isFinite(base)) return undefined;
  const unit = (m[2] || '').toLowerCase();
  if (unit === 'b') return Math.round(base * 1_000_000_000);
  if (unit === 'm') return Math.round(base * 1_000_000);
  if (unit === 'k') return Math.round(base * 1_000);
  return Math.round(base);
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
    if (host === 'threads.com' || host === 'threads.net') {
      const seg = parsed.pathname.split('/').filter(Boolean)[0];
      if (seg) return seg.replace(/^@/, '');
      return null;
    }
  } catch {
    // Plain username fallback
  }

  return /^[A-Za-z0-9._]{1,30}$/.test(trimmed) ? trimmed : null;
}

export async function handleThreadsRequest(
  req: IncomingMessage,
  res: ServerResponse,
) {
  const reqUrl = new URL(req.url || '', 'http://localhost');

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
    res.end(JSON.stringify({ ok: false, error: 'Invalid Threads username or URL' }));
    return;
  }

  const canonicalUrl = `https://www.threads.com/@${username}`;

  try {
    const pageRes = await fetchTextWithProxy(
      canonicalUrl,
      {
        'User-Agent': BOT_UA,
        'Accept-Language': 'en-US,en;q=0.9',
        Accept: 'text/html',
      },
      8000,
    );
    if (!pageRes.ok) {
      res.statusCode = 200;
      res.end(JSON.stringify({ ok: false, error: 'Failed to load Threads profile' }));
      return;
    }

    const html = pageRes.text;
    const rawTitle =
      html.match(/property="og:title"\s+content="([^"]+)"/i)?.[1] ?? '';
    const decodedTitle = decodeAllEntities(rawTitle).trim();
    const nameMatch = decodedTitle.match(/^(.+?)\s*\(@[^)]+\)/);
    const name = nameMatch?.[1]?.trim() || decodedTitle.replace(/\s*•\s*Threads.*$/i, '').trim() || username;

    const rawDesc =
      html.match(/property="og:description"\s+content="([^"]+)"/i)?.[1] ?? '';
    const decodedDesc = decodeAllEntities(rawDesc).trim();

    const followers = parseCompactCount(
      decodedDesc.match(/([\d.,]+[KMB]?)\s*Followers/i)?.[1],
    );
    const threadsCount = parseCompactCount(
      decodedDesc.match(/([\d.,]+[KMB]?)\s*Threads/i)?.[1],
    );

    const parts = decodedDesc.split('•').map((s) => s.trim()).filter(Boolean);
    const bioParts = parts
      .filter((p) => !/^\d[\d.,]*[KMB]?\s*(Followers|Threads)$/i.test(p))
      .map((p) => p.replace(/See the latest conversations with @[\w.]+\.?/i, '').trim())
      .filter(Boolean);
    const bio = bioParts.join(' · ') || undefined;

    const rawImg =
      html.match(/property="og:image"\s+content="([^"]+)"/i)?.[1] ?? '';
    const avatar = rawImg
      ? `/__bento/threads?img=${encodeURIComponent(decodeAllEntities(rawImg))}`
      : undefined;

    // Extract real public posts from embedded SSR `<script type="application/json">`
    const posts: ThreadsPost[] = [];
    const seenCodes = new Set<string>();
    const walkPosts = (node: unknown, depth = 0) => {
      if (!node || typeof node !== 'object' || depth > 18 || posts.length >= 4) {
        return;
      }
      if (Array.isArray(node)) {
        for (const item of node) walkPosts(item, depth + 1);
        return;
      }
      const obj = node as Record<string, unknown>;
      const post = obj.post as Record<string, unknown> | undefined;
      if (post && typeof post.code === 'string' && !seenCodes.has(post.code)) {
        const caption = post.caption as { text?: string } | undefined;
        const text = typeof caption?.text === 'string' ? caption.text.trim() : '';
        const imgVersions = post.image_versions2 as
          | { candidates?: Array<{ url?: string }> }
          | undefined;
        const rawPostImg = imgVersions?.candidates?.[0]?.url;
        if (text || rawPostImg) {
          seenCodes.add(post.code);
          const textInfo = post.text_post_app_info as
            | { direct_reply_count?: number }
            | undefined;
          posts.push({
            id: post.code,
            text,
            image: rawPostImg
              ? `/__bento/threads?img=${encodeURIComponent(rawPostImg)}`
              : undefined,
            likeCount:
              typeof post.like_count === 'number' ? post.like_count : undefined,
            replyCount:
              typeof textInfo?.direct_reply_count === 'number'
                ? textInfo.direct_reply_count
                : undefined,
            url: `https://www.threads.com/@${username}/post/${post.code}`,
          });
        }
        return;
      }
      for (const v of Object.values(obj)) walkPosts(v, depth + 1);
    };

    const jsonScripts = html.matchAll(
      /<script[^>]*type="application\/json"[^>]*>([\s\S]*?)<\/script>/g,
    );
    for (const m of jsonScripts) {
      if (!m[1].includes('thread_items')) continue;
      try {
        walkPosts(JSON.parse(m[1]));
      } catch {
        // Skip malformed script block
      }
      if (posts.length >= 4) break;
    }

    const data: ThreadsWidgetData = {
      url: canonicalUrl,
      username,
      name,
      bio,
      avatar,
      followers,
      threadsCount,
      posts: posts.length > 0 ? posts : undefined,
    };

    res.statusCode = 200;
    res.end(JSON.stringify({ ok: true, data }));
  } catch {
    res.statusCode = 200;
    res.end(JSON.stringify({ ok: false, error: 'Request failed' }));
  }
}
