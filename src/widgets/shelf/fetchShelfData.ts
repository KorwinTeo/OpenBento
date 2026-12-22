import { extractUrlFromText } from '../../sdk';
import type { ShelfItem, ShelfKind, ShelfSearchResult } from './types';

export function detectShelfUrl(url: URL): boolean {
  const host = url.hostname.toLowerCase();
  const path = url.pathname;

  // Douban subjects only (never match /people/ profiles)
  if (/^(movie|book|music|www|m)\.douban\.com$/.test(host)) {
    return /^\/(?:(?:movie|book|music)\/)?subject\/\d+\b/i.test(path);
  }

  // Bangumi subjects
  if (
    host === 'bgm.tv' ||
    host === 'bangumi.tv' ||
    host === 'chii.in' ||
    host === 'www.bgm.tv' ||
    host === 'www.bangumi.tv'
  ) {
    return /^\/subject\/\d+\b/i.test(path);
  }

  // TMDB movie / tv
  if (host === 'themoviedb.org' || host === 'www.themoviedb.org') {
    return /^\/(?:movie|tv)\/\d+\b/i.test(path);
  }

  return false;
}

export function extractShelfUrl(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  const extracted = extractUrlFromText(trimmed) ?? trimmed;
  try {
    const parsed = new URL(
      /^https?:\/\//i.test(extracted) ? extracted : `https://${extracted}`,
    );
    if (detectShelfUrl(parsed)) {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

export async function searchShelfItems(
  query: string,
  opts?: {
    source?: 'all' | 'douban' | 'bangumi' | 'tmdb';
    kind?: 'all' | ShelfKind;
  },
): Promise<ShelfSearchResult[]> {
  const q = query.trim();
  if (!q) return [];

  const params = new URLSearchParams({
    action: 'search',
    q,
    source: opts?.source || 'all',
    kind: opts?.kind || 'all',
  });

  try {
    const res = await fetch(`/__bento/shelf?${params.toString()}`);
    if (!res.ok) return [];
    const json = (await res.json()) as {
      ok?: boolean;
      results?: ShelfSearchResult[];
    };
    if (json.ok && Array.isArray(json.results)) {
      return json.results;
    }
  } catch {
    // Offline or server unavailable
  }

  return [];
}

export async function resolveShelfUrl(rawUrl: string): Promise<ShelfItem | null> {
  const normalized = extractShelfUrl(rawUrl);
  if (!normalized) return null;

  try {
    const res = await fetch(
      `/__bento/shelf?url=${encodeURIComponent(normalized)}`,
    );
    if (!res.ok) return null;
    const json = (await res.json()) as {
      ok?: boolean;
      item?: ShelfItem;
    };
    if (json.ok && json.item) {
      return json.item;
    }
  } catch {
    // Offline or server unavailable
  }

  return null;
}
