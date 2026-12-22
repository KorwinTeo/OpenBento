import type { IncomingMessage, ServerResponse } from 'node:http';
import {
  decodeHtmlEntities,
  fetchBinaryWithProxy,
  fetchTextWithProxy,
  isPrivateHost,
  logUpstreamError,
  sendSafeMediaResponse,
} from '../proxyFetch.ts';

const RESERVED_SECOND_SEGMENTS = new Set([
  'repositories',
  'projects',
  'packages',
  'stars',
  'followers',
  'following',
  'orgs',
  'settings',
  'sponsors',
  'achievements',
  'tab',
]);

const BADGE_URL_PATTERN =
  /(?:shields\.io|badgen\.net|badge\.svg|badge\.fury\.io|codecov\.io|coveralls\.io|travis-ci|circleci\.com|komarev\.com|visitor-badge|contrib\.rocks|star-history\.com|github-readme-stats|vercel\.com\/button|netlify\.com\/img\/deploy|buymeacoffee\.com\/buttons|ko-fi\.com\/img|opencollective\.com|\/actions\/workflows\/|\/workflows\/)/i;

const UA =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36';

function proxyMediaUrl(raw?: string): string | undefined {
  if (!raw || !/^https?:\/\//i.test(raw)) return undefined;
  try {
    const parsed = new URL(raw);
    if (isPrivateHost(parsed.hostname)) return undefined;
    return `/__bento/github?media=${encodeURIComponent(raw)}`;
  } catch {
    return undefined;
  }
}

function parseAttr(tag: string, name: string): string | undefined {
  const re = new RegExp(
    `\\b${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s"'=<>` + '`' + `]+))`,
    'i',
  );
  const m = tag.match(re);
  const raw = m?.[1] ?? m?.[2] ?? m?.[3];
  return raw !== undefined ? decodeHtmlEntities(raw).trim() : undefined;
}

function resolveRepoRelativeUrl(raw: string, owner: string, repo: string): string | undefined {
  const trimmed = raw.trim();
  if (!trimmed || trimmed.startsWith('data:')) return undefined;
  try {
    return new URL(trimmed, `https://github.com/${owner}/${repo}/raw/HEAD/`).toString();
  } catch {
    return undefined;
  }
}

function extractReadmeMedia(
  html: string,
  owner: string,
  repo: string,
): { mediaUrl?: string; mediaType?: 'image' | 'video'; mediaPoster?: string } {
  const article = html.match(/<article[^>]*markdown-body[^>]*>([\s\S]*?)<\/article>/i)?.[1] ?? '';

  // Priority 1: README <video>
  if (article) {
    const videoBlocks = article.match(/<video\b[\s\S]*?<\/video>|<video\b[^>]*>/gi) ?? [];
    for (const block of videoBlocks) {
      const openTag = block.match(/<video\b[^>]*>/i)?.[0] ?? block;
      const directSrc = parseAttr(openTag, 'src');
      const sourceTag = block.match(/<source\b[^>]*>/i)?.[0];
      const sourceSrc = sourceTag ? parseAttr(sourceTag, 'src') : undefined;
      const rawSrc = directSrc || sourceSrc;
      if (!rawSrc) continue;
      const resolvedSrc = resolveRepoRelativeUrl(rawSrc, owner, repo);
      if (!resolvedSrc) continue;
      const rawPoster = parseAttr(openTag, 'poster');
      const resolvedPoster = rawPoster
        ? resolveRepoRelativeUrl(rawPoster, owner, repo)
        : undefined;
      return {
        mediaUrl: proxyMediaUrl(resolvedSrc),
        mediaType: 'video',
        mediaPoster: proxyMediaUrl(resolvedPoster),
      };
    }

    // Priority 2: README showcase <img> (skip tiny icons & shields/badges)
    const imgTags = article.match(/<img\b[^>]*>/gi) ?? [];
    for (const tag of imgTags) {
      const rawSrc = parseAttr(tag, 'src');
      if (!rawSrc || rawSrc.startsWith('data:')) continue;

      const widthAttr = parseAttr(tag, 'width');
      const heightAttr = parseAttr(tag, 'height');
      const w = widthAttr ? Number.parseInt(widthAttr, 10) : NaN;
      const h = heightAttr ? Number.parseInt(heightAttr, 10) : NaN;
      if ((Number.isFinite(w) && w > 0 && w <= 48) || (Number.isFinite(h) && h > 0 && h <= 48)) {
        continue;
      }

      const resolved = resolveRepoRelativeUrl(rawSrc, owner, repo);
      if (!resolved) continue;
      if (BADGE_URL_PATTERN.test(resolved)) continue;

      return {
        mediaUrl: proxyMediaUrl(resolved),
        mediaType: 'image',
      };
    }
  }

  // Priority 3: Custom GitHub repository social preview banner
  const ogImg = html.match(/<meta\s+property="og:image"\s+content="([^"]+)"/i)?.[1];
  if (ogImg) {
    const decoded = decodeHtmlEntities(ogImg).trim();
    if (/^https:\/\/repository-images\.githubusercontent\.com\//i.test(decoded)) {
      return {
        mediaUrl: proxyMediaUrl(decoded),
        mediaType: 'image',
      };
    }
  }

  return {};
}

