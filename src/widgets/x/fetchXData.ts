import type { XPostSnapshot } from './types';

export function parseXHandle(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed) return null;

  try {
    const withProtocol = /^https?:\/\//i.test(trimmed)
      ? trimmed
      : trimmed.includes('.')
        ? `https://${trimmed}`
        : null;
    if (withProtocol) {
      const url = new URL(withProtocol);
      if (/(?:^|\.)(x|twitter)\.com$/i.test(url.hostname)) {
        const seg = url.pathname.split('/').filter(Boolean)[0];
        if (seg && /^[a-zA-Z0-9_]{1,15}$/.test(seg)) {
          return seg;
        }
      }
    }
  } catch {
    // Fall through to plain handle check
  }

  const clean = trimmed.replace(/^@/, '');
  return /^[a-zA-Z0-9_]{1,15}$/.test(clean) ? clean : null;
}

export function parseXStatusUrl(
  input: string,
): { handle: string; id: string } | null {
  const trimmed = input.trim();
  if (!trimmed) return null;

  try {
    const url = new URL(/^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`);
    if (!/(?:^|\.)(x|twitter)\.com$/i.test(url.hostname)) return null;
    const parts = url.pathname.split('/').filter(Boolean);
    const statusIdx = parts.findIndex((p) => p === 'status');
    if (statusIdx >= 1 && parts[statusIdx + 1] && /^\d+$/.test(parts[statusIdx + 1])) {
      return { handle: parts[statusIdx - 1], id: parts[statusIdx + 1] };
    }
  } catch {
    return null;
  }
  return null;
}

export function formatCompactNumber(count?: number): string | undefined {
  if (typeof count !== 'number' || !Number.isFinite(count) || count < 0) {
    return undefined;
  }
  if (count >= 1_000_000) {
    return `${(count / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`;
  }
  if (count >= 1_000) {
    return `${(count / 1_000).toFixed(1).replace(/\.0$/, '')}k`;
  }
  return String(count);
}

export interface XFetchResult {
  handle: string;
  name: string;
  profileUrl: string;
  followers: number;
  bio?: string;
  latestPost?: XPostSnapshot;
}

export async function fetchXProfile(handle: string): Promise<XFetchResult | null> {
  const res = await fetch(
    `https://api.fxtwitter.com/${encodeURIComponent(handle)}`,
  );
  if (!res.ok) return null;
  const json = (await res.json()) as {
    code?: number;
    user?: {
      screen_name?: string;
      name?: string;
      url?: string;
      followers?: number;
      description?: string;
    };
  };
  const user = json.user;
  if (!user?.screen_name || typeof user.followers !== 'number') return null;

  return {
    handle: user.screen_name,
    name: user.name || user.screen_name,
    profileUrl: user.url || `https://x.com/${user.screen_name}`,
    followers: user.followers,
    bio: user.description || undefined,
  };
}

export async function fetchXPostByUrl(
  postUrl: string,
): Promise<XPostSnapshot | null> {
  const parsed = parseXStatusUrl(postUrl);
  if (!parsed) return null;

  const res = await fetch(
    `https://api.fxtwitter.com/${encodeURIComponent(parsed.handle)}/status/${encodeURIComponent(parsed.id)}`,
  );
  if (!res.ok) return null;
  const json = (await res.json()) as {
    tweet?: {
      text?: string;
      url?: string;
      created_at?: string;
      likes?: number;
    };
  };
  const tweet = json.tweet;
  if (!tweet?.text) return null;

  return {
    text: tweet.text,
    url: tweet.url || postUrl,
    createdAt: tweet.created_at,
    likes: typeof tweet.likes === 'number' ? tweet.likes : undefined,
  };
}

export async function fetchXTimelineInDev(
  handle: string,
): Promise<XPostSnapshot | null> {
  if (!import.meta.env.DEV) return null;
  try {
    const res = await fetch(
      `/__bento/x-timeline?handle=${encodeURIComponent(handle)}`,
    );
    if (!res.ok) return null;
    const json = (await res.json()) as {
      ok?: boolean;
      post?: XPostSnapshot;
    };
    return json.ok && json.post?.text ? json.post : null;
  } catch {
    return null;
  }
}

export async function fetchXProfileAndPost(
  profileUrl: string,
  latestPostUrl?: string,
): Promise<XFetchResult | null> {
  const handle = parseXHandle(profileUrl);
  if (!handle) return null;

  const profile = await fetchXProfile(handle);
  if (!profile) return null;

  let latestPost: XPostSnapshot | undefined;
  if (latestPostUrl?.trim()) {
    const exact = await fetchXPostByUrl(latestPostUrl);
    if (exact) latestPost = exact;
  } else {
    const fromTimeline = await fetchXTimelineInDev(profile.handle);
    if (fromTimeline) latestPost = fromTimeline;
  }

  return {
    ...profile,
    latestPost,
  };
}
