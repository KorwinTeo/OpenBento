import type { WeiboWidgetData } from './types';

export function extractWeiboUrl(input: string): string | null {
  const match = input.match(/https?:\/\/[^\s"'<>()（）【】《》，。！？、]+/i);
  if (!match) return null;
  return match[0].replace(/[.,;!?】）》]+$/g, '');
}

export function detectWeiboUrl(url: URL): boolean {
  const host = url.hostname.toLowerCase();
  return (
    host === 'weibo.com' ||
    host === 'www.weibo.com' ||
    host === 'm.weibo.cn' ||
    host === 'weibo.cn'
  );
}

export function isWeiboInput(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed) return false;
  try {
    const candidate = extractWeiboUrl(trimmed) ?? trimmed;
    const parsed = new URL(
      /^https?:\/\//i.test(candidate) ? candidate : `https://${candidate}`,
    );
    return detectWeiboUrl(parsed);
  } catch {
    return false;
  }
}

export async function fetchWeiboProfile(
  rawInput: string,
): Promise<WeiboWidgetData | null> {
  const trimmed = rawInput.trim();
  if (!trimmed || !isWeiboInput(trimmed)) return null;

  const candidate = extractWeiboUrl(trimmed) ?? trimmed;
  const normalized = /^https?:\/\//i.test(candidate)
    ? candidate
    : `https://${candidate}`;

  if (import.meta.env.DEV) {
    try {
      const res = await fetch(
        `/__bento/weibo?url=${encodeURIComponent(normalized)}`,
      );
      if (res.ok) {
        const json = (await res.json()) as {
          ok?: boolean;
          data?: WeiboWidgetData;
        };
        if (json.ok && json.data) return json.data;
      }
    } catch {
      return null;
    }
  }

  return null;
}