function parseHumanCount(raw?: string): number | undefined {
  if (!raw) return undefined;
  const clean = raw.replace(/,/g, '').trim();
  if (!clean) return undefined;
  if (/k$/i.test(clean)) {
    const n = Math.round(parseFloat(clean) * 1000);
    return Number.isFinite(n) ? n : undefined;
  }
  if (/m$/i.test(clean)) {
    const n = Math.round(parseFloat(clean) * 1_000_000);
    return Number.isFinite(n) ? n : undefined;
  }
  const n = parseInt(clean, 10);
  return Number.isFinite(n) ? n : undefined;
}

function parseGithubTargetServer(
  rawUrl: string,
  fallbackUsername: string,
): { kind: 'user' | 'repo'; owner: string; repo?: string; url: string } | null {
  const input = rawUrl.trim();
  if (input) {
    try {
      const withProto = /^https?:\/\//i.test(input) ? input : `https://${input}`;
      const parsed = new URL(withProto);
      if (/(?:^|\.)github\.com$/i.test(parsed.hostname)) {
        const segs = parsed.pathname.split('/').filter(Boolean);
        const owner = segs[0]?.replace(/^@/, '');
        if (owner && /^[a-zA-Z0-9-]+$/.test(owner)) {
          const second = segs[1];
          if (
            second &&
            !RESERVED_SECOND_SEGMENTS.has(second.toLowerCase()) &&
            /^[a-zA-Z0-9._-]+$/.test(second)
          ) {
            const repo = second.replace(/\.git$/i, '');
            return {
              kind: 'repo',
              owner,
              repo,
              url: `https://github.com/${owner}/${repo}`,
            };
          }
          return {
            kind: 'user',
            owner,
            url: `https://github.com/${owner}`,
          };
        }
      }
    } catch {
      // Fall through to fallbackUsername
    }
  }

  const cleanUser = fallbackUsername.replace(/^@/, '').replace(/[^a-zA-Z0-9-]/g, '');
  if (!cleanUser) return null;
  return {
    kind: 'user',
    owner: cleanUser,
    url: `https://github.com/${cleanUser}`,
  };
}

function buildApiHeaders(): Record<string, string> {
  const headers: Record<string, string> = {
    'User-Agent': 'OpenBento/1.0',
    Accept: 'application/vnd.github+json',
  };
  const token = process.env.GITHUB_TOKEN?.trim();
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  return headers;
}

