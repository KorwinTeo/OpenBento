import type { SnapchatWidgetData } from './types';

export function detectSnapchatUrl(url: URL): boolean {
  const host = url.hostname.replace(/^www\./i, '').toLowerCase();
  return host === 'snapchat.com';
}

export function extractSnapchatUsername(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed) return null;

  if (trimmed.startsWith('@')) {
    const u = trimmed.slice(1).split(/[/?#\s]/)[0];
    return /^[A-Za-z0-9._-]{1,40}$/.test(u) ? u : null;
  }

  try {
    const parsed = new URL(
      /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`,
    );
    if (detectSnapchatUrl(parsed)) {
      const segs = parsed.pathname.split('/').filter(Boolean);
      if (segs[0]?.toLowerCase() === 'add' && segs[1]) return segs[1];
      if (segs[0]?.toLowerCase() === 'u' && segs[1]) return segs[1];
      if (segs[0]?.startsWith('@')) return segs[0].slice(1);
      if (segs[0]) return segs[0];
    }
  } catch {
    // Plain username fallback
  }

  return /^[A-Za-z0-9._-]{1,40}$/.test(trimmed) ? trimmed : null;
}

export function normalizeSnapchatUrl(raw: string): string {
  const username = extractSnapchatUsername(raw);
  if (!username) return raw.trim();
  return `https://www.snapchat.com/add/${encodeURIComponent(username)}`;
}

export function isSnapchatInput(raw: string): boolean {
  return extractSnapchatUsername(raw) !== null;
}

export async function fetchSnapchatProfile(
  rawInput: string,
): Promise<SnapchatWidgetData | null> {
  const username = extractSnapchatUsername(rawInput);
  if (!username) return null;

  if (import.meta.env.DEV) {
    try {
      const res = await fetch(
        `/__bento/snapchat?url=${encodeURIComponent(username)}`,
      );
      if (res.ok) {
        const json = (await res.json()) as {
          ok?: boolean;
          data?: SnapchatWidgetData;
        };
        if (json.ok && json.data) return json.data;
      }
    } catch {
      return null;
    }
  }

  return {
    url: normalizeSnapchatUrl(username),
    username,
    displayName: username,
  };
}
