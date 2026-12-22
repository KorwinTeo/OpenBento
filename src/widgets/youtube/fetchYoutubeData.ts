import type { YoutubeVideoItem } from './types';

export function isYoutubeUrl(input: string): boolean {
  const trimmed = input.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('@') && trimmed.length > 1) return true;
  try {
    const url = new URL(
      /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`,
    );
    return /(?:^|\.)youtube\.com$/i.test(url.hostname);
  } catch {
    return false;
  }
}

export interface YoutubeFetchResult {
  channelName: string;
  url: string;
  subscribers?: string;
  videos: YoutubeVideoItem[];
}

export async function fetchYoutubeChannel(
  input: string,
): Promise<YoutubeFetchResult | null> {
  if (!import.meta.env.DEV) return null;
  if (!isYoutubeUrl(input)) return null;

  const res = await fetch(
    `/__bento/youtube?url=${encodeURIComponent(input.trim())}`,
  );
  if (!res.ok) return null;
  const json = (await res.json()) as {
    ok?: boolean;
    channelName?: string;
    url?: string;
    subscribers?: string;
    videos?: YoutubeVideoItem[];
  };
  if (!json.ok || !json.channelName) return null;

  return {
    channelName: json.channelName,
    url: json.url || input.trim(),
    subscribers: json.subscribers,
    videos: json.videos ?? [],
  };
}
