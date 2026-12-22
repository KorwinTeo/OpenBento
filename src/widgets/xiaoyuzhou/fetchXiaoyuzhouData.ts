import type { XiaoyuzhouWidgetData } from './types';

function extractUrlFromText(input: string): string | null {
  const match = input.match(/https?:\/\/[^\s"'<>()（）【】《》，。！？、]+/i);
  if (!match) return null;
  return match[0].replace(/[.,;!?】）》]+$/g, '');
}

export function extractXiaoyuzhouUrl(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  const extracted = extractUrlFromText(trimmed) ?? trimmed;
  try {
    const parsed = new URL(
      /^https?:\/\//i.test(extracted) ? extracted : `https://${extracted}`,
    );
    if (detectXiaoyuzhouUrl(parsed)) {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

export function detectXiaoyuzhouUrl(url: URL): boolean {
  const host = url.hostname.toLowerCase();
  return host === 'xiaoyuzhoufm.com' || host.endsWith('.xiaoyuzhoufm.com');
}

export function isXiaoyuzhouInput(input: string): boolean {
  return Boolean(extractXiaoyuzhouUrl(input));
}

export async function fetchXiaoyuzhouData(
  rawUrl: string,
): Promise<XiaoyuzhouWidgetData | null> {
  const normalized = extractXiaoyuzhouUrl(rawUrl);
  if (!normalized) return null;

  try {
    const res = await fetch(
      `/__bento/xiaoyuzhou?url=${encodeURIComponent(normalized)}`,
    );
    if (res.ok) {
      const json = (await res.json()) as {
        ok?: boolean;
        data?: XiaoyuzhouWidgetData;
      };
      if (json.ok && json.data) {
        return json.data;
      }
    }
  } catch {
    // Offline or dev server unavailable
  }

  return {
    url: normalized,
    title: '小宇宙',
  };
}
