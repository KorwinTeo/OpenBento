import type { WidgetInstance } from '../../sdk';
import { listWidgets } from '../../registry/widgetRegistry';

export function extractUrlFromText(input: string): string | null {
  const match = input.match(/https?:\/\/[^\s"'<>()（）【】《》，。！？、]+/i);
  if (!match) return null;
  return match[0].replace(/[.,;!?】）》]+$/g, '');
}

function normalizeUrl(input: string): string {
  const trimmed = input.trim();
  if (/^(?:wechat|weixin|wx|微信)$/i.test(trimmed)) {
    return 'wechat://profile';
  }
  const wechatMatch = trimmed.match(/^(?:wechat|weixin|wx|微信)\s*[:：]\s*(.+)$/i);
  if (wechatMatch?.[1]?.trim()) {
    return `wechat://profile?id=${encodeURIComponent(wechatMatch[1].trim())}`;
  }
  if (/^(?:calendar|cal|日历)$/i.test(trimmed)) {
    return 'calendar://today';
  }
  const emailPrefixMatch = trimmed.match(/^(?:mailto|email|mail|邮箱)\s*[:：]\s*(.*)$/i);
  if (emailPrefixMatch) {
    return `mailto:${emailPrefixMatch[1].trim()}`;
  }
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
    return `mailto:${trimmed}`;
  }
  if (/^(?:email|mail|邮箱)$/i.test(trimmed)) {
    return 'mailto:';
  }
  if (/^qq$/i.test(trimmed)) {
    return 'qq://profile';
  }
  const qqMatch = trimmed.match(/^qq\s*[:：]\s*(.+)$/i);
  if (qqMatch?.[1]?.trim()) {
    return `qq://profile?id=${encodeURIComponent(qqMatch[1].trim())}`;
  }
  if (/^(?:tg|telegram)$/i.test(trimmed)) {
    return 'telegram://profile';
  }
  const tgMatch = trimmed.match(/^(?:tg|telegram)\s*[:：]\s*@?(.+)$/i);
  if (tgMatch?.[1]?.trim()) {
    return `https://t.me/${encodeURIComponent(tgMatch[1].trim().replace(/^@+/, ''))}`;
  }
  if (/^(?:music|audio|音乐|音频)$/i.test(trimmed)) {
    return 'music://local';
  }
  const extracted = extractUrlFromText(trimmed);
  if (extracted) return extracted;
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
}

/**
 * Pure plugin-based URL router — contains ZERO widget-specific imports or domain rules.
 * Every widget declares its own `matchUrl` and `fromUrl` hooks.
 */
export async function createWidgetFromUrl(rawInput: string): Promise<WidgetInstance | null> {
  const trimmed = rawInput.trim();
  if (!trimmed) return null;

  let parsed: URL;
  try {
    parsed = new URL(normalizeUrl(trimmed));
  } catch {
    return null;
  }

  const ts = Date.now().toString(36);
  for (const widget of listWidgets()) {
    if (!widget.matchUrl?.(parsed)) continue;

    const resolved = widget.fromUrl
      ? await widget.fromUrl(parsed).catch(() => null)
      : null;

    return {
      id: `${widget.manifest.id}-${ts}`,
      widget: widget.manifest.id,
      size: resolved?.size ?? widget.manifest.defaultSize,
      data: (resolved?.data ?? widget.defaultData) as Record<string, unknown>,
    };
  }

  return null;
}
