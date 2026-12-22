import type { IncomingMessage, ServerResponse } from 'node:http';
import { decodeHtmlEntities, fetchTextWithProxy } from '../proxyFetch.ts';

interface SnapchatWidgetData {
  url: string;
  username: string;
  displayName: string;
  bio?: string;
  avatar?: string;
  snapcode?: string;
  subscribers?: number;
}

const DESKTOP_UA =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36';

function extractUsername(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed) return null;

  if (trimmed.startsWith('@')) {
    const u = trimmed.slice(1).split(/[/?#\s]/)[0];
    return /^[A-Za-z0-9._-]{1,40}$/.test(u) ? u : null;
  }

  try {
    const parsed = new URL(
      /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`,
    );
    const host = parsed.hostname.replace(/^www\./i, '').toLowerCase();
    if (host === 'snapchat.com') {
      const segs = parsed.pathname.split('/').filter(Boolean);
      if (segs[0]?.toLowerCase() === 'add' && segs[1]) return segs[1];
      if (segs[0]?.toLowerCase() === 'u' && segs[1]) return segs[1];
      if (segs[0]?.startsWith('@')) return segs[0].slice(1);
      if (segs[0]) return segs[0];
    }
  } catch {
    // Plain username fallback
  }

  return /^[A-Za-z0-9._-]{1,40}$/.test(trimmed) ? trimmed : null;
}

export async function handleSnapchatRequest(
  req: IncomingMessage,
  res: ServerResponse,
) {
  res.setHeader('Content-Type', 'application/json');
  const reqUrl = new URL(req.url || '', 'http://localhost');
  const rawInput = (reqUrl.searchParams.get('url') || '').trim();
  const username = extractUsername(rawInput);

  if (!username) {
    res.statusCode = 200;
    res.end(JSON.stringify({ ok: false, error: 'Invalid Snapchat username or URL' }));
    return;
  }

  const canonicalUrl = `https://www.snapchat.com/add/${encodeURIComponent(username)}`;
  const candidates = [
    `https://www.snapchat.com/@${encodeURIComponent(username)}`,
    canonicalUrl,
  ];

  for (const targetUrl of candidates) {
    try {
      const pageRes = await fetchTextWithProxy(
        targetUrl,
        {
          'User-Agent': DESKTOP_UA,
          'Accept-Language': 'en-US,en;q=0.9',
        },
        6000,
      );
      if (!pageRes.ok || !pageRes.text) continue;

      const html = pageRes.text;
      const nextMatch = html.match(
        /<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/,
      );
      if (nextMatch) {
        const json = JSON.parse(nextMatch[1]) as {
          props?: {
            pageProps?: {
              userProfile?: {
                publicProfileInfo?: {
                  username?: string;
                  title?: string;
                  bio?: string;
                  subscriberCount?: string | number;
                  snapcodeImageUrl?: string;
                  profilePictureUrl?: string;
                };
                userInfo?: {
                  username?: string;
                  displayName?: string;
                  snapcodeImageUrl?: string;
                  bitmoji3d?: { avatarImage?: { url?: string } };
                };
              };
            };
          };
        };
        const pub = json.props?.pageProps?.userProfile?.publicProfileInfo;
        const usr = json.props?.pageProps?.userProfile?.userInfo;
        const info = pub ?? usr;
        if (info) {
          const subsNum =
            pub?.subscriberCount !== undefined
              ? Number(pub.subscriberCount)
              : undefined;
          const data: SnapchatWidgetData = {
            url: canonicalUrl,
            username: info.username || username,
            displayName:
              (pub?.title || usr?.displayName || username).trim(),
            bio: pub?.bio?.trim() || undefined,
            avatar:
              pub?.profilePictureUrl ||
              usr?.bitmoji3d?.avatarImage?.url ||
              undefined,
            snapcode: info.snapcodeImageUrl || undefined,
            subscribers:
              typeof subsNum === 'number' && Number.isFinite(subsNum) && subsNum > 0
                ? subsNum
                : undefined,
          };
          res.statusCode = 200;
          res.end(JSON.stringify({ ok: true, data }));
          return;
        }
      }

      const ogTitle = html.match(/property="og:title"\s+content="([^"]+)"/i)?.[1];
      if (ogTitle) {
        const cleanTitle = decodeHtmlEntities(ogTitle)
          .replace(/\s*\(@[^)]+\)\s*|\s*on Snapchat.*$/gi, '')
          .trim();
        const ogDesc = html.match(
          /property="og:description"\s+content="([^"]+)"/i,
        )?.[1];
        const ogImg = html.match(/property="og:image"\s+content="([^"]+)"/i)?.[1];

        const data: SnapchatWidgetData = {
          url: canonicalUrl,
          username,
          displayName: cleanTitle || username,
          bio: ogDesc ? decodeHtmlEntities(ogDesc).trim() : undefined,
          avatar: ogImg ? decodeHtmlEntities(ogImg) : undefined,
        };
        res.statusCode = 200;
        res.end(JSON.stringify({ ok: true, data }));
        return;
      }
    } catch {
      // Try next URL candidate
    }
  }

  // Graceful fallback when Snapchat returns 404/anti-bot for automated fetches
  res.statusCode = 200;
  res.end(
    JSON.stringify({
      ok: true,
      data: {
        url: canonicalUrl,
        username,
        displayName: username,
      } satisfies SnapchatWidgetData,
    }),
  );
}
