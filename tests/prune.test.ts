import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { findUnreferencedUploads } from '../scripts/prune.mjs';

test('findUnreferencedUploads detects unused files, respects encoded URLs, and skips dotfiles', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'bento-prune-test-'));
  try {
    fs.writeFileSync(path.join(tmpDir, '.gitkeep'), '');
    fs.writeFileSync(path.join(tmpDir, 'used.webp'), 'ok');
    fs.writeFileSync(path.join(tmpDir, 'my photo.webp'), 'ok');
    fs.writeFileSync(path.join(tmpDir, 'orphan.png'), 'unused');

    const pageRaw = JSON.stringify({
      items: [
        { image: '/uploads/used.webp' },
        { image: `/uploads/${encodeURIComponent('my photo.webp')}` },
      ],
    });

    const unused = findUnreferencedUploads(tmpDir, pageRaw);
    assert.deepEqual(
      unused.map((item) => item.name),
      ['orphan.png'],
    );
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
