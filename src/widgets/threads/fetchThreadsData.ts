import type { ThreadsWidgetData } from './types';

export function detectThreadsUrl(url: URL): boolean {
  const host = url.hostname.replace(/^www\./i, '').toLowerCase();
  return host === 'threads.com' || host === 'threads.net';
}

export function extractThreadsUsername(input: string): string | null {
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
    if (detectThreadsUrl(parsed)) {
      const seg = parsed.pathname.split('/').filter(Boolean)[0];
      if (seg) return seg.replace(/^@/, '');
      return null;
    }
  } catch {
    // Plain username fallback
  }

  return /^[A-Za-z0-9._]{1,30}$/.test(trimmed) ? trimmed : null;
}

export function normalizeThreadsUrl(raw: string): string {
  const username = extractThreadsUsername(raw);
  if (!username) return raw.trim();
  return `https://www.threads.com/@${username}`;
}

export function isThreadsInput(raw: string): boolean {
  return extractThreadsUsername(raw) !== null;
}

export async function fetchThreadsProfile(
  rawInput: string,
): Promise<ThreadsWidgetData | null> {
  const username = extractThreadsUsername(rawInput);
  if (!username) return null;

  if (import.meta.env.DEV) {
    try {
      const res = await fetch(
        `/__bento/threads?url=${encodeURIComponent(username)}`,
      );
      if (res.ok) {
        const json = (await res.json()) as {
          ok?: boolean;
          data?: ThreadsWidgetData;
        };
        if (json.ok && json.data) return json.data;
      }
    } catch {
      return null;
    }
  }

  return null;
}
