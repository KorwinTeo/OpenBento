import type { ZhihuWidgetData } from './types';

function extractUrlFromText(input: string): string | null {
  const match = input.match(/https?:\/\/[^\s"'<>()（）【】《》，。！？、]+/i);
  if (!match) return null;
  return match[0].replace(/[.,;!?】）》]+$/g, '');
}

export function extractZhihuUrl(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  const extracted = extractUrlFromText(trimmed) ?? trimmed;
  try {
    const parsed = new URL(
      /^https?:\/\//i.test(extracted) ? extracted : `https://${extracted}`,
    );
    if (detectZhihuUrl(parsed)) {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

export function detectZhihuUrl(url: URL): boolean {
  const host = url.hostname.toLowerCase();
  return host === 'zhihu.com' || host.endsWith('.zhihu.com');
}

export function isZhihuInput(input: string): boolean {
  return Boolean(extractZhihuUrl(input));
}

function buildFallbackData(rawUrl: string): ZhihuWidgetData {
  const normalized = extractZhihuUrl(rawUrl) ?? rawUrl.trim();
  let handle: string | undefined;
  try {
    const parsed = new URL(normalized);
    const match = parsed.pathname.match(/^\/(?:people|org)\/([^/?#]+)/i);
    if (match?.[1]) handle = decodeURIComponent(match[1]);
  } catch {
    // Keep defaults
  }

  return {
    url: normalized,
    handle,
    name: handle || '知乎',
  };
}

export async function fetchZhihuData(
  rawUrl: string,
): Promise<ZhihuWidgetData | null> {
  const normalized = extractZhihuUrl(rawUrl);
  if (!normalized) return null;

  try {
    const res = await fetch(
      `/__bento/zhihu?url=${encodeURIComponent(normalized)}`,
    );
    if (res.ok) {
      const json = (await res.json()) as {
        ok?: boolean;
        data?: ZhihuWidgetData;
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
