import type { TelegramWidgetData } from './types';

export function detectTelegramUrl(url: URL): boolean {
  if (url.protocol === 'telegram:') return true;
  const host = url.hostname.toLowerCase();
  return (
    host === 't.me' ||
    host === 'www.t.me' ||
    host === 'telegram.me' ||
    host === 'www.telegram.me' ||
    host === 'telegram.dog' ||
    host === 'www.telegram.dog'
  );
}

export function isTelegramInput(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed) return false;
  if (/^(?:tg|telegram)\s*[:：]\s*@?\S+/i.test(trimmed)) return true;
  return /(?:^|https?:\/\/)(?:www\.)?(?:t\.me|telegram\.me|telegram\.dog)\/\S+/i.test(
    trimmed,
  );
}

export async function fetchTelegramData(
  rawUrl: string,
): Promise<TelegramWidgetData | null> {
  const res = await fetch(`/__bento/telegram?url=${encodeURIComponent(rawUrl)}`);
  if (!res.ok) return null;
  const json = (await res.json()) as {
    ok?: boolean;
    data?: TelegramWidgetData;
  };
  if (!json.ok || !json.data) return null;
  return json.data;
}
