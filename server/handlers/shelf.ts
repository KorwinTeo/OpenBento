import type { IncomingMessage, ServerResponse } from 'node:http';
import {
  fetchAllowedImage,
  fetchBinaryWithProxy,
  sendSafeMediaResponse,
} from '../proxyFetch.ts';
import {
  DESKTOP_UA,
  extractUrlFromText,
  isAllowedShelfImageHost,
  isBangumiImageHost,
  isDoubanImageHost,
  parseShelfSubjectUrl,
  resolveBangumiUrl,
  resolveDoubanUrl,
  resolveTmdbUrl,
  searchBangumi,
  searchDouban,
  searchTmdb,
  type ParsedShelfSubject,
  type ShelfKind,
  type ShelfSearchResult,
  type ShelfSource,
} from './shelfProviders.ts';

export {
  isAllowedShelfImageHost,
  parseShelfSubjectUrl,
  type ParsedShelfSubject,
  type ShelfKind,
  type ShelfSearchResult,
  type ShelfSource,
};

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

export async function collectWithSoftDeadline(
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

export function dedupeResults(groups: ShelfSearchResult[][]): ShelfSearchResult[] {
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
      if (
        (target.protocol !== 'https:' && target.protocol !== 'http:') ||
        !isAllowedShelfImageHost(target.hostname)
      ) {
        res.statusCode = 403;
        res.end('Forbidden host');
        return;
      }

      if (isDoubanImageHost(target.hostname)) {
        const fetched = await fetchAllowedImage(imgParam, {
          isAllowedHost: isAllowedShelfImageHost,
          userAgent: DESKTOP_UA,
          referer: 'https://www.douban.com/',
          timeoutMs: 8000,
        });
        sendSafeMediaResponse(res, fetched);
        return;
      }

      if (isBangumiImageHost(target.hostname)) {
        try {
          const fetched = await fetchBinaryWithProxy(imgParam, 8000, 10 * 1024 * 1024);
          sendSafeMediaResponse(res, fetched);
          return;
        } catch {
          const fetched = await fetchAllowedImage(imgParam, {
            isAllowedHost: isAllowedShelfImageHost,
            userAgent: DESKTOP_UA,
            referer: 'https://bgm.tv/',
            timeoutMs: 8000,
          });
          sendSafeMediaResponse(res, fetched);
          return;
        }
      }

      // image.tmdb.org
      const fetched = await fetchBinaryWithProxy(imgParam, 8000, 10 * 1024 * 1024);
      sendSafeMediaResponse(res, fetched);
    } catch (err) {
      if (!res.headersSent) {
        const statusCode = (err as { statusCode?: number })?.statusCode;
        res.statusCode = statusCode === 403 ? 403 : 502;
        res.end(statusCode === 403 ? 'Forbidden host' : 'Image proxy error');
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
