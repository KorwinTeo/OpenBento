import type { MusicPlatform, MusicWidgetData } from './types';

export function extractUrlFromText(input: string): string | null {
  const match = input.match(/https?:\/\/[^\s"'<>()（）【】《》，。！？、]+/i);
  if (!match) return null;
  return match[0].replace(/[.,;!?】）》]+$/g, '');
}

function normalizeUrl(raw: string): string {
  const trimmed = raw.trim();
  const extracted = extractUrlFromText(trimmed);
  if (extracted) return extracted;
  return /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
}

export function detectMusicPlatform(url: URL): MusicPlatform | null {
  if (url.protocol === 'music:') return 'local';
  const host = url.hostname.toLowerCase();
  if (host === 'open.spotify.com' || host === 'spotify.link') return 'spotify';
  if (
    host === 'music.163.com' ||
    host === 'y.music.163.com' ||
    host === '163cn.tv'
  ) {
    return 'netease';
  }
  if (host === 'y.qq.com' || host === 'i.y.qq.com' || host === 'c6.y.qq.com') {
    return 'qq';
  }
  if (
    host.endsWith('qishui.douyin.com') ||
    host.endsWith('music.douyin.com') ||
    (host.endsWith('iesdouyin.com') &&
      /qishui|track|playlist/i.test(url.pathname + url.search))
  ) {
    return 'qishui';
  }
  return null;
}

export function isMusicUrl(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(normalizeUrl(trimmed));
    return detectMusicPlatform(parsed) !== null;
  } catch {
    return false;
  }
}

const DIRECT_AUDIO_EXT_RE = /\.(mp3|m4a|wav|flac|ogg|aac|opus)$/i;

export function isDirectAudioUrl(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('/')) {
    if (trimmed.startsWith('//')) return false;
    const cleanPath = trimmed.split('#')[0].split('?')[0];
    return DIRECT_AUDIO_EXT_RE.test(cleanPath);
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return false;
    }
    return DIRECT_AUDIO_EXT_RE.test(parsed.pathname);
  } catch {
    return false;
  }
}

export async function fetchTrackPreview(
  title: string,
  artist: string,
): Promise<string | null> {
  const query = `${title} ${artist}`.trim();
  if (!query) return null;

  try {
    const res = await fetch(
      `/__bento/music?preview=1&q=${encodeURIComponent(query)}`,
    );
    if (
      res.ok &&
      res.headers.get('content-type')?.includes('application/json')
    ) {
      const json = (await res.json()) as { audioUrl?: string | null };
      if (json.audioUrl) return json.audioUrl;
    }
  } catch {
    // Fall through to direct iTunes search (e.g. static-only hosts)
  }

  try {
    const res = await fetch(
      `https://itunes.apple.com/search?term=${encodeURIComponent(query)}&media=music&entity=song&limit=1`,
    );
    if (!res.ok) return null;
    const json = (await res.json()) as {
      results?: Array<{ previewUrl?: string }>;
    };
    const preview = json.results?.[0]?.previewUrl;
    return preview ? preview.replace(/^http:\/\//i, 'https://') : null;
  } catch {
    return null;
  }
}

/**
 * Resolve full-length playable URL for non-VIP NetEase / QQ tracks via the
 * /__bento/music endpoint, falling back to an iTunes preview URL when unavailable.
 */
export async function resolvePlayableAudio({
  platform,
  trackId,
  title,
  artist,
}: {
  platform?: MusicPlatform;
  trackId?: string;
  title: string;
  artist: string;
}): Promise<string | null> {
  const query = `${title} ${artist}`.trim();
  if (platform) {
    try {
      const params = new URLSearchParams({
        play: '1',
        platform,
        q: query,
      });
      if (trackId) params.set('id', trackId);
      const res = await fetch(`/__bento/music?${params.toString()}`);
      if (
        res.ok &&
        res.headers.get('content-type')?.includes('application/json')
      ) {
        const json = (await res.json()) as { audioUrl?: string | null };
        if (json.audioUrl) return json.audioUrl;
      }
    } catch {
      // Fall through to preview helper
    }
  }
  return fetchTrackPreview(title, artist);
}

export async function fetchMusicData(
  rawUrl: string,
): Promise<MusicWidgetData | null> {
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;

  let parsed: URL;
  try {
    parsed = new URL(normalizeUrl(trimmed));
  } catch {
    return null;
  }

  const platform = detectMusicPlatform(parsed);
  if (!platform) return null;

  try {
    const res = await fetch(
      `/__bento/music?url=${encodeURIComponent(parsed.toString())}`,
    );
    if (
      res.ok &&
      res.headers.get('content-type')?.includes('application/json')
    ) {
      const json = (await res.json()) as {
        ok?: boolean;
        data?: MusicWidgetData;
      };
      if (json.ok && json.data) return json.data;
    }
  } catch {
    // Fall through to static Spotify oEmbed fallback
  }

  // Static production fallback for Spotify links (CORS-friendly oEmbed + iTunes preview)
  if (platform === 'spotify') {
    try {
      const isAlbum = parsed.pathname.includes('/album/');
      const isPlaylist = parsed.pathname.includes('/playlist/');
      const res = await fetch(
        `https://open.spotify.com/oembed?url=${encodeURIComponent(parsed.toString())}`,
      );
      if (res.ok) {
        const json = (await res.json()) as {
          title?: string;
          thumbnail_url?: string;
        };
        if (json.title) {
          const audioUrl =
            !isPlaylist && !isAlbum
              ? (await fetchTrackPreview(json.title, '')) ?? undefined
              : undefined;
          return {
            platform: 'spotify',
            kind: isAlbum ? 'album' : isPlaylist ? 'playlist' : 'track',
            url: parsed.toString(),
            title: json.title,
            artist: 'Spotify',
            cover: json.thumbnail_url,
            audioUrl,
          };
        }
      }
    } catch {
      return null;
    }
  }

  return null;
}