function parseContributionsFromHtml(html: string): number[] {
  const entries: Array<{ date: string; level: number }> = [];
  const tdRegex = /<td\b[^>]*data-date="(\d{4}-\d{2}-\d{2})"[^>]*data-level="([0-4])"[^>]*>/gi;
  let m: RegExpExecArray | null;
  while ((m = tdRegex.exec(html)) !== null) {
    entries.push({ date: m[1], level: Number(m[2]) });
  }
  if (entries.length === 0) {
    const revRegex = /<td\b[^>]*data-level="([0-4])"[^>]*data-date="(\d{4}-\d{2}-\d{2})"[^>]*>/gi;
    while ((m = revRegex.exec(html)) !== null) {
      entries.push({ date: m[2], level: Number(m[1]) });
    }
  }
  entries.sort((a, b) => a.date.localeCompare(b.date));
  return entries.slice(-112).map((e) => Math.min(4, Math.max(0, e.level)));
}

async function fetchUserContributions(username: string): Promise<number[]> {
  try {
    const contribRes = await fetchTextWithProxy(
      `https://github-contributions-api.jogruber.de/v4/${encodeURIComponent(username)}?y=last`,
      { 'User-Agent': 'OpenBento/1.0' },
      7000,
    );
    if (contribRes.ok && contribRes.text.trim().startsWith('{')) {
      const rawContrib = JSON.parse(contribRes.text) as {
        contributions?: Array<{ level?: number }>;
      };
      const arr = (rawContrib.contributions ?? [])
        .slice(-112)
        .map((d) => Math.min(4, Math.max(0, d.level ?? 0)));
      if (arr.length > 0) return arr;
    }
  } catch {
    // Fall through to official GitHub HTML fragment
  }

  try {
    const htmlRes = await fetchTextWithProxy(
      `https://github.com/users/${encodeURIComponent(username)}/contributions`,
      { 'User-Agent': 'Mozilla/5.0' },
      7000,
    );
    if (htmlRes.ok && htmlRes.text) {
      const arr = parseContributionsFromHtml(htmlRes.text);
      if (arr.length > 0) return arr;
    }
  } catch {
    // Return empty array gracefully
  }

  return [];
}

function normalizeCommitActivityToLevels(
  weeks: Array<{ days?: number[] }>,
): number[] {
  const days: number[] = [];
  for (const w of weeks.slice(-16)) {
    if (Array.isArray(w.days)) {
      for (const count of w.days) {
        days.push(typeof count === 'number' && count > 0 ? count : 0);
      }
    }
  }
  const sliced = days.slice(-112);
  const max = sliced.reduce((acc, v) => Math.max(acc, v), 0);
  if (max <= 0) return [];
  return sliced.map((c) => {
    if (c <= 0) return 0;
    const ratio = c / max;
    if (ratio >= 0.75) return 4;
    if (ratio >= 0.5) return 3;
    if (ratio >= 0.25) return 2;
    return 1;
  });
}

