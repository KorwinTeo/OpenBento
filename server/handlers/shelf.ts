import crypto from 'node:crypto';
import fs from 'node:fs';
import type { IncomingMessage, ServerResponse } from 'node:http';
import os from 'node:os';
import path from 'node:path';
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

interface CachedImage {
  status: number;
  contentType: string;
  body: Buffer;
}

const IMG_MEM_MAX = 200;
const IMG_MEM_MAX_BYTES = 32 * 1024 * 1024; // 32 MB
const IMG_MEM_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours
const IMG_DISK_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days
const IMG_DISK_MAX_FILES = 200;
const IMG_MAX_CACHE_BYTES = 2 * 1024 * 1024; // 2 MB
const IMG_CACHE_MAX_AGE_SEC = 604800; // 7 days
const IMG_DISK_DIR = path.join(os.tmpdir(), 'openbento-shelf-cache');
const MAX_CONCURRENT_IMAGE_FETCHES = 4;
const MAX_IMAGE_QUEUE = 64;

const imgMemCache = new Map<string, { ts: number; value: CachedImage }>();
let imgMemBytes = 0;
const inFlightImages = new Map<string, Promise<CachedImage>>();

export function createConcurrencyLimiter(maxConcurrent: number, maxQueue: number) {
  let active = 0;
  const queue: Array<() => void> = [];

  return function runWithLimit<T>(fn: () => Promise<T>): Promise<T> {
    return new Promise((resolve, reject) => {
      const start = () => {
        active += 1;
        fn()
          .then(resolve, reject)
          .finally(() => {
            active -= 1;
            const next = queue.shift();
            if (next) next();
          });
      };
      if (active < maxConcurrent) {
        start();
      } else if (queue.length >= maxQueue) {
        const err = new Error('Image proxy queue full') as Error & { statusCode?: number };
        err.statusCode = 503;
        reject(err);
      } else {
        queue.push(start);
      }
    });
  };
}

const runWithImageFetchLimit = createConcurrencyLimiter(
  MAX_CONCURRENT_IMAGE_FETCHES,
  MAX_IMAGE_QUEUE,
);

function getImageCacheKey(url: URL): string {
  // Normalize to origin + pathname so arbitrary query strings cannot bust cache or fill /tmp
  return crypto.createHash('sha256').update(`${url.origin}${url.pathname}`).digest('hex');
}

function getMemCachedImage(key: string): CachedImage | null {
  const entry = imgMemCache.get(key);
  if (!entry) return null;
  if (Date.now() - entry.ts > IMG_MEM_TTL_MS) {
    imgMemCache.delete(key);
    imgMemBytes = Math.max(0, imgMemBytes - entry.value.body.byteLength);
    return null;
  }
  // Refresh LRU order
  imgMemCache.delete(key);
  imgMemCache.set(key, entry);
  return entry.value;
}

function setMemCachedImage(key: string, value: CachedImage): void {
  const size = value.body.byteLength;
  if (size > IMG_MAX_CACHE_BYTES) return;
  const existing = imgMemCache.get(key);
  if (existing) {
    imgMemCache.delete(key);
    imgMemBytes = Math.max(0, imgMemBytes - existing.value.body.byteLength);
  }
  while (
    imgMemCache.size >= IMG_MEM_MAX ||
    imgMemBytes + size > IMG_MEM_MAX_BYTES
  ) {
    const oldestKey = imgMemCache.keys().next().value;
    if (oldestKey === undefined) break;
    const oldest = imgMemCache.get(oldestKey);
    imgMemCache.delete(oldestKey);
    if (oldest) {
      imgMemBytes = Math.max(0, imgMemBytes - oldest.value.body.byteLength);
    }
  }
  imgMemCache.set(key, { ts: Date.now(), value });
  imgMemBytes += size;
}

function pruneDiskCacheIfNeeded(): void {
  try {
    const entries = fs
      .readdirSync(IMG_DISK_DIR)
      .filter((name) => name.endsWith('.meta.json'))
      .map((name) => {
        const metaPath = path.join(IMG_DISK_DIR, name);
        let mtimeMs = 0;
        try {
          mtimeMs = fs.statSync(metaPath).mtimeMs;
        } catch {
          mtimeMs = 0;
        }
        return { key: name.slice(0, -'.meta.json'.length), metaPath, mtimeMs };
      });
    if (entries.length <= IMG_DISK_MAX_FILES) return;
    entries.sort((a, b) => a.mtimeMs - b.mtimeMs);
    const removeCount = entries.length - IMG_DISK_MAX_FILES;
    for (let i = 0; i < removeCount; i += 1) {
      const target = entries[i];
      try {
        fs.unlinkSync(target.metaPath);
      } catch {
        // ignore missing file
      }
      try {
        fs.unlinkSync(path.join(IMG_DISK_DIR, `${target.key}.bin`));
      } catch {
        // ignore missing file
      }
    }
  } catch {
    // ignore cleanup failures
  }
}

