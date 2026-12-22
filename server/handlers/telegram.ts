import type { IncomingMessage, ServerResponse } from 'node:http';
import { decodeHtmlEntities, fetchTextWithProxy, logUpstreamError } from '../proxyFetch.ts';

type TelegramKind = 'channel' | 'group' | 'user' | 'bot';

interface TelegramMessage {
  id: string;
  text: string;
  url: string;
  date?: string;
  views?: string;
}

interface TelegramWidgetData {
  url: string;
  handle?: string;
  name: string;
  description?: string;
  kind?: TelegramKind;
  subscribers?: number;
  online?: number;
  messages?: TelegramMessage[];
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

function stripTags(html: string): string {
  return html.replace(/<[^>]+>/g, '');
}

function cleanText(html: string, preserveNewlines = false): string {
  let text = html.replace(/<br\s*\/?>/gi, preserveNewlines ? '\n' : ' ');
  text = stripTags(text);
  text = decodeAllEntities(text);
  if (preserveNewlines) {
    return text
      .split('\n')
      .map((line) => line.replace(/[ \t]+/g, ' ').trim())
      .filter(Boolean)
      .join('\n')
      .trim();
  }
  return text.replace(/\s+/g, ' ').trim();
}

function extractUrlFromText(input: string): string | null {
  const match = input.match(/https?:\/\/[^\s"'<>()（）【】《》，。！？、]+/i);
  if (!match) return null;
  return match[0].replace(/[.,;!?】）》]+$/g, '');
}

function parseTelegramTarget(rawInput: string): {
  canonicalUrl: string;
  fetchPath: string;
  username?: string;
  isInvite: boolean;
} | null {
  const trimmed = rawInput.trim();
  if (!trimmed) return null;

  const shortcutMatch = trimmed.match(/^(?:tg|telegram)\s*[:：]\s*@?(.+)$/i);
  if (shortcutMatch?.[1]?.trim()) {
    const username = shortcutMatch[1].trim().replace(/^@+/, '').split('/')[0];
    if (!username) return null;
    return {
      canonicalUrl: `https://t.me/${username}`,
      fetchPath: username,
      username,
      isInvite: false,
    };
  }

  const extracted = extractUrlFromText(trimmed) ?? trimmed;
  let parsed: URL;
  try {
    parsed = new URL(/^https?:\/\//i.test(extracted) ? extracted : `https://${extracted}`);
  } catch {
    return null;
  }

  const host = parsed.hostname.toLowerCase();
  const isTelegramHost =
    host === 't.me' ||
    host === 'www.t.me' ||
    host === 'telegram.me' ||
    host === 'www.telegram.me' ||
    host === 'telegram.dog' ||
    host === 'www.telegram.dog';

  if (!isTelegramHost) return null;

  const parts = parsed.pathname.split('/').filter(Boolean);
  if (parts.length === 0) return null;

  // Invite link: https://t.me/+HASH or https://t.me/joinchat/HASH
  if (parts[0].startsWith('+')) {
    return {
      canonicalUrl: `https://t.me/${parts[0]}`,
      fetchPath: parts[0],
      isInvite: true,
    };
  }
  if (parts[0].toLowerCase() === 'joinchat' && parts[1]) {
    return {
      canonicalUrl: `https://t.me/joinchat/${parts[1]}`,
      fetchPath: `joinchat/${parts[1]}`,
      isInvite: true,
    };
  }

  // Channel preview link: https://t.me/s/username
  if (parts[0].toLowerCase() === 's' && parts[1]) {
    const username = parts[1].replace(/^@+/, '');
    return {
      canonicalUrl: `https://t.me/${username}`,
      fetchPath: username,
      username,
      isInvite: false,
    };
  }

  const username = parts[0].replace(/^@+/, '');
  if (!username) return null;

  // Post link: https://t.me/username/123 -> still resolve channel profile + canonical post/channel URL
  const canonicalUrl =
    parts[1] && /^\d+$/.test(parts[1])
      ? `https://t.me/${username}/${parts[1]}`
      : `https://t.me/${username}`;

  return {
    canonicalUrl,
    fetchPath: username,
    username,
    isInvite: false,
  };
}

function parseMetaContent(html: string, property: string): string | undefined {
  const escaped = property.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const re1 = new RegExp(
    `<meta[^>]+(?:property|name)=["']${escaped}["'][^>]+content=["']([^"']*)["']`,
    'i',
  );
  const m1 = html.match(re1);
  if (m1?.[1]) return decodeAllEntities(m1[1]).trim();
  const re2 = new RegExp(
    `<meta[^>]+content=["']([^"']*)["'][^>]+(?:property|name)=["']${escaped}["']`,
    'i',
  );
  const m2 = html.match(re2);
  if (m2?.[1]) return decodeAllEntities(m2[1]).trim();
  return undefined;
}

function parseIntFromText(raw: string): number | undefined {
  const digits = raw.replace(/[^\d]/g, '');
  if (!digits) return undefined;
  const n = Number.parseInt(digits, 10);
  return Number.isFinite(n) ? n : undefined;
}

function parseChannelMessages(html: string): TelegramMessage[] {
  const blocks = html.split('tgme_widget_message_wrap');
  const messages: TelegramMessage[] = [];

  for (let i = 1; i < blocks.length; i++) {
    const block = blocks[i];
    const postMatch = block.match(/data-post="([^"]+)"/);
    if (!postMatch?.[1]) continue;

    const textMatch = block.match(
      /<div class="tgme_widget_message_text[^"]*"[^>]*>([\s\S]*?)<\/div>/,
    );
    if (!textMatch?.[1]) continue;

    const text = cleanText(textMatch[1], false);
    if (!text) continue;

    const viewsMatch = block.match(/tgme_widget_message_views">([^<]+)</);
    const dateMatch = block.match(/datetime="([^"]+)"/);
    const postId = postMatch[1];

    messages.push({
      id: postId,
      text,
      url: `https://t.me/${postId}`,
      date: dateMatch?.[1]?.trim() || undefined,
      views: viewsMatch?.[1]?.trim() || undefined,
    });
  }

  return messages.reverse().slice(0, 4);
}

export async function handleTelegramRequest(
  req: IncomingMessage,
  res: ServerResponse,
) {
  res.setHeader('Content-Type', 'application/json');
  const reqUrl = new URL(req.url || '', 'http://localhost');
  const rawInput = (reqUrl.searchParams.get('url') || '').trim();
  const target = parseTelegramTarget(rawInput);

  if (!target) {
    res.statusCode = 200;
    res.end(JSON.stringify({ ok: false, error: 'Invalid Telegram URL' }));
    return;
  }

  const fallbackKind: TelegramKind = target.username?.toLowerCase().endsWith('bot')
    ? 'bot'
    : target.isInvite
      ? 'group'
      : 'user';

  try {
    const pageRes = await fetchTextWithProxy(
      `https://t.me/${target.fetchPath}`,
      {
        'User-Agent': UA,
        Accept: 'text/html,application/xhtml+xml',
      },
      8000,
    );

    if (!pageRes.ok || !pageRes.text) {
      throw new Error(`HTTP ${pageRes.status}`);
    }

    const html = pageRes.text;

    const titleMatch = html.match(
      /<div class="tgme_page_title"[^>]*>([\s\S]*?)<\/div>/,
    );
    let name = titleMatch?.[1] ? cleanText(titleMatch[1]) : '';
    if (!name) {
      const ogTitle = parseMetaContent(html, 'og:title');
      if (
        ogTitle &&
        !/^Telegram:\s*(?:Contact|View|Join Group Chat)\b/i.test(ogTitle)
      ) {
        name = ogTitle;
      }
    }

    const extraMatch = html.match(
      /<div class="tgme_page_extra"[^>]*>([\s\S]*?)<\/div>/,
    );
    const extra = extraMatch?.[1] ? cleanText(extraMatch[1]) : '';

    let kind: TelegramKind = fallbackKind;
    let subscribers: number | undefined;
    let online: number | undefined;

    const subMatch = extra.match(/([\d\s,\u00a0]+)\s+subscribers?/i);
    const memMatch = extra.match(
      /([\d\s,\u00a0]+)\s+members?(?:,\s*([\d\s,\u00a0]+)\s+online)?/i,
    );

    if (subMatch) {
      kind = 'channel';
      subscribers = parseIntFromText(subMatch[1]);
    } else if (memMatch) {
      kind = 'group';
      subscribers = parseIntFromText(memMatch[1]);
      if (memMatch[2]) online = parseIntFromText(memMatch[2]);
    } else if (target.username?.toLowerCase().endsWith('bot')) {
      kind = 'bot';
    } else if (target.isInvite) {
      kind = 'group';
    } else {
      kind = 'user';
    }

    const descMatch = html.match(
      /<div class="tgme_page_description"[^>]*>([\s\S]*?)<\/div>/,
    );
    const description = descMatch?.[1]
      ? cleanText(descMatch[1], true) || undefined
      : undefined;

    let messages: TelegramMessage[] | undefined;
    if (!target.isInvite && target.username && kind === 'channel') {
      try {
        const previewRes = await fetchTextWithProxy(
          `https://t.me/s/${encodeURIComponent(target.username)}`,
          {
            'User-Agent': UA,
            Accept: 'text/html,application/xhtml+xml',
          },
          8000,
        );
        if (previewRes.ok && previewRes.text) {
          const parsedMessages = parseChannelMessages(previewRes.text);
          if (parsedMessages.length > 0) {
            messages = parsedMessages;
          }
        }
      } catch (err) {
        logUpstreamError('telegram:preview', err);
      }
    }

    const data: TelegramWidgetData = {
      url: target.canonicalUrl,
      handle: target.username,
      name: name || (target.username ? `@${target.username}` : 'Telegram'),
      description,
      kind,
      subscribers,
      online,
      messages,
    };

    res.statusCode = 200;
    res.end(JSON.stringify({ ok: true, data }));
    return;
  } catch (err) {
    logUpstreamError('telegram', err);
    res.statusCode = 200;
    res.end(
      JSON.stringify({
        ok: true,
        partial: true,
        data: {
          url: target.canonicalUrl,
          handle: target.username,
          name: target.username ? `@${target.username}` : 'Telegram',
          kind: fallbackKind,
        } satisfies TelegramWidgetData,
      }),
    );
  }
}
