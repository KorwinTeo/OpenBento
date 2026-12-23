import { execFile } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { promisify } from 'node:util';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { extractAudioMetadata } from './audioMetadata.ts';
import { logUpstreamError } from '../proxyFetch.ts';

const execFileAsync = promisify(execFile);

const AUDIO_EXTS = new Set(['.mp3', '.m4a', '.wav', '.flac', '.aac', '.oga', '.opus', '.ogg']);
const FASTSTART_VIDEO_EXTS = new Set(['.mp4', '.m4v', '.mov']);
const VIDEO_TRANSCODE_EXTS = new Set(['.mp4', '.m4v', '.mov', '.webm', '.ogv']);
const CONVERTIBLE_IMAGE_EXTS = new Set(['.heic', '.heif', '.tif', '.tiff', '.bmp', '.dng']);
const WEBP_TRANSCODE_EXTS = new Set([
  '.jpg',
  '.jpeg',
  '.png',
  '.bmp',
  '.tif',
  '.tiff',
  '.heic',
  '.heif',
  '.dng',
]);
const APPLE_RAW_EXTS = new Set(['.heic', '.heif', '.dng']);
const MAX_UPLOAD_BYTES = 100 * 1024 * 1024; // 100 MB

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
  '.ogv': 'video/ogg',
  '.ogg': 'audio/ogg',
  '.mp3': 'audio/mpeg',
  '.m4a': 'audio/mp4',
  '.wav': 'audio/wav',
  '.flac': 'audio/flac',
  '.aac': 'audio/aac',
  '.oga': 'audio/ogg',
  '.opus': 'audio/opus',
};

export function sanitizeUploadName(originalName: string): string {
  const parsedExt = path.extname(originalName || 'upload.bin').toLowerCase();
  const parsedBase = path
    .basename(originalName || 'upload', path.extname(originalName || 'upload.bin'))
    .replace(/[^a-zA-Z0-9._-]/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
  return `${Date.now()}-${parsedBase || 'media'}${parsedExt || '.bin'}`;
}

async function convertImageToJpeg(inputPath: string, outputPath: string): Promise<boolean> {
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
      await execFileAsync(cmd, args, { timeout: 15_000 });
      if (fs.existsSync(outputPath) && fs.statSync(outputPath).size > 0) {
        return true;
      }
    } catch {
      // Try next converter
    }
  }
  return false;
}

async function convertImageToWebp(
  inputPath: string,
  outputPath: string,
  ext: string,
): Promise<boolean> {
  let sourcePath = inputPath;
  let tmpPng: string | null = null;

  try {
    if (process.platform === 'darwin' && APPLE_RAW_EXTS.has(ext)) {
      const candidate = `${inputPath}.pre.png`;
      try {
        await execFileAsync('sips', ['-s', 'format', 'png', inputPath, '--out', candidate], {
          timeout: 15_000,
        });
        if (fs.existsSync(candidate) && fs.statSync(candidate).size > 0) {
          tmpPng = candidate;
          sourcePath = candidate;
        }
      } catch {
        // Proceed with original inputPath
      }
    }

    const attempts: Array<{ cmd: string; args: string[] }> = [
      {
        cmd: 'magick',
        args: [sourcePath, '-auto-orient', '-resize', '2400x2400>', '-quality', '82', outputPath],
      },
      {
        cmd: 'ffmpeg',
        args: [
          '-y',
          '-i',
          sourcePath,
          '-vf',
          "scale='min(2400,iw)':'min(2400,ih)':force_original_aspect_ratio=decrease",
          '-c:v',
          'libwebp',
          '-quality',
          '82',
          '-compression_level',
          '4',
          outputPath,
        ],
      },
      {
        cmd: 'cwebp',
        args: ['-q', '82', '-m', '4', sourcePath, '-o', outputPath],
      },
    ];

    for (const { cmd, args } of attempts) {
      try {
        await execFileAsync(cmd, args, { timeout: 20_000 });
        if (fs.existsSync(outputPath) && fs.statSync(outputPath).size > 0) {
          return true;
        }
      } catch {
        // Try next converter
      }
    }
    return false;
  } finally {
    if (tmpPng) {
      try {
        if (fs.existsSync(tmpPng)) fs.unlinkSync(tmpPng);
      } catch {
        // ignore cleanup error
      }
    }
  }
}

