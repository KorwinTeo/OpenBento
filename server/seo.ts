import type { IncomingMessage } from 'node:http';
import { ANTHROPIC_ROBOTS_LINES } from './claudeGuard.ts';

export interface SeoWidgetItem {
  widget?: string;
  data?: Record<string, unknown>;
}

export interface SeoPageConfig {
  profile?: {
    name?: string;
    avatar?: string;
    bio?: string[];
  };
  sections?: Array<{
    items?: SeoWidgetItem[];
  }>;
}

export interface SeoLinkItem {
  url: string;
  label: string;
  widget?: string;
}

export interface ExtractedSeoData {
  name: string;
  bioLines: string[];
  title: string;
  description: string;
  siteUrl: string;
  image: string;
  links: SeoLinkItem[];
  sameAs: string[];
  jsonLd: Record<string, unknown>;
}

const NON_SOCIAL_WIDGETS = new Set([
  'link',
  'media',
  'note',
  'title',
  'map',
  'calendar',
  'email',
  'wechat',
  'qq',
  'music',
]);

const HOST_PATTERN = /^[a-zA-Z0-9.-]+(:\d+)?$/;

export function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

export function normalizeSiteUrl(raw?: string): string {
  if (!raw) return '';
  const trimmed = raw.trim();
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return '';
    return `${parsed.protocol}//${parsed.host}${parsed.pathname}`.replace(/\/+$/, '');
  } catch {
    return '';
  }
}

export function resolveSiteUrlFromRequest(req: IncomingMessage): string {
  const envUrl = normalizeSiteUrl(process.env.SITE_URL);
  if (envUrl) return envUrl;

  const rawHost = String(req.headers.host || '').trim();
  if (!rawHost || !HOST_PATTERN.test(rawHost)) return '';

  const forwardedProto = String(req.headers['x-forwarded-proto'] || '')
    .split(',')[0]
    ?.trim()
    .toLowerCase();
  const proto = forwardedProto === 'https' ? 'https' : 'http';
  return normalizeSiteUrl(`${proto}://${rawHost}`);
}

function truncateText(text: string, maxLen: number): string {
  if (text.length <= maxLen) return text;
  const sliced = text.slice(0, Math.max(0, maxLen - 1)).trimEnd();
  return `${sliced}…`;
}

function isHttpUrl(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  const trimmed = value.trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

function pickString(record: Record<string, unknown>, keys: string[]): string {
  for (const key of keys) {
    const val = record[key];
    if (typeof val === 'string' && val.trim()) {
      return val.trim();
    }
  }
  return '';
}

function resolveImageUrl(avatar: string | undefined, siteUrl: string): string {
  if (!avatar) return '';
  const trimmed = avatar.trim();
  if (!trimmed || trimmed.startsWith('data:')) return '';
  if (isHttpUrl(trimmed)) return trimmed;
  if (trimmed.startsWith('/') && siteUrl) {
    return `${siteUrl}${trimmed}`;
  }
  return '';
}

export function extractSeoData(config: SeoPageConfig, rawSiteUrl?: string): ExtractedSeoData {
  const siteUrl = normalizeSiteUrl(rawSiteUrl);
  const name = config.profile?.name?.trim() || 'OpenBento';
  const bioLines = Array.isArray(config.profile?.bio)
    ? config.profile.bio.map((line) => String(line ?? '').trim()).filter(Boolean)
    : [];

  const titleRaw =
    bioLines.length > 0 ? `${name} — ${bioLines.slice(0, 2).join(' · ')}` : name;
  const title = truncateText(titleRaw, 60);

  const descriptionRaw =
    bioLines.length > 0 ? bioLines.join(' · ') : `${name} — Personal Homepage`;
  const description = truncateText(descriptionRaw, 155);

  const image = resolveImageUrl(config.profile?.avatar, siteUrl);

  const links: SeoLinkItem[] = [];
  const seenUrls = new Set<string>();
  const sameAs: string[] = [];
  const seenSameAs = new Set<string>();

  for (const section of config.sections ?? []) {
    for (const item of section.items ?? []) {
      const data = item.data;
      if (!data || typeof data !== 'object') continue;
      const url = ['profileUrl', 'url', 'channelUrl', 'inviteUrl', 'href']
        .map((k) => data[k])
        .find((v) => isHttpUrl(v)) as string | undefined;
      if (!url) continue;

      const trimmedUrl = url.trim();
      const widget = typeof item.widget === 'string' ? item.widget.trim() : undefined;

      if (!seenUrls.has(trimmedUrl)) {
        seenUrls.add(trimmedUrl);
        const label =
          pickString(data, ['name', 'channelName', 'title', 'handle']) ||
          widget ||
          trimmedUrl;
        links.push({ url: trimmedUrl, label, widget });
      }

      if (widget && !NON_SOCIAL_WIDGETS.has(widget) && !seenSameAs.has(trimmedUrl)) {
        seenSameAs.add(trimmedUrl);
        sameAs.push(trimmedUrl);
      }
    }
  }

  const person: Record<string, unknown> = {
    '@type': 'Person',
    name,
    description,
  };
  if (siteUrl) person.url = `${siteUrl}/`;
  if (image) person.image = image;
  if (sameAs.length > 0) person.sameAs = sameAs;

  const jsonLd: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': 'ProfilePage',
    name: title,
    description,
    mainEntity: person,
  };
  if (siteUrl) jsonLd.url = `${siteUrl}/`;

  return {
    name,
    bioLines,
    title,
    description,
    siteUrl,
    image,
    links,
    sameAs,
    jsonLd,
  };
}

