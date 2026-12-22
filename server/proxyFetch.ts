import { execSync } from 'node:child_process';
import http, { type ServerResponse } from 'node:http';
import https from 'node:https';
import tls from 'node:tls';

let cachedProxyUrl: string | null | undefined;

const DEFAULT_BINARY_UA =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36';

export function isPrivateHost(hostname: string): boolean {
  let host = hostname.toLowerCase().trim();
  if (host.startsWith('[') && host.endsWith(']')) {
    host = host.slice(1, -1);
  }
  if (
    host === 'localhost' ||
    host === '0.0.0.0' ||
    host === '::' ||
    host === '::1' ||
    host.endsWith('.local')
  ) {
    return true;
  }

  // IPv4-mapped IPv6 address (e.g. ::ffff:127.0.0.1)
  if (host.startsWith('::ffff:')) {
    const mapped = host.slice(7);
    if (mapped.includes('.')) {
      return isPrivateHost(mapped);
    }
    return true;
  }

  // IPv6 private / link-local ranges: fc00::/7, fe80::/10
  if (host.includes(':')) {
    if (
      host.startsWith('fc') ||
      host.startsWith('fd') ||
      host.startsWith('fe8') ||
      host.startsWith('fe9') ||
      host.startsWith('fea') ||
      host.startsWith('feb')
    ) {
      return true;
    }
    return false;
  }

  // IPv4 private / loopback / link-local ranges
  const ipv4 = host.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (ipv4) {
    const a = Number(ipv4[1]);
    const b = Number(ipv4[2]);
    if (a === 10 || a === 127 || a === 0) return true;
    if (a === 169 && b === 254) return true;
    if (a === 192 && b === 168) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
  }

  return false;
}

function inferBinaryContentType(rawUrl: string, headerType?: string): string {
  if (headerType && headerType !== 'application/octet-stream') {
    return headerType;
  }
  const lower = rawUrl.split('?')[0].toLowerCase();
  if (lower.endsWith('.mp4')) return 'video/mp4';
  if (lower.endsWith('.webm')) return 'video/webm';
  if (lower.endsWith('.mov')) return 'video/quicktime';
  if (lower.endsWith('.svg')) return 'image/svg+xml';
  if (lower.endsWith('.png')) return 'image/png';
  if (lower.endsWith('.jpg') || lower.endsWith('.jpeg')) return 'image/jpeg';
  if (lower.endsWith('.webp')) return 'image/webp';
  if (lower.endsWith('.gif')) return 'image/gif';
  if (lower.endsWith('.ico')) return 'image/x-icon';
  return headerType || 'image/png';
}

export function detectSystemProxy(): string | null {
  if (cachedProxyUrl !== undefined) return cachedProxyUrl;

  const envProxy =
    process.env.HTTPS_PROXY ||
    process.env.HTTP_PROXY ||
    process.env.https_proxy ||
    process.env.http_proxy;
  if (envProxy) {
    cachedProxyUrl = envProxy;
    return cachedProxyUrl;
  }

  if (process.platform === 'darwin') {
    try {
      const out = execSync('scutil --proxy', { encoding: 'utf-8', timeout: 2000 });
      const httpsEnabled = /HTTPSEnable\s*:\s*1/.test(out);
      const httpsHost = out.match(/HTTPSProxy\s*:\s*(\S+)/)?.[1];
      const httpsPort = out.match(/HTTPSPort\s*:\s*(\d+)/)?.[1];
      if (httpsEnabled && httpsHost && httpsPort) {
        cachedProxyUrl = `http://${httpsHost}:${httpsPort}`;
        return cachedProxyUrl;
      }
      const httpEnabled = /HTTPEnable\s*:\s*1/.test(out);
      const httpHost = out.match(/HTTPProxy\s*:\s*(\S+)/)?.[1];
      const httpPort = out.match(/HTTPPort\s*:\s*(\d+)/)?.[1];
      if (httpEnabled && httpHost && httpPort) {
        cachedProxyUrl = `http://${httpHost}:${httpPort}`;
        return cachedProxyUrl;
      }
    } catch {
      // Ignore scutil failures
    }
  }

  cachedProxyUrl = null;
  return null;
}

