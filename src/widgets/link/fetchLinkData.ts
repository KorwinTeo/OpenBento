import type { LinkWidgetData } from './types';

export function isLinkInput(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed) return false;
  return /^(?:https?:\/\/)?[a-z0-9-]+(?:\.[a-z0-9-]+)+/i.test(trimmed);
}

export async function fetchLinkData(
  rawUrl: string,
): Promise<LinkWidgetData | null> {
  const res = await fetch(`/__bento/link?url=${encodeURIComponent(rawUrl)}`);
  if (!res.ok) return null;
  const json = (await res.json()) as {
    ok?: boolean;
    data?: LinkWidgetData;
  };
  if (!json.ok || !json.data) return null;
  return json.data;
}