async function handleRepoRequest(
  owner: string,
  repo: string,
  canonicalUrl: string,
  apiHeaders: Record<string, string>,
  res: ServerResponse,
) {
  // Always fetch repo HTML in parallel so README images/videos & og:image are extracted
  // even when api.github.com succeeds or is rate-limited.
  const [repoRes, activityRes, htmlRes] = await Promise.allSettled([
    fetchTextWithProxy(
      `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}`,
      apiHeaders,
      7000,
    ),
    fetchTextWithProxy(
      `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/stats/commit_activity`,
      apiHeaders,
      7000,
    ),
    fetchTextWithProxy(canonicalUrl, { 'User-Agent': UA }, 8000),
  ]);

  let contributions: number[] = [];
  if (activityRes.status === 'fulfilled' && activityRes.value.ok) {
    const trimmed = activityRes.value.text.trim();
    if (trimmed.startsWith('[')) {
      try {
        const weeks = JSON.parse(trimmed) as Array<{ days?: number[] }>;
        contributions = normalizeCommitActivityToLevels(weeks);
      } catch {
        // Ignore parse error
      }
    }
  }

  const html =
    htmlRes.status === 'fulfilled' && htmlRes.value.ok ? htmlRes.value.text : '';
  const readmeMedia = html ? extractReadmeMedia(html, owner, repo) : {};

  if (repoRes.status === 'fulfilled' && repoRes.value.ok) {
    const r = JSON.parse(repoRes.value.text) as {
      name?: string;
      full_name?: string;
      html_url?: string;
      description?: string | null;
      stargazers_count?: number;
      forks_count?: number;
      language?: string | null;
    };
    res.statusCode = 200;
    res.end(
      JSON.stringify({
        ok: true,
        kind: 'repo',
        username: owner,
        repoName: r.name || repo,
        name: r.name || repo,
        url: r.html_url || canonicalUrl,
        description: r.description?.trim() || undefined,
        stars: r.stargazers_count,
        forks: r.forks_count,
        language: r.language || undefined,
        contributions,
        ...readmeMedia,
      }),
    );
    return;
  }

  if (!html) {
    res.statusCode = 200;
    res.end(
      JSON.stringify({
        ok: true,
        kind: 'repo',
        username: owner,
        repoName: repo,
        name: repo,
        url: canonicalUrl,
        contributions,
      }),
    );
    return;
  }

  const ogDescRaw = html.match(
    /<meta\s+property="og:description"\s+content="([^"]*)"/i,
  )?.[1];
  const cleanedDesc = ogDescRaw
    ? decodeHtmlEntities(ogDescRaw)
        .replace(
          /\s*Contribute to [^\s]+ development by creating an account on GitHub\.\s*$/i,
          '',
        )
        .trim()
    : undefined;

  const escOwner = owner.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const escRepo = repo.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

  const starMatch =
    html.match(/"stargazerCount"\s*:\s*(\d+)/)?.[1] ||
    html.match(
      new RegExp(
        `href="/${escOwner}/${escRepo}/stargazers"[\\s\\S]{0,700}?<strong>([^<]+)</strong>`,
        'i',
      ),
    )?.[1] ||
    html.match(/id="repo-stars-counter-star"[^>]*>([^<]+)</i)?.[1];

  const forkMatch =
    html.match(/"forksCount"\s*:\s*(\d+)/)?.[1] ||
    html.match(
      new RegExp(
        `href="/${escOwner}/${escRepo}/forks"[\\s\\S]{0,700}?<strong>([^<]+)</strong>`,
        'i',
      ),
    )?.[1] ||
    html.match(/id="repo-network-counter"[^>]*>([^<]+)</i)?.[1];

  const langMatch =
    html.match(/itemprop="programmingLanguage"[^>]*>([^<]+)</i)?.[1]?.trim() ||
    html.match(/class="color-fg-default text-bold mr-1">([^<]+)</i)?.[1]?.trim();

  res.statusCode = 200;
  res.end(
    JSON.stringify({
      ok: true,
      kind: 'repo',
      username: owner,
      repoName: repo,
      name: repo,
      url: canonicalUrl,
      description: cleanedDesc || undefined,
      stars: parseHumanCount(starMatch),
      forks: parseHumanCount(forkMatch),
      language: langMatch || undefined,
      contributions,
      ...readmeMedia,
    }),
  );
}

