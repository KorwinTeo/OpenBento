import { useEffect, useRef, useState } from 'react';
import { GitFork, Star } from 'lucide-react';
import { useI18n } from '../../../i18n';
import {
  ActionPill,
  BrandIcon,
  WidgetFrame,
  type WidgetViewProps,
} from '../../../sdk';
import {
  fetchGithubProfile,
  formatGithubCount,
  parseGithubTarget,
  resolveGithubUrl,
} from '../fetchGithubData';
import type { GithubRepoItem, GithubWidgetData } from '../types';

const HEAT_LEVELS = ['#F0F2F0', '#CBEFD0', '#73D68B', '#3EA85C', '#2E6F40'] as const;

const LANG_COLORS: Record<string, string> = {
  TypeScript: '#3178C6',
  JavaScript: '#F1E05A',
  Python: '#3572A5',
  Rust: '#DEA584',
  Go: '#00ADD8',
  Java: '#B07219',
  Swift: '#F05138',
  C: '#555555',
  'C++': '#F34B7D',
  HTML: '#E34C26',
  CSS: '#563D7C',
  Vue: '#41B883',
  Shell: '#89E051',
};

function useLiveGithub(data: GithubWidgetData) {
  const url = resolveGithubUrl(data);
  const inferredTarget = parseGithubTarget(url);
  const initialKind: 'user' | 'repo' =
    data.kind ?? (data.repoName ? 'repo' : inferredTarget?.kind ?? 'user');

  const [live, setLive] = useState<{
    kind: 'user' | 'repo';
    username: string;
    repoName?: string;
    name?: string;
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
  }>({
    kind: initialKind,
    username: data.username || inferredTarget?.username || '',
    repoName: data.repoName ?? inferredTarget?.repoName,
    name: data.name,
    description: data.description,
    followers: data.followers,
    stars: data.stars,
    forks: data.forks,
    language: data.language,
    mediaUrl: data.mediaUrl,
    mediaType: data.mediaType,
    mediaPoster: data.mediaPoster,
    contributions: data.contributions ?? [],
    repos: data.repos ?? [],
  });

  const hydratedUrlRef = useRef<string | null>(null);

  useEffect(() => {
    const target = parseGithubTarget(url);
    setLive({
      kind: data.kind ?? (data.repoName ? 'repo' : target?.kind ?? 'user'),
      username: data.username || target?.username || '',
      repoName: data.repoName ?? target?.repoName,
      name: data.name,
      description: data.description,
      followers: data.followers,
      stars: data.stars,
      forks: data.forks,
      language: data.language,
      mediaUrl: data.mediaUrl,
      mediaType: data.mediaType,
      mediaPoster: data.mediaPoster,
      contributions: data.contributions ?? [],
      repos: data.repos ?? [],
    });
  }, [
    data.kind,
    url,
    data.username,
    data.repoName,
    data.name,
    data.description,
    data.followers,
    data.stars,
    data.forks,
    data.language,
    data.mediaUrl,
    data.mediaType,
    data.mediaPoster,
    data.contributions,
    data.repos,
  ]);

  useEffect(() => {
    const target =
      parseGithubTarget(url) ??
      (data.username ? parseGithubTarget(data.username) : null);
    if (!target) return;

    const hasRepoSnapshot =
      target.kind === 'repo' &&
      (Boolean(data.mediaUrl) ||
        ((typeof data.stars === 'number' || Boolean(data.description)) &&
          hydratedUrlRef.current === target.url));
    const hasUserSnapshot =
      target.kind === 'user' &&
      Boolean(data.contributions?.length) &&
      typeof data.followers === 'number';
    if (hasRepoSnapshot || hasUserSnapshot) return;
    if (hydratedUrlRef.current === target.url) return;
    hydratedUrlRef.current = target.url;

    let active = true;
    fetchGithubProfile(target.url)
      .then((res) => {
        if (!active || !res) return;
        setLive({
          kind: res.kind,
          username: res.username,
          repoName: res.repoName,
          name: res.name,
          description: res.description,
          followers: res.followers,
          stars: res.stars,
          forks: res.forks,
          language: res.language,
          mediaUrl: res.mediaUrl,
          mediaType: res.mediaType,
          mediaPoster: res.mediaPoster,
          contributions: res.contributions,
          repos: res.repos,
        });
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, [
    url,
    data.username,
    data.stars,
    data.description,
    data.mediaUrl,
    data.contributions,
    data.followers,
  ]);

  const isRepo = live.kind === 'repo' && Boolean(live.repoName);
  const displayName = isRepo
    ? live.repoName || live.name || 'Repository'
    : live.name || live.username || 'GitHub';
  const subtitle = isRepo
    ? `${live.username}/${live.repoName}`
    : live.username
      ? `@${live.username}`
      : '';
  const href =
    url ||
    (isRepo
      ? `https://github.com/${live.username}/${live.repoName}`
      : live.username
        ? `https://github.com/${live.username}`
        : 'https://github.com');

  return {
    isRepo,
    username: live.username,
    repoName: live.repoName,
    displayName,
    subtitle,
    description: live.description,
    followersText: formatGithubCount(live.followers),
    starsText: formatGithubCount(live.stars),
    forksText: formatGithubCount(live.forks),
    language: live.language,
    mediaUrl: data.customCover || live.mediaUrl,
    mediaType: data.customCover ? 'image' : live.mediaType,
    mediaPoster: data.customCover ? undefined : live.mediaPoster,
    href,
    contributions: live.contributions,
    repos: live.repos,
  };
}

function GithubActionPill({
  isRepo,
  starsText,
  followersText,
}: {
  isRepo: boolean;
  starsText?: string;
  followersText?: string;
}) {
  const { t } = useI18n();
  if (isRepo) {
    return (
      <span className="inline-flex h-7 w-fit shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-black/10 bg-white px-3 text-[12px] font-semibold text-[#111111] shadow-[0_1px_2px_rgba(0,0,0,0.04)]">
        <Star className="h-3 w-3 shrink-0 fill-[#E3B341] text-[#D4A017]" />
        <span>Star</span>
        {starsText && (
          <span className="font-medium tabular-nums text-[#666666]">
            {starsText}
          </span>
        )}
      </span>
    );
  }
  return (
    <ActionPill tone="outline" count={followersText}>
      {t.follow}
    </ActionPill>
  );
}

function HeatmapGrid({
  values,
  weeks,
}: {
  values: number[];
  weeks: number;
}) {
  const rows = 7;
  const total = weeks * rows;
  const padded =
    values.length >= total
      ? values.slice(-total)
      : [...Array(total - values.length).fill(0), ...values];

  return (
    <div
      className="grid w-full grid-flow-col grid-rows-7 gap-[4px]"
      style={{
        gridTemplateColumns: `repeat(${weeks}, minmax(0, 1fr))`,
      }}
      aria-hidden="true"
    >
      {padded.map((rawLevel, idx) => {
        const level = Math.min(4, Math.max(0, rawLevel ?? 0));
        return (
          <span
            key={idx}
            style={{ backgroundColor: HEAT_LEVELS[level] }}
            className="block aspect-square w-full rounded-[3px]"
          />
        );
      })}
    </div>
  );
}

function RepoMedia({
  src,
  type,
  poster,
  alt,
  className,
  fallback,
}: {
  src: string;
  type?: 'image' | 'video';
  poster?: string;
  alt: string;
  className: string;
  fallback: React.ReactNode;
}) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  if (failedSrc === src) return <>{fallback}</>;

  return (
    <div
      className={`relative min-h-0 min-w-0 flex-1 overflow-hidden ${className}`}
    >
      {type === 'video' ? (
        <video
          src={src}
          poster={poster}
          autoPlay
          loop
          muted
          playsInline
          onError={() => setFailedSrc(src)}
          className="h-full w-full object-cover"
        />
      ) : (
        <img
          src={src}
          alt={alt}
          loading="lazy"
          draggable={false}
          onError={() => setFailedSrc(src)}
          className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03]"
        />
      )}
    </div>
  );
}

function RepoInfoPanel({
  description,
  language,
  forksText,
  clampClass = 'line-clamp-4',
}: {
  description?: string;
  language?: string;
  forksText?: string;
  clampClass?: string;
}) {
  const langColor = (language && LANG_COLORS[language]) || '#8A8A8A';
  return (
    <div className="flex h-full min-h-0 flex-1 flex-col justify-between gap-2.5 rounded-[14px] bg-black/[0.025] p-3.5 ring-1 ring-black/[0.05]">
      <p className={`text-[12.5px] leading-[1.48] text-[#3F3F46] ${clampClass}`}>
        {description || 'Open source repository on GitHub'}
      </p>
      {(language || forksText) && (
        <div className="flex shrink-0 flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-medium tabular-nums text-[#666666]">
          {language && (
            <span className="inline-flex items-center gap-1.5">
              <span
                className="h-2 w-2 shrink-0 rounded-full"
                style={{ backgroundColor: langColor }}
              />
              <span>{language}</span>
            </span>
          )}
          {forksText && (
            <span className="inline-flex items-center gap-1">
              <GitFork className="h-3 w-3 text-[#8A8A8A]" />
              <span>{forksText}</span>
            </span>
          )}
        </div>
      )}
    </div>
  );
}

function ProfileEmptyPanel({
  description,
  subtitle,
  clampClass = 'line-clamp-4',
}: {
  description?: string;
  subtitle?: string;
  clampClass?: string;
}) {
  return (
    <div className="flex h-full min-h-0 flex-1 flex-col justify-between rounded-[14px] bg-black/[0.025] p-3.5 ring-1 ring-black/[0.05]">
      <p className={`text-[12.5px] leading-[1.48] text-[#3F3F46] ${clampClass}`}>
        {description || subtitle || 'github.com'}
      </p>
      <span className="truncate text-[11px] font-medium text-[#737373]">
        github.com
      </span>
    </div>
  );
}

export function View1x1({ data }: WidgetViewProps<GithubWidgetData>) {
  const gh = useLiveGithub(data);
  return (
    <WidgetFrame tone="white" href={gh.href} className="flex flex-col justify-between gap-2">
      <div className="min-w-0">
        <BrandIcon icon="github" alt="GitHub" />
        <h3 className="mt-2.5 truncate text-[14.5px] font-semibold leading-[1.25] tracking-[-0.015em] text-[#111111]">
          {gh.displayName}
        </h3>
        {gh.subtitle && (
          <p className="mt-0.5 truncate text-[12px] text-[#737373]">
            {gh.subtitle}
          </p>
        )}
      </div>
      <div className="shrink-0">
        <GithubActionPill
          isRepo={gh.isRepo}
          starsText={gh.starsText}
          followersText={gh.followersText}
        />
      </div>
    </WidgetFrame>
  );
}

export function View2x1({ data }: WidgetViewProps<GithubWidgetData>) {
  const gh = useLiveGithub(data);
  const showHeatmap = !gh.isRepo && gh.contributions.length > 0;
  const repoFallback = (
    <RepoInfoPanel
      description={gh.description}
      language={gh.language}
      forksText={gh.forksText}
      clampClass="line-clamp-4"
    />
  );

  return (
    <WidgetFrame tone="white" href={gh.href} className="flex items-stretch justify-between gap-4">
      <div
        className={`flex h-full min-w-0 flex-col justify-between gap-2 ${
          gh.isRepo ? 'w-[42%] shrink-0' : 'flex-1'
        }`}
      >
        <div className="min-w-0">
          <BrandIcon icon="github" alt="GitHub" />
          <h3 className="mt-2.5 truncate text-[14.5px] font-semibold leading-[1.25] tracking-[-0.015em] text-[#111111]">
            {gh.displayName}
          </h3>
          {gh.subtitle && (
            <p className="mt-0.5 truncate text-[12px] text-[#737373]">
              {gh.subtitle}
            </p>
          )}
        </div>
        <div className="shrink-0">
          <GithubActionPill
            isRepo={gh.isRepo}
            starsText={gh.starsText}
            followersText={gh.followersText}
          />
        </div>
      </div>

      {gh.isRepo ? (
        <div className="flex min-h-0 min-w-0 flex-1">
          {gh.mediaUrl ? (
            <RepoMedia
              src={gh.mediaUrl}
              type={gh.mediaType}
              poster={gh.mediaPoster}
              alt={gh.displayName}
              className="rounded-[14px]"
              fallback={repoFallback}
            />
          ) : (
            repoFallback
          )}
        </div>
      ) : showHeatmap ? (
        <div className="flex w-[54%] shrink-0 items-center">
          <HeatmapGrid values={gh.contributions} weeks={10} />
        </div>
      ) : (
        <div className="flex w-[54%] shrink-0">
          <ProfileEmptyPanel
            description={gh.description}
            subtitle={gh.subtitle}
            clampClass="line-clamp-4"
          />
        </div>
      )}
    </WidgetFrame>
  );
}

export function View1x2({ data }: WidgetViewProps<GithubWidgetData>) {
  const gh = useLiveGithub(data);
  const showHeatmap = !gh.isRepo && gh.contributions.length > 0;
  const repoFallback = (
    <RepoInfoPanel
      description={gh.description}
      language={gh.language}
      forksText={gh.forksText}
      clampClass="line-clamp-7"
    />
  );

  return (
    <WidgetFrame tone="white" href={gh.href} className="flex flex-col justify-between gap-3">
      <div className="min-w-0 shrink-0">
        <BrandIcon icon="github" alt="GitHub" />
        <h3 className="mt-2.5 truncate text-[14.5px] font-semibold leading-[1.25] tracking-[-0.015em] text-[#111111]">
          {gh.displayName}
        </h3>
        {gh.subtitle && (
          <p className="mt-0.5 truncate text-[12px] text-[#737373]">
            {gh.subtitle}
          </p>
        )}
      </div>

      {gh.isRepo ? (
        <div className="flex min-h-0 flex-1">
          {gh.mediaUrl ? (
            <RepoMedia
              src={gh.mediaUrl}
              type={gh.mediaType}
              poster={gh.mediaPoster}
              alt={gh.displayName}
              className="rounded-[14px]"
              fallback={repoFallback}
            />
          ) : (
            repoFallback
          )}
        </div>
      ) : showHeatmap ? (
        <div className="my-auto w-full py-2">
          <HeatmapGrid values={gh.contributions} weeks={6} />
        </div>
      ) : (
        <div className="flex min-h-0 flex-1">
          <ProfileEmptyPanel
            description={gh.description}
            subtitle={gh.subtitle}
            clampClass="line-clamp-7"
          />
        </div>
      )}

      <div className="shrink-0">
        <GithubActionPill
          isRepo={gh.isRepo}
          starsText={gh.starsText}
          followersText={gh.followersText}
        />
      </div>
    </WidgetFrame>
  );
}

export function View2x2({ data }: WidgetViewProps<GithubWidgetData>) {
  const gh = useLiveGithub(data);
  const repos = gh.repos.slice(0, 2);
  const hasHeatmap = gh.contributions.length > 0;
  const langColor = (gh.language && LANG_COLORS[gh.language]) || '#8A8A8A';

  return (
    <WidgetFrame tone="white" className="flex flex-col justify-between gap-3.5">
      <div className="flex shrink-0 items-center justify-between gap-3">
        <a
          href={gh.href}
          target="_blank"
          rel="noopener noreferrer"
          className="flex min-w-0 items-center gap-3"
        >
          <BrandIcon icon="github" alt="GitHub" size={40} />
          <div className="min-w-0">
            <h3 className="truncate text-[15.5px] font-semibold leading-tight tracking-[-0.02em] text-[#111111]">
              {gh.displayName}
            </h3>
            {gh.subtitle && (
              <p className="mt-0.5 truncate text-[12px] text-[#737373]">
                {gh.subtitle}
              </p>
            )}
          </div>
        </a>
        <a
          href={gh.href}
          target="_blank"
          rel="noopener noreferrer"
          className="shrink-0"
        >
          <GithubActionPill
            isRepo={gh.isRepo}
            starsText={gh.starsText}
            followersText={gh.followersText}
          />
        </a>
      </div>

      {gh.isRepo ? (
        gh.mediaUrl ? (
          <a
            href={gh.href}
            target="_blank"
            rel="noopener noreferrer"
            className="flex min-h-0 flex-1 flex-col gap-2.5"
          >
            <RepoMedia
              src={gh.mediaUrl}
              type={gh.mediaType}
              poster={gh.mediaPoster}
              alt={gh.displayName}
              className="rounded-[16px]"
              fallback={
                <RepoInfoPanel
                  description={gh.description}
                  language={gh.language}
                  forksText={gh.forksText}
                  clampClass="line-clamp-6"
                />
              }
            />
            {(gh.description || gh.language || gh.forksText) && (
              <div className="flex shrink-0 items-center justify-between gap-3 px-0.5">
                <p className="min-w-0 truncate text-[12px] text-[#52525B]">
                  {gh.description || ''}
                </p>
                <div className="flex shrink-0 items-center gap-2.5 text-[11px] font-medium tabular-nums text-[#666666]">
                  {gh.language && (
                    <span className="inline-flex items-center gap-1">
                      <span
                        className="h-2 w-2 shrink-0 rounded-full"
                        style={{ backgroundColor: langColor }}
                      />
                      <span>{gh.language}</span>
                    </span>
                  )}
                  {gh.forksText && (
                    <span className="inline-flex items-center gap-1">
                      <GitFork className="h-3 w-3 text-[#8A8A8A]" />
                      <span>{gh.forksText}</span>
                    </span>
                  )}
                </div>
              </div>
            )}
          </a>
        ) : (
          <div className="flex min-h-0 flex-1 flex-col gap-3">
            <RepoInfoPanel
              description={gh.description}
              language={gh.language}
              forksText={gh.forksText}
              clampClass={hasHeatmap ? 'line-clamp-3' : 'line-clamp-6'}
            />
            {hasHeatmap && (
              <div className="shrink-0">
                <HeatmapGrid values={gh.contributions} weeks={16} />
              </div>
            )}
          </div>
        )
      ) : (
        <>
          {hasHeatmap ? (
            <div className="my-auto w-full">
              <HeatmapGrid values={gh.contributions} weeks={16} />
            </div>
          ) : (
            <div className="flex min-h-0 flex-1">
              <ProfileEmptyPanel
                description={gh.description}
                subtitle={gh.subtitle}
                clampClass="line-clamp-6"
              />
            </div>
          )}

          {repos.length > 0 && (
            <div className="space-y-1.5 border-t border-black/[0.06] pt-3">
              {repos.map((repo) => (
                <a
                  key={repo.name}
                  href={repo.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-between gap-3 rounded-[8px] px-1.5 py-1 text-[12.5px] transition-colors hover:bg-black/[0.03]"
                >
                  <div className="min-w-0 truncate">
                    <span className="font-medium text-[#111111]">{repo.name}</span>
                    {repo.description && (
                      <span className="ml-2 hidden text-[#737373] sm:inline">
                        {repo.description}
                      </span>
                    )}
                  </div>
                  <span className="inline-flex shrink-0 items-center gap-1 text-[11.5px] tabular-nums text-[#666666]">
                    <Star className="h-3 w-3 text-[#8A8A8A]" />
                    {formatGithubCount(repo.stars) ?? repo.stars}
                  </span>
                </a>
              ))}
            </div>
          )}
        </>
      )}
    </WidgetFrame>
  );
}
