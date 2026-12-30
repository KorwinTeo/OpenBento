import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { parseGithubTarget, resolveGithubUrl } from '../src/widgets/github/fetchGithubData.ts';

test('legacy GitHub cards use profileUrl while an edited url takes precedence', () => {
  const profileUrl = 'https://github.com/torvalds';
  const url = 'https://github.com/torvalds/linux';
  assert.equal(resolveGithubUrl({ profileUrl }), profileUrl);
  assert.equal(resolveGithubUrl({ url, profileUrl }), url);
  assert.equal(resolveGithubUrl({ profileUrl: 'https://example.org' }), '');
  assert.equal(parseGithubTarget(resolveGithubUrl({})), null);
});

test('reset creates a GitHub card with a usable canonical url', () => {
  // Run the real reset script only in a disposable directory, never on the user's page.
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'openbento-reset-'));
  try {
    fs.mkdirSync(path.join(root, 'scripts'));
    fs.mkdirSync(path.join(root, 'src/data'), { recursive: true });
    const script = path.join(root, 'scripts/reset.mjs');
    fs.copyFileSync(new URL('../scripts/reset.mjs', import.meta.url), script);
    execFileSync(process.execPath, [script, '--yes'], { cwd: root });
    const page = JSON.parse(fs.readFileSync(path.join(root, 'src/data/page.data.json'), 'utf8'));
    const card = page.sections[0].items.find((item: { widget: string }) => item.widget === 'github');
    assert.ok(card?.data.url);
    assert.equal(parseGithubTarget(card.data.url)?.username, card.data.username);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});
