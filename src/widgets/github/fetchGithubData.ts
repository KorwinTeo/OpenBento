import type { GithubRepoItem } from './types';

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

export interface GithubTarget {
  kind: 'user' | 'repo';
  username: string;
  repoName?: string;
  url: string;
}

export function parseGithubTarget(input: string): GithubTarget | null {
  const trimmed = input.trim();
  if (!trimmed) return null;

  try {
    const withProto = /^https?:\/\//i.test(trimmed)
      ? trimmed
      : trimmed.includes('.')
        ? `https://${trimmed}`
        : null;
    if (withProto) {
      const url = new URL(withProto);
      if (/(?:^|\.)github\.com$/i.test(url.hostname)) {
        const segs = url.pathname.split('/').filter(Boolean);
        const owner = segs[0]?.replace(/^@/, '');
        if (owner && /^[a-zA-Z0-9-]+$/.test(owner)) {
          const second = segs[1];
          if (
            second &&
            !RESERVED_SECOND_SEGMENTS.has(second.toLowerCase()) &&
            /^[a-zA-Z0-9._-]+$/.test(second)
          ) {
            const repoName = second.replace(/\.git$/i, '');
            return {
              kind: 'repo',
              username: owner,
              repoName,
              url: `https://github.com/${owner}/${repoName}`,
            };
          }
          return {
            kind: 'user',
            username: owner,
            url: `https://github.com/${owner}`,
          };
        }
      }
      return null;
    }
  } catch {
    return null;
  }

  // Handle shorthand `owner/repo`
  const shortRepo = trimmed.match(/^([a-zA-Z0-9-]+)\/([a-zA-Z0-9._-]+)$/);
  if (shortRepo) {
    const repoName = shortRepo[2].replace(/\.git$/i, '');
    return {
      kind: 'repo',
      username: shortRepo[1],
      repoName,
      url: `https://github.com/${shortRepo[1]}/${repoName}`,
    };
  }

  const clean = trimmed.replace(/^@/, '');
  if (/^[a-zA-Z0-9-]+$/.test(clean)) {
    return {
      kind: 'user',
      username: clean,
      url: `https://github.com/${clean}`,
    };
  }
  return null;
}

// Starter pages created before the URL field was standardized used profileUrl.
export function resolveGithubUrl(data: { url?: unknown; profileUrl?: unknown }): string {
  if (typeof data.url === 'string' && data.url.trim()) return data.url.trim();
  if (typeof data.profileUrl === 'string') {
    return parseGithubTarget(data.profileUrl)?.url ?? '';
  }
  return '';
}

export function parseGithubUsername(input: string): string | null {
  return parseGithubTarget(input)?.username ?? null;
}

export function formatGithubCount(count?: number): string | undefined {
  if (typeof count !== 'number' || !Number.isFinite(count) || count < 0) {
    return undefined;
  }
  if (count >= 1_000_000) {
    return `${(count / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`;
  }
  if (count >= 1_000) {
    return `${(count / 1_000).toFixed(1).replace(/\.0$/, '')}k`;
  }
  return String(count);
}

export interface GithubFetchResult {
  kind: 'user' | 'repo';
  username: string;
  repoName?: string;
  name: string;
  url: string;
  description?: string;
  followers?: number;
  stars?: number;
  forks?: number;
  language?: string;
  mediaUrl?: string;
  mediaType?: 'image' | 'video';
  mediaPoster?: string;
  contributions: number[];
  repos: GithubRepoItem[];
}

export async function fetchGithubProfile(
  input: string,
): Promise<GithubFetchResult | null> {
  const target = parseGithubTarget(input);
  if (!target) return null;

  if (import.meta.env.DEV) {
    const res = await fetch(
      `/__bento/github?url=${encodeURIComponent(target.url)}`,
    );
    if (!res.ok) return null;
    const json = (await res.json()) as {
      ok?: boolean;
      kind?: 'user' | 'repo';
      username?: string;
      repoName?: string;
      name?: string;
      url?: string;
      description?: string;
      followers?: number;
      stars?: number;
      forks?: number;
      language?: string;
      mediaUrl?: string;
      mediaType?: 'image' | 'video';
      mediaPoster?: string;
      contributions?: number[];
      repos?: GithubRepoItem[];
    };
    if (!json.ok || !json.username) return null;
    return {
      kind: json.kind ?? target.kind,
      username: json.username,
      repoName: json.repoName ?? target.repoName,
      name: json.name || json.repoName || json.username,
      url: json.url || target.url,
      description: json.description,
      followers: json.followers,
      stars: json.stars,
      forks: json.forks,
      language: json.language,
      mediaUrl: json.mediaUrl,
      mediaType: json.mediaType,
      mediaPoster: json.mediaPoster,
      contributions: json.contributions ?? [],
      repos: json.repos ?? [],
    };
  }

  // Direct public API fetch for static production builds
  if (target.kind === 'repo' && target.repoName) {
    const res = await fetch(
      `https://api.github.com/repos/${encodeURIComponent(target.username)}/${encodeURIComponent(target.repoName)}`,
    );
    if (!res.ok) return null;
    const r = (await res.json()) as {
      name?: string;
      html_url?: string;
      description?: string | null;
      stargazers_count?: number;
      forks_count?: number;
      language?: string | null;
    };
    return {
      kind: 'repo',
      username: target.username,
      repoName: r.name || target.repoName,
      name: r.name || target.repoName,
      url: r.html_url || target.url,
      description: r.description?.trim() || undefined,
      stars: r.stargazers_count,
      forks: r.forks_count,
      language: r.language || undefined,
      contributions: [],
      repos: [],
    };
  }

  const username = target.username;
  const [userRes, reposRes, contribRes] = await Promise.allSettled([
    fetch(`https://api.github.com/users/${encodeURIComponent(username)}`),
    fetch(
      `https://api.github.com/users/${encodeURIComponent(username)}/repos?per_page=30&type=owner`,
    ),
    fetch(
      `https://github-contributions-api.jogruber.de/v4/${encodeURIComponent(username)}?y=last`,
    ),
  ]);

  if (userRes.status !== 'fulfilled' || !userRes.value.ok) return null;
  const user = (await userRes.value.json()) as {
    login: string;
    name?: string | null;
    bio?: string | null;
    html_url: string;
    followers?: number;
  };

  let repos: GithubRepoItem[] = [];
  if (reposRes.status === 'fulfilled' && reposRes.value.ok) {
    const rawRepos = (await reposRes.value.json()) as Array<{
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

  let contributions: number[] = [];
  if (contribRes.status === 'fulfilled' && contribRes.value.ok) {
    const rawContrib = (await contribRes.value.json()) as {
      contributions?: Array<{ level?: number }>;
    };
    contributions = (rawContrib.contributions ?? [])
      .slice(-112)
      .map((d) => Math.min(4, Math.max(0, d.level ?? 0)));
  }

  return {
    kind: 'user',
    username: user.login,
    name: user.name || user.login,
    url: user.html_url || `https://github.com/${user.login}`,
    description: user.bio?.trim() || undefined,
    followers: user.followers,
    contributions,
    repos,
  };
}