function fetchViaHttpProxy(
  targetUrl: string,
  proxyUrl: string,
  headers: Record<string, string>,
  timeoutMs: number,
  redirectsLeft = 3,
): Promise<{ status: number; text: string }> {
  return new Promise((resolve, reject) => {
    const target = new URL(targetUrl);
    const proxy = new URL(proxyUrl);

    const connectReq = http.request({
      host: proxy.hostname,
      port: Number(proxy.port) || 80,
      method: 'CONNECT',
      path: `${target.hostname}:${target.port || 443}`,
      timeout: timeoutMs,
    });

    connectReq.on('timeout', () => {
      connectReq.destroy(new Error('Proxy CONNECT timeout'));
    });

    connectReq.on('connect', (res, socket) => {
      if (res.statusCode !== 200) {
        socket.destroy();
        reject(new Error(`Proxy CONNECT failed: ${res.statusCode}`));
        return;
      }

      const tlsSocket = tls.connect({ socket, servername: target.hostname });
      const req = https.request(
        {
          hostname: target.hostname,
          path: target.pathname + target.search,
          method: 'GET',
          headers: {
            Host: target.hostname,
            'Accept-Encoding': 'identity',
            ...headers,
          },
          createConnection: () => tlsSocket,
          timeout: timeoutMs,
        },
        (resp) => {
          if (
            resp.statusCode &&
            resp.statusCode >= 300 &&
            resp.statusCode < 400 &&
            resp.headers.location &&
            redirectsLeft > 0
          ) {
            const nextUrl = new URL(resp.headers.location, targetUrl).toString();
            resp.resume();
            fetchViaHttpProxy(nextUrl, proxyUrl, headers, timeoutMs, redirectsLeft - 1)
              .then(resolve)
              .catch(reject);
            return;
          }

          const chunks: Buffer[] = [];
          resp.on('data', (chunk: Buffer) => chunks.push(chunk));
          resp.on('end', () => {
            resolve({
              status: resp.statusCode ?? 0,
              text: Buffer.concat(chunks).toString('utf-8'),
            });
          });
        },
      );

      req.on('timeout', () => req.destroy(new Error('Request timeout')));
      req.on('error', reject);
      req.end();
    });

    connectReq.on('error', reject);
    connectReq.end();
  });
}

export async function fetchTextWithProxy(
  targetUrl: string,
  headers: Record<string, string> = {},
  timeoutMs = 7000,
): Promise<{ ok: boolean; status: number; text: string }> {
  const proxyUrl = detectSystemProxy();
  if (proxyUrl && targetUrl.startsWith('https://')) {
    const res = await fetchViaHttpProxy(targetUrl, proxyUrl, headers, timeoutMs);
    return {
      ok: res.status >= 200 && res.status < 300,
      status: res.status,
      text: res.text,
    };
  }

  const res = await fetch(targetUrl, {
    headers,
    signal: AbortSignal.timeout(timeoutMs),
  });
  return { ok: res.ok, status: res.status, text: await res.text() };
}

