import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import zlib from 'node:zlib';
import { createSaveHandler } from './handlers/save.ts';
import { createUploadHandler, createUploadsStaticHandler } from './handlers/upload.ts';
import { createRateLimiter } from './rateLimit.ts';
import { BENTO_API_ROUTES } from './routes.ts';
import {
  buildRobotsTxt,
  buildSitemapXml,
  injectSeoIntoHtml,
  renderNotFoundHtml,
  resolveSiteUrlFromRequest,
  type SeoPageConfig,
} from './seo.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const distDir = path.resolve(rootDir, 'dist');
const dataFilePath = path.resolve(rootDir, 'src/data/page.data.json');
const uploadsDir = path.resolve(rootDir, 'public/uploads');

const STATIC_MIME: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.mp3': 'audio/mpeg',
  '.m4a': 'audio/mp4',
};

const COMPRESSIBLE_EXTS = new Set([
  '.html',
  '.js',
  '.mjs',
  '.css',
  '.json',
  '.svg',
  '.xml',
  '.txt',
]);

function sendCompressed(
  req: http.IncomingMessage,
  res: http.ServerResponse,
  body: string | Buffer,
  contentType: string,
): void {
  const buf = typeof body === 'string' ? Buffer.from(body, 'utf8') : body;
  res.setHeader('Content-Type', contentType);
  res.setHeader('Vary', 'Accept-Encoding');
  const acceptEncoding = String(req.headers['accept-encoding'] || '');
  if (acceptEncoding.includes('gzip') && buf.byteLength >= 1024) {
    const gzipped = zlib.gzipSync(buf);
    res.setHeader('Content-Encoding', 'gzip');
    res.setHeader('Content-Length', String(gzipped.byteLength));
    res.end(gzipped);
    return;
  }
  res.setHeader('Content-Length', String(buf.byteLength));
  res.end(buf);
}

function applySecurityHeaders(res: http.ServerResponse): void {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
}

function getClientIp(req: http.IncomingMessage): string {
  const trustProxy =
    process.env.TRUST_PROXY === '1' || process.env.TRUST_PROXY === 'true';
  if (trustProxy) {
    const realIp = String(req.headers['x-real-ip'] || '').trim();
    if (realIp) return realIp;
    const forwardedParts = String(req.headers['x-forwarded-for'] || '')
      .split(',')
      .map((part) => part.trim())
      .filter(Boolean);
    if (forwardedParts.length > 0) {
      // Rightmost entry is appended by the trusted reverse proxy
      return forwardedParts[forwardedParts.length - 1];
    }
  }
  return req.socket.remoteAddress || 'unknown';
}

