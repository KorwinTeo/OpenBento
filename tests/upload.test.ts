import http from 'node:http';
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  createUploadsStaticHandler,
  parseFfmpegProbeStderr,
  persistUpload,
  sanitizeUploadName,
} from '../server/handlers/upload.ts';

test('sanitizeUploadName removes unsafe characters and keeps extension', () => {
  const safe = sanitizeUploadName('../../我的 照片 (1).PNG');
  assert.match(safe, /^\d+-1\.png$/);
  assert.equal(safe.includes('..'), false);
  assert.equal(safe.includes('/'), false);
});

test('persistUpload transcodes PNG to WebP, preserves SVG, and rejects unsupported types', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'bento-upload-test-'));
  try {
    // 1x1 red PNG
    const pngBuf = Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
      'base64',
    );
    const savedPng = await persistUpload(tmpDir, '100-sample.png', pngBuf);
    assert.ok(savedPng);
    assert.equal(path.extname(savedPng), '.webp');
    const webpHeader = fs.readFileSync(path.join(tmpDir, savedPng)).subarray(0, 12).toString('ascii');
    assert.ok(webpHeader.startsWith('RIFF') && webpHeader.includes('WEBP'));

    // SVG should pass through untouched
    const svgBuf = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"></svg>');
    const savedSvg = await persistUpload(tmpDir, '101-icon.svg', svgBuf);
    assert.equal(savedSvg, '101-icon.svg');

    // Unsupported executable extension should be rejected
    const exeSaved = await persistUpload(tmpDir, '102-bad.exe', Buffer.from('MZ'));
    assert.equal(exeSaved, null);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

function hasFfmpeg(): boolean {
  try {
    execFileSync('ffmpeg', ['-version'], { stdio: 'ignore' });
    return true;
  } catch {
    return false;
  }
}

