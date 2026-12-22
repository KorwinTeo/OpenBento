import { ArrowBigUp, MessageSquare } from 'lucide-react';
import { useI18n } from '../../../i18n';
import { WidgetFrame, type WidgetViewProps } from '../../../sdk';
import { RedditIcon } from '../RedditIcon';
import type { RedditKind, RedditPost, RedditWidgetData } from '../types';

function formatCount(n?: number): string | undefined {
  if (typeof n !== 'number' || !Number.isFinite(n) || n <= 0) return undefined;
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(n >= 100_000 ? 0 : 1)}k`;
  return String(n);
}

function ActionPill({
  kind,
  metric,
}: {
  kind?: RedditKind;
  metric?: number;
}) {
  const { t } = useI18n();
  const count = formatCount(metric);
  const label =
    kind === 'subreddit' ? t.join : kind === 'post' ? t.read : t.follow;
  return (
    <span className="inline-flex h-7 w-fit shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full bg-[#FF4500] px-3 text-[12px] font-semibold text-white shadow-[0_1px_2px_rgba(255,69,0,0.22)]">
      <span>{label}</span>
      {count && <span className="font-medium text-white/85">{count}</span>}
    </span>
  );
}

function getSubtitle(data: RedditWidgetData, membersLabel: string): string {
  const sameAsName =
    Boolean(data.handle) &&
    data.handle!.toLowerCase() === (data.name || '').trim().toLowerCase();

  if (sameAsName) {
    const count = formatCount(data.metric);
    if (count && data.kind === 'subreddit') return `${count} ${membersLabel}`;
    return 'reddit.com';
  }
  if (data.handle) return data.handle;
  return 'reddit.com';
}

function PostCard({
  post,
  showStats = false,
  compactText = false,
}: {
  post: RedditPost;
  showStats?: boolean;
  compactText?: boolean;
}) {
  const hasImage = Boolean(post.image);

  const inner = (
    <div className="flex h-full min-h-0 min-w-0 flex-1 flex-col gap-2 rounded-[16px] bg-white/90 p-3 ring-1 ring-black/[0.05] transition-colors hover:bg-white">
      {post.subreddit && (
        <span className="shrink-0 truncate text-[11px] font-medium text-[#FF4500]">
          r/{post.subreddit}
        </span>
      )}

      {post.title && (
        <p
          className={`shrink-0 text-[12.5px] font-medium leading-[1.4] text-[#262626] ${
            hasImage ? 'line-clamp-2' : compactText ? 'line-clamp-4' : 'line-clamp-6'
          }`}
        >
          {post.title}
        </p>
      )}

      {hasImage && (
        <div className="min-h-0 flex-1 overflow-hidden rounded-[10px] ring-1 ring-black/[0.05]">
          <img
            src={post.image}
            alt=""
            referrerPolicy="no-referrer"
            loading="lazy"
            draggable={false}
            className="h-full w-full object-cover"
          />
        </div>
      )}

      {showStats && (post.score || post.comments) ? (
        <div className="mt-auto flex shrink-0 items-center gap-3 pt-0.5 text-[11px] tabular-nums text-[#737373]">
          {post.score ? (
            <span className="inline-flex items-center gap-0.5">
              <ArrowBigUp className="h-3.5 w-3.5" strokeWidth={1.9} />
              {formatCount(post.score)}
            </span>
          ) : null}
          {post.comments ? (
            <span className="inline-flex items-center gap-1">
              <MessageSquare className="h-3 w-3" strokeWidth={1.9} />
              {formatCount(post.comments)}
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

export function View1x1({ data }: WidgetViewProps<RedditWidgetData>) {
  const { t } = useI18n();
  return (
    <WidgetFrame tone="peach" href={data.url || undefined}>
      <div className="flex h-full flex-col justify-between gap-2">
        <div className="min-w-0">
          <div className="h-10 w-10 shrink-0 overflow-hidden rounded-[11px] shadow-[0_1px_2px_rgba(255,69,0,0.2)] ring-1 ring-black/6">
          <RedditIcon size={40} />
        </div>
          <h3 className="mt-2.5 truncate text-[14.5px] font-semibold leading-[1.25] tracking-[-0.015em] text-[#111111]">
              {data.name || 'Reddit'}
            </h3>
            <p className="mt-0.5 truncate text-[12px] text-[#737373]">
              {data.bio || getSubtitle(data, t.members)}
            </p>
          </div>
        <div className="shrink-0">
          <ActionPill kind={data.kind} metric={data.metric} />
        </div>
      </div>
    </WidgetFrame>
  );
}

export function View2x1({ data }: WidgetViewProps<RedditWidgetData>) {
  const { t } = useI18n();
  const latestPost = data.posts?.[0];

  return (
    <WidgetFrame tone="peach" href={data.url || undefined}>
      <div className="flex h-full items-stretch gap-4">
        <div className="flex w-[42%] min-w-0 shrink-0 flex-col justify-between">
          <div className="min-w-0">
          <div className="h-10 w-10 shrink-0 overflow-hidden rounded-[11px] shadow-[0_1px_2px_rgba(255,69,0,0.2)] ring-1 ring-black/6">
            <RedditIcon size={40} />
          </div>
          <h3 className="mt-2.5 truncate text-[14.5px] font-semibold leading-[1.25] tracking-[-0.015em] text-[#111111]">
                {data.name || 'Reddit'}
              </h3>
              <p className="mt-0.5 truncate text-[12px] text-[#737373]">
                {getSubtitle(data, t.members)}
              </p>
            </div>
        <div className="shrink-0">
          <ActionPill kind={data.kind} metric={data.metric} />
        </div>
        </div>

        <div className="flex min-h-0 min-w-0 flex-1 items-stretch">
          {latestPost ? (
            <PostCard post={latestPost} compactText />
          ) : (
            <div className="flex flex-1 flex-col justify-center rounded-[16px] bg-white/90 p-3.5 ring-1 ring-black/[0.05]">
              <p className="line-clamp-4 text-[12.5px] leading-[1.5] text-[#525252]">
                {data.bio || 'reddit.com'}
              </p>
            </div>
          )}
        </div>
      </div>
    </WidgetFrame>
  );
}

export function View1x2({ data }: WidgetViewProps<RedditWidgetData>) {
  const { t } = useI18n();
  const latestPost = data.posts?.[0];

  return (
    <WidgetFrame tone="peach" href={data.url || undefined}>
      <div className="flex h-full flex-col gap-3">
        <div className="shrink-0 min-w-0">
          <div className="h-10 w-10 shrink-0 overflow-hidden rounded-[11px] shadow-[0_1px_2px_rgba(255,69,0,0.2)] ring-1 ring-black/6">
            <RedditIcon size={40} />
          </div>
          <h3 className="mt-2.5 truncate text-[14.5px] font-semibold leading-[1.25] tracking-[-0.015em] text-[#111111]">
              {data.name || 'Reddit'}
            </h3>
            <p className="mt-0.5 truncate text-[12px] text-[#737373]">
              {getSubtitle(data, t.members)}
            </p>
          </div>

        <div className="flex min-h-0 flex-1 flex-col">
          {latestPost ? (
            <PostCard post={latestPost} showStats />
          ) : (
            <div className="flex flex-1 flex-col justify-center rounded-[16px] bg-white/90 p-3.5 ring-1 ring-black/[0.05]">
              <p className="line-clamp-6 text-[12.5px] leading-[1.5] text-[#525252]">
                {data.bio || 'reddit.com'}
              </p>
            </div>
          )}
        </div>

        <ActionPill kind={data.kind} metric={data.metric} />
      </div>
    </WidgetFrame>
  );
}

export function View2x2({ data }: WidgetViewProps<RedditWidgetData>) {
  const { t } = useI18n();
  const posts = data.posts?.slice(0, 2) ?? [];

  return (
    <WidgetFrame tone="peach" href={data.url || undefined}>
      <div className="flex h-full flex-col gap-3.5">
        <div className="flex shrink-0 items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <div className="h-10 w-10 shrink-0 overflow-hidden rounded-[11px] shadow-[0_1px_2px_rgba(255,69,0,0.2)] ring-1 ring-black/6">
              <RedditIcon size={40} />
            </div>
            <div className="min-w-0">
              <h3 className="truncate text-[15.5px] font-semibold leading-tight tracking-[-0.02em] text-[#111111]">
                {data.name || 'Reddit'}
              </h3>
              <p className="mt-0.5 truncate text-[12px] text-[#737373]">
                {getSubtitle(data, t.members)}
              </p>
            </div>
          </div>
          <ActionPill kind={data.kind} metric={data.metric} />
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
                <PostCard post={post} showStats />
              </div>
            ))}
          </div>
        ) : (
          <div className="flex flex-1 flex-col justify-center rounded-[16px] bg-white/90 p-4 ring-1 ring-black/[0.05]">
            <p className="text-[13.5px] leading-[1.6] text-[#525252]">
              {data.bio || 'reddit.com'}
            </p>
          </div>
        )}
      </div>
    </WidgetFrame>
  );
}