function isAuthorizedAdmin(req: http.IncomingMessage): boolean {
  const expected = process.env.BENTO_ADMIN_TOKEN?.trim();
  if (!expected) return false;
  const auth = String(req.headers.authorization || '');
  if (!auth.startsWith('Bearer ')) return false;
  const provided = auth.slice(7).trim();
  const a = Buffer.from(provided);
  const b = Buffer.from(expected);
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

const rateLimitMax = Number.parseInt(process.env.BENTO_RATE_LIMIT_MAX || '60', 10);
const apiRateLimiter = createRateLimiter({
  windowMs: 60_000,
  max: Number.isFinite(rateLimitMax) && rateLimitMax > 0 ? rateLimitMax : 60,
});
const imageProxyRateLimiter = createRateLimiter({
  windowMs: 60_000,
  max: 600,
});

const uploadsStatic = createUploadsStaticHandler(uploadsDir);
const uploadHandler = createUploadHandler(uploadsDir);
const saveHandler = createSaveHandler(dataFilePath);
const routeMap = new Map(BENTO_API_ROUTES);

const server = http.createServer((req, res) => {
  const startedAt = Date.now();
  let loggedPathname = '/';

  applySecurityHeaders(res);

  res.on('finish', () => {
    if (res.statusCode >= 400 || loggedPathname.startsWith('/__bento/')) {
      const level = res.statusCode >= 500 ? 'error' : res.statusCode >= 400 ? 'warn' : 'info';
      const entry = {
        ts: new Date().toISOString(),
        level,
        method: req.method || 'GET',
        path: loggedPathname,
        status: res.statusCode,
        ms: Date.now() - startedAt,
      };
      console.log(JSON.stringify(entry));
    }
  });

  try {
    const reqUrl = new URL(req.url || '/', 'http://localhost');
    const pathname = reqUrl.pathname;
    loggedPathname = pathname;

    if (pathname.startsWith('/uploads/')) {
      const prevUrl = req.url;
      req.url = req.url?.slice('/uploads'.length) || '/';
      uploadsStatic(req, res, () => {
        req.url = prevUrl;
        res.statusCode = 404;
        res.end('Not found');
      });
      return;
    }

    if (pathname.startsWith('/__bento/')) {
      const isShelfImageProxy =
        pathname === '/__bento/shelf' &&
        req.method === 'GET' &&
        reqUrl.searchParams.has('img');
      const limiter = isShelfImageProxy ? imageProxyRateLimiter : apiRateLimiter;
      const rl = limiter.check(getClientIp(req));
      if (!rl.allowed) {
        res.statusCode = 429;
        res.setHeader('Retry-After', String(rl.retryAfterSec));
        res.setHeader('Content-Type', 'application/json');
        res.end(JSON.stringify({ ok: false, error: 'Too many requests' }));
        return;
      }
    }

    if (pathname === '/__bento/upload' || pathname === '/__bento/save') {
      if (!isAuthorizedAdmin(req)) {
        res.statusCode = 403;
        res.setHeader('Content-Type', 'application/json');
        res.end(
          JSON.stringify({
            ok: false,
            error: process.env.BENTO_ADMIN_TOKEN
              ? 'Unauthorized'
              : 'Write endpoints disabled in production without BENTO_ADMIN_TOKEN',
          }),
        );
        return;
      }
      if (pathname === '/__bento/upload') {
        req.setTimeout(150_000);
        res.setTimeout(150_000);
        uploadHandler(req, res);
      } else {
        saveHandler(req, res);
      }
      return;
    }

    const apiHandler = routeMap.get(pathname);
    if (apiHandler) {
      Promise.resolve(apiHandler(req, res)).catch((err) => {
        console.warn(
          JSON.stringify({
            ts: new Date().toISOString(),
            level: 'error',
            scope: pathname,
            error: err instanceof Error ? err.message : String(err),
          }),
        );
        if (!res.headersSent) {
          res.statusCode = 500;
          res.setHeader('Content-Type', 'application/json');
        }
        res.end(JSON.stringify({ ok: false, error: 'Internal server error' }));
      });
      return;
    }

    if (pathname === '/robots.txt') {
      const siteUrl = resolveSiteUrlFromRequest(req);
      res.statusCode = 200;
      res.setHeader('Cache-Control', 'public, max-age=3600');
      sendCompressed(req, res, buildRobotsTxt(siteUrl), 'text/plain; charset=utf-8');
      return;
    }

    if (pathname === '/sitemap.xml') {
      const siteUrl = resolveSiteUrlFromRequest(req);
      let lastmod: string | undefined;
      try {
        lastmod = fs.statSync(dataFilePath).mtime.toISOString().slice(0, 10);
      } catch {
        lastmod = undefined;
      }
      res.statusCode = 200;
      res.setHeader('Cache-Control', 'public, max-age=3600');
      sendCompressed(req, res, buildSitemapXml(siteUrl, lastmod), 'application/xml; charset=utf-8');
      return;
    }

    if (pathname === '/' || pathname === '/index.html') {
      const indexPath = path.join(distDir, 'index.html');
      if (!fs.existsSync(indexPath)) {
        res.statusCode = 404;
        res.end('dist/index.html not found. Run npm run build first.');
        return;
      }
      const rawHtml = fs.readFileSync(indexPath, 'utf8');
      let pageData: SeoPageConfig = {};
      try {
        pageData = JSON.parse(fs.readFileSync(dataFilePath, 'utf8')) as SeoPageConfig;
      } catch {
        pageData = {};
      }
      const html = injectSeoIntoHtml(rawHtml, pageData, resolveSiteUrlFromRequest(req));
      res.statusCode = 200;
      res.setHeader('Cache-Control', 'no-cache');
      sendCompressed(req, res, html, 'text/html; charset=utf-8');
      return;
    }

    // Static files from dist/ with safe path resolution
    let decodedPathname: string;
    try {
      decodedPathname = decodeURIComponent(pathname);
    } catch {
      res.statusCode = 400;
      res.end('Bad request');
      return;
    }
    const safePath = path.normalize(decodedPathname).replace(/^(\.\.[/\\])+/, '');
    const filePath = path.join(distDir, safePath);
    if (filePath !== distDir && !filePath.startsWith(`${distDir}${path.sep}`)) {
      res.statusCode = 403;
      res.end('Forbidden');
      return;
    }
    if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
      res.statusCode = 404;
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.setHeader('Cache-Control', 'no-cache');
      res.end(renderNotFoundHtml());
      return;
    }

    const ext = path.extname(filePath).toLowerCase();
    const contentType = STATIC_MIME[ext] || 'application/octet-stream';
    res.statusCode = 200;
    if (pathname.startsWith('/assets/')) {
      res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    } else if (ext === '.html') {
      res.setHeader('Cache-Control', 'no-cache');
    }
    if (COMPRESSIBLE_EXTS.has(ext)) {
      sendCompressed(req, res, fs.readFileSync(filePath), contentType);
      return;
    }
    res.setHeader('Content-Type', contentType);
    fs.createReadStream(filePath).pipe(res);
  } catch (err) {
    console.error(
      JSON.stringify({
        ts: new Date().toISOString(),
        level: 'error',
        scope: 'request',
        path: loggedPathname,
        error: err instanceof Error ? err.message : String(err),
      }),
    );
    if (!res.headersSent) {
      res.statusCode = 500;
      res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    }
    res.end('Internal server error');
  }
});

// Slowloris / connection hygiene timeouts
server.headersTimeout = 15_000;
server.requestTimeout = 30_000;
server.keepAliveTimeout = 10_000;

const port = Number(process.env.PORT || 4173);
server.listen(port, () => {
  console.log(
    JSON.stringify({
      ts: new Date().toISOString(),
      level: 'info',
      event: 'startup',
      port,
      siteUrl: process.env.SITE_URL?.trim() ? 'configured' : 'unset (Host fallback)',
      adminWrite: process.env.BENTO_ADMIN_TOKEN?.trim() ? 'enabled' : 'disabled',
      rateLimitPerMin: Number.isFinite(rateLimitMax) && rateLimitMax > 0 ? rateLimitMax : 60,
    }),
  );
});

function shutdown(signal: string) {
  console.log(
    JSON.stringify({
      ts: new Date().toISOString(),
      level: 'info',
      event: 'shutdown',
      signal,
    }),
  );
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(1), 5_000).unref();
}

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
