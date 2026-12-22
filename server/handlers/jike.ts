import type { IncomingMessage, ServerResponse } from 'node:http';
import { fetchTextWithProxy } from '../proxyFetch.ts';

interface JikePost {
  id: string;
  content: string;
  topic?: string;
  image?: string;
  createdAt?: string;
  likeCount?: number;
  commentCount?: number;
}

interface JikeWidgetData {
  url: string;
  username: string;
  screenName: string;
  briefIntro?: string;
  avatar?: string;
  followers?: number;
  posts?: JikePost[];
}

const MOBILE_UA =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1';

function extractUrlFromText(input: string): string | null {
  const match = input.match(/https?:\/\/[^\s"'<>()（）【】《》，。！？、]+/i);
  if (!match) return null;
  return match[0].replace(/[.,;!?】）》]+$/g, '');
}

async function fetchJikeHtml(url: string): Promise<string | null> {
  try {
    const res = await fetch(url, {
      headers: { 'User-Agent': MOBILE_UA, Accept: 'text/html' },
      redirect: 'follow',
      signal: AbortSignal.timeout(7000),
    });
    if (res.ok) return await res.text();
  } catch {
    // Fall back to proxy
  }
  try {
    const proxied = await fetchTextWithProxy(
      url,
      { 'User-Agent': MOBILE_UA, Accept: 'text/html' },
      7000,
    );
    return proxied.ok ? proxied.text : null;
  } catch {
    return null;
  }
}

async function resolveShortLink(rawUrl: string): Promise<string> {
  let current = rawUrl;
  for (let i = 0; i < 4; i++) {
    try {
      const res = await fetch(current, {
        method: 'GET',
        redirect: 'manual',
        headers: { 'User-Agent': MOBILE_UA },
        signal: AbortSignal.timeout(5000),
      });
      const loc = res.headers.get('location');
      res.body?.cancel().catch(() => {});
      if (!loc || res.status < 300 || res.status >= 400) break;
      const next = new URL(loc, current).toString();
      if (next === current) break;
      current = next;
    } catch {
      break;
    }
  }
  return current;
}

interface RawJikePost {
  id?: string;
  content?: string;
  createdAt?: string;
  likeCount?: number;
  commentCount?: number;
  topic?: { content?: string };
  pictures?: Array<{
    smallPicUrl?: string;
    thumbnailUrl?: string;
    middlePicUrl?: string;
  }>;
  user?: RawJikeUser;
}

interface RawJikeUser {
  username?: string;
  screenName?: string;
  briefIntro?: string;
  avatarImage?: {
    smallPicUrl?: string;
    thumbnailUrl?: string;
    picUrl?: string;
  };
  statsCount?: {
    followedCount?: number;
  };
}

function mapPost(p: RawJikePost): JikePost | null {
  if (!p?.id && !p?.content) return null;
  const pic = p.pictures?.[0];
  return {
    id: p.id || String(Date.now()),
    content: (p.content || '').trim(),
    topic: p.topic?.content?.trim() || undefined,
    image: pic?.smallPicUrl || pic?.middlePicUrl || pic?.thumbnailUrl || undefined,
    createdAt: p.createdAt,
    likeCount: p.likeCount,
    commentCount: p.commentCount,
  };
}

function parseNextData(html: string): {
  user?: RawJikeUser;
  posts?: RawJikePost[];
  post?: RawJikePost;
} | null {
  const match = html.match(
    /<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/,
  );
  if (!match) return null;
  try {
    const json = JSON.parse(match[1]) as {
      props?: {
        pageProps?: {
          user?: RawJikeUser;
          posts?: RawJikePost[];
          post?: RawJikePost;
        };
      };
    };
    return json.props?.pageProps ?? null;
  } catch {
    return null;
  }
}

export async function handleJikeRequest(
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

    if (parsed.hostname.toLowerCase().endsWith('okjk.co')) {
      const resolved = await resolveShortLink(parsed.toString());
      parsed = new URL(resolved);
    }

    const path = parsed.pathname;
    const userIdMatch =
      path.match(/^\/u\/([A-Za-z0-9-]+)/i) ??
      path.match(/^\/users\/([A-Za-z0-9-]+)/i);
    const postIdMatch =
      path.match(/^\/originalPosts?\/([A-Za-z0-9]+)/i);

    let data: JikeWidgetData | null = null;

    if (userIdMatch) {
      const userId = userIdMatch[1];
      const html = await fetchJikeHtml(`https://m.okjike.com/users/${userId}`);
      const pageProps = html ? parseNextData(html) : null;
      const user = pageProps?.user;
      if (user?.screenName) {
        const posts = (pageProps?.posts ?? [])
          .map(mapPost)
          .filter((p): p is JikePost => Boolean(p && (p.content || p.image)))
          .slice(0, 4);
        data = {
          url: `https://web.okjike.com/u/${user.username || userId}`,
          username: user.username || userId,
          screenName: user.screenName,
          briefIntro: user.briefIntro?.trim() || undefined,
          avatar:
            user.avatarImage?.smallPicUrl ||
            user.avatarImage?.thumbnailUrl ||
            user.avatarImage?.picUrl ||
            undefined,
          followers: user.statsCount?.followedCount,
          posts: posts.length > 0 ? posts : undefined,
        };
      }
    } else if (postIdMatch) {
      const postId = postIdMatch[1];
      const html = await fetchJikeHtml(
        `https://m.okjike.com/originalPosts/${postId}`,
      );
      const pageProps = html ? parseNextData(html) : null;
      const post = pageProps?.post;
      const author = post?.user ?? pageProps?.user;
      if (post && author?.screenName) {
        const mapped = mapPost(post);
        data = {
          url: `https://m.okjike.com/originalPosts/${postId}`,
          username: author.username || '',
          screenName: author.screenName,
          briefIntro: author.briefIntro?.trim() || undefined,
          avatar:
            author.avatarImage?.smallPicUrl ||
            author.avatarImage?.thumbnailUrl ||
            author.avatarImage?.picUrl ||
            undefined,
          followers: author.statsCount?.followedCount,
          posts: mapped ? [mapped] : undefined,
        };
      }
    }

    res.statusCode = 200;
    if (!data) {
      res.end(JSON.stringify({ ok: false, error: 'Failed to resolve Jike profile' }));
      return;
    }
    res.end(JSON.stringify({ ok: true, data }));
  } catch {
    res.statusCode = 200;
    res.end(JSON.stringify({ ok: false, error: 'Request failed' }));
  }
}
