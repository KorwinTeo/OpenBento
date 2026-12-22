import type { IncomingMessage, ServerResponse } from 'node:http';
import {
  decodeHtmlEntities,
  fetchBinaryWithProxy,
  fetchTextWithProxy,
  sendSafeMediaResponse,
} from '../proxyFetch.ts';

interface BuyMeACoffeeWidgetData {
  url: string;
  slug?: string;
  name: string;
  work?: string;
  bio?: string;
  supporters?: number;
  price?: number;
  currency?: string;
  unit?: string;
  cover?: string;
}

const DESKTOP_UA =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36';

function isAllowedImageHost(hostname: string): boolean {
  const host = hostname.toLowerCase();
  return host === 'cdn.buymeacoffee.com' || host.endsWith('.buymeacoffee.com');
}

function proxyImageUrl(raw?: string): string | undefined {
  if (!raw || !/^https?:\/\//i.test(raw)) return undefined;
  try {
    const parsed = new URL(raw);
    if (!isAllowedImageHost(parsed.hostname)) return undefined;
    return `/__bento/buymeacoffee?img=${encodeURIComponent(raw)}`;
  } catch {
    return undefined;
  }
}

function extractUrlFromText(input: string): string | null {
  const match = input.match(/https?:\/\/[^\s"'<>()（）【】《》，。！？、]+/i);
  if (!match) return null;
  return match[0].replace(/[.,;!?】）》]+$/g, '');
}

function stripHtml(html: string): string {
  return decodeHtmlEntities(
    html
      .replace(/<br\s*\/?>/gi, ' ')
      .replace(/<[^>]+>/g, '')
      .replace(/\s+/g, ' ')
      .trim(),
  );
}

function parseMetaTag(html: string, property: string): string | undefined {
  const escaped = property.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const re = new RegExp(
    `<meta[^>]+(?:property|name)=["']${escaped}["'][^>]+content=["']([^"']+)["']`,
    'i',
  );
  const reRev = new RegExp(
    `<meta[^>]+content=["']([^"']+)["'][^>]+(?:property|name)=["']${escaped}["']`,
    'i',
  );
  const found = html.match(re)?.[1] ?? html.match(reRev)?.[1];
  return found ? decodeHtmlEntities(found) : undefined;
}

export async function handleBuyMeACoffeeRequest(
  req: IncomingMessage,
  res: ServerResponse,
) {
  const reqUrl = new URL(req.url || '', 'http://localhost');

  // Image proxy mode
  const imgParam = reqUrl.searchParams.get('img');
  if (imgParam) {
    try {
      const target = new URL(imgParam);
      if (!isAllowedImageHost(target.hostname)) {
        res.statusCode = 403;
        res.end('Forbidden host');
        return;
      }
      const img = await fetchBinaryWithProxy(imgParam);
      sendSafeMediaResponse(res, img);
    } catch {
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
    res.end(JSON.stringify({ ok: false, error: 'Missing url' }));
    return;
  }

  let parsed: URL;
  try {
    parsed = new URL(
      /^https?:\/\//i.test(extracted) ? extracted : `https://${extracted}`,
    );
  } catch {
    res.statusCode = 200;
    res.end(JSON.stringify({ ok: false, error: 'Invalid URL' }));
    return;
  }

  const host = parsed.hostname.toLowerCase();
  if (
    host !== 'buymeacoffee.com' &&
    !host.endsWith('.buymeacoffee.com') &&
    host !== 'bmc.link' &&
    !host.endsWith('.bmc.link')
  ) {
    res.statusCode = 200;
    res.end(JSON.stringify({ ok: false, error: 'Not a Buy Me a Coffee URL' }));
    return;
  }

  const slug = parsed.pathname.split('/').filter(Boolean)[0];
  const canonicalUrl = slug
    ? `https://buymeacoffee.com/${encodeURIComponent(slug)}`
    : parsed.toString();

  try {
    const pageRes = await fetchTextWithProxy(
      canonicalUrl,
      {
        'User-Agent': DESKTOP_UA,
        Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
      },
      8000,
    );

    if (pageRes.ok) {
      const html = pageRes.text;
      const scriptMatch = html.match(
        /<script[^>]+data-page="app"[^>]*>([\s\S]*?)<\/script>/i,
      );

      if (scriptMatch?.[1]) {
        try {
          const json = JSON.parse(scriptMatch[1]) as {
            props?: {
              creator_data?: {
                data?: {
                  name?: string;
                  slug?: string;
                  description?: string;
                  work?: string;
                  supporter_count?: number | boolean;
                  public_supporter_count?: number | boolean;
                  coffee_price?: number | string;
                  currency?: string;
                  tag_alternative?: string;
                  cover_image?: string;
                };
              };
            };
          };
          const d = json.props?.creator_data?.data;
          if (d?.name) {
            const supportersRaw =
              typeof d.supporter_count === 'number'
                ? d.supporter_count
                : typeof d.public_supporter_count === 'number'
                  ? d.public_supporter_count
                  : undefined;
            const parsedPrice =
              typeof d.coffee_price === 'number'
                ? d.coffee_price
                : typeof d.coffee_price === 'string'
                  ? parseFloat(d.coffee_price)
                  : undefined;

            const data: BuyMeACoffeeWidgetData = {
              url: d.slug
                ? `https://buymeacoffee.com/${encodeURIComponent(d.slug)}`
                : canonicalUrl,
              slug: d.slug || slug,
              name: d.name.trim(),
              work: d.work?.trim() || undefined,
              bio: d.description ? stripHtml(d.description) || undefined : undefined,
              supporters:
                supportersRaw && supportersRaw > 0 ? supportersRaw : undefined,
              price:
                parsedPrice && Number.isFinite(parsedPrice) ? parsedPrice : 5,
              currency: d.currency || 'USD',
              unit: d.tag_alternative?.trim() || 'coffee',
              cover: d.cover_image ? proxyImageUrl(d.cover_image) : undefined,
            };

            res.statusCode = 200;
            res.end(JSON.stringify({ ok: true, data }));
            return;
          }
        } catch {
          // Fall through to OG metadata
        }
      }

      const ogTitle = parseMetaTag(html, 'og:title')?.trim();
      const ogDesc = parseMetaTag(html, 'og:description')?.trim();
      if (ogTitle && ogTitle !== 'Buy Me a Coffee') {
        const data: BuyMeACoffeeWidgetData = {
          url: canonicalUrl,
          slug,
          name: ogTitle,
          bio: ogDesc || undefined,
          price: 5,
          currency: 'USD',
          unit: 'coffee',
        };
        res.statusCode = 200;
        res.end(JSON.stringify({ ok: true, data }));
        return;
      }
    }
  } catch {
    // Fall through to partial fallback
  }

  res.statusCode = 200;
  res.end(
    JSON.stringify({
      ok: true,
      partial: true,
      data: {
        url: canonicalUrl,
        slug,
        name: slug || 'Buy Me a Coffee',
        price: 5,
        currency: 'USD',
        unit: 'coffee',
      } satisfies BuyMeACoffeeWidgetData,
    }),
  );
}
