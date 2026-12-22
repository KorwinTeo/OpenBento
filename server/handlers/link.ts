import type { IncomingMessage, ServerResponse } from 'node:http';
import {
  decodeHtmlEntities,
  fetchBinaryWithProxy,
  fetchTextWithProxy,
  isPrivateHost,
  logUpstreamError,
  sendSafeMediaResponse,
} from '../proxyFetch.ts';

type LinkKind = 'web' | 'app';

interface LinkWidgetData {
  title: string;
  domain: string;
  url: string;
  kind?: LinkKind;
  description?: string;
  iconUrl?: string;
  iconFit?: 'cover' | 'contain';
  thumbnail?: string;
  rating?: number;
  price?: string;
  category?: string;
}

const UA =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36';

function decodeAllEntities(input: string): string {
  return decodeHtmlEntities(input)
    .replace(/&nbsp;/gi, ' ')
    .replace(/&#x([0-9a-f]+);/gi, (_, hex: string) => {
      const code = Number.parseInt(hex, 16);
      return Number.isFinite(code) ? String.fromCodePoint(code) : _;
    })
    .replace(/&#(\d+);/g, (_, dec: string) => {
      const code = Number.parseInt(dec, 10);
      return Number.isFinite(code) ? String.fromCodePoint(code) : _;
    });
}

