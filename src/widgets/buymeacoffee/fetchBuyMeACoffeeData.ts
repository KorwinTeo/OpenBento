import type { BuyMeACoffeeWidgetData } from './types';

function extractUrlFromText(input: string): string | null {
  const match = input.match(/https?:\/\/[^\s"'<>()（）【】《》，。！？、]+/i);
  if (!match) return null;
  return match[0].replace(/[.,;!?】）》]+$/g, '');
}

export function extractBuyMeACoffeeUrl(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  const extracted = extractUrlFromText(trimmed) ?? trimmed;
  try {
    const parsed = new URL(
      /^https?:\/\//i.test(extracted) ? extracted : `https://${extracted}`,
    );
    if (detectBuyMeACoffeeUrl(parsed)) {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

export function detectBuyMeACoffeeUrl(url: URL): boolean {
  const host = url.hostname.toLowerCase();
  return (
    host === 'buymeacoffee.com' ||
    host.endsWith('.buymeacoffee.com') ||
    host === 'bmc.link' ||
    host.endsWith('.bmc.link')
  );
}

export function isBuyMeACoffeeInput(input: string): boolean {
  return Boolean(extractBuyMeACoffeeUrl(input));
}

function buildFallbackData(rawUrl: string): BuyMeACoffeeWidgetData {
  const normalized = extractBuyMeACoffeeUrl(rawUrl) ?? rawUrl.trim();
  let slug: string | undefined;
  try {
    const parsed = new URL(normalized);
    slug = parsed.pathname.split('/').filter(Boolean)[0];
  } catch {
    // Keep defaults
  }

  return {
    url: slug ? `https://buymeacoffee.com/${encodeURIComponent(slug)}` : normalized,
    slug,
    name: slug || 'Buy Me a Coffee',
    price: 5,
    currency: 'USD',
    unit: 'coffee',
  };
}

export async function fetchBuyMeACoffeeData(
  rawUrl: string,
): Promise<BuyMeACoffeeWidgetData | null> {
  const normalized = extractBuyMeACoffeeUrl(rawUrl);
  if (!normalized) return null;

  try {
    const res = await fetch(
      `/__bento/buymeacoffee?url=${encodeURIComponent(normalized)}`,
    );
    if (res.ok) {
      const json = (await res.json()) as {
        ok?: boolean;
        data?: BuyMeACoffeeWidgetData;
      };
      if (json.ok && json.data) {
        return json.data;
      }
    }
  } catch {
    // Offline or dev server unavailable
  }

  return buildFallbackData(normalized);
}
