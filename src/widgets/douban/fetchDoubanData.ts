import type { DoubanWidgetData } from './types';

function extractUrlFromText(input: string): string | null {
  const match = input.match(/https?:\/\/[^\s"'<>()（）【】《》，。！？、]+/i);
  if (!match) return null;
  return match[0].replace(/[.,;!?】）》]+$/g, '');
}

export function extractDoubanUrl(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  const extracted = extractUrlFromText(trimmed) ?? trimmed;
  try {
    const parsed = new URL(
      /^https?:\/\//i.test(extracted) ? extracted : `https://${extracted}`,
    );
    if (detectDoubanUrl(parsed)) {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

export function detectDoubanUrl(url: URL): boolean {
  const host = url.hostname.toLowerCase();
  return host === 'douban.com' || host.endsWith('.douban.com');
}

export function isDoubanInput(input: string): boolean {
  return Boolean(extractDoubanUrl(input));
}

function buildFallbackData(rawUrl: string): DoubanWidgetData {
  const normalized = extractDoubanUrl(rawUrl) ?? rawUrl.trim();
  let handle: string | undefined;
  try {
    const parsed = new URL(normalized);
    const match = parsed.pathname.match(/\/people\/([^/?#]+)/i);
    if (match?.[1]) handle = decodeURIComponent(match[1]);
  } catch {
    // Keep defaults
  }

  return {
    url: handle
      ? `https://www.douban.com/people/${encodeURIComponent(handle)}/`
      : normalized,
    handle,
    name: handle || '豆瓣',
  };
}

export async function fetchDoubanData(
  rawUrl: string,
): Promise<DoubanWidgetData | null> {
  const normalized = extractDoubanUrl(rawUrl);
  if (!normalized) return null;

  try {
    const res = await fetch(
      `/__bento/douban?url=${encodeURIComponent(normalized)}`,
    );
    if (res.ok) {
      const json = (await res.json()) as {
        ok?: boolean;
        data?: DoubanWidgetData;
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