export interface VideoProbeInfo {
  durationSec: number | null;
  width: number | null;
  height: number | null;
  codec: string | null;
  pixFmt: string | null;
  bitrateKbps: number | null;
}

export function parseFfmpegProbeStderr(stderr: string): VideoProbeInfo | null {
  if (!stderr) return null;

  let durationSec: number | null = null;
  const durMatch = stderr.match(/Duration:\s*(\d+):(\d+):(\d+(?:\.\d+)?)/);
  if (durMatch) {
    durationSec =
      Number.parseInt(durMatch[1], 10) * 3600 +
      Number.parseInt(durMatch[2], 10) * 60 +
      Number.parseFloat(durMatch[3]);
  }

  let bitrateKbps: number | null = null;
  const brMatch = stderr.match(/bitrate:\s*(\d+)\s*kb\/s/);
  if (brMatch) {
    bitrateKbps = Number.parseInt(brMatch[1], 10);
  }

  let codec: string | null = null;
  let pixFmt: string | null = null;
  let width: number | null = null;
  let height: number | null = null;

  const streamMatch = stderr.match(
    /Stream\s+#\d+:\d+[^:]*:\s*Video:\s*([a-zA-Z0-9_]+)(?:\([^)]*\)|[^,\n])*,\s*([a-zA-Z0-9_]+)(?:\([^)]*\)|[^,\n])*,\s*(\d{2,5})x(\d{2,5})/,
  );
  if (streamMatch) {
    codec = streamMatch[1].toLowerCase();
    pixFmt = streamMatch[2].toLowerCase();
    width = Number.parseInt(streamMatch[3], 10);
    height = Number.parseInt(streamMatch[4], 10);
  } else {
    const dimMatch = stderr.match(/Video:.*?(\d{2,5})x(\d{2,5})/);
    if (dimMatch) {
      width = Number.parseInt(dimMatch[1], 10);
      height = Number.parseInt(dimMatch[2], 10);
    }
    const codecMatch = stderr.match(/Video:\s*([a-zA-Z0-9_]+)/);
    if (codecMatch) {
      codec = codecMatch[1].toLowerCase();
    }
  }

  if (
    durationSec === null &&
    bitrateKbps === null &&
    codec === null &&
    width === null &&
    height === null
  ) {
    return null;
  }

  return { durationSec, width, height, codec, pixFmt, bitrateKbps };
}

async function probeVideoWithFfmpeg(filePath: string): Promise<VideoProbeInfo | null> {
  let stderr = '';
  try {
    const result = await execFileAsync('ffmpeg', ['-i', filePath], {
      timeout: 10_000,
      maxBuffer: 4 * 1024 * 1024,
    });
    stderr = String(result.stderr ?? '');
  } catch (err) {
    const e = err as { stderr?: Buffer | string };
    stderr = String(e.stderr ?? '');
  }

  return parseFfmpegProbeStderr(stderr);
}

function needsWebTranscode(ext: string, info: VideoProbeInfo | null): boolean {
  if (!FASTSTART_VIDEO_EXTS.has(ext) || !info) return true;
  if ((info.width ?? 0) > 1920 || (info.height ?? 0) > 1920) return true;
  if (info.codec !== 'h264') return true;
  if (info.pixFmt && !info.pixFmt.startsWith('yuv420p')) return true;
  if ((info.bitrateKbps ?? 0) > 6000) return true;
  return false;
}