function getDiskCachedImage(key: string): CachedImage | null {
  try {
    const metaPath = path.join(IMG_DISK_DIR, `${key}.meta.json`);
    const binPath = path.join(IMG_DISK_DIR, `${key}.bin`);
    if (!fs.existsSync(metaPath) || !fs.existsSync(binPath)) return null;
    const meta = JSON.parse(fs.readFileSync(metaPath, 'utf8')) as {
      contentType?: string;
      ts?: number;
    };
    if (!meta.contentType || typeof meta.ts !== 'number') return null;
    if (Date.now() - meta.ts > IMG_DISK_TTL_MS) return null;
    const body = fs.readFileSync(binPath);
    return { status: 200, contentType: meta.contentType, body };
  } catch {
    return null;
  }
}

function setDiskCachedImage(key: string, value: CachedImage): void {
  if (value.body.byteLength > IMG_MAX_CACHE_BYTES) return;
  const metaPath = path.join(IMG_DISK_DIR, `${key}.meta.json`);
  const binPath = path.join(IMG_DISK_DIR, `${key}.bin`);
  const suffix = `${process.pid}.${Date.now()}.${Math.random().toString(36).slice(2, 6)}.tmp`;
  const tmpBin = `${binPath}.${suffix}`;
  const tmpMeta = `${metaPath}.${suffix}`;
  try {
    fs.mkdirSync(IMG_DISK_DIR, { recursive: true });
    fs.writeFileSync(tmpBin, value.body);
    fs.renameSync(tmpBin, binPath);
    fs.writeFileSync(
      tmpMeta,
      JSON.stringify({ contentType: value.contentType, ts: Date.now() }),
      'utf8',
    );
    fs.renameSync(tmpMeta, metaPath);
    pruneDiskCacheIfNeeded();
  } catch {
    for (const tmp of [tmpBin, tmpMeta]) {
      try {
        if (fs.existsSync(tmp)) fs.unlinkSync(tmp);
      } catch {
        // ignore cleanup error
      }
    }
  }
}

async function fetchShelfImageUpstream(
  imgParam: string,
  hostname: string,
): Promise<CachedImage> {
  if (isDoubanImageHost(hostname)) {
    return fetchAllowedImage(imgParam, {
      isAllowedHost: isAllowedShelfImageHost,
      userAgent: DESKTOP_UA,
      referer: 'https://www.douban.com/',
      timeoutMs: 8000,
    });
  }

  if (isBangumiImageHost(hostname)) {
    try {
      return await fetchBinaryWithProxy(imgParam, 8000, 10 * 1024 * 1024);
    } catch {
      return fetchAllowedImage(imgParam, {
        isAllowedHost: isAllowedShelfImageHost,
        userAgent: DESKTOP_UA,
        referer: 'https://bgm.tv/',
        timeoutMs: 8000,
      });
    }
  }

  // image.tmdb.org
  return fetchBinaryWithProxy(imgParam, 8000, 10 * 1024 * 1024);
}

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

      const cacheKey = getImageCacheKey(target);
      const memHit = getMemCachedImage(cacheKey);
      if (memHit) {
        sendSafeMediaResponse(res, memHit, { maxAge: IMG_CACHE_MAX_AGE_SEC });
        return;
      }

      const diskHit = getDiskCachedImage(cacheKey);
      if (diskHit) {
        setMemCachedImage(cacheKey, diskHit);
        sendSafeMediaResponse(res, diskHit, { maxAge: IMG_CACHE_MAX_AGE_SEC });
        return;
      }

      let pending = inFlightImages.get(cacheKey);
      if (!pending) {
        pending = runWithImageFetchLimit(() =>
          fetchShelfImageUpstream(imgParam, target.hostname),
        ).then((fetched) => {
          if (fetched.status >= 200 && fetched.status < 300) {
            setMemCachedImage(cacheKey, fetched);
            setDiskCachedImage(cacheKey, fetched);
          }
          return fetched;
        }).finally(() => {
          inFlightImages.delete(cacheKey);
        });
        inFlightImages.set(cacheKey, pending);
      }

      const fetched = await pending;
      sendSafeMediaResponse(res, fetched, { maxAge: IMG_CACHE_MAX_AGE_SEC });
    } catch (err) {
      if (!res.headersSent) {
        const statusCode = (err as { statusCode?: number })?.statusCode;
        if (statusCode === 403) {
          res.statusCode = 403;
          res.end('Forbidden host');
        } else if (statusCode === 503) {
          res.statusCode = 503;
          res.end('Image proxy busy');
        } else {
          res.statusCode = 502;
          res.end('Image proxy error');
        }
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
