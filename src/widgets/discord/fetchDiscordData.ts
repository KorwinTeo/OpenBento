import type { DiscordWidgetData } from './types';

function extractUrlFromText(input: string): string | null {
  const match = input.match(/https?:\/\/[^\s"'<>()（）【】《》，。！？、]+/i);
  if (!match) return null;
  return match[0].replace(/[.,;!?】）》]+$/g, '');
}

export function extractDiscordUrl(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  const extracted = extractUrlFromText(trimmed) ?? trimmed;
  try {
    const parsed = new URL(
      /^https?:\/\//i.test(extracted) ? extracted : `https://${extracted}`,
    );
    if (detectDiscordUrl(parsed)) {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

export function detectDiscordUrl(url: URL): boolean {
  const host = url.hostname.toLowerCase();
  return (
    host === 'discord.gg' ||
    host === 'www.discord.gg' ||
    host === 'discord.com' ||
    host.endsWith('.discord.com') ||
    host === 'discordapp.com' ||
    host.endsWith('.discordapp.com')
  );
}

export function isDiscordInput(input: string): boolean {
  return Boolean(extractDiscordUrl(input));
}

function buildFallbackData(rawUrl: string): DiscordWidgetData {
  const normalized = extractDiscordUrl(rawUrl) ?? rawUrl.trim();
  let code: string | undefined;

  try {
    const parsed = new URL(normalized);
    const host = parsed.hostname.toLowerCase();
    const parts = parsed.pathname.split('/').filter(Boolean);
    if (host.includes('discord.gg') && parts[0]) {
      code = parts[0];
    } else if (parts[0]?.toLowerCase() === 'invite' && parts[1]) {
      code = parts[1];
    }
  } catch {
    // Keep defaults
  }

  return {
    url: code ? `https://discord.gg/${code}` : normalized,
    code,
    name: 'Discord',
  };
}

export async function fetchDiscordData(
  rawUrl: string,
): Promise<DiscordWidgetData | null> {
  const normalized = extractDiscordUrl(rawUrl);
  if (!normalized) return null;

  try {
    const res = await fetch(
      `/__bento/discord?url=${encodeURIComponent(normalized)}`,
    );
    if (res.ok) {
      const json = (await res.json()) as {
        ok?: boolean;
        data?: DiscordWidgetData;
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