function proxyImageUrl(raw?: string): string | undefined {
  if (!raw || !/^https?:\/\//i.test(raw)) return undefined;
  try {
    const parsed = new URL(raw);
    if (isPrivateHost(parsed.hostname)) return undefined;
    return `/__bento/link?img=${encodeURIComponent(raw)}`;
  } catch {
    return undefined;
  }
}

function extractUrlFromText(input: string): string | null {
  const match = input.match(/https?:\/\/[^\s"'<>()（）【】《》，。！？、]+/i);
  if (!match) return null;
  return match[0].replace(/[.,;!?】）》]+$/g, '');
}

function parseAttr(tag: string, name: string): string | undefined {
  const re = new RegExp(
    `\\b${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s"'=<>` + '`' + `]+))`,
    'i',
  );
  const m = tag.match(re);
  const raw = m?.[1] ?? m?.[2] ?? m?.[3];
  return raw !== undefined ? decodeAllEntities(raw).trim() : undefined;
}

function parseMetaContent(html: string, key: string): string | undefined {
  const metaTags = html.match(/<meta\s+[^>]*>/gi) ?? [];
  const lowerKey = key.toLowerCase();
  for (const tag of metaTags) {
    const prop = (parseAttr(tag, 'property') || parseAttr(tag, 'name') || '').toLowerCase();
    if (prop === lowerKey) {
      const content = parseAttr(tag, 'content');
      if (content) return content;
    }
  }
  return undefined;
}

function resolveUrl(href: string, base: string): string | undefined {
  try {
    return new URL(href, base).toString();
  } catch {
    return undefined;
  }
}

function parseMaxSize(sizesAttr?: string): number {
  if (!sizesAttr) return 0;
  if (/any/i.test(sizesAttr)) return 0;
  let max = 0;
  const matches = sizesAttr.matchAll(/(\d+)\s*x\s*(\d+)/gi);
  for (const m of matches) {
    const w = Number.parseInt(m[1], 10);
    const h = Number.parseInt(m[2], 10);
    if (Number.isFinite(w) && Number.isFinite(h)) {
      max = Math.max(max, w, h);
    }
  }
  return max;
}

function truncate(text: string, maxLen = 160): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (clean.length <= maxLen) return clean;
  return `${clean.slice(0, maxLen).trimEnd()}…`;
}

async function resolveAppStore(parsed: URL): Promise<LinkWidgetData | null> {
  const idMatch = parsed.pathname.match(/\/id(\d+)/i);
  if (!idMatch?.[1]) return null;
  const appId = idMatch[1];
  const countryMatch = parsed.pathname.match(/^\/([a-z]{2})\//i);
  const country = countryMatch?.[1]?.toLowerCase() || 'us';

  interface ItunesResult {
    trackName?: string;
    artistName?: string;
    artworkUrl512?: string;
    artworkUrl100?: string;
    screenshotUrls?: string[];
    ipadScreenshotUrls?: string[];
    description?: string;
    averageUserRating?: number;
    formattedPrice?: string;
    primaryGenreName?: string;
    trackViewUrl?: string;
  }

  const tryLookup = async (withCountry: boolean): Promise<ItunesResult | null> => {
    const apiUrl = withCountry
      ? `https://itunes.apple.com/lookup?id=${encodeURIComponent(appId)}&country=${encodeURIComponent(country)}`
      : `https://itunes.apple.com/lookup?id=${encodeURIComponent(appId)}`;
    const r = await fetchTextWithProxy(
      apiUrl,
      { 'User-Agent': UA, Accept: 'application/json' },
      8000,
    );
    if (!r.ok || !r.text.trim().startsWith('{')) return null;
    const json = JSON.parse(r.text) as { resultCount?: number; results?: ItunesResult[] };
    return json.results?.[0] ?? null;
  };

  const app = (await tryLookup(true)) ?? (await tryLookup(false));
  if (!app?.trackName) return null;

  const rawIcon = app.artworkUrl512 || app.artworkUrl100;
  const rawCover = app.screenshotUrls?.[0] || app.ipadScreenshotUrls?.[0];

  return {
    url: app.trackViewUrl || parsed.toString(),
    title: app.trackName,
    domain: app.artistName || 'App Store',
    kind: 'app',
    description: app.description ? truncate(app.description, 160) : undefined,
    iconUrl: proxyImageUrl(rawIcon),
    iconFit: 'cover',
    thumbnail: proxyImageUrl(rawCover),
    rating:
      typeof app.averageUserRating === 'number' && app.averageUserRating > 0
        ? app.averageUserRating
        : undefined,
    price: app.formattedPrice || undefined,
    category: app.primaryGenreName || undefined,
  };
}

async function resolveGooglePlay(parsed: URL): Promise<LinkWidgetData | null> {
  const res = await fetchTextWithProxy(
    parsed.toString(),
    { 'User-Agent': UA, Accept: 'text/html,application/xhtml+xml' },
    8000,
  );
  if (!res.ok || !res.text) return null;
  const html = res.text;
  const rawTitle = parseMetaContent(html, 'og:title');
  const title = rawTitle
    ? rawTitle.replace(/\s*[-–|]\s*Apps on Google Play$/i, '').trim()
    : parsed.searchParams.get('id') || 'Google Play';
  const description = parseMetaContent(html, 'og:description');
  let ogImage = parseMetaContent(html, 'og:image');
  if (ogImage) {
    ogImage = ogImage.replace(/=[ws]\d+[^/&?]*$/i, '=w512');
    if (!/=[ws]\d+/i.test(ogImage) && ogImage.includes('googleusercontent.com')) {
      ogImage = `${ogImage}=w512`;
    }
  }

  return {
    url: parsed.toString(),
    title,
    domain: 'play.google.com',
    kind: 'app',
    description: description ? truncate(description, 160) : undefined,
    iconUrl: proxyImageUrl(ogImage),
    iconFit: 'cover',
  };
}

async function resolveWebpage(parsed: URL): Promise<LinkWidgetData> {
  const domain = parsed.hostname.replace(/^www\./i, '');
  const fallbackIcon = proxyImageUrl(
    `https://www.google.com/s2/favicons?domain=${encodeURIComponent(domain)}&sz=128`,
  );

  try {
    const res = await fetchTextWithProxy(
      parsed.toString(),
      { 'User-Agent': UA, Accept: 'text/html,application/xhtml+xml' },
      8000,
    );
    if (!res.ok || !res.text) {
      return {
        url: parsed.toString(),
        title: domain,
        domain,
        kind: 'web',
        iconUrl: fallbackIcon,
        iconFit: 'contain',
      };
    }

    const html = res.text;
    const headMatch = html.match(/<head[^>]*>([\s\S]*?)<\/head>/i);
    const head = headMatch?.[1] ?? html.slice(0, 24000);

    const titleTag = head.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1];
    const title =
      parseMetaContent(head, 'og:title') ||
      parseMetaContent(head, 'twitter:title') ||
      (titleTag ? decodeAllEntities(titleTag.replace(/<[^>]+>/g, '')).trim() : '') ||
      domain;

    const description =
      parseMetaContent(head, 'og:description') ||
      parseMetaContent(head, 'twitter:description') ||
      parseMetaContent(head, 'description');

    const rawThumb =
      parseMetaContent(head, 'og:image') ||
      parseMetaContent(head, 'twitter:image') ||
      parseMetaContent(head, 'twitter:image:src');
    const resolvedThumb = rawThumb ? resolveUrl(rawThumb, parsed.toString()) : undefined;

    // Score <link> icon candidates
    let bestIcon: { url: string; score: number; fit: 'cover' | 'contain' } | null = null;
    let manifestHref: string | undefined;

    const linkTags = head.match(/<link\s+[^>]*>/gi) ?? [];
    for (const tag of linkTags) {
      const rel = (parseAttr(tag, 'rel') || '').toLowerCase();
      const href = parseAttr(tag, 'href');
      if (!href || href.startsWith('data:')) continue;

      if (rel === 'manifest') {
        manifestHref = resolveUrl(href, parsed.toString());
        continue;
      }

      if (!rel.includes('icon')) continue;
      const absUrl = resolveUrl(href, parsed.toString());
      if (!absUrl) continue;

      const type = (parseAttr(tag, 'type') || '').toLowerCase();
      const sizes = parseMaxSize(parseAttr(tag, 'sizes'));
      const isSvg = type === 'image/svg+xml' || /\.svg(?:[?#]|$)/i.test(absUrl);

      let score = 0;
      let fit: 'cover' | 'contain' = 'contain';

      if (rel.includes('apple-touch-icon')) {
        score = 100 + (sizes || 180);
        fit = 'cover';
      } else if (isSvg) {
        score = 190;
        fit = 'contain';
      } else if (sizes >= 64) {
        score = 80 + sizes;
        fit = sizes >= 128 ? 'cover' : 'contain';
      } else if (rel.includes('icon')) {
        score = 10 + sizes;
        fit = 'contain';
      }

      if (!bestIcon || score > bestIcon.score) {
        bestIcon = { url: absUrl, score, fit };
      }
    }

    // Optional manifest lookup when head didn't expose a high-res icon
    if ((!bestIcon || bestIcon.score < 120) && manifestHref) {
      try {
        const mRes = await fetchTextWithProxy(
          manifestHref,
          { 'User-Agent': UA, Accept: 'application/json' },
          3000,
        );
        if (mRes.ok && mRes.text.trim().startsWith('{')) {
          const manifest = JSON.parse(mRes.text) as {
            icons?: Array<{ src?: string; sizes?: string; type?: string }>;
          };
          for (const ic of manifest.icons ?? []) {
            if (!ic.src) continue;
            const absUrl = resolveUrl(ic.src, manifestHref);
            if (!absUrl) continue;
            const isSvg =
              ic.type === 'image/svg+xml' || /\.svg(?:[?#]|$)/i.test(absUrl);
            const sizes = parseMaxSize(ic.sizes);
            const score = isSvg ? 185 : sizes >= 128 ? 90 + sizes : 0;
            if (score > 0 && (!bestIcon || score > bestIcon.score)) {
              bestIcon = {
                url: absUrl,
                score,
                fit: isSvg ? 'contain' : 'cover',
              };
            }
          }
        }
      } catch (err) {
        logUpstreamError('link:manifest', err);
      }
    }

    const iconUrl =
      bestIcon && bestIcon.score >= 120
        ? proxyImageUrl(bestIcon.url)
        : fallbackIcon;

    const iconFit: 'cover' | 'contain' =
      bestIcon && bestIcon.score >= 120 ? bestIcon.fit : 'contain';

    return {
      url: parsed.toString(),
      title: truncate(title, 90),
      domain,
      kind: 'web',
      description: description ? truncate(description, 160) : undefined,
      iconUrl,
      iconFit,
      thumbnail: proxyImageUrl(resolvedThumb),
    };
  } catch (err) {
    logUpstreamError('link:web', err);
    return {
      url: parsed.toString(),
      title: domain,
      domain,
      kind: 'web',
      iconUrl: fallbackIcon,
      iconFit: 'contain',
    };
  }
}

export async function handleLinkRequest(
  req: IncomingMessage,
  res: ServerResponse,
) {
  const reqUrl = new URL(req.url || '', 'http://localhost');

  // Image proxy mode
  const imgParam = reqUrl.searchParams.get('img');
  if (imgParam) {
    try {
      const target = new URL(imgParam);
      if (
        (target.protocol !== 'https:' && target.protocol !== 'http:') ||
        isPrivateHost(target.hostname)
      ) {
        res.statusCode = 403;
        res.end('Forbidden host');
        return;
      }
      const img = await fetchBinaryWithProxy(imgParam);
      sendSafeMediaResponse(res, img);
    } catch (err) {
      logUpstreamError('link:img', err);
      res.statusCode = 502;
      res.end('Image proxy error');
    }
    return;
  }

  res.setHeader('Content-Type', 'application/json');
  const rawInput = (reqUrl.searchParams.get('url') || '').trim();
  const extracted = extractUrlFromText(rawInput) ?? rawInput;
  if (!extracted) {
    res.statusCode = 200;
    res.end(JSON.stringify({ ok: false, error: 'Missing URL' }));
    return;
  }

  let parsed: URL;
  try {
    parsed = new URL(/^https?:\/\//i.test(extracted) ? extracted : `https://${extracted}`);
  } catch {
    res.statusCode = 200;
    res.end(JSON.stringify({ ok: false, error: 'Invalid URL' }));
    return;
  }

  if (
    (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') ||
    isPrivateHost(parsed.hostname)
  ) {
    res.statusCode = 200;
    res.end(JSON.stringify({ ok: false, error: 'Unsupported URL' }));
    return;
  }

  const host = parsed.hostname.toLowerCase();

  try {
    if (
      (host === 'apps.apple.com' || host === 'itunes.apple.com') &&
      /\/id\d+/i.test(parsed.pathname)
    ) {
      const appData = await resolveAppStore(parsed);
      if (appData) {
        res.statusCode = 200;
        res.end(JSON.stringify({ ok: true, data: appData }));
        return;
      }
    }

    if (
      host === 'play.google.com' &&
      parsed.pathname.startsWith('/store/apps/details')
    ) {
      const gpData = await resolveGooglePlay(parsed);
      if (gpData) {
        res.statusCode = 200;
        res.end(JSON.stringify({ ok: true, data: gpData }));
        return;
      }
    }

    const webData = await resolveWebpage(parsed);
    res.statusCode = 200;
    res.end(JSON.stringify({ ok: true, data: webData }));
  } catch {
    const domain = parsed.hostname.replace(/^www\./i, '');
    res.statusCode = 200;
    res.end(
      JSON.stringify({
        ok: true,
        partial: true,
        data: {
          url: parsed.toString(),
          title: domain,
          domain,
          kind: 'web',
          iconUrl: proxyImageUrl(
            `https://www.google.com/s2/favicons?domain=${encodeURIComponent(domain)}&sz=128`,
          ),
          iconFit: 'contain',
        } satisfies LinkWidgetData,
      }),
    );
  }
}