export function fetchBinaryWithProxy(
  targetUrl: string,
  timeoutMs = 10000,
  maxBytes = 15 * 1024 * 1024,
  redirectsLeft = 3,
): Promise<{ status: number; contentType: string; body: Buffer }> {
  return new Promise((resolve, reject) => {
    let target: URL;
    try {
      target = new URL(targetUrl);
    } catch (err) {
      reject(err);
      return;
    }

    if (
      (target.protocol !== 'https:' && target.protocol !== 'http:') ||
      isPrivateHost(target.hostname)
    ) {
      reject(new Error('Forbidden target URL'));
      return;
    }

    const proxyUrl = detectSystemProxy();
    const headers = {
      'User-Agent': DEFAULT_BINARY_UA,
      Accept: 'image/avif,image/webp,image/apng,image/svg+xml,image/*,video/*,*/*;q=0.8',
    };

    if (proxyUrl && target.protocol === 'https:') {
      const proxy = new URL(proxyUrl);
      const connectReq = http.request({
        host: proxy.hostname,
        port: Number(proxy.port) || 80,
        method: 'CONNECT',
        path: `${target.hostname}:${target.port || 443}`,
        timeout: timeoutMs,
      });

      connectReq.on('timeout', () =>
        connectReq.destroy(new Error('CONNECT timeout')),
      );
      connectReq.on('error', reject);
      connectReq.on('connect', (res, socket) => {
        if (res.statusCode !== 200) {
          socket.destroy();
          reject(new Error(`CONNECT ${res.statusCode}`));
          return;
        }
        const tlsSocket = tls.connect({ socket, servername: target.hostname });
        const req = https.request(
          {
            hostname: target.hostname,
            path: target.pathname + target.search,
            method: 'GET',
            headers: {
              Host: target.hostname,
              ...headers,
            },
            createConnection: () => tlsSocket,
            timeout: timeoutMs,
          },
          (resp) => {
            if (
              resp.statusCode &&
              resp.statusCode >= 300 &&
              resp.statusCode < 400 &&
              resp.headers.location &&
              redirectsLeft > 0
            ) {
              const nextUrl = new URL(resp.headers.location, targetUrl).toString();
              resp.resume();
              fetchBinaryWithProxy(nextUrl, timeoutMs, maxBytes, redirectsLeft - 1)
                .then(resolve)
                .catch(reject);
              return;
            }
            const chunks: Buffer[] = [];
            let total = 0;
            let tooLarge = false;
            resp.on('data', (c: Buffer) => {
              if (tooLarge) return;
              total += c.length;
              if (total > maxBytes) {
                tooLarge = true;
                req.destroy(new Error('Response exceeds max size'));
                reject(new Error('Response exceeds max size'));
                return;
              }
              chunks.push(c);
            });
            resp.on('end', () => {
              if (tooLarge) return;
              resolve({
                status: resp.statusCode ?? 0,
                contentType: inferBinaryContentType(
                  targetUrl,
                  String(resp.headers['content-type'] || ''),
                ),
                body: Buffer.concat(chunks),
              });
            });
          },
        );
        req.on('timeout', () => req.destroy(new Error('Binary request timeout')));
        req.on('error', reject);
        req.end();
      });
      connectReq.end();
      return;
    }

    fetch(targetUrl, {
      headers,
      redirect: 'manual',
      signal: AbortSignal.timeout(timeoutMs),
    })
      .then(async (r) => {
        if (r.status >= 300 && r.status < 400) {
          const loc = r.headers.get('location');
          if (loc && redirectsLeft > 0) {
            const nextUrl = new URL(loc, targetUrl).toString();
            const redirected = await fetchBinaryWithProxy(
              nextUrl,
              timeoutMs,
              maxBytes,
              redirectsLeft - 1,
            );
            resolve(redirected);
            return;
          }
        }
        const reader = r.body?.getReader();
        if (!reader) {
          resolve({
            status: r.status,
            contentType: inferBinaryContentType(
              targetUrl,
              r.headers.get('content-type') || '',
            ),
            body: Buffer.alloc(0),
          });
          return;
        }
        const chunks: Buffer[] = [];
        let total = 0;
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          if (!value) continue;
          total += value.byteLength;
          if (total > maxBytes) {
            await reader.cancel();
            reject(new Error('Response exceeds max size'));
            return;
          }
          chunks.push(Buffer.from(value));
        }
        resolve({
          status: r.status,
          contentType: inferBinaryContentType(
            targetUrl,
            r.headers.get('content-type') || '',
          ),
          body: Buffer.concat(chunks),
        });
      })
      .catch(reject);
  });
}

export function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>');
}

const ALLOWED_IMAGE_MIME = new Set([
  'image/png',
  'image/jpeg',
  'image/jpg',
  'image/webp',
  'image/gif',
  'image/avif',
  'image/x-icon',
  'image/vnd.microsoft.icon',
  'image/bmp',
  'image/svg+xml',
]);

