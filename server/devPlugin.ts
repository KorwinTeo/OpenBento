import fs from 'node:fs';
import path from 'node:path';
import type { Plugin } from 'vite';
import { createSaveHandler } from './handlers/save.ts';
import { createUploadHandler, createUploadsStaticHandler } from './handlers/upload.ts';
import { BENTO_API_ROUTES } from './routes.ts';
import { injectSeoIntoHtml, type SeoPageConfig } from './seo.ts';

function readPageConfig(dataFilePath: string): SeoPageConfig {
  try {
    const raw = fs.readFileSync(dataFilePath, 'utf8');
    return JSON.parse(raw) as SeoPageConfig;
  } catch {
    return {};
  }
}

export function bentoSeoPlugin(rootDir: string): Plugin {
  const dataFilePath = path.resolve(rootDir, 'src/data/page.data.json');
  return {
    name: 'bento-seo-html',
    transformIndexHtml(html) {
      return injectSeoIntoHtml(html, readPageConfig(dataFilePath), process.env.SITE_URL);
    },
  };
}

export function bentoDevPlugin(rootDir: string): Plugin {
  const dataFilePath = path.resolve(rootDir, 'src/data/page.data.json');
  const uploadsDir = path.resolve(rootDir, 'public/uploads');

  return {
    name: 'bento-dev-server',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use('/uploads/', createUploadsStaticHandler(uploadsDir));
      server.middlewares.use('/__bento/upload', createUploadHandler(uploadsDir));
      server.middlewares.use('/__bento/save', createSaveHandler(dataFilePath));
      for (const [route, handler] of BENTO_API_ROUTES) {
        server.middlewares.use(route, handler);
      }
    },
  };
}
