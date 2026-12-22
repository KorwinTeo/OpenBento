export interface RateLimitOptions {
  windowMs: number;
  max: number;
  maxBuckets?: number;
}

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSec: number;
}

interface Bucket {
  count: number;
  resetAt: number;
}

export function createRateLimiter(options: RateLimitOptions) {
  const windowMs = Math.max(1000, options.windowMs);
  const max = Math.max(1, options.max);
  const maxBuckets = Math.max(100, options.maxBuckets ?? 10_000);
  const buckets = new Map<string, Bucket>();

  function prune(now: number) {
    for (const [key, bucket] of buckets) {
      if (bucket.resetAt <= now) {
        buckets.delete(key);
      }
    }
    if (buckets.size >= maxBuckets) {
      // Drop oldest entries to bound memory under IP-spoof floods
      let toDrop = buckets.size - Math.floor(maxBuckets * 0.8);
      for (const key of buckets.keys()) {
        if (toDrop <= 0) break;
        buckets.delete(key);
        toDrop--;
      }
    }
  }

  return {
    check(key: string, now = Date.now()): RateLimitResult {
      const safeKey = key || 'unknown';
      const existing = buckets.get(safeKey);

      if (!existing || existing.resetAt <= now) {
        if (buckets.size >= maxBuckets) {
          prune(now);
        }
        buckets.set(safeKey, { count: 1, resetAt: now + windowMs });
        return {
          allowed: true,
          remaining: Math.max(0, max - 1),
          retryAfterSec: 0,
        };
      }

      if (existing.count >= max) {
        return {
          allowed: false,
          remaining: 0,
          retryAfterSec: Math.max(1, Math.ceil((existing.resetAt - now) / 1000)),
        };
      }

      existing.count += 1;
      return {
        allowed: true,
        remaining: Math.max(0, max - existing.count),
        retryAfterSec: 0,
      };
    },
  };
}
