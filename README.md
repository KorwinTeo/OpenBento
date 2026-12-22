# OpenBento

A minimalist, Bento.me-inspired personal homepage and Vibe Coding showcase built on a **4-layer Widget SDK & Registry architecture** (React 19, TypeScript, Tailwind CSS v4, Framer Motion).

## Features

- **29 Built-in Widgets**: Social profiles & embeds (X, GitHub with repo README media & real contribution heatmap, YouTube, Bilibili, Instagram, Threads, Facebook, Snapchat, TikTok/Douyin, Reddit, Discord, Telegram, Xiaohongshu, Douban, Zhihu, Jike, Weibo, Xiaoyuzhou), Music (QQ Music, NetEase, Spotify, Qishui + local audio upload with cover extraction, autoplay & 3-way play mode), Media (image/video upload + lightbox), Map, Calendar, Note, Title, Buy Me a Coffee, Email, WeChat, QQ, and smart Webpage/App cards.
- **Visual Drag-and-Drop Editor**: Edit directly in `npm run dev` — drag cards freely onto any grid cell, resize (`1x1`, `2x1`, `1x2`, `2x2`), flip cards to configure details, and auto-save directly to `src/data/page.data.json`.
- **Widget Marketplace**: Built-in searchable modal styled with the same Bento design tokens and geometric size glyphs.
- **Bilingual i18n (`zh` / `en`)**: Automatically follows browser language with one-click switching in the dock.
- **Production-Ready SEO & Security**: Build-time and runtime TDK, Open Graph, Twitter Card, Schema.org JSON-LD (`ProfilePage` + `Person`), `<noscript>` crawlable fallback, `robots.txt`, `sitemap.xml`, true `404` status codes, gzip compression, SSRF protection, XSS-safe media proxy allowlist, and IP rate limiting.
- **Mobile First**: Automatically reflows desktop coordinates into a clean 2-column mobile grid with iOS-safe input sizing.

## Quick Start

```bash
npm install
npm run dev
```

Open `http://localhost:5173`. In local dev mode, a floating dock appears at the bottom with quick-add shortcuts, Widget Marketplace, Desktop/Mobile preview toggle, Language switch, and Visual Edit mode.

### Starting From a Clean Template (For Forkers)

To clear demo content and start from a blank minimalist template:

```bash
npm run reset -- --yes                  # Reset src/data/page.data.json only
npm run reset -- --yes --clean-uploads  # Also clear public/uploads/
```

## Deploy

### Option 1: Vercel (Recommended)

Because Vercel has a read-only filesystem, the recommended workflow is:

1. Edit visually on your machine with `npm run dev` (changes save to `src/data/page.data.json` and `public/uploads/`).
2. Commit and push to your repository — Vercel builds `dist/` automatically using `vercel.json` and serves `/__bento/*` read-only proxy routes via `api/__bento/[route].ts`.
3. Configure `SITE_URL=https://your-domain.com` in Vercel Environment Variables (see `.env.example` for all optional tokens).

> **Tip for Open-Source Forkers**: Keep your personal `src/data/page.data.json` and `public/uploads/` in a **private repository or separate branch** linked to Vercel, and keep the public `main` branch clean with starter demo data.

### Option 2: Self-Host with Node.js

Requires Node.js 22+ (runs TypeScript server files natively):

```bash
npm run build
SITE_URL=https://your-domain.com npm start
```

`server/prodServer.ts` serves `dist/` with built-in gzip compression, dynamic SEO injection, `/robots.txt`, `/sitemap.xml`, true `404` responses, security headers, rate limiting, and structured JSON logs. Write endpoints (`/__bento/save`, `/__bento/upload`) stay disabled (`403`) unless `BENTO_ADMIN_TOKEN` is set.

## Architecture

```text
src/
├── sdk/                # Shared design tokens, icons, primitives & widget contract
├── widgets/            # Self-contained, size-aware widgets (views + editor + fetchers)
├── registry/           # Central widgetRegistry (safe fallback & marketplace support)
├── core/               # CanvasLayout, BentoGrid, ProfileColumn, PreviewDock, AppErrorBoundary
├── i18n/               # zh/en translations & widget metadata
└── data/page.data.json # Declarative page layout and content
server/                 # Shared API route handlers, SEO injector, rate limiter & prodServer
api/__bento/[route].ts  # Vercel Serverless adapter reusing server/routes.ts
tests/                  # Zero-dependency Node unit tests (npm test)
```

## Scripts

- `npm run dev` — Start Vite dev server with local editing & persistence
- `npm run build` — Type-check and build production bundle into `dist/`
- `npm start` — Run hardened Node.js production server (`server/prodServer.ts`)
- `npm test` — Run unit tests (`node --test tests/*.test.ts`)
- `npm run reset -- --yes` — Reset page config to a clean starter template

## Acknowledgments

A heartfelt tribute to **[Bento.me](https://bento.me)** — thank you for creating one of the most iconic, calm, and joyful personal homepage experiences on the web. Its minimalist card grid, generous whitespace, and effortless self-expression deeply inspired the design language of OpenBento.

OpenBento is an independent open-source project and is not affiliated with Bento.me.

## License

[MIT](./LICENSE)
