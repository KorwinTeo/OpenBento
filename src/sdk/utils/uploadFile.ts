/**
 * Upload an image file via the local `/__bento/upload` endpoint in dev mode
 * (which automatically transcodes static raster images to WebP), with a
 * FileReader data-URL fallback for offline or read-only deployments.
 */
export async function uploadImageFile(file: File): Promise<string | null> {
  if (import.meta.env.DEV) {
    try {
      const res = await fetch('/__bento/upload', {
        method: 'POST',
        headers: {
          'X-Filename': encodeURIComponent(file.name),
          'Content-Type': file.type || 'application/octet-stream',
        },
        body: file,
      });
      if (res.ok) {
        const json = (await res.json()) as { url?: string };
        if (json.url) return json.url;
      }
    } catch {
      // fall through to FileReader fallback
    }
  }

  return new Promise<string | null>((resolve) => {
    const reader = new FileReader();
    reader.onload = () =>
      resolve(typeof reader.result === 'string' ? reader.result : null);
    reader.onerror = () => resolve(null);
    reader.readAsDataURL(file);
  });
}
