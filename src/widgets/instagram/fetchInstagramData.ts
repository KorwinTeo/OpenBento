import type { InstagramWidgetData } from './types';

export function detectInstagramUrl(url: URL): boolean {
  const host = url.hostname.replace(/^www\./i, '').toLowerCase();
  return host === 'instagram.com' || host === 'instagr.am';
}

export function extractInstagramUsername(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed) return null;

  if (trimmed.startsWith('@')) {
    const u = trimmed.slice(1).split(/[/?#\s]/)[0];
    return /^[A-Za-z0-9._]{1,30}$/.test(u) ? u : null;
  }

  try {
    const parsed = new URL(
      /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`,
    );
    if (detectInstagramUrl(parsed)) {
      const seg = parsed.pathname.split('/').filter(Boolean)[0];
      if (
        seg &&
        !['p', 'reel', 'reels', 'stories', 'explore', 'accounts'].includes(
          seg.toLowerCase(),
        )
      ) {
        return seg.replace(/^@/, '');
      }
      return null;
    }
  } catch {
    // Plain username fallback
  }

  return /^[A-Za-z0-9._]{1,30}$/.test(trimmed) ? trimmed : null;
}

export function isInstagramInput(raw: string): boolean {
  return extractInstagramUsername(raw) !== null;
}

export async function fetchInstagramProfile(
  rawInput: string,
): Promise<InstagramWidgetData | null> {
  const username = extractInstagramUsername(rawInput);
  if (!username) return null;

  if (import.meta.env.DEV) {
    try {
      const res = await fetch(
        `/__bento/instagram?url=${encodeURIComponent(username)}`,
      );
      if (res.ok) {
        const json = (await res.json()) as {
          ok?: boolean;
          data?: InstagramWidgetData;
        };
        if (json.ok && json.data) return json.data;
      }
    } catch {
      return null;
    }
  }

  return null;
}
