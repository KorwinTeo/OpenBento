export type MediaUrlKind = 'image' | 'video';

const VIDEO_EXT_RE = /\.(mp4|webm|mov|m4v|ogv|ogg|m3u8)$/i;

export function normalizeMediaUrl(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  if (trimmed.startsWith('/')) {
    // Reject protocol-relative URLs like //example.com/file.png
    if (trimmed.startsWith('//')) return null;
    return trimmed;
  }

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return null;
    }
    return trimmed;
  } catch {
    return null;
  }
}

export function detectMediaKindFromUrl(url: string): MediaUrlKind {
  const cleanPath = url.split('#')[0].split('?')[0];
  return VIDEO_EXT_RE.test(cleanPath) ? 'video' : 'image';
}

export function isExternalMediaUrl(url?: string): boolean {
  return Boolean(url && /^https?:\/\//i.test(url));
}
