import type { IncomingMessage, ServerResponse } from 'node:http';
import {
  decodeHtmlEntities,
  fetchBinaryWithProxy,
  fetchTextWithProxy,
  isPrivateHost,
  logUpstreamError,
  sendSafeMediaResponse,
} from '../proxyFetch.ts';

export type ShelfKind = 'movie' | 'tv' | 'anime' | 'book' | 'music';
export type ShelfSource = 'douban' | 'bangumi' | 'tmdb';

export interface ShelfSearchResult {
  id: string;
  title: string;
  kind: ShelfKind;
  cover: string;
  year?: string;
  subtitle?: string;
  url: string;
  source: ShelfSource;
}

export interface ParsedShelfSubject {
  source: ShelfSource;
  id: string;
  kindHint?: ShelfKind;
}

const DESKTOP_UA =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36';
const BANGUMI_UA = 'OpenBento/1.0 (https://github.com/openbento/openbento)';

const SEARCH_CACHE_TTL_MS = 60_000;
const SEARCH_CACHE_MAX = 100;
const searchCache = new Map<string, { ts: number; results: ShelfSearchResult[] }>();

function getCachedSearch(key: string): ShelfSearchResult[] | null {
  const entry = searchCache.get(key);
  if (!entry) return null;
  if (Date.now() - entry.ts > SEARCH_CACHE_TTL_MS) {
    searchCache.delete(key);
    return null;
  }
  return entry.results;
}

function setCachedSearch(key: string, results: ShelfSearchResult[]): void {
  if (searchCache.size >= SEARCH_CACHE_MAX) {
    const oldestKey = searchCache.keys().next().value;
    if (oldestKey !== undefined) searchCache.delete(oldestKey);
  }
  searchCache.set(key, { ts: Date.now(), results });
}

async function collectWithSoftDeadline(
  tasks: Array<Promise<ShelfSearchResult[]>>,
  softMs: number,
  hardMs: number,
): Promise<ShelfSearchResult[][]> {
  if (tasks.length === 0) return [];

  return new Promise((resolve) => {
    const results: Array<ShelfSearchResult[] | undefined> = new Array(tasks.length);
    let settledCount = 0;
    let done = false;
    let softPassed = false;
    let softTimer: ReturnType<typeof setTimeout> | undefined;
    let hardTimer: ReturnType<typeof setTimeout> | undefined;

    const finish = () => {
      if (done) return;
      done = true;
      if (softTimer) clearTimeout(softTimer);
      if (hardTimer) clearTimeout(hardTimer);
      resolve(
        results.filter((r): r is ShelfSearchResult[] => Array.isArray(r)),
      );
    };

    const hasAnyItems = () =>
      results.some((r) => Array.isArray(r) && r.length > 0);

    softTimer = setTimeout(() => {
      softPassed = true;
      if (hasAnyItems()) finish();
    }, softMs);

    hardTimer = setTimeout(finish, hardMs);

    tasks.forEach((task, idx) => {
      task
        .then((res) => {
          results[idx] = res;
        })
        .catch(() => {
          results[idx] = [];
        })
        .finally(() => {
          settledCount += 1;
          if (settledCount === tasks.length) {
            finish();
          } else if (softPassed && hasAnyItems()) {
            finish();
          }
        });
    });
  });
}

export function isAllowedShelfImageHost(hostname: string): boolean {
  const host = hostname.toLowerCase().trim();
  if (!host || isPrivateHost(host)) return false;
  return (
    host === 'doubanio.com' ||
    host.endsWith('.doubanio.com') ||
    host === 'douban.com' ||
    host.endsWith('.douban.com') ||
    host === 'bgm.tv' ||
    host.endsWith('.bgm.tv') ||
    host === 'chii.in' ||
    host.endsWith('.chii.in') ||
    host === 'image.tmdb.org'
  );
}

function isDoubanImageHost(hostname: string): boolean {
  const host = hostname.toLowerCase().trim();
  return (
    host === 'doubanio.com' ||
    host.endsWith('.doubanio.com') ||
    host === 'douban.com' ||
    host.endsWith('.douban.com')
  );
}

