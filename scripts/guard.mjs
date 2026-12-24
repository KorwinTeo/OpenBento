import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');

const failures = [];

function fail(check, message) {
  failures.push(`[FAIL] ${check}: ${message}`);
}

function pass(check) {
  console.log(`[PASS] ${check}`);
}

function readUtf8(relPath) {
  return fs.readFileSync(path.join(rootDir, relPath), 'utf8');
}

function walkFiles(dirPath, predicate = () => true) {
  if (!fs.existsSync(dirPath)) return [];
  const results = [];
  for (const entry of fs.readdirSync(dirPath, { withFileTypes: true })) {
    const full = path.join(dirPath, entry.name);
    if (entry.isDirectory()) {
      results.push(...walkFiles(full, predicate));
    } else if (entry.isFile() && predicate(full)) {
      results.push(full);
    }
  }
  return results;
}

// 1. Architecture boundary: src/core/ must not import from ../widgets/ except *Icon*
{
  const coreFiles = walkFiles(path.join(rootDir, 'src/core'), (f) =>
    /\.(ts|tsx)$/.test(f),
  );
  const badImports = [];
  const importRe = /from\s+['"]\.\.\/widgets\/([^'"]+)['"]/g;
  for (const file of coreFiles) {
    const content = fs.readFileSync(file, 'utf8');
    let m;
    while ((m = importRe.exec(content)) !== null) {
      const target = m[1];
      if (!/Icon/i.test(target)) {
        badImports.push(`${path.relative(rootDir, file)} -> ../widgets/${target}`);
      }
    }
  }
  if (badImports.length > 0) {
    fail(
      'architecture-boundary',
      `src/core/ should not import non-Icon widget modules:\n  - ${badImports.join('\n  - ')}`,
    );
  } else {
    pass('architecture-boundary');
  }
}

// 2. Sticky image error state: forbid setFailed(true) in widget views
{
  const viewFiles = walkFiles(path.join(rootDir, 'src/widgets'), (f) =>
    f.includes(`${path.sep}views${path.sep}`) && /\.(ts|tsx)$/.test(f),
  );
  const hits = [];
  for (const file of viewFiles) {
    const content = fs.readFileSync(file, 'utf8');
    if (content.includes('setFailed(true)')) {
      hits.push(path.relative(rootDir, file));
    }
  }
  if (hits.length > 0) {
    fail(
      'no-sticky-image-error',
      `Use failedSrc === src instead of setFailed(true) in:\n  - ${hits.join('\n  - ')}`,
    );
  } else {
    pass('no-sticky-image-error');
  }
}

// 3. Lazy video: MediaSlot.tsx must not hardcode autoPlay on <video>
{
  const mediaSlot = readUtf8('src/sdk/primitives/MediaSlot.tsx');
  const videoTagMatches = mediaSlot.match(/<video[\s\S]*?>/g) ?? [];
  const hasHardcodedAutoPlay = videoTagMatches.some((tag) =>
    /\bautoPlay\b/.test(tag),
  );
  if (hasHardcodedAutoPlay) {
    fail(
      'lazy-video-autoplay',
      'src/sdk/primitives/MediaSlot.tsx must not hardcode autoPlay on <video>; let IntersectionObserver play it.',
    );
  } else {
    pass('lazy-video-autoplay');
  }
}

// 4. URL security: EditorControls.tsx must use allowlist (normalizeMediaUrl), not javascript: blocklist
{
  const editorControls = readUtf8('src/sdk/primitives/EditorControls.tsx');
  if (/javascript:/i.test(editorControls)) {
    fail(
      'url-allowlist-security',
      'src/sdk/primitives/EditorControls.tsx must use normalizeMediaUrl allowlist instead of a javascript: blocklist.',
    );
  } else if (!editorControls.includes('normalizeMediaUrl')) {
    fail(
      'url-allowlist-security',
      'src/sdk/primitives/EditorControls.tsx should validate URLs with normalizeMediaUrl.',
    );
  } else {
    pass('url-allowlist-security');
  }
}

// 5. Contrast check in music and calendar views
{
  const targets = [
    'src/widgets/music/views/Views.tsx',
    'src/widgets/calendar/views/Views.tsx',
  ];
  const forbidden = ['text-[#A3A3A3]', 'text-[#8A8A8A]', 'text-[#FF3B30]'];
  const hits = [];
  for (const rel of targets) {
    const content = readUtf8(rel);
    for (const token of forbidden) {
      if (content.includes(token)) {
        hits.push(`${rel} contains ${token}`);
      }
    }
  }
  if (hits.length > 0) {
    fail('color-contrast', hits.join('; '));
  } else {
    pass('color-contrast');
  }
}

// 6. Upload size hygiene in public/uploads/
{
  const uploadsDir = path.join(rootDir, 'public/uploads');
  const MAX_IMAGE_BYTES = 1.5 * 1024 * 1024;
  const MAX_VIDEO_BYTES = 10 * 1024 * 1024;
  const oversized = [];
  if (fs.existsSync(uploadsDir)) {
    for (const name of fs.readdirSync(uploadsDir)) {
      if (name.startsWith('.')) continue;
      const full = path.join(uploadsDir, name);
      const stat = fs.statSync(full);
      if (!stat.isFile()) continue;
      const ext = path.extname(name).toLowerCase();
      const isVideo = /\.(mp4|webm|mov|m4v)$/.test(ext);
      const isImage = /\.(png|jpe?g|webp|gif|heic|heif|avif)$/.test(ext);
      if (isVideo && stat.size > MAX_VIDEO_BYTES) {
        oversized.push(`${name} (${(stat.size / 1024 / 1024).toFixed(2)} MB > 10 MB video limit)`);
      } else if (isImage && stat.size > MAX_IMAGE_BYTES) {
        oversized.push(`${name} (${(stat.size / 1024 / 1024).toFixed(2)} MB > 1.5 MB image limit)`);
      }
    }
  }
  if (oversized.length > 0) {
    fail(
      'upload-size-hygiene',
      `Oversized files in public/uploads/ (compress or host on R2):\n  - ${oversized.join('\n  - ')}`,
    );
  } else {
    pass('upload-size-hygiene');
  }
}

if (failures.length > 0) {
  console.error('\nOpenBento guard checks failed:\n');
  for (const line of failures) console.error(line);
  process.exit(1);
}

// 7. Run unit tests & production build
console.log('\n[RUN] npm test');
const testRes = spawnSync('npm', ['test'], {
  cwd: rootDir,
  stdio: 'inherit',
  shell: process.platform === 'win32',
});
if (testRes.status !== 0) {
  process.exit(testRes.status ?? 1);
}

console.log('\n[RUN] npm run build');
const buildRes = spawnSync('npm', ['run', 'build'], {
  cwd: rootDir,
  stdio: 'inherit',
  shell: process.platform === 'win32',
});
if (buildRes.status !== 0) {
  process.exit(buildRes.status ?? 1);
}

console.log('\nAll OpenBento guard checks, tests, and build passed.');
