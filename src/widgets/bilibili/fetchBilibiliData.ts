import type { BilibiliWidgetData } from './types';

export function extractBilibiliUrl(input: string): string | null {
  const match = input.match(/https?:\/\/[^\s"'<>()（）【】《》，。！？、]+/i);
  if (!match) return null;
  return match[0].replace(/[.,;!?】）》]+$/g, '');
}

export function detectBilibiliUrl(url: URL): boolean {
  const host = url.hostname.toLowerCase();
  return (
    host === 'space.bilibili.com' ||
    host === 'www.bilibili.com' ||
    host === 'bilibili.com' ||
    host === 'm.bilibili.com' ||
    host === 'b23.tv'
  );
}

export function isBilibiliInput(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed) return false;
  try {
    const candidate = extractBilibiliUrl(trimmed) ?? trimmed;
    const parsed = new URL(
      /^https?:\/\//i.test(candidate) ? candidate : `https://${candidate}`,
    );
    return detectBilibiliUrl(parsed);
  } catch {
    return false;
  }
}

export async function fetchBilibiliProfile(
  rawInput: string,
): Promise<BilibiliWidgetData | null> {
  const trimmed = rawInput.trim();
  if (!trimmed || !isBilibiliInput(trimmed)) return null;

  const candidate = extractBilibiliUrl(trimmed) ?? trimmed;
  const normalized = /^https?:\/\//i.test(candidate)
    ? candidate
    : `https://${candidate}`;

  if (import.meta.env.DEV) {
    try {
      const res = await fetch(
        `/__bento/bilibili?url=${encodeURIComponent(normalized)}`,
      );
      if (res.ok) {
        const json = (await res.json()) as {
          ok?: boolean;
          data?: BilibiliWidgetData;
        };
        if (json.ok && json.data) return json.data;
      }
    } catch {
      return null;
    }
  }

  return null;
}