test('persistUpload downscales 2560x1440 video to <=1920 with faststart', async (t) => {
  if (!hasFfmpeg()) {
    t.skip('ffmpeg not available');
    return;
  }

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'bento-video-test-'));
  try {
    const srcPath = path.join(tmpDir, 'input.mp4');
    execFileSync(
      'ffmpeg',
      [
        '-y',
        '-f',
        'lavfi',
        '-i',
        'color=c=blue:s=2560x1440:d=0.5',
        '-c:v',
        'libx264',
        '-pix_fmt',
        'yuv420p',
        srcPath,
      ],
      { stdio: 'ignore' },
    );

    const srcBuf = fs.readFileSync(srcPath);
    const saved = await persistUpload(tmpDir, '200-sample.mp4', srcBuf);
    assert.equal(saved, '200-sample.mp4');

    const outPath = path.join(tmpDir, saved!);
    const outBuf = fs.readFileSync(outPath);

    // Check faststart: moov atom appears before mdat atom
    const moovIdx = outBuf.indexOf(Buffer.from('moov'));
    const mdatIdx = outBuf.indexOf(Buffer.from('mdat'));
    assert.ok(moovIdx > 0, 'expected moov atom in output MP4');
    assert.ok(mdatIdx > 0, 'expected mdat atom in output MP4');
    assert.ok(moovIdx < mdatIdx, 'expected moov atom before mdat atom (faststart)');

    // Check dimensions using ffmpeg -i stderr (no ffprobe)
    let probeOutput = '';
    try {
      execFileSync('ffmpeg', ['-i', outPath], { stdio: ['ignore', 'pipe', 'pipe'] });
    } catch (err) {
      const e = err as { stderr?: Buffer | string };
      probeOutput = String(e.stderr ?? '');
    }
    const dimMatch = probeOutput.match(/Video:.*?(\d{2,5})x(\d{2,5})/);
    assert.ok(dimMatch, `expected video dimensions in ffmpeg output: ${probeOutput}`);
    const width = Number.parseInt(dimMatch[1], 10);
    const height = Number.parseInt(dimMatch[2], 10);
    assert.ok(width <= 1920, `expected width <= 1920, got ${width}`);
    assert.ok(height <= 1920, `expected height <= 1920, got ${height}`);
    assert.equal(width, 1920);
    assert.equal(height, 1080);

    const durMatch = probeOutput.match(/Duration:\s*(\d+):(\d+):(\d+(?:\.\d+)?)/);
    assert.ok(durMatch, `expected duration in ffmpeg output: ${probeOutput}`);
    const outDurationSec =
      Number.parseInt(durMatch[1], 10) * 3600 +
      Number.parseInt(durMatch[2], 10) * 60 +
      Number.parseFloat(durMatch[3]);
    assert.ok(outDurationSec >= 0.4, `expected preserved duration >= 0.4s, got ${outDurationSec}s`);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('persistUpload preserves web-ready 1280x720 H.264 MP4 with faststart and full duration', async (t) => {
  if (!hasFfmpeg()) {
    t.skip('ffmpeg not available');
    return;
  }

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'bento-video-ready-test-'));
  try {
    const srcPath = path.join(tmpDir, 'ready.mp4');
    execFileSync(
      'ffmpeg',
      [
        '-y',
        '-f',
        'lavfi',
        '-i',
        'color=c=green:s=1280x720:d=1.5',
        '-c:v',
        'libx264',
        '-pix_fmt',
        'yuv420p',
        srcPath,
      ],
      { stdio: 'ignore' },
    );

    const srcBuf = fs.readFileSync(srcPath);
    const saved = await persistUpload(tmpDir, '201-ready.mp4', srcBuf);
    assert.equal(saved, '201-ready.mp4');

    const outPath = path.join(tmpDir, saved!);
    const outBuf = fs.readFileSync(outPath);

    const moovIdx = outBuf.indexOf(Buffer.from('moov'));
    const mdatIdx = outBuf.indexOf(Buffer.from('mdat'));
    assert.ok(moovIdx > 0 && mdatIdx > 0 && moovIdx < mdatIdx, 'expected faststart layout');

    let probeOutput = '';
    try {
      execFileSync('ffmpeg', ['-i', outPath], { stdio: ['ignore', 'pipe', 'pipe'] });
    } catch (err) {
      const e = err as { stderr?: Buffer | string };
      probeOutput = String(e.stderr ?? '');
    }
    const durMatch = probeOutput.match(/Duration:\s*(\d+):(\d+):(\d+(?:\.\d+)?)/);
    assert.ok(durMatch, `expected duration in ffmpeg output: ${probeOutput}`);
    const outDurationSec =
      Number.parseInt(durMatch[1], 10) * 3600 +
      Number.parseInt(durMatch[2], 10) * 60 +
      Number.parseFloat(durMatch[3]);
    assert.ok(outDurationSec >= 1.4, `expected full duration >= 1.4s, got ${outDurationSec}s`);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('parseFfmpegProbeStderr parses HEVC, H.264, and ignores empty stderr', () => {
  assert.equal(parseFfmpegProbeStderr(''), null);
  assert.equal(parseFfmpegProbeStderr('no media info here'), null);

  const hevcSample = `
    Duration: 00:00:20.69, start: 0.000000, bitrate: 3262 kb/s
    Stream #0:0[0x1](und): Video: hevc (Main) (hvc1 / 0x31637668), yuv420p(tv, bt709, progressive), 2560x1440, 3204 kb/s, 60 fps
  `;
  const hevcInfo = parseFfmpegProbeStderr(hevcSample);
  assert.deepEqual(hevcInfo, {
    durationSec: 20.69,
    width: 2560,
    height: 1440,
    codec: 'hevc',
    pixFmt: 'yuv420p',
    bitrateKbps: 3262,
  });

  const h264Sample = `
    Duration: 00:01:05.50, start: 0.000000, bitrate: 4800 kb/s
    Stream #0:0(und): Video: h264 (High) (avc1 / 0x31637661), yuv420p(tv, bt709), 1920x1080 [SAR 1:1 DAR 16:9], 4672 kb/s
  `;
  const h264Info = parseFfmpegProbeStderr(h264Sample);
  assert.deepEqual(h264Info, {
    durationSec: 65.5,
    width: 1920,
    height: 1080,
    codec: 'h264',
    pixFmt: 'yuv420p',
    bitrateKbps: 4800,
  });
});

test('persistUpload treats .ogg as audio passthrough without video transcoding', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'bento-ogg-test-'));
  try {
    const fakeOgg = Buffer.from('OggS-fake-audio-content');
    const saved = await persistUpload(tmpDir, '300-voice.ogg', fakeOgg);
    assert.equal(saved, '300-voice.ogg');
    assert.deepEqual(fs.readFileSync(path.join(tmpDir, saved!)), fakeOgg);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('createUploadsStaticHandler supports HEAD, suffix Range, and returns 416 for invalid Range', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'bento-static-test-'));
  const handler = createUploadsStaticHandler(tmpDir);
  const server = http.createServer((req, res) => {
    handler(req, res, () => {
      res.statusCode = 404;
      res.end('Not found');
    });
  });

  try {
    const sample = Buffer.from('0123456789abcdef');
    fs.writeFileSync(path.join(tmpDir, 'sample.mp4'), sample);
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    const addr = server.address();
    assert.ok(addr && typeof addr === 'object');
    const baseUrl = `http://127.0.0.1:${addr.port}`;

    // HEAD request
    const headRes = await fetch(`${baseUrl}/sample.mp4`, { method: 'HEAD' });
    assert.equal(headRes.status, 200);
    assert.equal(headRes.headers.get('content-length'), String(sample.length));
    assert.equal((await headRes.arrayBuffer()).byteLength, 0);

    // Suffix Range: bytes=-4
    const suffixRes = await fetch(`${baseUrl}/sample.mp4`, {
      headers: { Range: 'bytes=-4' },
    });
    assert.equal(suffixRes.status, 206);
    assert.equal(suffixRes.headers.get('content-range'), 'bytes 12-15/16');
    assert.equal(await suffixRes.text(), 'cdef');

    // Out-of-bounds Range
    const invalidRes = await fetch(`${baseUrl}/sample.mp4`, {
      headers: { Range: 'bytes=999-1000' },
    });
    assert.equal(invalidRes.status, 416);
    assert.equal(invalidRes.headers.get('content-range'), 'bytes */16');
  } finally {
    server.close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
