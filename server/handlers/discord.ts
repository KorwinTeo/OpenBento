import type { IncomingMessage, ServerResponse } from 'node:http';
import {
  fetchBinaryWithProxy,
  fetchTextWithProxy,
  sendSafeMediaResponse,
} from '../proxyFetch.ts';

interface DiscordWidgetData {
  url: string;
  code?: string;
  name: string;
  description?: string;
  members?: number;
  online?: number;
  banner?: string;
}

const IMAGE_UA =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36';

function isAllowedImageHost(hostname: string): boolean {
  const host = hostname.toLowerCase();
  return host === 'cdn.discordapp.com' || host === 'media.discordapp.net';
}

function proxyImageUrl(raw?: string): string | undefined {
  if (!raw || !/^https?:\/\//i.test(raw)) return undefined;
  try {
    const parsed = new URL(raw);
    if (!isAllowedImageHost(parsed.hostname)) return undefined;
    return `/__bento/discord?img=${encodeURIComponent(raw)}`;
  } catch {
    return undefined;
  }
}

function extractUrlFromText(input: string): string | null {
  const match = input.match(/https?:\/\/[^\s"'<>()（）【】《》，。！？、]+/i);
  if (!match) return null;
  return match[0].replace(/[.,;!?】）》]+$/g, '');
}

function parseDiscordTarget(rawInput: string): {
  canonicalUrl: string;
  inviteCode?: string;
} | null {
  const trimmed = rawInput.trim();
  if (!trimmed) return null;

  const extracted = extractUrlFromText(trimmed) ?? trimmed;
  let parsed: URL;
  try {
    parsed = new URL(/^https?:\/\//i.test(extracted) ? extracted : `https://${extracted}`);
  } catch {
    return null;
  }

  const host = parsed.hostname.toLowerCase();
  const parts = parsed.pathname.split('/').filter(Boolean);

  if (host === 'discord.gg' || host === 'www.discord.gg') {
    const code = parts[0];
    if (!code) return null;
    return {
      canonicalUrl: `https://discord.gg/${code}`,
      inviteCode: code,
    };
  }

  if (
    host === 'discord.com' ||
    host.endsWith('.discord.com') ||
    host === 'discordapp.com' ||
    host.endsWith('.discordapp.com')
  ) {
    if (parts[0]?.toLowerCase() === 'invite' && parts[1]) {
      const code = parts[1];
      return {
        canonicalUrl: `https://discord.gg/${code}`,
        inviteCode: code,
      };
    }
    return { canonicalUrl: parsed.toString() };
  }

  return null;
}

interface DiscordInviteResponse {
  code?: string;
  approximate_member_count?: number;
  approximate_presence_count?: number;
  guild?: {
    id?: string;
    name?: string;
    description?: string | null;
    banner?: string | null;
    splash?: string | null;
  };
}

export async function handleDiscordRequest(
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
  const target = parseDiscordTarget(rawInput);

  if (!target) {
    res.statusCode = 200;
    res.end(JSON.stringify({ ok: false, error: 'Invalid Discord URL' }));
    return;
  }

  if (target.inviteCode) {
    try {
      const apiRes = await fetchTextWithProxy(
        `https://discord.com/api/v10/invites/${encodeURIComponent(target.inviteCode)}?with_counts=true&with_expiration=true`,
        {
          'User-Agent': IMAGE_UA,
          Accept: 'application/json',
        },
        7000,
      );

      if (apiRes.ok && apiRes.text.trim().startsWith('{')) {
        const json = JSON.parse(apiRes.text) as DiscordInviteResponse;
        const guild = json.guild;
        if (guild?.name) {
          const rawBanner =
            guild.id && guild.banner
              ? `https://cdn.discordapp.com/banners/${guild.id}/${guild.banner}.png?size=600`
              : guild.id && guild.splash
                ? `https://cdn.discordapp.com/splashes/${guild.id}/${guild.splash}.png?size=600`
                : undefined;

          const data: DiscordWidgetData = {
            url: `https://discord.gg/${json.code || target.inviteCode}`,
            code: json.code || target.inviteCode,
            name: guild.name,
            description: guild.description?.trim() || undefined,
            members:
              typeof json.approximate_member_count === 'number'
                ? json.approximate_member_count
                : undefined,
            online:
              typeof json.approximate_presence_count === 'number'
                ? json.approximate_presence_count
                : undefined,
            banner: proxyImageUrl(rawBanner),
          };

          res.statusCode = 200;
          res.end(JSON.stringify({ ok: true, data }));
          return;
        }
      }
    } catch {
      // Fall through to partial fallback
    }
  }

  res.statusCode = 200;
  res.end(
    JSON.stringify({
      ok: true,
      partial: true,
      data: {
        url: target.canonicalUrl,
        code: target.inviteCode,
        name: target.inviteCode ? `Discord` : 'Discord',
      } satisfies DiscordWidgetData,
    }),
  );
}
