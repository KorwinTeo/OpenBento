import { useEffect, useState } from 'react';
import { useI18n } from '../../../i18n';
import { Play } from 'lucide-react';
import { WidgetFrame, type WidgetViewProps } from '../../../sdk';
import { fetchInstagramProfile } from '../fetchInstagramData';
import { InstagramIcon } from '../InstagramIcon';
import type { InstagramPost, InstagramWidgetData } from '../types';

function useLiveInstagram(data: InstagramWidgetData): InstagramWidgetData {
  const [live, setLive] = useState<InstagramWidgetData | null>(null);

  useEffect(() => {
    setLive(null);
    if (!import.meta.env.DEV) return;
    if (data.posts?.length) return;
    const target = data.username || data.url;
    if (!target) return;

    let cancelled = false;
    fetchInstagramProfile(target)
      .then((res) => {
        if (!cancelled && res) setLive(res);
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, [data.username, data.url, data.posts?.length]);

  return live ?? data;
}

function formatCount(n?: number): string | undefined {
  if (typeof n !== 'number' || !Number.isFinite(n) || n <= 0) return undefined;
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(n >= 100_000 ? 0 : 1)}k`;
  return String(n);
}

function FollowPill({ followers }: { followers?: number }) {
  const { t } = useI18n();
  const count = formatCount(followers);
  return (
    <span className="inline-flex h-7 w-fit shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full bg-[#4B5DF9] px-3 text-[12px] font-semibold text-white shadow-[0_1px_2px_rgba(75,93,249,0.24)]">
      <span>{t.follow}</span>
      {count && <span className="font-medium text-white/85">{count}</span>}
    </span>
  );
}

function PostThumb({ post }: { post: InstagramPost }) {
  return (
    <a
      href={post.url}
      target="_blank"
      rel="noopener noreferrer"
      onClick={(e) => e.stopPropagation()}
      className="group/ig relative block h-full w-full overflow-hidden rounded-[10px] bg-black/[0.04] ring-1 ring-black/[0.05]"
    >
      <img
        src={post.thumbnail}
        alt=""
        loading="lazy"
        draggable={false}
        className="h-full w-full object-cover transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover/ig:scale-105"
      />
      {post.isVideo && (
        <span className="pointer-events-none absolute top-1.5 right-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-black/45 text-white backdrop-blur-sm">
          <Play
            className="h-2.5 w-2.5 translate-x-[0.5px]"
            fill="currentColor"
            strokeWidth={1.8}
          />
        </span>
      )}
    </a>
  );
}

export function View1x1({ data: rawData }: WidgetViewProps<InstagramWidgetData>) {
  const data = useLiveInstagram(rawData);

  return (
    <WidgetFrame tone="white" href={data.url || undefined}>
      <div className="flex h-full flex-col justify-between gap-2">
        <div className="min-w-0">
          <div className="h-10 w-10 shrink-0 overflow-hidden rounded-[11px] shadow-[0_1px_2px_rgba(0,0,0,0.06)] ring-1 ring-black/6">
          <InstagramIcon size={40} />
        </div>
          <h3 className="mt-2.5 truncate text-[14.5px] font-semibold leading-[1.25] tracking-[-0.015em] text-[#111111]">
              {data.fullName || data.username || 'Instagram'}
            </h3>
            {data.username && (
              <p className="mt-0.5 truncate text-[12px] text-[#737373]">
                @{data.username}
              </p>
            )}
          </div>
        <div className="shrink-0">
          <FollowPill followers={data.followers} />
        </div>
      </div>
    </WidgetFrame>
  );
}

export function View2x1({ data: rawData }: WidgetViewProps<InstagramWidgetData>) {
  const data = useLiveInstagram(rawData);
  const posts = data.posts?.slice(0, 4) ?? [];

  return (
    <WidgetFrame tone="white" href={data.url || undefined}>
      <div className="flex h-full items-stretch gap-4">
        <div className="flex w-[42%] min-w-0 shrink-0 flex-col justify-between">
          <div className="min-w-0">
          <div className="h-10 w-10 shrink-0 overflow-hidden rounded-[11px] shadow-[0_1px_2px_rgba(0,0,0,0.06)] ring-1 ring-black/6">
            <InstagramIcon size={40} />
          </div>
          <h3 className="mt-2.5 truncate text-[14.5px] font-semibold leading-[1.25] tracking-[-0.015em] text-[#111111]">
                {data.fullName || data.username || 'Instagram'}
              </h3>
              {data.username && (
                <p className="mt-0.5 truncate text-[12px] text-[#737373]">
                  @{data.username}
                </p>
              )}
            </div>
        <div className="shrink-0">
          <FollowPill followers={data.followers} />
        </div>
        </div>

        <div className="grid min-w-0 flex-1 grid-cols-2 grid-rows-2 gap-1.5">
          {posts.length > 0
            ? posts.map((post) => <PostThumb key={post.id} post={post} />)
            : Array.from({ length: 4 }, (_, i) => (
                <div
                  key={i}
                  className="rounded-[10px] bg-black/[0.035] ring-1 ring-black/[0.04]"
                />
              ))}
        </div>
      </div>
    </WidgetFrame>
  );
}

export function View1x2({ data: rawData }: WidgetViewProps<InstagramWidgetData>) {
  const data = useLiveInstagram(rawData);
  const posts = data.posts?.slice(0, 4) ?? [];

  return (
    <WidgetFrame tone="white" href={data.url || undefined}>
      <div className="flex h-full flex-col gap-3">
        <div className="shrink-0 min-w-0">
          <div className="h-10 w-10 shrink-0 overflow-hidden rounded-[11px] shadow-[0_1px_2px_rgba(0,0,0,0.06)] ring-1 ring-black/6">
            <InstagramIcon size={40} />
          </div>
          <h3 className="mt-2.5 truncate text-[14.5px] font-semibold leading-[1.25] tracking-[-0.015em] text-[#111111]">
              {data.fullName || data.username || 'Instagram'}
            </h3>
            {data.username && (
              <p className="mt-0.5 truncate text-[12px] text-[#737373]">
                @{data.username}
              </p>
            )}
        </div>

        <div className="grid min-h-0 w-full flex-1 grid-cols-2 grid-rows-2 gap-1.5">
          {posts.length > 0
            ? posts.map((post) => <PostThumb key={post.id} post={post} />)
            : Array.from({ length: 4 }, (_, i) => (
                <div
                  key={i}
                  className="rounded-[10px] bg-black/[0.035] ring-1 ring-black/[0.04]"
                />
              ))}
        </div>

        <FollowPill followers={data.followers} />
      </div>
    </WidgetFrame>
  );
}

export function View2x2({ data: rawData }: WidgetViewProps<InstagramWidgetData>) {
  const data = useLiveInstagram(rawData);
  const posts = data.posts?.slice(0, 6) ?? [];

  return (
    <WidgetFrame tone="white" href={data.url || undefined}>
      <div className="flex h-full flex-col gap-3.5">
        <div className="flex shrink-0 items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <div className="shrink-0 overflow-hidden rounded-[11px] shadow-[0_1px_2px_rgba(0,0,0,0.06)] ring-1 ring-black/6">
              <InstagramIcon size={40} />
            </div>
            <div className="min-w-0">
              <h3 className="truncate text-[15.5px] font-semibold leading-tight tracking-[-0.02em] text-[#111111]">
                {data.fullName || data.username || 'Instagram'}
              </h3>
              {data.username && (
                <p className="mt-0.5 truncate text-[12px] text-[#737373]">
                  @{data.username}
                </p>
              )}
            </div>
          </div>
          <FollowPill followers={data.followers} />
        </div>

        <div className="grid min-h-0 flex-1 grid-cols-3 grid-rows-2 gap-2">
          {posts.length > 0
            ? posts.map((post) => <PostThumb key={post.id} post={post} />)
            : Array.from({ length: 6 }, (_, i) => (
                <div
                  key={i}
                  className="rounded-[10px] bg-black/[0.035] ring-1 ring-black/[0.04]"
                />
              ))}
        </div>
      </div>
    </WidgetFrame>
  );
}
