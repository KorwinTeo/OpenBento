import type { JikeWidgetData } from './types';

export function extractJikeUrl(input: string): string | null {
  const match = input.match(/https?:\/\/[^\s"'<>()（）【】《》，。！？、]+/i);
  if (!match) return null;
  return match[0].replace(/[.,;!?】）》]+$/g, '');
}

export function detectJikeUrl(url: URL): boolean {
  const host = url.hostname.toLowerCase();
  return (
    host === 'web.okjike.com' ||
    host === 'm.okjike.com' ||
    host === 'okjk.co'
  );
}

export function isJikeUrl(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed) return false;
  try {
    const candidate = extractJikeUrl(trimmed) ?? trimmed;
    const parsed = new URL(
      /^https?:\/\//i.test(candidate) ? candidate : `https://${candidate}`,
    );
    return detectJikeUrl(parsed);
  } catch {
    return false;
  }
}

export async function fetchJikeProfile(
  rawUrl: string,
): Promise<JikeWidgetData | null> {
  const trimmed = rawUrl.trim();
  if (!trimmed || !isJikeUrl(trimmed)) return null;

  const candidate = extractJikeUrl(trimmed) ?? trimmed;
  const normalized = /^https?:\/\//i.test(candidate)
    ? candidate
    : `https://${candidate}`;

  if (import.meta.env.DEV) {
    try {
      const res = await fetch(
        `/__bento/jike?url=${encodeURIComponent(normalized)}`,
      );
      if (res.ok) {
        const json = (await res.json()) as {
          ok?: boolean;
          data?: JikeWidgetData;
        };
        if (json.ok && json.data) return json.data;
      }
    } catch {
      return null;
    }
  }

  return null;
}
