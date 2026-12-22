import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { extractAudioMetadata } from './audioMetadata.ts';
import { logUpstreamError } from '../proxyFetch.ts';

const AUDIO_EXTS = new Set(['.mp3', '.m4a', '.wav', '.flac', '.aac', '.oga', '.opus', '.ogg']);
const CONVERTIBLE_IMAGE_EXTS = new Set(['.heic', '.heif', '.tif', '.tiff', '.bmp', '.dng']);
const MAX_UPLOAD_BYTES = 50 * 1024 * 1024; // 50 MB

const UPLOAD_MIME: Record<string, string> = {
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.avif': 'image/avif',
  '.bmp': 'image/bmp',
  '.ico': 'image/x-icon',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.mov': 'video/quicktime',
  '.m4v': 'video/x-m4v',
  '.ogg': 'video/ogg',
  '.mp3': 'audio/mpeg',
  '.m4a': 'audio/mp4',
  '.wav': 'audio/wav',
  '.flac': 'audio/flac',
  '.aac': 'audio/aac',
  '.oga': 'audio/ogg',
  '.opus': 'audio/opus',
};

function sanitizeUploadName(originalName: string): string {
  const parsedExt = path.extname(originalName || 'upload.bin').toLowerCase();
  const parsedBase = path
    .basename(originalName || 'upload', path.extname(originalName || 'upload.bin'))
    .replace(/[^a-zA-Z0-9._-]/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
  return `${Date.now()}-${parsedBase || 'media'}${parsedExt || '.bin'}`;
}

function convertImageToJpeg(inputPath: string, outputPath: string): boolean {
  const attempts: Array<{ cmd: string; args: string[] }> = [];
  if (process.platform === 'darwin') {
    attempts.push({
      cmd: 'sips',
      args: ['-s', 'format', 'jpeg', '-s', 'formatOptions', '92', inputPath, '--out', outputPath],
    });
  }
  attempts.push(
    { cmd: 'magick', args: [inputPath, '-auto-orient', '-quality', '92', outputPath] },
    { cmd: 'ffmpeg', args: ['-y', '-i', inputPath, '-q:v', '2', outputPath] },
  );

  for (const { cmd, args } of attempts) {
    try {
      execFileSync(cmd, args, { timeout: 15_000, stdio: 'ignore' });
      if (fs.existsSync(outputPath) && fs.statSync(outputPath).size > 0) {
        return true;
      }
    } catch {
      // Try next converter
    }
  }
  return false;
}

function persistUpload(uploadsDir: string, finalName: string, buffer: Buffer): string | null {
  const ext = path.extname(finalName).toLowerCase();

  if (CONVERTIBLE_IMAGE_EXTS.has(ext)) {
    const base = path.basename(finalName, ext);
    const tmpIn = path.join(uploadsDir, `.tmp-${process.pid}-${Date.now()}-${base}${ext}`);
    const jpgName = `${base}.jpg`;
    const outJpg = path.join(uploadsDir, jpgName);
    try {
      fs.writeFileSync(tmpIn, buffer);
      if (convertImageToJpeg(tmpIn, outJpg)) {
        return jpgName;
      }
    } finally {
      try {
        if (fs.existsSync(tmpIn)) fs.unlinkSync(tmpIn);
      } catch {
        // ignore cleanup error
      }
    }
    if (UPLOAD_MIME[ext]) {
      fs.writeFileSync(path.join(uploadsDir, finalName), buffer);
      return finalName;
    }
    return null;
  }

  if (!UPLOAD_MIME[ext]) return null;
  fs.writeFileSync(path.join(uploadsDir, finalName), buffer);
  return finalName;
}

export function createUploadsStaticHandler(uploadsDir: string) {
  return (req: IncomingMessage, res: ServerResponse, next: () => void) => {
    const urlPath = (req.url || '').split('?')[0];
    let decodedPath: string;
    try {
      decodedPath = decodeURIComponent(urlPath);
    } catch {
      res.statusCode = 400;
      res.setHeader('Content-Type', 'text/plain; charset=utf-8');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.end('Bad request');
      return;
    }
    const fileName = path.basename(decodedPath);
    if (!fileName) return next();

    const targetPath = path.join(uploadsDir, fileName);
    if (!fs.existsSync(targetPath)) return next();
    const stat = fs.statSync(targetPath);
    if (!stat.isFile()) return next();

    const ext = path.extname(fileName).toLowerCase();
    const contentType = UPLOAD_MIME[ext] ?? 'application/octet-stream';
    const fileSize = stat.size;
    const range = req.headers.range;

    res.setHeader('Content-Type', contentType);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    if (ext === '.svg') {
      res.setHeader('Content-Security-Policy', 'sandbox');
    }
    res.setHeader('Accept-Ranges', 'bytes');
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');

    if (range) {
      const match = range.match(/bytes=(\d*)-(\d*)/);
      if (match) {
        const start = match[1] ? Number.parseInt(match[1], 10) : 0;
        const end = match[2] ? Number.parseInt(match[2], 10) : fileSize - 1;
        const safeStart = Math.max(0, Math.min(start, fileSize - 1));
        const safeEnd = Math.max(safeStart, Math.min(end, fileSize - 1));
        res.statusCode = 206;
        res.setHeader('Content-Range', `bytes ${safeStart}-${safeEnd}/${fileSize}`);
        res.setHeader('Content-Length', String(safeEnd - safeStart + 1));
        fs.createReadStream(targetPath, { start: safeStart, end: safeEnd }).pipe(res);
        return;
      }
    }

    res.statusCode = 200;
    res.setHeader('Content-Length', String(fileSize));
    fs.createReadStream(targetPath).pipe(res);
  };
}

export function createUploadHandler(uploadsDir: string) {
  return (req: IncomingMessage, res: ServerResponse) => {
    if (req.method !== 'POST') {
      res.statusCode = 405;
      res.setHeader('Content-Type', 'application/json');
      res.end(JSON.stringify({ ok: false, error: 'Method not allowed' }));
      return;
    }

    const contentType = String(req.headers['content-type'] || '').toLowerCase();
    const isJson = contentType.includes('application/json');

    const chunks: Buffer[] = [];
    let totalBytes = 0;
    let aborted = false;
    req.on('data', (chunk: Buffer) => {
      if (aborted) return;
      totalBytes += chunk.length;
      if (totalBytes > MAX_UPLOAD_BYTES) {
        aborted = true;
        res.statusCode = 413;
        res.setHeader('Content-Type', 'application/json');
        res.end(JSON.stringify({ ok: false, error: 'File too large' }));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      if (aborted) return;
      try {
        const rawBuffer = Buffer.concat(chunks);
        fs.mkdirSync(uploadsDir, { recursive: true });

        if (!isJson) {
          const headerName = req.headers['x-filename'];
          let decodedName = 'media.bin';
          if (headerName) {
            try {
              decodedName = decodeURIComponent(String(headerName));
            } catch {
              decodedName = String(headerName);
            }
          }
          const finalName = sanitizeUploadName(decodedName);
          const ext = path.extname(finalName).toLowerCase();
          const savedName = persistUpload(uploadsDir, finalName, rawBuffer);
          if (!savedName) {
            res.statusCode = 415;
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ ok: false, error: 'Unsupported file type' }));
            return;
          }

          const payload: {
            ok: true;
            url: string;
            cover?: string;
            title?: string;
            artist?: string;
          } = {
            ok: true,
            url: `/uploads/${savedName}`,
          };

          if (AUDIO_EXTS.has(ext)) {
            try {
              const meta = extractAudioMetadata(rawBuffer);
              if (meta.title) payload.title = meta.title;
              if (meta.artist) payload.artist = meta.artist;
              if (meta.cover && meta.cover.data.length > 0) {
                const base = path.basename(finalName, ext);
                const coverName = `${base}-cover.${meta.cover.ext}`;
                fs.writeFileSync(path.join(uploadsDir, coverName), meta.cover.data);
                payload.cover = `/uploads/${coverName}`;
              }
            } catch (err) {
              logUpstreamError('upload:audioMeta', err);
            }
          }

          res.statusCode = 200;
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify(payload));
          return;
        }

        const parsed = JSON.parse(rawBuffer.toString('utf-8')) as {
          filename?: string;
          dataUrl?: string;
        };
        const match = parsed.dataUrl?.match(/^data:([^;]+);base64,(.+)$/);
        if (!match) {
          res.statusCode = 400;
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ ok: false, error: 'Invalid data URL' }));
          return;
        }
        const finalName = sanitizeUploadName(parsed.filename || 'avatar.png');
        const savedName = persistUpload(
          uploadsDir,
          finalName,
          Buffer.from(match[2], 'base64'),
        );
        if (!savedName) {
          res.statusCode = 415;
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ ok: false, error: 'Unsupported file type' }));
          return;
        }

        res.statusCode = 200;
        res.setHeader('Content-Type', 'application/json');
        res.end(JSON.stringify({ ok: true, url: `/uploads/${savedName}` }));
      } catch (err) {
        res.statusCode = 500;
        res.setHeader('Content-Type', 'application/json');
        res.end(
          JSON.stringify({
            ok: false,
            error: err instanceof Error ? err.message : 'Upload failed',
          }),
        );
      }
    });
  };
}