const ALLOWED_VIDEO_MIME = new Set([
  'video/mp4',
  'video/webm',
  'video/quicktime',
  'video/ogg',
]);

export function isAllowedMediaContentType(
  contentType: string,
  allowVideo = false,
): { ok: boolean; mime: string } {
  const mime = (contentType || '').split(';')[0].trim().toLowerCase();
  if (ALLOWED_IMAGE_MIME.has(mime)) return { ok: true, mime };
  if (allowVideo && ALLOWED_VIDEO_MIME.has(mime)) return { ok: true, mime };
  return { ok: false, mime };
}

export function sendSafeMediaResponse(
  res: ServerResponse,
  fetched: { status: number; contentType: string; body: Buffer },
  options?: { allowVideo?: boolean; maxAge?: number },
): void {
  if (fetched.status < 200 || fetched.status >= 300) {
    res.statusCode = fetched.status || 502;
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.end('Media fetch failed');
    return;
  }

  const check = isAllowedMediaContentType(fetched.contentType, options?.allowVideo ?? false);
  if (!check.ok) {
    res.statusCode = 415;
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.end('Unsupported media type');
    return;
  }

  res.statusCode = 200;
  res.setHeader('Content-Type', check.mime);
  res.setHeader('X-Content-Type-Options', 'nosniff');
  if (check.mime === 'image/svg+xml') {
    res.setHeader('Content-Security-Policy', 'sandbox');
  }
  res.setHeader('Cache-Control', `public, max-age=${options?.maxAge ?? 86400}`);
  res.end(fetched.body);
}

export async function fetchAllowedImage(
  rawUrl: string,
  options: {
    isAllowedHost: (hostname: string) => boolean;
    referer?: string;
    userAgent?: string;
    timeoutMs?: number;
    maxBytes?: number;
    redirectsLeft?: number;
  },
): Promise<{ status: number; contentType: string; body: Buffer }> {
  const {
    isAllowedHost,
    referer,
    userAgent = DEFAULT_BINARY_UA,
    timeoutMs = 8000,
    maxBytes = 10 * 1024 * 1024,
    redirectsLeft = 2,
  } = options;

  const target = new URL(rawUrl);
  if (
    (target.protocol !== 'https:' && target.protocol !== 'http:') ||
    isPrivateHost(target.hostname) ||
    !isAllowedHost(target.hostname)
  ) {
    const err = new Error('Forbidden host');
    (err as Error & { statusCode?: number }).statusCode = 403;
    throw err;
  }

  const headers: Record<string, string> = {
    'User-Agent': userAgent,
    Accept: 'image/*',
  };
  if (referer) headers.Referer = referer;

  const res = await fetch(target.toString(), {
    headers,
    redirect: 'manual',
    signal: AbortSignal.timeout(timeoutMs),
  });

  if (res.status >= 300 && res.status < 400) {
    const location = res.headers.get('location');
    if (location && redirectsLeft > 0) {
      const nextUrl = new URL(location, target).toString();
      return fetchAllowedImage(nextUrl, {
        ...options,
        redirectsLeft: redirectsLeft - 1,
      });
    }
    throw new Error('Blocked redirect');
  }

  const reader = res.body?.getReader();
  if (!reader) {
    return {
      status: res.status,
      contentType: inferBinaryContentType(
        target.toString(),
        res.headers.get('content-type') || '',
      ),
      body: Buffer.alloc(0),
    };
  }

  const chunks: Buffer[] = [];
  let total = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if (!value) continue;
    total += value.byteLength;
    if (total > maxBytes) {
      await reader.cancel();
      throw new Error('Image exceeds max size');
    }
    chunks.push(Buffer.from(value));
  }

  return {
    status: res.status,
    contentType: inferBinaryContentType(
      target.toString(),
      res.headers.get('content-type') || '',
    ),
    body: Buffer.concat(chunks),
  };
}

export function logUpstreamError(scope: string, err: unknown): void {
  if (process.env.NODE_ENV === 'test') return;
  const message = err instanceof Error ? err.message : String(err);
  console.warn(`[bento:${scope}] ${message}`);
}
