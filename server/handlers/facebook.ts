import type { IncomingMessage, ServerResponse } from 'node:http';
import {
  decodeHtmlEntities,
  fetchBinaryWithProxy,
  fetchTextWithProxy,
  sendSafeMediaResponse,
} from '../proxyFetch.ts';

interface FacebookWidgetData {
  url: string;
  handle: string;
  name: string;
  bio?: string;
  avatar?: string;
  followers?: number;
}

const DESKTOP_UA =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36';

function isAllowedImageHost(hostname: string): boolean {
  const host = hostname.toLowerCase();
  return (
    host.endsWith('.fbcdn.net') ||
    host === 'fbcdn.net' ||
    host.endsWith('.fbsbx.com') ||
    host === 'fbsbx.com'
  );
}

function normalizeFacebookTarget(input: string): { canonicalUrl: string; handle: string } | null {
  const trimmed = input.trim();
  if (!trimmed) return null;

  try {
    const parsed = new URL(
      /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`,
    );
    const host = parsed.hostname.replace(/^(?:www\.|m\.)/i, '').toLowerCase();
    if (host === 'facebook.com' || host === 'fb.com' || host === 'fb.me') {
      if (parsed.pathname === '/profile.php' && parsed.searchParams.get('id')) {
        const id = parsed.searchParams.get('id')!;
        return {
          canonicalUrl: `https://www.facebook.com/profile.php?id=${encodeURIComponent(id)}`,
          handle: id,
        };
      }
      const seg = parsed.pathname.split('/').filter(Boolean)[0];
      if (!seg) return null;
      return {
        canonicalUrl: `https://www.facebook.com/${seg}`,
        handle: seg,
      };
    }
  } catch {
    // Plain handle fallback
  }

  const clean = trimmed.replace(/^@/, '');
  if (/^[A-Za-z0-9.]{3,50}$/.test(clean)) {
    return {
      canonicalUrl: `https://www.facebook.com/${clean}`,
      handle: clean,
    };
  }
  return null;
}

function decodeAllEntities(str: string): string {
  return decodeHtmlEntities(str)
    .replace(/&#xb7;/gi, '·')
    .replace(/&#183;/g, '·')
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) =>
      String.fromCodePoint(Number.parseInt(hex, 16)),
    )
    .replace(/&#(\d+);/g, (_, dec) =>
      String.fromCodePoint(Number.parseInt(dec, 10)),
    );
}

function parseOgDescription(
  rawDesc: string,
  pageName: string,
): { followers?: number; bio?: string } {
  const desc = decodeAllEntities(rawDesc).trim();
  let followers: number | undefined;

  const exactMatch = desc.match(/([\d,]+)\s*(?:followers|likes)/i);
  if (exactMatch) {
    const num = Number(exactMatch[1].replace(/,/g, ''));
    if (Number.isFinite(num) && num > 0) followers = num;
  } else {
    const compactMatch = desc.match(/([\d.]+)\s*([KkMm])\s*(?:followers|likes)/i);
    if (compactMatch) {
      const base = Number(compactMatch[1]);
      const mult = compactMatch[2].toLowerCase() === 'm' ? 1_000_000 : 1_000;
      if (Number.isFinite(base)) followers = Math.round(base * mult);
    }
  }

  // Strip leading "{Name}. {count} followers · {count} talking about this. "
  let bio = desc;
  const sentences = desc.split(/(?:\.\s+|\s*·\s*)/).map((s) => s.trim()).filter(Boolean);
  const filtered = sentences.filter((s) => {
    if (s.toLowerCase() === pageName.toLowerCase()) return false;
    if (/^\d[\d.,]*[KkMm]?\s*(followers|likes|talking about this)/i.test(s)) {
      return false;
    }
    if (/is on Facebook/i.test(s) || /Join Facebook to connect/i.test(s)) {
      return false;
    }
    return true;
  });
  bio = filtered.join('. ').trim();
  if (bio && !/[.!?。！？]$/.test(bio) && rawDesc.endsWith('.')) {
    bio = `${bio}.`;
  }

  return {
    followers,
    bio: bio || undefined,
  };
}

export async function handleFacebookRequest(
  req: IncomingMessage,
  res: ServerResponse,
) {
  const reqUrl = new URL(req.url || '', 'http://localhost');

  const imgUrl = (reqUrl.searchParams.get('img') || '').trim();
  if (imgUrl) {
    try {
      const parsed = new URL(imgUrl);
      if (parsed.protocol !== 'https:' || !isAllowedImageHost(parsed.hostname)) {
        res.statusCode = 403;
        res.end('Forbidden');
        return;
      }
      const img = await fetchBinaryWithProxy(parsed.toString());
      sendSafeMediaResponse(res, img, { maxAge: 3600 });
      return;
    } catch {
      res.statusCode = 502;
      res.end('Image proxy failed');
      return;
    }
  }

  res.setHeader('Content-Type', 'application/json');
  const rawInput = (reqUrl.searchParams.get('url') || '').trim();
  const target = normalizeFacebookTarget(rawInput);
  if (!target) {
    res.statusCode = 200;
    res.end(JSON.stringify({ ok: false, error: 'Invalid Facebook URL' }));
    return;
  }

  try {
    const pageRes = await fetchTextWithProxy(
      target.canonicalUrl,
      {
        'User-Agent': DESKTOP_UA,
        'Accept-Language': 'en-US,en;q=0.9',
        Accept: 'text/html',
      },
      8000,
    );
    if (!pageRes.ok) {
      res.statusCode = 200;
      res.end(JSON.stringify({ ok: false, error: 'Failed to load Facebook page' }));
      return;
    }

    const html = pageRes.text;
    const rawTitle =
      html.match(/property="og:title"\s+content="([^"]+)"/i)?.[1] ??
      html.match(/<title[^>]*>([^<]+)<\/title>/i)?.[1] ??
      '';
    const name = decodeAllEntities(rawTitle).replace(/\s*\|\s*Facebook.*$/i, '').trim();
    if (!name || name.toLowerCase() === 'facebook' || name.toLowerCase() === 'log in or sign up to view') {
      res.statusCode = 200;
      res.end(JSON.stringify({ ok: false, error: 'Profile unavailable' }));
      return;
    }

    const rawDesc =
      html.match(/property="og:description"\s+content="([^"]+)"/i)?.[1] ?? '';
    const rawImg =
      html.match(/property="og:image"\s+content="([^"]+)"/i)?.[1] ?? '';
    const avatar = rawImg
      ? `/__bento/facebook?img=${encodeURIComponent(decodeAllEntities(rawImg))}`
      : undefined;

    const { followers, bio } = parseOgDescription(rawDesc, name);

    const data: FacebookWidgetData = {
      url: target.canonicalUrl,
      handle: target.handle,
      name,
      bio,
      avatar,
      followers,
    };

    res.statusCode = 200;
    res.end(JSON.stringify({ ok: true, data }));
  } catch {
    res.statusCode = 200;
    res.end(JSON.stringify({ ok: false, error: 'Request failed' }));
  }
}
