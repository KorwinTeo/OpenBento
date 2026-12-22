import type { XiaohongshuWidgetData } from './types';

function extractUrlFromText(input: string): string | null {
  const match = input.match(/https?:\/\/[^\s"'<>()（）【】《》，。！？、]+/i);
  if (!match) return null;
  return match[0].replace(/[.,;!?】）》]+$/g, '');
}

export function extractXiaohongshuUrl(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  const extracted = extractUrlFromText(trimmed) ?? trimmed;
  try {
    const parsed = new URL(
      /^https?:\/\//i.test(extracted) ? extracted : `https://${extracted}`,
    );
    if (detectXiaohongshuUrl(parsed)) {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

export function detectXiaohongshuUrl(url: URL): boolean {
  const host = url.hostname.toLowerCase();
  return (
    host === 'xiaohongshu.com' ||
    host.endsWith('.xiaohongshu.com') ||
    host === 'xhslink.com' ||
    host.endsWith('.xhslink.com')
  );
}

export function isXiaohongshuInput(input: string): boolean {
  return Boolean(extractXiaohongshuUrl(input));
}

function buildFallbackData(rawUrl: string): XiaohongshuWidgetData {
  const normalized = extractXiaohongshuUrl(rawUrl) ?? rawUrl.trim();
  const userId = normalized.match(/\/user\/profile\/([a-f0-9]+)/i)?.[1];
  return {
    url: userId
      ? `https://www.xiaohongshu.com/user/profile/${userId}`
      : normalized,
    userId,
    name: '小红书',
  };
}

export async function fetchXiaohongshuData(
  rawUrl: string,
): Promise<XiaohongshuWidgetData | null> {
  const normalized = extractXiaohongshuUrl(rawUrl);
  if (!normalized) return null;

  try {
    const res = await fetch(
      `/__bento/xiaohongshu?url=${encodeURIComponent(normalized)}`,
    );
    if (res.ok) {
      const json = (await res.json()) as {
        ok?: boolean;
        data?: XiaohongshuWidgetData;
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
