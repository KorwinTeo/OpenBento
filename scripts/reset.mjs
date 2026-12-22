import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const dataFilePath = path.resolve(rootDir, 'src/data/page.data.json');
const uploadsDir = path.resolve(rootDir, 'public/uploads');
const distDir = path.resolve(rootDir, 'dist');

const args = new Set(process.argv.slice(2));
const confirmed = args.has('--yes') || args.has('-y');
const keepUploads = args.has('--keep-uploads');

if (!confirmed) {
  console.log('This script resets your OpenBento workspace to a clean starter template.');
  console.log('Nothing was modified. Re-run with --yes to confirm:');
  console.log('');
  console.log('  npm run reset -- --yes                  # Reset page.data.json, clear public/uploads/, remove dist/');
  console.log('  npm run reset -- --yes --keep-uploads   # Reset page.data.json & dist/, keep public/uploads/');
  process.exit(0);
}

const starterData = {
  profile: {
    name: 'OpenBento',
    avatar: '/avatar.svg',
    bio: ['✨ Designer & Builder', '📍 Somewhere on Earth'],
  },
  sections: [
    {
      id: 'home',
      items: [
        {
          id: 'title-welcome',
          widget: 'title',
          size: '4x1',
          position: { x: 1, y: 1 },
          data: { text: 'Welcome' },
        },
        {
          id: 'note-intro',
          widget: 'note',
          size: '2x1',
          position: { x: 1, y: 2 },
          data: {
            content: 'Click Edit in the bottom dock to drag, resize, or add new widgets.',
            font: 'sans',
          },
        },
        {
          id: 'github-starter',
          widget: 'github',
          size: '1x1',
          position: { x: 3, y: 2 },
          data: {
            profileUrl: 'https://github.com/torvalds',
            username: 'torvalds',
            name: 'GitHub',
          },
        },
      ],
    },
  ],
};

fs.writeFileSync(dataFilePath, `${JSON.stringify(starterData, null, 2)}\n`, 'utf8');
console.log('Reset src/data/page.data.json to the clean starter template.');

if (!keepUploads && fs.existsSync(uploadsDir)) {
  let removed = 0;
  for (const entry of fs.readdirSync(uploadsDir)) {
    if (entry.startsWith('.')) continue;
    const full = path.join(uploadsDir, entry);
    if (fs.statSync(full).isFile()) {
      fs.unlinkSync(full);
      removed += 1;
    }
  }
  console.log(`Removed ${removed} file(s) from public/uploads/.`);
}

if (fs.existsSync(distDir)) {
  fs.rmSync(distDir, { recursive: true, force: true });
  console.log('Removed dist/.');
}
