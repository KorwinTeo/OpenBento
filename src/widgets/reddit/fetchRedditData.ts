import type { RedditKind, RedditWidgetData } from './types';

function extractUrlFromText(input: string): string | null {
  const match = input.match(/https?:\/\/[^\s"'<>()（）【】《》，。！？、]+/i);
  if (!match) return null;
  return match[0].replace(/[.,;!?】）》]+$/g, '');
}

export function extractRedditUrl(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  const shortUser = trimmed.match(/^\/?u\/([A-Za-z0-9_-]+)\/?$/i);
  if (shortUser) return `https://www.reddit.com/user/${shortUser[1]}/`;

  const shortSub = trimmed.match(/^\/?r\/([A-Za-z0-9_]+)\/?$/i);
  if (shortSub) return `https://www.reddit.com/r/${shortSub[1]}/`;

  const extracted = extractUrlFromText(trimmed) ?? trimmed;
  try {
    const parsed = new URL(
      /^https?:\/\//i.test(extracted) ? extracted : `https://${extracted}`,
    );
    if (detectRedditUrl(parsed)) {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

export function detectRedditUrl(url: URL): boolean {
  const host = url.hostname.toLowerCase();
  return (
    host === 'reddit.com' ||
    host.endsWith('.reddit.com') ||
    host === 'redd.it' ||
    host === 'www.redd.it'
  );
}

export function isRedditInput(input: string): boolean {
  return Boolean(extractRedditUrl(input));
}

function buildFallbackData(rawUrl: string): RedditWidgetData {
  const normalized = extractRedditUrl(rawUrl) ?? rawUrl.trim();
  let kind: RedditKind | undefined;
  let name = 'Reddit';
  let handle: string | undefined;

  try {
    const parsed = new URL(normalized);
    const parts = parsed.pathname.split('/').filter(Boolean);
    if (parts[0]?.toLowerCase() === 'r' && parts[1]) {
      kind = parts[2]?.toLowerCase() === 'comments' ? 'post' : 'subreddit';
      name = `r/${parts[1]}`;
      handle = `r/${parts[1]}`;
    } else if (
      (parts[0]?.toLowerCase() === 'user' || parts[0]?.toLowerCase() === 'u') &&
      parts[1]
    ) {
      kind = 'user';
      name = `u/${parts[1]}`;
      handle = `u/${parts[1]}`;
    } else if (parsed.hostname.toLowerCase().includes('redd.it')) {
      kind = 'post';
    }
  } catch {
    // Keep defaults
  }

  return { url: normalized, kind, name, handle };
}

export async function fetchRedditData(
  rawUrl: string,
): Promise<RedditWidgetData | null> {
  const normalized = extractRedditUrl(rawUrl);
  if (!normalized) return null;

  try {
    const res = await fetch(
      `/__bento/reddit?url=${encodeURIComponent(normalized)}`,
    );
    if (res.ok) {
      const json = (await res.json()) as {
        ok?: boolean;
        data?: RedditWidgetData;
      };
      if (json.ok && json.data) {
        return json.data;
      }
    }
  } catch {
    // Offline or dev server unavailable
  }

  return buildFallbackData(normalized);
}