function isBangumiImageHost(hostname: string): boolean {
  const host = hostname.toLowerCase().trim();
  return (
    host === 'bgm.tv' ||
    host.endsWith('.bgm.tv') ||
    host === 'chii.in' ||
    host.endsWith('.chii.in')
  );
}

function proxyShelfImageUrl(raw?: string): string {
  if (!raw) return '';
  const normalized = raw.startsWith('//')
    ? `https:${raw}`
    : raw.replace(/^http:\/\//i, 'https://');
  if (!/^https?:\/\//i.test(normalized)) return '';
  try {
    const parsed = new URL(normalized);
    if (!isAllowedShelfImageHost(parsed.hostname)) return '';
    return `/__bento/shelf?img=${encodeURIComponent(normalized)}`;
  } catch {
    return '';
  }
}

export function parseShelfSubjectUrl(rawUrl: string): ParsedShelfSubject | null {
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;

  let parsed: URL;
  try {
    parsed = new URL(
      /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`,
    );
  } catch {
    return null;
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;

  const host = parsed.hostname.toLowerCase();
  const path = parsed.pathname;

  // Douban subjects (movie / book / music / www / m) — never match /people/
  const doubanHostMatch = host.match(/^(movie|book|music|www|m)\.douban\.com$/);
  if (doubanHostMatch) {
    const subMatch = path.match(/^\/(?:(movie|book|music)\/)?subject\/(\d+)\b/i);
    if (subMatch) {
      const hint = (subMatch[1] || doubanHostMatch[1]).toLowerCase();
      const kindHint: ShelfKind | undefined =
        hint === 'movie' || hint === 'book' || hint === 'music'
          ? (hint as ShelfKind)
          : undefined;
      return { source: 'douban', id: subMatch[2], kindHint };
    }
    return null;
  }

  // Bangumi subjects (bgm.tv / bangumi.tv / chii.in)
  if (
    host === 'bgm.tv' ||
    host === 'bangumi.tv' ||
    host === 'chii.in' ||
    host === 'www.bgm.tv' ||
    host === 'www.bangumi.tv'
  ) {
    const bgmMatch = path.match(/^\/subject\/(\d+)\b/i);
    if (bgmMatch) {
      return { source: 'bangumi', id: bgmMatch[1] };
    }
    return null;
  }

  // TMDB items (themoviedb.org/movie/<id> or /tv/<id>)
  if (host === 'themoviedb.org' || host === 'www.themoviedb.org') {
    const tmdbMatch = path.match(/^\/(movie|tv)\/(\d+)\b/i);
    if (tmdbMatch) {
      return {
        source: 'tmdb',
        id: tmdbMatch[2],
        kindHint: tmdbMatch[1].toLowerCase() === 'tv' ? 'tv' : 'movie',
      };
    }
    return null;
  }

  return null;
}

function decodeHtml(input: string): string {
  return decodeHtmlEntities(input)
    .replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(Number(code)))
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) =>
      String.fromCodePoint(parseInt(hex, 16)),
    );
}

function mapBangumiTypeToKind(bgmType: number, title = ''): ShelfKind {
  if (bgmType === 1) return 'book';
  if (bgmType === 2) return 'anime';
  if (bgmType === 3) return 'music';
  if (bgmType === 6) {
    return /电影|剧场|movie|film/i.test(title) ? 'movie' : 'tv';
  }
  return 'anime';
}

function mapKindToBangumiTypes(kind: string): number[] | undefined {
  if (kind === 'book') return [1];
  if (kind === 'anime') return [2];
  if (kind === 'music') return [3];
  if (kind === 'movie' || kind === 'tv') return [2, 6];
  return undefined;
}

function extractMetaTag(html: string, name: string): string {
  const re1 = new RegExp(
    `<meta[^>]+(?:property|name)=["']${name}["'][^>]+content=["']([^"']+)["']`,
    'i',
  );
  const re2 = new RegExp(
    `<meta[^>]+content=["']([^"']+)["'][^>]+(?:property|name)=["']${name}["']`,
    'i',
  );
  return decodeHtml(html.match(re1)?.[1] || html.match(re2)?.[1] || '').trim();
}

function normalizeYear(raw?: string | number | null): string | undefined {
  if (!raw) return undefined;
  const m = String(raw).match(/(\d{4})/);
  return m?.[1];
}

function extractUrlFromText(input: string): string | null {
  const match = input.match(/https?:\/\/[^\s"'<>()（）【】《》，。！？、]+/i);
  if (!match) return null;
  return match[0].replace(/[.,;!?】）》]+$/g, '');
}

async function searchBangumi(
  query: string,
  kind: string,
  timeoutMs = 2500,
): Promise<ShelfSearchResult[]> {
  const types = mapKindToBangumiTypes(kind);
  const startAt = Date.now();
  let tryLegacyFallback = false;

  // Try modern v0 POST search first
  try {
    const res = await fetch('https://api.bgm.tv/v0/search/subjects?limit=8', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'User-Agent': BANGUMI_UA,
        Accept: 'application/json',
      },
      body: JSON.stringify({
        keyword: query,
        ...(types ? { filter: { type: types } } : {}),
      }),
      signal: AbortSignal.timeout(timeoutMs),
    });

    if (res.ok) {
      const json = (await res.json()) as {
        data?: Array<{
          id: number;
          type: number;
          name?: string;
          name_cn?: string;
          date?: string;
          image?: string;
          images?: { large?: string; common?: string; medium?: string };
        }>;
      };
      if (Array.isArray(json.data) && json.data.length > 0) {
        return json.data.map((item) => {
          const title = (item.name_cn || item.name || '').trim();
          const rawImg =
            item.images?.large ||
            item.images?.common ||
            item.images?.medium ||
            item.image ||
            '';
          return {
            id: `bangumi-${item.id}`,
            title,
            kind: mapBangumiTypeToKind(item.type, title),
            cover: proxyShelfImageUrl(rawImg),
            year: normalizeYear(item.date),
            subtitle:
              item.name_cn && item.name && item.name_cn !== item.name
                ? item.name
                : undefined,
            url: `https://bgm.tv/subject/${item.id}`,
            source: 'bangumi' as const,
          };
        });
      }
      return [];
    }

    // Only try legacy fallback on fast non-OK HTTP responses (e.g. 404/405/422)
    tryLegacyFallback = true;
  } catch (err) {
    logUpstreamError('shelf:bangumi-v0', err);
    return [];
  }

  const remainingMs = timeoutMs - (Date.now() - startAt);
  if (!tryLegacyFallback || remainingMs < 400) return [];

  // Fallback to legacy GET search
  try {
    const legacyType =
      kind === 'book' ? 1 : kind === 'anime' ? 2 : kind === 'music' ? 3 : kind === 'tv' ? 6 : undefined;
    const typeQuery = legacyType ? `&type=${legacyType}` : '';
    const url = `https://api.bgm.tv/search/subject/${encodeURIComponent(query)}?responseGroup=medium&max_results=8${typeQuery}`;
    const res = await fetchTextWithProxy(
      url,
      { 'User-Agent': BANGUMI_UA, Accept: 'application/json' },
      remainingMs,
    );
    if (!res.ok) return [];
    const json = JSON.parse(res.text) as {
      list?: Array<{
        id: number;
        type: number;
        name?: string;
        name_cn?: string;
        air_date?: string;
        images?: { large?: string; common?: string; medium?: string };
      }>;
    };
    return (json.list || []).map((item) => {
      const title = (item.name_cn || item.name || '').trim();
      const rawImg =
        item.images?.large || item.images?.common || item.images?.medium || '';
      return {
        id: `bangumi-${item.id}`,
        title,
        kind: mapBangumiTypeToKind(item.type, title),
        cover: proxyShelfImageUrl(rawImg),
        year: normalizeYear(item.air_date),
        subtitle:
          item.name_cn && item.name && item.name_cn !== item.name
            ? item.name
            : undefined,
        url: `https://bgm.tv/subject/${item.id}`,
        source: 'bangumi' as const,
      };
    });
  } catch (err) {
    logUpstreamError('shelf:bangumi-legacy', err);
    return [];
  }
}

interface DoubanSuggestItem {
  id?: string;
  title?: string;
  sub_title?: string;
  author_name?: string;
  year?: string;
  img?: string;
  url?: string;
  type?: string;
  episode?: string;
}

async function searchDoubanKind(
  query: string,
  subdomain: 'movie' | 'book' | 'music',
): Promise<ShelfSearchResult[]> {
  try {
    const endpoint = `https://${subdomain}.douban.com/j/subject_suggest?q=${encodeURIComponent(query)}`;
    const res = await fetch(endpoint, {
      headers: {
        'User-Agent': DESKTOP_UA,
        Referer: `https://${subdomain}.douban.com/`,
        Accept: 'application/json',
      },
      signal: AbortSignal.timeout(5500),
    });
    if (!res.ok) return [];
    const list = (await res.json()) as DoubanSuggestItem[];
    if (!Array.isArray(list)) return [];

    return list.slice(0, 6).map((item) => {
      const id = String(item.id || '');
      let kind: ShelfKind = subdomain === 'book' ? 'book' : subdomain === 'music' ? 'music' : 'movie';
      if (subdomain === 'movie') {
        if (item.episode && Number(item.episode) > 1) {
          kind = 'tv';
        }
      }
      const rawUrl =
        item.url || `https://${subdomain}.douban.com/subject/${id}/`;
      return {
        id: `douban-${subdomain}-${id}`,
        title: (item.title || '').trim(),
        kind,
        cover: proxyShelfImageUrl(item.img),
        year: normalizeYear(item.year),
        subtitle: (item.author_name || item.sub_title || '').trim() || undefined,
        url: rawUrl,
        source: 'douban' as const,
      };
    });
  } catch (err) {
    logUpstreamError(`shelf:douban-${subdomain}`, err);
    return [];
  }
}

async function searchDouban(
  query: string,
  kind: string,
): Promise<ShelfSearchResult[]> {
  let domains: Array<'movie' | 'book' | 'music'>;
  if (kind === 'book') domains = ['book'];
  else if (kind === 'music') domains = ['music'];
  else if (kind === 'movie' || kind === 'tv' || kind === 'anime') domains = ['movie'];
  else domains = ['movie', 'book', 'music'];

  const settled = await Promise.allSettled(
    domains.map((d) => searchDoubanKind(query, d)),
  );
  const groups = settled
    .filter(
      (r): r is PromiseFulfilledResult<ShelfSearchResult[]> =>
        r.status === 'fulfilled',
    )
    .map((r) => r.value);

  const interleaved: ShelfSearchResult[] = [];
  let idx = 0;
  while (interleaved.length < 10) {
    let added = false;
    for (const g of groups) {
      if (g[idx]) {
        interleaved.push(g[idx]);
        added = true;
        if (interleaved.length >= 10) break;
      }
    }
    if (!added) break;
    idx += 1;
  }
  return interleaved;
}

async function searchTmdb(
  query: string,
  kind: string,
  allowHtmlFallback = false,
): Promise<ShelfSearchResult[]> {
  if (kind === 'book' || kind === 'music') return [];

  const accessToken = (process.env.TMDB_ACCESS_TOKEN || '').trim();
  const apiKey = (process.env.TMDB_API_KEY || '').trim();

  if (!accessToken && !apiKey && !allowHtmlFallback) {
    return [];
  }

  if (accessToken || apiKey) {
    try {
      const qs = new URLSearchParams({
        query,
        language: 'zh-CN',
        include_adult: 'false',
      });
      if (!accessToken && apiKey) {
        qs.set('api_key', apiKey);
      }
      const headers: Record<string, string> = { Accept: 'application/json' };
      if (accessToken) {
        headers.Authorization = `Bearer ${accessToken}`;
      }
      const res = await fetchTextWithProxy(
        `https://api.themoviedb.org/3/search/multi?${qs.toString()}`,
        headers,
        5500,
      );
      if (res.ok) {
        const json = JSON.parse(res.text) as {
          results?: Array<{
            id: number;
            media_type?: string;
            title?: string;
            name?: string;
            original_title?: string;
            original_name?: string;
            poster_path?: string | null;
            release_date?: string;
            first_air_date?: string;
          }>;
        };
        return (json.results || [])
          .filter((r) => r.media_type === 'movie' || r.media_type === 'tv')
          .slice(0, 8)
          .map((r) => {
            const mediaKind: ShelfKind = r.media_type === 'tv' ? 'tv' : 'movie';
            const title = (r.title || r.name || '').trim();
            const original = (r.original_title || r.original_name || '').trim();
            const posterUrl = r.poster_path
              ? `https://image.tmdb.org/t/p/w500${r.poster_path}`
              : '';
            return {
              id: `tmdb-${mediaKind}-${r.id}`,
              title,
              kind: mediaKind,
              cover: proxyShelfImageUrl(posterUrl),
              year: normalizeYear(r.release_date || r.first_air_date),
              subtitle: original && original !== title ? original : undefined,
              url: `https://www.themoviedb.org/${mediaKind}/${r.id}`,
              source: 'tmdb' as const,
            };
          });
      }
    } catch (err) {
      logUpstreamError('shelf:tmdb-api', err);
    }
  }

  // Lightweight HTML fallback when no TMDB key is configured
  try {
    const searchUrl = `https://www.themoviedb.org/search?query=${encodeURIComponent(query)}&language=zh-CN`;
    const res = await fetchTextWithProxy(
      searchUrl,
      {
        'User-Agent': DESKTOP_UA,
        'Accept-Language': 'zh-CN,zh;q=0.9,en;q=0.8',
      },
      5500,
    );
    if (!res.ok) return [];

    const results: ShelfSearchResult[] = [];
    const cardRe =
      /<a[^>]+href=["']\/(movie|tv)\/(\d+)[^"']*["'][^>]*>([\s\S]*?)<\/a>/gi;
    const seen = new Set<string>();
    for (const m of res.text.matchAll(cardRe)) {
      const mediaKind: ShelfKind = m[1].toLowerCase() === 'tv' ? 'tv' : 'movie';
      const id = m[2];
      const key = `${mediaKind}-${id}`;
      if (seen.has(key)) continue;

      const inner = m[3];
      const imgMatch = inner.match(
        /<img[^>]+(?:data-src|src)=["'](https:\/\/image\.tmdb\.org\/[^"']+|\/t\/p\/[^"']+)["'][^>]*>/i,
      );
      const altMatch = inner.match(/alt=["']([^"']+)["']/i);
      const titleText = decodeHtml(
        altMatch?.[1] || inner.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim(),
      );
      if (!titleText || !imgMatch) continue;
      seen.add(key);

      const rawPoster = imgMatch[1].startsWith('/t/p/')
        ? `https://image.tmdb.org${imgMatch[1]}`
        : imgMatch[1];

      results.push({
        id: `tmdb-${key}`,
        title: titleText,
        kind: mediaKind,
        cover: proxyShelfImageUrl(rawPoster),
        url: `https://www.themoviedb.org/${mediaKind}/${id}`,
        source: 'tmdb',
      });
      if (results.length >= 6) break;
    }
    return results;
  } catch {
    return [];
  }
}

async function resolveBangumiUrl(id: string): Promise<ShelfSearchResult | null> {
  try {
    const res = await fetchTextWithProxy(
      `https://api.bgm.tv/v0/subjects/${encodeURIComponent(id)}`,
      { 'User-Agent': BANGUMI_UA, Accept: 'application/json' },
      6000,
    );
    if (!res.ok) return null;
    const item = JSON.parse(res.text) as {
      id: number;
      type: number;
      name?: string;
      name_cn?: string;
      date?: string;
      images?: { large?: string; common?: string; medium?: string };
    };
    const title = (item.name_cn || item.name || '').trim();
    if (!title) return null;
    const rawImg =
      item.images?.large || item.images?.common || item.images?.medium || '';
    return {
      id: `bangumi-${item.id}`,
      title,
      kind: mapBangumiTypeToKind(item.type, title),
      cover: proxyShelfImageUrl(rawImg),
      year: normalizeYear(item.date),
      subtitle:
        item.name_cn && item.name && item.name_cn !== item.name
          ? item.name
          : undefined,
      url: `https://bgm.tv/subject/${item.id}`,
      source: 'bangumi',
    };
  } catch (err) {
    logUpstreamError('shelf:resolve-bangumi', err);
    return null;
  }
}

async function resolveDoubanUrl(
  id: string,
  kindHint?: ShelfKind,
): Promise<ShelfSearchResult | null> {
  const subdomain =
    kindHint === 'book' ? 'book' : kindHint === 'music' ? 'music' : 'movie';
  const canonicalUrl = `https://${subdomain}.douban.com/subject/${id}/`;

  try {
    const res = await fetch(canonicalUrl, {
      redirect: 'follow',
      headers: {
        'User-Agent': DESKTOP_UA,
        Accept: 'text/html,application/xhtml+xml',
        'Accept-Language': 'zh-CN,zh;q=0.9,en;q=0.8',
      },
      signal: AbortSignal.timeout(7000),
    });
    if (!res.ok) return null;
    const html = await res.text();

    let title = extractMetaTag(html, 'og:title');
    let rawCover = extractMetaTag(html, 'og:image');
    let year: string | undefined;
    let subtitle: string | undefined;
    let kind: ShelfKind = kindHint || 'movie';

    const ldMatch = html.match(
      /<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/i,
    );
    if (ldMatch?.[1]) {
      try {
        const ld = JSON.parse(ldMatch[1].trim()) as {
          '@type'?: string;
          name?: string;
          image?: string | string[];
          datePublished?: string;
          director?: Array<{ name?: string }> | { name?: string };
          author?: Array<{ name?: string }> | { name?: string };
        };
        if (ld.name && !title) title = ld.name;
        if (!rawCover) {
          rawCover = Array.isArray(ld.image) ? ld.image[0] || '' : ld.image || '';
        }
        year = normalizeYear(ld.datePublished);
        if (ld['@type'] === 'TVSeries') kind = 'tv';
        else if (ld['@type'] === 'Book') kind = 'book';
        else if (ld['@type'] === 'MusicAlbum' || ld['@type'] === 'MusicRecording')
          kind = 'music';

        const creator = ld.director || ld.author;
        if (Array.isArray(creator) && creator[0]?.name) {
          subtitle = creator[0].name;
        } else if (creator && !Array.isArray(creator) && creator.name) {
          subtitle = creator.name;
        }
      } catch {
        // Ignore invalid JSON-LD
      }
    }

    title = title
      .replace(/\s*\(\d{4}\)\s*$/, '')
      .replace(/\s*[-–|]\s*豆瓣.*$/, '')
      .trim();

    if (!year) {
      const yearMatch = html.match(/class=["']year["'][^>]*>\((\d{4})\)<\/span>/i);
      year = yearMatch?.[1];
    }

    if (!title) return null;

    return {
      id: `douban-${subdomain}-${id}`,
      title,
      kind,
      cover: proxyShelfImageUrl(rawCover),
      year,
      subtitle,
      url: canonicalUrl,
      source: 'douban',
    };
  } catch (err) {
    logUpstreamError('shelf:resolve-douban', err);
    return null;
  }
}

async function resolveTmdbUrl(
  id: string,
  kindHint: ShelfKind = 'movie',
): Promise<ShelfSearchResult | null> {
  const mediaType = kindHint === 'tv' ? 'tv' : 'movie';
  const canonicalUrl = `https://www.themoviedb.org/${mediaType}/${id}`;
  const accessToken = (process.env.TMDB_ACCESS_TOKEN || '').trim();
  const apiKey = (process.env.TMDB_API_KEY || '').trim();

  if (accessToken || apiKey) {
    try {
      const qs = new URLSearchParams({ language: 'zh-CN' });
      if (!accessToken && apiKey) qs.set('api_key', apiKey);
      const headers: Record<string, string> = { Accept: 'application/json' };
      if (accessToken) headers.Authorization = `Bearer ${accessToken}`;

      const res = await fetchTextWithProxy(
        `https://api.themoviedb.org/3/${mediaType}/${id}?${qs.toString()}`,
        headers,
        6000,
      );
      if (res.ok) {
        const json = JSON.parse(res.text) as {
          id: number;
          title?: string;
          name?: string;
          original_title?: string;
          original_name?: string;
          poster_path?: string | null;
          release_date?: string;
          first_air_date?: string;
        };
        const title = (json.title || json.name || '').trim();
        const original = (json.original_title || json.original_name || '').trim();
        const rawCover = json.poster_path
          ? `https://image.tmdb.org/t/p/w500${json.poster_path}`
          : '';
        if (title) {
          return {
            id: `tmdb-${mediaType}-${json.id}`,
            title,
            kind: mediaType,
            cover: proxyShelfImageUrl(rawCover),
            year: normalizeYear(json.release_date || json.first_air_date),
            subtitle: original && original !== title ? original : undefined,
            url: canonicalUrl,
            source: 'tmdb',
          };
        }
      }
    } catch (err) {
      logUpstreamError('shelf:resolve-tmdb-api', err);
    }
  }

  try {
    const res = await fetchTextWithProxy(
      `${canonicalUrl}?language=zh-CN`,
      {
        'User-Agent': DESKTOP_UA,
        'Accept-Language': 'zh-CN,zh;q=0.9,en;q=0.8',
      },
      6000,
    );
    if (!res.ok) return null;
    const html = res.text;
    const rawTitle = extractMetaTag(html, 'og:title');
    const rawCover = extractMetaTag(html, 'og:image');
    const yearMatch = rawTitle.match(/\((\d{4})\)/);
    const title = rawTitle
      .replace(/\s*\(\d{4}\)\s*.*$/, '')
      .replace(/\s*[-—|]\s*The Movie Database.*$/i, '')
      .trim();
    if (!title) return null;

    return {
      id: `tmdb-${mediaType}-${id}`,
      title,
      kind: mediaType,
      cover: proxyShelfImageUrl(rawCover),
      year: yearMatch?.[1],
      url: canonicalUrl,
      source: 'tmdb',
    };
  } catch (err) {
    logUpstreamError('shelf:resolve-tmdb-html', err);
    return null;
  }
}

function dedupeResults(groups: ShelfSearchResult[][]): ShelfSearchResult[] {
  const out: ShelfSearchResult[] = [];
  const seenIds = new Set<string>();
  const seenTitleYear = new Set<string>();

  let idx = 0;
  while (out.length < 18) {
    let added = false;
    for (const group of groups) {
      const item = group[idx];
      if (!item) continue;
      added = true;
      if (!item.title) continue;
      if (seenIds.has(item.id)) continue;
      const key = `${item.source}:${item.title.toLowerCase()}:${item.year || ''}`;
      if (seenTitleYear.has(key)) continue;
      seenIds.add(item.id);
      seenTitleYear.add(key);
      out.push(item);
      if (out.length >= 18) break;
    }
    if (!added) break;
    idx += 1;
  }
  return out;
}

export async function handleShelfRequest(
  req: IncomingMessage,
  res: ServerResponse,
) {
  const reqUrl = new URL(req.url || '', 'http://localhost');

  // 1. Image proxy mode
  const imgParam = reqUrl.searchParams.get('img');
  if (imgParam) {
    try {
      const target = new URL(imgParam);
      if (!isAllowedShelfImageHost(target.hostname)) {
        res.statusCode = 403;
        res.end('Forbidden host');
        return;
      }

      if (isDoubanImageHost(target.hostname)) {
        const imgRes = await fetch(imgParam, {
          headers: {
            'User-Agent': DESKTOP_UA,
            Referer: 'https://www.douban.com/',
            Accept: 'image/*',
          },
          signal: AbortSignal.timeout(8000),
        });
        const ab = await imgRes.arrayBuffer();
        sendSafeMediaResponse(res, {
          status: imgRes.status,
          contentType: imgRes.headers.get('content-type') || 'image/jpeg',
          body: Buffer.from(ab),
        });
        return;
      }

      if (isBangumiImageHost(target.hostname)) {
        try {
          const fetched = await fetchBinaryWithProxy(imgParam, 8000);
          sendSafeMediaResponse(res, fetched);
          return;
        } catch {
          const imgRes = await fetch(imgParam, {
            headers: {
              'User-Agent': DESKTOP_UA,
              Referer: 'https://bgm.tv/',
              Accept: 'image/*',
            },
            signal: AbortSignal.timeout(8000),
          });
          const ab = await imgRes.arrayBuffer();
          sendSafeMediaResponse(res, {
            status: imgRes.status,
            contentType: imgRes.headers.get('content-type') || 'image/jpeg',
            body: Buffer.from(ab),
          });
          return;
        }
      }

      // image.tmdb.org
      const fetched = await fetchBinaryWithProxy(imgParam, 8000);
      sendSafeMediaResponse(res, fetched);
    } catch {
      if (!res.headersSent) {
        res.statusCode = 502;
        res.end('Image proxy error');
      }
    }
    return;
  }

  res.setHeader('Content-Type', 'application/json');

  // 2. Search mode
  const action = reqUrl.searchParams.get('action') || '';
  if (action === 'search') {
    const q = (reqUrl.searchParams.get('q') || '').trim();
    const source = (reqUrl.searchParams.get('source') || 'all').toLowerCase();
    const kind = (reqUrl.searchParams.get('kind') || 'all').toLowerCase();

    if (!q) {
      res.statusCode = 200;
      res.end(JSON.stringify({ ok: true, results: [] }));
      return;
    }

    const cacheKey = `${source}:${kind}:${q.toLowerCase()}`;
    const cached = getCachedSearch(cacheKey);
    if (cached) {
      res.statusCode = 200;
      res.end(JSON.stringify({ ok: true, results: cached }));
      return;
    }

    const isAll = source === 'all';
    const tasks: Array<Promise<ShelfSearchResult[]>> = [];
    if (isAll || source === 'douban') {
      tasks.push(searchDouban(q, kind));
    }
    if (isAll || source === 'bangumi') {
      tasks.push(searchBangumi(q, kind, isAll ? 2500 : 4500));
    }
    if (isAll || source === 'tmdb') {
      tasks.push(searchTmdb(q, kind, !isAll));
    }

    const groups = isAll
      ? await collectWithSoftDeadline(tasks, 1000, 2600)
      : await collectWithSoftDeadline(tasks, 4500, 4500);

    const results = dedupeResults(groups);
    if (results.length > 0) {
      setCachedSearch(cacheKey, results);
    }

    res.statusCode = 200;
    res.end(JSON.stringify({ ok: true, results }));
    return;
  }

  // 3. URL resolution mode
  const rawInput = (reqUrl.searchParams.get('url') || '').trim();
  const extracted = extractUrlFromText(rawInput) ?? rawInput;
  if (!extracted) {
    res.statusCode = 200;
    res.end(JSON.stringify({ ok: false, error: 'Missing url' }));
    return;
  }

  const parsed = parseShelfSubjectUrl(extracted);
  if (!parsed) {
    res.statusCode = 200;
    res.end(JSON.stringify({ ok: false, error: 'Unsupported shelf subject URL' }));
    return;
  }

  let resolved: ShelfSearchResult | null = null;
  if (parsed.source === 'bangumi') {
    resolved = await resolveBangumiUrl(parsed.id);
  } else if (parsed.source === 'douban') {
    resolved = await resolveDoubanUrl(parsed.id, parsed.kindHint);
  } else if (parsed.source === 'tmdb') {
    resolved = await resolveTmdbUrl(parsed.id, parsed.kindHint);
  }

  if (!resolved) {
    res.statusCode = 200;
    res.end(JSON.stringify({ ok: false, error: 'Failed to resolve subject' }));
    return;
  }

  res.statusCode = 200;
  res.end(
    JSON.stringify({
      ok: true,
      item: {
        ...resolved,
        status: 'done',
      },
    }),
  );
}