async function transcodeVideoForWeb(
  inputPath: string,
  outputPath: string,
  inputInfo: VideoProbeInfo | null,
): Promise<boolean> {
  const rawThreads = Number.parseInt(process.env.FFMPEG_THREADS || '', 10);
  const threadArgs =
    Number.isFinite(rawThreads) && rawThreads >= 1 && rawThreads <= 16
      ? ['-threads', String(rawThreads)]
      : [];

  try {
    await execFileAsync(
      'ffmpeg',
      [
        '-y',
        '-err_detect',
        'ignore_err',
        '-i',
        inputPath,
        '-map',
        '0:v:0',
        '-map',
        '0:a:0?',
        '-vf',
        "scale='min(1920,iw)':'min(1920,ih)':force_original_aspect_ratio=decrease:flags=lanczos+accurate_rnd+full_chroma_int,scale=trunc(iw/2)*2:trunc(ih/2)*2",
        '-c:v',
        'libx264',
        '-tag:v',
        'avc1',
        ...threadArgs,
        '-preset',
        'fast',
        '-crf',
        '24',
        '-maxrate',
        '3500k',
        '-bufsize',
        '7000k',
        '-pix_fmt',
        'yuv420p',
        '-profile:v',
        'high',
        '-level',
        '4.1',
        '-c:a',
        'aac',
        '-b:a',
        '128k',
        '-ac',
        '2',
        '-max_muxing_queue_size',
        '1024',
        '-movflags',
        '+faststart',
        outputPath,
      ],
      { timeout: 120_000, maxBuffer: 10 * 1024 * 1024 },
    );
    if (!fs.existsSync(outputPath) || fs.statSync(outputPath).size <= 0) {
      return false;
    }

    if (inputInfo?.durationSec && inputInfo.durationSec > 1) {
      const outInfo = await probeVideoWithFfmpeg(outputPath);
      if (!outInfo?.durationSec || outInfo.durationSec < inputInfo.durationSec * 0.85) {
        logUpstreamError(
          'upload:videoTranscodeTruncated',
          new Error(
            `Output duration ${outInfo?.durationSec ?? 'unknown'}s < 85% of input ${inputInfo.durationSec}s`,
          ),
        );
        try {
          if (fs.existsSync(outputPath)) fs.unlinkSync(outputPath);
        } catch {
          // ignore cleanup error
        }
        return false;
      }
    }

    return true;
  } catch (err) {
    logUpstreamError('upload:videoTranscode', err);
    try {
      if (fs.existsSync(outputPath)) fs.unlinkSync(outputPath);
    } catch {
      // ignore cleanup error
    }
    return false;
  }
}

async function extractVideoPoster(
  inputPath: string,
  outputPath: string,
): Promise<boolean> {
  const attempts = [
    [
      '-y',
      '-ss',
      '00:00:00.2',
      '-i',
      inputPath,
      '-frames:v',
      '1',
      '-vf',
      "scale='min(1280,iw)':'min(1280,ih)':force_original_aspect_ratio=decrease:flags=lanczos",
      '-c:v',
      'libwebp',
      '-quality',
      '82',
      outputPath,
    ],
    [
      '-y',
      '-i',
      inputPath,
      '-frames:v',
      '1',
      '-vf',
      "scale='min(1280,iw)':'min(1280,ih)':force_original_aspect_ratio=decrease:flags=lanczos",
      '-c:v',
      'libwebp',
      '-quality',
      '82',
      outputPath,
    ],
  ];

  for (const args of attempts) {
    try {
      await execFileAsync('ffmpeg', args, { timeout: 20_000 });
      if (fs.existsSync(outputPath) && fs.statSync(outputPath).size > 0) {
        return true;
      }
    } catch (err) {
      logUpstreamError('upload:videoPoster', err);
    }
  }
  return false;
}

async function applyVideoFaststart(
  inputPath: string,
  outputPath: string,
): Promise<boolean> {
  try {
    await execFileAsync(
      'ffmpeg',
      ['-y', '-i', inputPath, '-c', 'copy', '-movflags', '+faststart', outputPath],
      { timeout: 20_000 },
    );
    return fs.existsSync(outputPath) && fs.statSync(outputPath).size > 0;
  } catch (err) {
    logUpstreamError('upload:videoFaststart', err);
    return false;
  }
}

async function safeUnlink(filePath: string): Promise<void> {
  try {
    await fs.promises.unlink(filePath);
  } catch {
    // ignore cleanup error
  }
}

