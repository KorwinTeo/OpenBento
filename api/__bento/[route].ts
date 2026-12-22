import type { IncomingMessage, ServerResponse } from 'node:http';
import { isAnthropicBotUserAgent } from '../../server/claudeGuard.ts';
import { createRateLimiter } from '../../server/rateLimit.ts';
import { BENTO_API_ROUTES } from '../../server/routes.ts';

const routeMap = new Map(BENTO_API_ROUTES);
const rateLimitMax = Number.parseInt(process.env.BENTO_RATE_LIMIT_MAX || '60', 10);
const apiRateLimiter = createRateLimiter({
  windowMs: 60_000,
  max: Number.isFinite(rateLimitMax) && rateLimitMax > 0 ? rateLimitMax : 60,
});

function getClientIp(req: IncomingMessage): string {
  const forwarded = String(req.headers['x-forwarded-for'] || '')
    .split(',')[0]
    ?.trim();
  return forwarded || req.socket?.remoteAddress || 'unknown';
}

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('TDM-Reservation', '1');

  if (isAnthropicBotUserAgent(req.headers['user-agent'])) {
    res.statusCode = 403;
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.end('Access denied for Anthropic / Claude crawlers.');
    return;
  }

  const rl = apiRateLimiter.check(getClientIp(req));
  if (!rl.allowed) {
    res.statusCode = 429;
    res.setHeader('Retry-After', String(rl.retryAfterSec));
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify({ ok: false, error: 'Too many requests' }));
    return;
  }

  const reqUrl = new URL(req.url || '/', 'http://localhost');
  const routePath = reqUrl.pathname;

  if (routePath === '/__bento/save' || routePath === '/__bento/upload') {
    res.statusCode = 403;
    res.setHeader('Content-Type', 'application/json');
    res.end(
      JSON.stringify({
        ok: false,
        error: 'Write endpoints are disabled on read-only serverless deployments.',
      }),
    );
    return;
  }

  const matched = routeMap.get(routePath);
  if (!matched) {
    res.statusCode = 404;
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify({ ok: false, error: 'Not found' }));
    return;
  }

  try {
    await matched(req, res);
  } catch (err) {
    console.warn(
      JSON.stringify({
        ts: new Date().toISOString(),
        level: 'error',
        scope: routePath,
        error: err instanceof Error ? err.message : String(err),
      }),
    );
    if (!res.headersSent) {
      res.statusCode = 500;
      res.setHeader('Content-Type', 'application/json');
    }
    res.end(JSON.stringify({ ok: false, error: 'Internal server error' }));
  }
}
