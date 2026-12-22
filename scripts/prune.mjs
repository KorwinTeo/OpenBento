import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * Scan `uploadsDir` for non-dotfile regular files that are not referenced
 * in `pageRaw` (either literally or URL-encoded).
 */
export function findUnreferencedUploads(uploadsDir, pageRaw) {
  if (!fs.existsSync(uploadsDir)) return [];
  const unused = [];

  for (const entry of fs.readdirSync(uploadsDir)) {
    if (entry.startsWith('.')) continue;
    const full = path.join(uploadsDir, entry);
    const stat = fs.statSync(full);
    if (!stat.isFile()) continue;

    const rel = `/uploads/${entry}`;
    const enc = `/uploads/${encodeURIComponent(entry)}`;
    if (!pageRaw.includes(rel) && !pageRaw.includes(enc)) {
      unused.push({ name: entry, full, size: stat.size });
    }
  }

  return unused;
}

function runCli() {
  const __dirname = path.dirname(fileURLToPath(import.meta.url));
  const rootDir = path.resolve(__dirname, '..');
  const dataFilePath = path.resolve(rootDir, 'src/data/page.data.json');
  const uploadsDir = path.resolve(rootDir, 'public/uploads');

  const args = new Set(process.argv.slice(2));
  const confirmed = args.has('--yes') || args.has('-y');

  if (!fs.existsSync(dataFilePath)) {
    console.error('Could not find src/data/page.data.json');
    process.exit(1);
  }

  if (!fs.existsSync(uploadsDir)) {
    console.log('public/uploads/ does not exist. Nothing to prune.');
    process.exit(0);
  }

  const pageRaw = fs.readFileSync(dataFilePath, 'utf8');
  const unused = findUnreferencedUploads(uploadsDir, pageRaw);

  if (unused.length === 0) {
    console.log('No unreferenced files found in public/uploads/. Everything is clean.');
    process.exit(0);
  }

  const unusedBytes = unused.reduce((acc, item) => acc + item.size, 0);
  const totalMb = (unusedBytes / 1024 / 1024).toFixed(2);

  if (!confirmed) {
    console.log(`Found ${unused.length} unreferenced file(s) in public/uploads/ (${totalMb} MB):`);
    console.log('');
    for (const item of unused) {
      console.log(`  - ${item.name} (${(item.size / 1024).toFixed(1)} KB)`);
    }
    console.log('');
    console.log('Nothing was deleted. Re-run with --yes to remove these files:');
    console.log('');
    console.log('  npm run prune -- --yes');
    process.exit(0);
  }

  let removed = 0;
  for (const item of unused) {
    fs.unlinkSync(item.full);
    removed += 1;
  }

  console.log(`Removed ${removed} unreferenced file(s) from public/uploads/ (freed ${totalMb} MB).`);
}

if (
  process.argv[1] &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  runCli();
}