export async function persistUploadFromFile(
  uploadsDir: string,
  finalName: string,
  srcPath: string,
): Promise<string | null> {
  const ext = path.extname(finalName).toLowerCase();

  if (VIDEO_TRANSCODE_EXTS.has(ext)) {
    const base = path.basename(finalName, ext);
    const mp4Name = `${base}.mp4`;
    const outMp4 = path.join(uploadsDir, mp4Name);
    const outOrig = path.join(uploadsDir, finalName);

    const inputInfo = await probeVideoWithFfmpeg(srcPath);
    if (needsWebTranscode(ext, inputInfo)) {
      if (await transcodeVideoForWeb(srcPath, outMp4, inputInfo)) {
        return mp4Name;
      }
      await safeUnlink(outMp4);
    }
    if (FASTSTART_VIDEO_EXTS.has(ext) && (await applyVideoFaststart(srcPath, outOrig))) {
      return finalName;
    }

    await fs.promises.copyFile(srcPath, outOrig);
    return finalName;
  }

  if (WEBP_TRANSCODE_EXTS.has(ext)) {
    const base = path.basename(finalName, ext);
    const webpName = `${base}.webp`;
    const outWebp = path.join(uploadsDir, webpName);
    const jpgName = `${base}.jpg`;
    const outJpg = path.join(uploadsDir, jpgName);

    if (await convertImageToWebp(srcPath, outWebp, ext)) {
      return webpName;
    }
    if (CONVERTIBLE_IMAGE_EXTS.has(ext) && (await convertImageToJpeg(srcPath, outJpg))) {
      return jpgName;
    }

    if (UPLOAD_MIME[ext]) {
      await fs.promises.copyFile(srcPath, path.join(uploadsDir, finalName));
      return finalName;
    }
    return null;
  }

  if (!UPLOAD_MIME[ext]) return null;
  await fs.promises.copyFile(srcPath, path.join(uploadsDir, finalName));
  return finalName;
}

export async function persistUpload(
  uploadsDir: string,
  finalName: string,
  buffer: Buffer,
): Promise<string | null> {
  const ext = path.extname(finalName).toLowerCase();
  if (!VIDEO_TRANSCODE_EXTS.has(ext) && !WEBP_TRANSCODE_EXTS.has(ext)) {
    if (!UPLOAD_MIME[ext]) return null;
    await fs.promises.writeFile(path.join(uploadsDir, finalName), buffer);
    return finalName;
  }

  const base = path.basename(finalName, ext);
  const tmpIn = path.join(uploadsDir, `.tmp-${process.pid}-${Date.now()}-${base}${ext}`);
  try {
    await fs.promises.writeFile(tmpIn, buffer);
    return await persistUploadFromFile(uploadsDir, finalName, tmpIn);
  } finally {
    await safeUnlink(tmpIn);
  }
}