const SEO_HEAD_BLOCK_RE =
  /[ \t]*<!-- bento:seo:start -->[\s\S]*?<!-- bento:seo:end -->\r?\n?/gi;
const NOSCRIPT_BLOCK_RE =
  /[ \t]*<!-- bento:noscript:start -->[\s\S]*?<!-- bento:noscript:end -->\r?\n?/gi;
const TITLE_RE = /<title>[\s\S]*?<\/title>/i;
const META_DESC_RE = /<meta\s+name=["']description["'][^>]*\/?>/i;

export function injectSeoIntoHtml(
  html: string,
  config: SeoPageConfig,
  rawSiteUrl?: string,
): string {
  const seo = extractSeoData(config, rawSiteUrl);

  let next = html
    .replace(SEO_HEAD_BLOCK_RE, '')
    .replace(NOSCRIPT_BLOCK_RE, '');

  const safeTitle = escapeHtml(seo.title);
  const safeDesc = escapeHtml(seo.description);

  if (TITLE_RE.test(next)) {
    next = next.replace(TITLE_RE, `<title>${safeTitle}</title>`);
  }
  if (META_DESC_RE.test(next)) {
    next = next.replace(
      META_DESC_RE,
      `<meta name="description" content="${safeDesc}" />`,
    );
  }

  const headLines: string[] = ['<!-- bento:seo:start -->'];
  if (seo.siteUrl) {
    headLines.push(`    <link rel="canonical" href="${escapeHtml(seo.siteUrl)}/" />`);
  }
  headLines.push(
    '    <meta property="og:type" content="profile" />',
    `    <meta property="og:title" content="${safeTitle}" />`,
    `    <meta property="og:description" content="${safeDesc}" />`,
  );
  if (seo.siteUrl) {
    headLines.push(
      `    <meta property="og:url" content="${escapeHtml(seo.siteUrl)}/" />`,
    );
  }
  if (seo.image) {
    headLines.push(
      `    <meta property="og:image" content="${escapeHtml(seo.image)}" />`,
    );
  }
  headLines.push(
    `    <meta name="twitter:card" content="${seo.image ? 'summary_large_image' : 'summary'}" />`,
    `    <meta name="twitter:title" content="${safeTitle}" />`,
    `    <meta name="twitter:description" content="${safeDesc}" />`,
  );
  if (seo.image) {
    headLines.push(
      `    <meta name="twitter:image" content="${escapeHtml(seo.image)}" />`,
    );
  }
  const jsonLdScript = JSON.stringify(seo.jsonLd).replace(/</g, '\\u003c');
  headLines.push(
    `    <script type="application/ld+json">${jsonLdScript}</script>`,
    '    <!-- bento:seo:end -->',
  );

  next = next.replace(/([ \t]*)<\/head>/i, `    ${headLines.join('\n')}\n$1</head>`);

  const bioHtml = seo.bioLines.map((line) => `<p>${escapeHtml(line)}</p>`).join('');
  const linksHtml =
    seo.links.length > 0
      ? `<ul>${seo.links
          .map(
            (link) =>
              `<li><a href="${escapeHtml(link.url)}" rel="noopener noreferrer">${escapeHtml(link.label)}</a></li>`,
          )
          .join('')}</ul>`
      : '';
  const noscriptBlock = `<!-- bento:noscript:start -->\n    <noscript><main><h1>${escapeHtml(seo.name)}</h1>${bioHtml}${linksHtml}</main></noscript>\n    <!-- bento:noscript:end -->`;

  next = next.replace(
    /<div\s+id=["']root["']\s*><\/div>/i,
    `<div id="root"></div>\n    ${noscriptBlock}`,
  );

  return next;
}

export function buildRobotsTxt(rawSiteUrl?: string): string {
  const siteUrl = normalizeSiteUrl(rawSiteUrl);
  const lines = [
    ...ANTHROPIC_ROBOTS_LINES,
    'User-agent: *',
    'Allow: /',
    'Disallow: /__bento/',
  ];
  if (siteUrl) {
    lines.push('', `Sitemap: ${siteUrl}/sitemap.xml`);
  }
  return `${lines.join('\n')}\n`;
}

export function buildSitemapXml(rawSiteUrl: string, lastmod?: string): string {
  const siteUrl = normalizeSiteUrl(rawSiteUrl);
  const loc = siteUrl ? `${escapeHtml(siteUrl)}/` : '/';
  const lastmodTag = lastmod ? `\n    <lastmod>${escapeHtml(lastmod)}</lastmod>` : '';
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url>
    <loc>${loc}</loc>${lastmodTag}
  </url>
</urlset>
`;
}

export function renderNotFoundHtml(): string {
  return `<!doctype html>
<html lang="zh-CN">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <meta name="robots" content="noindex" />
    <title>404 — Page Not Found</title>
    <style>
      body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; display: grid; place-items: center; min-height: 100vh; margin: 0; background: #fafafa; color: #111; }
      main { text-align: center; padding: 24px; }
      h1 { font-size: 56px; margin: 0 0 8px; letter-spacing: -0.04em; }
      p { color: #565656; margin: 0 0 20px; }
      a { display: inline-block; padding: 10px 18px; border-radius: 999px; background: #111; color: #fff; text-decoration: none; font-size: 14px; font-weight: 500; }
    </style>
  </head>
  <body>
    <main>
      <h1>404</h1>
      <p>Page not found.</p>
      <a href="/">Back to home</a>
    </main>
  </body>
</html>
`;
}