export async function handleGithubRequest(req: IncomingMessage, res: ServerResponse) {
  const reqUrl = new URL(req.url || '', 'http://localhost');

  // Media proxy mode for README images/videos and repo banners
  const mediaParam = reqUrl.searchParams.get('media');
  if (mediaParam) {
    try {
      const target = new URL(mediaParam);
      if (
        (target.protocol !== 'https:' && target.protocol !== 'http:') ||
        isPrivateHost(target.hostname)
      ) {
        res.statusCode = 403;
        res.end('Forbidden host');
        return;
      }
      const fetched = await fetchBinaryWithProxy(mediaParam);
      sendSafeMediaResponse(res, fetched, { allowVideo: true });
    } catch (err) {
      logUpstreamError('github:media', err);
      res.statusCode = 502;
      res.end('Media proxy error');
    }
    return;
  }

  res.setHeader('Content-Type', 'application/json');
  const rawUrl = reqUrl.searchParams.get('url') || '';
  const fallbackUsername = reqUrl.searchParams.get('username') || '';
  const target = parseGithubTargetServer(rawUrl, fallbackUsername);

  if (!target) {
    res.statusCode = 400;
    res.end(JSON.stringify({ ok: false, error: 'Missing GitHub username or URL' }));
    return;
  }

  const apiHeaders = buildApiHeaders();

  try {
    if (target.kind === 'repo' && target.repo) {
      await handleRepoRequest(target.owner, target.repo, target.url, apiHeaders, res);
      return;
    }

    const username = target.owner;
    const [userRes, reposRes, contributions] = await Promise.all([
      fetchTextWithProxy(
        `https://api.github.com/users/${encodeURIComponent(username)}`,
        apiHeaders,
        7000,
      ).catch(() => null),
      fetchTextWithProxy(
        `https://api.github.com/users/${encodeURIComponent(username)}/repos?per_page=30&type=owner`,
        apiHeaders,
        7000,
      ).catch(() => null),
      fetchUserContributions(username),
    ]);

    if (userRes && userRes.ok) {
      const user = JSON.parse(userRes.text) as {
        login: string;
        name?: string | null;
        bio?: string | null;
        html_url: string;
        followers?: number;
      };

      let repos: Array<{
        name: string;
        description: string;
        stars: number;
        url: string;
      }> = [];
      if (reposRes && reposRes.ok) {
        const rawRepos = JSON.parse(reposRes.text) as Array<{
          name: string;
          description?: string | null;
          stargazers_count?: number;
          html_url: string;
          fork?: boolean;
        }>;
        repos = rawRepos
          .filter((r) => !r.fork)
          .sort((a, b) => (b.stargazers_count ?? 0) - (a.stargazers_count ?? 0))
          .slice(0, 2)
          .map((r) => ({
            name: r.name,
            description: r.description ?? '',
            stars: r.stargazers_count ?? 0,
            url: r.html_url,
          }));
      }

      res.statusCode = 200;
      res.end(
        JSON.stringify({
          ok: true,
          kind: 'user',
          username: user.login,
          name: user.name || user.login,
          url: user.html_url || `https://github.com/${user.login}`,
          followers: user.followers,
          description: user.bio?.trim() || undefined,
          contributions,
          repos,
        }),
      );
      return;
    }

    const htmlRes = await fetchTextWithProxy(
      `https://github.com/${encodeURIComponent(username)}`,
      { 'User-Agent': 'Mozilla/5.0' },
      7000,
    );
    if (!htmlRes.ok) {
      res.statusCode = 200;
      res.end(JSON.stringify({ ok: false, error: 'User not found' }));
      return;
    }
    const html = htmlRes.text;
    const titleRaw = html.match(/<title>([^<]+)<\/title>/)?.[1] || '';
    const parsedName =
      html.match(/itemprop="name">\s*([^<\n]+?)\s*<\/span>/)?.[1]?.trim() ||
      titleRaw.split('·')[0].replace(/\s*\(.*?\)\s*/, '').trim() ||
      username;

    const followersMatch = html.match(
      /href="[^"]*\/followers"[\s\S]{0,180}?>\s*([\d.,]+[kKmM]?)\s*<\/span>/,
    )?.[1];
    const followers = parseHumanCount(followersMatch);

    const bioRaw = html.match(
      /class="p-note user-profile-bio[^"]*"[\s\S]{0,200}?><div>([^<]+)<\/div>/i,
    )?.[1];

    res.statusCode = 200;
    res.end(
      JSON.stringify({
        ok: true,
        kind: 'user',
        username,
        name: decodeHtmlEntities(parsedName),
        url: `https://github.com/${username}`,
        followers,
        description: bioRaw ? decodeHtmlEntities(bioRaw).trim() : undefined,
        contributions,
        repos: [],
      }),
    );
  } catch (err) {
    logUpstreamError('github', err);
    res.statusCode = 200;
    res.end(JSON.stringify({ ok: false, error: 'Fetch failed' }));
  }
}