function pipeReadStream(stream: fs.ReadStream, res: ServerResponse): void {
  stream.on('error', () => {
    if (!res.headersSent) {
      res.statusCode = 500;
      res.setHeader('Content-Type', 'text/plain; charset=utf-8');
      res.end('Internal server error');
      return;
    }
    res.end();
  });
  res.on('close', () => stream.destroy());
  stream.pipe(res);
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
    const isHead = req.method === 'HEAD';

    res.setHeader('Content-Type', contentType);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    if (ext === '.svg') {
      res.setHeader('Content-Security-Policy', 'sandbox');
    }
    res.setHeader('Accept-Ranges', 'bytes');
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');

    if (range) {
      const match = range.match(/bytes=(\d*)-(\d*)/);
      if (match && (match[1] || match[2])) {
        let start: number;
        let end: number;
        if (!match[1] && match[2]) {
          // Suffix byte-range-spec: bytes=-N
          const suffix = Number.parseInt(match[2], 10);
          start = Math.max(0, fileSize - suffix);
          end = fileSize - 1;
        } else {
          start = Number.parseInt(match[1], 10);
          end = match[2] ? Number.parseInt(match[2], 10) : fileSize - 1;
        }

        if (
          Number.isNaN(start) ||
          Number.isNaN(end) ||
          fileSize === 0 ||
          start < 0 ||
          start >= fileSize ||
          end < start
        ) {
          res.statusCode = 416;
          res.setHeader('Content-Range', `bytes */${fileSize}`);
          res.end();
          return;
        }

        const safeEnd = Math.min(end, fileSize - 1);
        res.statusCode = 206;
        res.setHeader('Content-Range', `bytes ${start}-${safeEnd}/${fileSize}`);
        res.setHeader('Content-Length', String(safeEnd - start + 1));
        if (isHead) {
          res.end();
          return;
        }
        pipeReadStream(fs.createReadStream(targetPath, { start, end: safeEnd }), res);
        return;
      }
    }

    res.statusCode = 200;
    res.setHeader('Content-Length', String(fileSize));
    if (isHead) {
      res.end();
      return;
    }
    pipeReadStream(fs.createReadStream(targetPath), res);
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

    const finalizeSavedUpload = async (
      finalName: string,
      ext: string,
      savedName: string | null,
    ): Promise<void> => {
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

      if (VIDEO_TRANSCODE_EXTS.has(ext)) {
        const savedExt = path.extname(savedName).toLowerCase();
        const savedBase = path.basename(savedName, savedExt);
        const posterName = `${savedBase}-poster.webp`;
        const savedVideoPath = path.join(uploadsDir, savedName);
        const posterPath = path.join(uploadsDir, posterName);
        if (await extractVideoPoster(savedVideoPath, posterPath)) {
          payload.cover = `/uploads/${posterName}`;
        }
      }

      if (AUDIO_EXTS.has(ext)) {
        try {
          const audioBuf = await fs.promises.readFile(path.join(uploadsDir, savedName));
          const meta = extractAudioMetadata(audioBuf);
          if (meta.title) payload.title = meta.title;
          if (meta.artist) payload.artist = meta.artist;
          if (meta.cover && meta.cover.data.length > 0) {
            const base = path.basename(finalName, ext);
            const coverExt = meta.cover.ext.startsWith('.')
              ? meta.cover.ext
              : `.${meta.cover.ext}`;
            const savedCover = await persistUpload(
              uploadsDir,
              `${base}-cover${coverExt}`,
              meta.cover.data,
            );
            if (savedCover) {
              payload.cover = `/uploads/${savedCover}`;
            }
          }
        } catch (err) {
          logUpstreamError('upload:audioMeta', err);
        }
      }

      res.statusCode = 200;
      res.setHeader('Content-Type', 'application/json');
      res.end(JSON.stringify(payload));
    };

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
      fs.mkdirSync(uploadsDir, { recursive: true });
      const tmpUploadPath = path.join(
        uploadsDir,
        `.upload-${process.pid}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}${ext || '.bin'}`,
      );
      const ws = fs.createWriteStream(tmpUploadPath);
      let totalBytes = 0;
      let aborted = false;
      let completed = false;

      const abortUpload = (statusCode?: number, errorMsg?: string) => {
        if (aborted) return;
        aborted = true;
        ws.destroy();
        void safeUnlink(tmpUploadPath);
        if (statusCode && !res.headersSent) {
          res.statusCode = statusCode;
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ ok: false, error: errorMsg }));
        }
      };

      req.on('error', () => abortUpload());
      req.on('close', () => {
        if (!completed && !aborted) abortUpload();
      });
      ws.on('error', (err) => {
        abortUpload(500, err instanceof Error ? err.message : 'Upload write failed');
      });

      req.on('data', (chunk: Buffer) => {
        if (aborted) return;
        totalBytes += chunk.length;
        if (totalBytes > MAX_UPLOAD_BYTES) {
          abortUpload(413, 'File too large');
          req.destroy();
          return;
        }
        if (!ws.write(chunk)) {
          req.pause();
          ws.once('drain', () => {
            if (!aborted) req.resume();
          });
        }
      });

      req.on('end', () => {
        if (aborted) return;
        ws.end();
      });

      ws.on('finish', () => {
        if (aborted) return;
        completed = true;
        void (async () => {
          try {
            const savedName = await persistUploadFromFile(uploadsDir, finalName, tmpUploadPath);
            await finalizeSavedUpload(finalName, ext, savedName);
          } catch (err) {
            if (!res.headersSent) {
              res.statusCode = 500;
              res.setHeader('Content-Type', 'application/json');
            }
            res.end(
              JSON.stringify({
                ok: false,
                error: err instanceof Error ? err.message : 'Upload failed',
              }),
            );
          } finally {
            await safeUnlink(tmpUploadPath);
          }
        })();
      });
      return;
    }

    const chunks: Buffer[] = [];
    let totalBytes = 0;
    let aborted = false;
    req.on('error', () => {
      aborted = true;
    });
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
      void (async () => {
        try {
          const rawBuffer = Buffer.concat(chunks);
          fs.mkdirSync(uploadsDir, { recursive: true });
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
          const savedName = await persistUpload(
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
          if (!res.headersSent) {
            res.statusCode = 500;
            res.setHeader('Content-Type', 'application/json');
          }
          res.end(
            JSON.stringify({
              ok: false,
              error: err instanceof Error ? err.message : 'Upload failed',
            }),
          );
        }
      })();
    });
  };
}
