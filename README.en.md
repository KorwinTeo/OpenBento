<p align="center">
  <img src="./public/avatar.svg" width="76" height="76" alt="OpenBento Logo" />
</p>

<h1 align="center">OpenBento</h1>

<p align="center">
  A minimalist, calm, open-source personal homepage paying tribute to <strong>Bento.me</strong>.<br />
  Zero database · Local visual editor · Season & live weather themes · 30 built-in widgets · One-click Vercel deploy
</p>

<p align="center">
  <a href="./README.md">简体中文</a> · <strong>English</strong>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/React-19-111111?style=flat-square&logo=react" alt="React 19" />
  <img src="https://img.shields.io/badge/TypeScript-5.8-111111?style=flat-square&logo=typescript" alt="TypeScript" />
  <img src="https://img.shields.io/badge/Tailwind_CSS-v4-111111?style=flat-square&logo=tailwindcss" alt="Tailwind CSS v4" />
  <img src="https://img.shields.io/badge/Widgets-30-34D399?style=flat-square" alt="30 Widgets" />
  <img src="https://img.shields.io/badge/License-MIT-111111?style=flat-square" alt="MIT License" />
</p>

<p align="center">
  <a href="https://vercel.com/new/clone?repository-url=https://github.com/KorwinTeo/OpenBento">
    <img src="https://vercel.com/button" alt="Deploy with Vercel" />
  </a>
</p>

<p align="center">
  <img src="./docs/hero-banner.svg" alt="OpenBento Preview" width="100%" />
</p>

---

## Why OpenBento?

Everyone deserves a quiet little corner on the web — **no ads, no algorithms, no subscriptions, and full ownership of your data.**

- **Calm Bento.me Aesthetic**: Free-form 4-column desktop grid with intentional whitespace that gracefully reflows to 2 columns on mobile.
- **Visual Local Editing**: Run `npm run dev`, drag cards anywhere, resize (`1×1`, `2×1`, `1×2`, `2×2`, `4×1`), flip to configure, and auto-save directly to `src/data/page.data.json`.
- **Zero Database**: Your entire page is one clean JSON file — version it with Git, back it up anywhere, move it anytime.
- **Dynamic Season & Live Weather Themes**: Built-in **4 seasonal Canvas themes** (Spring, Summer, Autumn, Winter) and **10 weather themes** (sunny, cloudy, fog, rain, thunderstorm, sleet, hail, snow, windy, sandstorm), with automatic season detection and live weather sync via geolocation or your Map card coordinates.
- **Built-in Widget Marketplace & i18n**: Searchable marketplace matching the Bento design system, with automatic `zh` / `en` switching.
- **Production-Ready SEO & Security**: Build-time & runtime TDK, Open Graph, Twitter Card, Schema.org JSON-LD, `robots.txt`, `sitemap.xml`, true `404` status codes, gzip compression, SSRF guards, XSS-safe media proxy allowlist, and IP rate limiting.

---

## 30 Built-in Widgets

| Category | Widgets |
| :--- | :--- |
| **Social** | X (Twitter) · GitHub (profiles, repo README media & real heatmap) · YouTube · Bilibili · Instagram · Threads · Facebook · Snapchat · TikTok / Douyin · Reddit · Discord · Telegram · Xiaohongshu · Douban · Zhihu · Jike · Weibo |
| **Media & Audio** | Shelf (poster wall for movies, TV, anime, books & music with Douban / Bangumi / TMDB search & URL lookup) · Music (Spotify, QQ Music, NetEase, Qishui + **local audio upload, cover extraction & direct audio URLs**) · Xiaoyuzhou Podcast · Media (image/video upload, **auto video transcoding & poster extraction, direct URLs** + lightbox) · Smart Webpage / App cards |
| **Contact & Support** | WeChat · QQ · Email · Buy Me a Coffee |
| **Utilities** | Map · Calendar · Note (multi-font & smart overflow) · Section Title |

---

## Quick Start

```bash
git clone https://github.com/KorwinTeo/OpenBento.git
cd OpenBento
npm install
npm run dev
```

Open `http://localhost:5173` and use the floating dock at the bottom to paste links, open the Widget Marketplace, switch preview modes or dynamic themes, toggle language, or enter **Edit Mode**.

### Prune Unused Uploads or Reset Template

Before deploying, remove unused files left in `public/uploads/`, or reset back to a clean starter template:

```bash
npm run prune                           # Dry-run: list unreferenced uploads
npm run prune -- --yes                  # Delete files not referenced in page.data.json
npm run reset -- --yes                  # Reset page.data.json, clear public/uploads/, and remove dist/
```

---

## Deployment

### Option 1: Vercel (Recommended)

1. Edit your page locally with `npm run dev`.
2. Push to your Git repository — `vercel.json` builds `dist/` and `api/bento/[route].ts` serves read-only `/__bento/*` proxy routes.
3. Set `SITE_URL=https://your-domain.com` in Vercel Environment Variables (see [`.env.example`](./.env.example)).

### Option 2: Self-Host with Node.js (22+)

```bash
npm run build
SITE_URL=https://your-domain.com npm start
```

`server/prodServer.ts` provides gzip compression, dynamic SEO injection, `/robots.txt`, `/sitemap.xml`, true `404` responses, security headers, rate limiting, and structured JSON logs. Write endpoints stay disabled (`403`) unless `BENTO_ADMIN_TOKEN` is configured.

---

## Architecture

```text
src/
├── sdk/                # Design tokens, icons, primitives & widget contract
├── widgets/            # Self-contained, size-aware widgets
├── registry/           # Central widgetRegistry (error isolation & marketplace)
├── core/               # CanvasLayout, BentoGrid, dynamic themes, ProfileColumn, PreviewDock, AppErrorBoundary
├── i18n/               # zh/en translations & widget metadata
└── data/page.data.json # Declarative page layout & content
server/                 # Shared API handlers, SEO injector, rate limiter & prodServer
api/bento/[route].ts    # Vercel Serverless adapter
tests/                  # Zero-dependency Node unit tests
```

## Scripts

- `npm run dev` — Start Vite dev server with local editing
- `npm run build` — Type-check and build production bundle
- `npm start` — Run hardened Node.js production server
- `npm test` — Run unit tests (`node --test tests/*.test.ts`)
- `npm run guard` — Run static checks, unit tests, and production build
- `npm run prune -- --yes` — Remove unreferenced files in `public/uploads/`
- `npm run reset -- --yes` — Reset to a clean starter template (clears `public/uploads/` and removes `dist/`)

---

## Acknowledgments

A heartfelt tribute to **[Bento.me](https://bento.me)** — thank you for creating one of the most iconic, calm, and joyful personal homepage experiences on the web. Its minimalist card grid, generous whitespace, and effortless self-expression deeply inspired the design language of OpenBento.

*OpenBento is an independent open-source project and is not affiliated with Bento.me.*

## License

[MIT](./LICENSE) © 2026 Korwin
