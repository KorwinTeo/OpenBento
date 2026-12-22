import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { persistUpload, sanitizeUploadName } from '../server/handlers/upload.ts';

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
