import { useEffect, useState } from 'react';
import { useI18n } from '../../../i18n';
import { Heart, MessageCircle } from 'lucide-react';
import { WidgetFrame, type WidgetViewProps } from '../../../sdk';
import { fetchThreadsProfile } from '../fetchThreadsData';
import { ThreadsIcon } from '../ThreadsIcon';
import type { ThreadsPost, ThreadsWidgetData } from '../types';

function useLiveThreads(data: ThreadsWidgetData): ThreadsWidgetData {
  const [live, setLive] = useState<ThreadsWidgetData | null>(null);

  useEffect(() => {
    setLive(null);
    if (!import.meta.env.DEV) return;
    if (data.posts?.length) return;
    const target = data.username || data.url;
    if (!target) return;

    let cancelled = false;
    fetchThreadsProfile(target)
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
    <span className="inline-flex h-7 w-fit shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full bg-[#111111] px-3 text-[12px] font-semibold text-white shadow-[0_1px_2px_rgba(0,0,0,0.14)]">
      <span>{t.follow}</span>
      {count && <span className="font-medium text-white/75">{count}</span>}
    </span>
  );
}

function ThreadPostCard({
  post,
  showStats = false,
  compactText = false,
}: {
  post: ThreadsPost;
  showStats?: boolean;
  compactText?: boolean;
}) {
  const hasImage = Boolean(post.image);

  const inner = (
    <div className="flex h-full min-h-0 min-w-0 flex-1 flex-col gap-2 rounded-[16px] bg-black/[0.03] p-3 ring-1 ring-black/[0.04] transition-colors hover:bg-black/[0.045]">
      {post.text && (
        <p
          className={`shrink-0 text-[12.5px] leading-[1.45] text-[#262626] ${
            hasImage
              ? compactText
                ? 'line-clamp-2'
                : 'line-clamp-2'
              : compactText
                ? 'line-clamp-5'
                : 'line-clamp-6'
          }`}
        >
          {post.text}
        </p>
      )}

      {hasImage && (
        <div className="min-h-0 flex-1 overflow-hidden rounded-[10px] ring-1 ring-black/[0.05]">
          <img
            src={post.image}
            alt=""
            loading="lazy"
            draggable={false}
            className="h-full w-full object-cover"
          />
        </div>
      )}

      {showStats && (post.likeCount || post.replyCount) ? (
        <div className="flex shrink-0 items-center gap-3 pt-0.5 text-[11px] tabular-nums text-[#737373]">
          {post.likeCount ? (
            <span className="inline-flex items-center gap-1">
              <Heart className="h-3 w-3" strokeWidth={1.9} />
              {formatCount(post.likeCount)}
            </span>
          ) : null}
          {post.replyCount ? (
            <span className="inline-flex items-center gap-1">
              <MessageCircle className="h-3 w-3" strokeWidth={1.9} />
              {formatCount(post.replyCount)}
            </span>
          ) : null}
        </div>
      ) : null}
    </div>
  );

  if (post.url) {
    return (
      <a
        href={post.url}
        target="_blank"
        rel="noopener noreferrer"
        onClick={(e) => e.stopPropagation()}
        className="flex min-h-0 min-w-0 flex-1"
      >
        {inner}
      </a>
    );
  }

  return <div className="flex min-h-0 min-w-0 flex-1">{inner}</div>;
}

export function View1x1({ data: rawData }: WidgetViewProps<ThreadsWidgetData>) {
  const data = useLiveThreads(rawData);

  return (
    <WidgetFrame tone="white" href={data.url || undefined}>
      <div className="flex h-full flex-col justify-between gap-2">
        <div className="min-w-0">
          <div className="h-10 w-10 shrink-0 overflow-hidden rounded-[11px] shadow-[0_1px_2px_rgba(0,0,0,0.08)] ring-1 ring-black/6">
          <ThreadsIcon size={40} />
        </div>
          <h3 className="mt-2.5 truncate text-[14.5px] font-semibold leading-[1.25] tracking-[-0.015em] text-[#111111]">
              {data.name || data.username || 'Threads'}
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

export function View2x1({ data: rawData }: WidgetViewProps<ThreadsWidgetData>) {
  const data = useLiveThreads(rawData);
  const latestPost = data.posts?.[0];
  const threadsCount = formatCount(data.threadsCount);

  return (
    <WidgetFrame tone="white" href={data.url || undefined}>
      <div className="flex h-full items-stretch gap-4">
        <div className="flex w-[42%] min-w-0 shrink-0 flex-col justify-between">
          <div className="min-w-0">
          <div className="h-10 w-10 shrink-0 overflow-hidden rounded-[11px] shadow-[0_1px_2px_rgba(0,0,0,0.08)] ring-1 ring-black/6">
            <ThreadsIcon size={40} />
          </div>
          <h3 className="mt-2.5 truncate text-[14.5px] font-semibold leading-[1.25] tracking-[-0.015em] text-[#111111]">
                {data.name || data.username || 'Threads'}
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

        <div className="flex min-h-0 min-w-0 flex-1 items-stretch">
          {latestPost ? (
            <ThreadPostCard post={latestPost} compactText />
          ) : (
            <div className="flex flex-1 flex-col justify-between rounded-[16px] bg-black/[0.03] p-3 ring-1 ring-black/[0.04]">
              {threadsCount && (
                <span className="w-fit rounded-full bg-white px-2.5 py-1 text-[11.5px] font-medium tabular-nums text-[#111111] shadow-[0_1px_2px_rgba(0,0,0,0.04)] ring-1 ring-black/[0.05]">
                  {threadsCount} Threads
                </span>
              )}
              <p className="line-clamp-3 text-[12.5px] leading-[1.45] text-[#525252]">
                {data.bio || 'threads.com'}
              </p>
            </div>
          )}
        </div>
      </div>
    </WidgetFrame>
  );
}

export function View1x2({ data: rawData }: WidgetViewProps<ThreadsWidgetData>) {
  const data = useLiveThreads(rawData);
  const latestPost = data.posts?.[0];
  const threadsCount = formatCount(data.threadsCount);

  return (
    <WidgetFrame tone="white" href={data.url || undefined}>
      <div className="flex h-full flex-col gap-3">
        <div className="shrink-0 min-w-0">
          <div className="h-10 w-10 shrink-0 overflow-hidden rounded-[11px] shadow-[0_1px_2px_rgba(0,0,0,0.08)] ring-1 ring-black/6">
            <ThreadsIcon size={40} />
          </div>
          <h3 className="mt-2.5 truncate text-[14.5px] font-semibold leading-[1.25] tracking-[-0.015em] text-[#111111]">
              {data.name || data.username || 'Threads'}
            </h3>
            {data.username && (
              <p className="mt-0.5 truncate text-[12px] text-[#737373]">
                @{data.username}
              </p>
            )}
        </div>

        <div className="flex min-h-0 flex-1 flex-col">
          {latestPost ? (
            <ThreadPostCard post={latestPost} />
          ) : (
            <div className="flex flex-1 flex-col justify-between rounded-[16px] bg-black/[0.03] p-3 ring-1 ring-black/[0.04]">
              {threadsCount && (
                <span className="text-[11.5px] font-medium tabular-nums text-[#525252]">
                  {threadsCount} Threads
                </span>
              )}
              {data.bio && (
                <p className="line-clamp-4 text-[12.5px] leading-[1.45] text-[#525252]">
                  {data.bio}
                </p>
              )}
            </div>
          )}
        </div>

        <FollowPill followers={data.followers} />
      </div>
    </WidgetFrame>
  );
}

export function View2x2({ data: rawData }: WidgetViewProps<ThreadsWidgetData>) {
  const data = useLiveThreads(rawData);
  const posts = data.posts?.slice(0, 2) ?? [];
  const threadsCount = formatCount(data.threadsCount);

  return (
    <WidgetFrame tone="white" href={data.url || undefined}>
      <div className="flex h-full flex-col gap-3.5">
        <div className="flex shrink-0 items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <div className="h-10 w-10 shrink-0 overflow-hidden rounded-[11px] shadow-[0_1px_2px_rgba(0,0,0,0.08)] ring-1 ring-black/6">
              <ThreadsIcon size={40} />
            </div>
            <div className="min-w-0">
              <h3 className="truncate text-[15.5px] font-semibold leading-tight tracking-[-0.02em] text-[#111111]">
                {data.name || data.username || 'Threads'}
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

        {posts.length > 0 ? (
          <div className="grid min-h-0 flex-1 grid-cols-2 gap-2.5">
            {posts.map((post) => (
              <div
                key={post.id}
                className={`flex min-h-0 min-w-0 ${
                  posts.length === 1 ? 'col-span-2' : ''
                }`}
              >
                <ThreadPostCard post={post} showStats />
              </div>
            ))}
          </div>
        ) : (
          <div className="flex flex-1 flex-col justify-between rounded-[16px] bg-black/[0.03] p-4 ring-1 ring-black/[0.04]">
            {threadsCount && (
              <span className="text-[12px] font-medium tabular-nums text-[#525252]">
                {threadsCount} Threads
              </span>
            )}
            <p className="text-[13px] leading-[1.55] text-[#525252]">
              {data.bio || 'threads.com'}
            </p>
          </div>
        )}
      </div>
    </WidgetFrame>
  );
}
