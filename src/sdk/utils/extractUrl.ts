const HTTP_URL_RE = /https?:\/\/[^\s"'<>，。！？；：、（）【】《》「」『』]+/i;
const TRAILING_PUNCT_RE = /[.,;:!?'")\]}》）】」』、，。！？；]+$/;

/**
 * Extract the first valid http(s) URL from pasted share text
 * (e.g. Douyin / Xiaohongshu / NetEase / Bilibili copy containing surrounding text).
 */
export function extractUrlFromText(input: string): string | null {
  if (!input) return null;
  const match = input.match(HTTP_URL_RE);
  if (!match) return null;

  let candidate = match[0].replace(TRAILING_PUNCT_RE, '');
  if (!candidate) return null;

  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}
