import type { TiktokPlatform, TiktokWidgetData } from './types';

export function extractTiktokUrl(input: string): string | null {
  const match = input.match(/https?:\/\/[^\s"'<>()（）【】《》，。！？、]+/i);
  if (!match) return null;
  return match[0].replace(/[.,;!?】）》]+$/g, '');
}

export function detectTiktokPlatform(url: URL): TiktokPlatform | null {
  const host = url.hostname.replace(/^www\./i, '').toLowerCase();
  if (
    host === 'tiktok.com' ||
    host === 'vm.tiktok.com' ||
    host === 'vt.tiktok.com' ||
    host === 'm.tiktok.com'
  ) {
    return 'tiktok';
  }
  if (
    host === 'douyin.com' ||
    host === 'v.douyin.com' ||
    host.endsWith('iesdouyin.com')
  ) {
    return 'douyin';
  }
  return null;
}

export function isTiktokInput(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed) return false;
  try {
    const candidate = extractTiktokUrl(trimmed) ?? trimmed;
    const parsed = new URL(
      /^https?:\/\//i.test(candidate) ? candidate : `https://${candidate}`,
    );
    return detectTiktokPlatform(parsed) !== null;
  } catch {
    return false;
  }
}

export async function fetchTiktokProfile(
  rawInput: string,
): Promise<TiktokWidgetData | null> {
  const trimmed = rawInput.trim();
  if (!trimmed || !isTiktokInput(trimmed)) return null;

  const candidate = extractTiktokUrl(trimmed) ?? trimmed;
  const normalized = /^https?:\/\//i.test(candidate)
    ? candidate
    : `https://${candidate}`;

  if (import.meta.env.DEV) {
    try {
      const res = await fetch(
        `/__bento/tiktok?url=${encodeURIComponent(normalized)}`,
      );
      if (res.ok) {
        const json = (await res.json()) as {
          ok?: boolean;
          data?: TiktokWidgetData;
        };
        if (json.ok && json.data) return json.data;
      }
    } catch {
      return null;
    }
  }

  return null;
}
