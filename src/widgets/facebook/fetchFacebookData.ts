import type { FacebookWidgetData } from './types';

export function detectFacebookUrl(url: URL): boolean {
  const host = url.hostname.replace(/^(?:www\.|m\.)/i, '').toLowerCase();
  return host === 'facebook.com' || host === 'fb.com' || host === 'fb.me';
}

export function extractFacebookHandle(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed) return null;

  try {
    const parsed = new URL(
      /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`,
    );
    if (detectFacebookUrl(parsed)) {
      if (parsed.pathname === '/profile.php' && parsed.searchParams.get('id')) {
        return parsed.searchParams.get('id');
      }
      const seg = parsed.pathname.split('/').filter(Boolean)[0];
      return seg || null;
    }
  } catch {
    // Plain handle fallback
  }

  const clean = trimmed.replace(/^@/, '');
  return /^[A-Za-z0-9.]{3,50}$/.test(clean) ? clean : null;
}

export function normalizeFacebookUrl(raw: string): string {
  const trimmed = raw.trim();
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  const handle = extractFacebookHandle(trimmed);
  if (!handle) return trimmed;
  if (/^\d+$/.test(handle)) return `https://www.facebook.com/profile.php?id=${handle}`;
  return `https://www.facebook.com/${handle}`;
}

export function isFacebookInput(raw: string): boolean {
  return extractFacebookHandle(raw) !== null;
}

export async function fetchFacebookProfile(
  rawInput: string,
): Promise<FacebookWidgetData | null> {
  const trimmed = rawInput.trim();
  if (!trimmed || !isFacebookInput(trimmed)) return null;

  if (import.meta.env.DEV) {
    try {
      const res = await fetch(
        `/__bento/facebook?url=${encodeURIComponent(trimmed)}`,
      );
      if (res.ok) {
        const json = (await res.json()) as {
          ok?: boolean;
          data?: FacebookWidgetData;
        };
        if (json.ok && json.data) return json.data;
      }
    } catch {
      return null;
    }
  }

  return null;
}
