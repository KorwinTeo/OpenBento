import { Heart, MessageCircle } from 'lucide-react';
import { useI18n } from '../../../i18n';
import { WidgetFrame, type WidgetViewProps } from '../../../sdk';
import { WeiboIcon } from '../WeiboIcon';
import type { WeiboPost, WeiboWidgetData } from '../types';

function formatCount(n?: number): string | undefined {
  if (typeof n !== 'number' || !Number.isFinite(n) || n <= 0) return undefined;
  if (n >= 100_000_000) return `${(n / 100_000_000).toFixed(1)}亿`;
  if (n >= 10_000) return `${(n / 10_000).toFixed(n >= 1_000_000 ? 0 : 1)}w`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}k`;
  return String(n);
}

function FollowPill({ followers }: { followers?: number }) {
  const { t } = useI18n();
  const count = formatCount(followers);
  return (
    <span className="inline-flex h-7 w-fit shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full bg-[#E6162D] px-3 text-[12px] font-semibold text-white shadow-[0_1px_2px_rgba(230,22,45,0.22)]">
      <span>{t.follow}</span>
      {count && <span className="font-medium text-white/85">{count}</span>}
    </span>
  );
}

function getSubtitle(data: WeiboWidgetData): string {
  if (data.handle) return `@${data.handle}`;
  if (data.uid) return `UID ${data.uid}`;
  return 'weibo.com';
}

function PostCard({
  post,
  showStats = false,
  compactText = false,
}: {
  post: WeiboPost;
  showStats?: boolean;
  compactText?: boolean;
}) {
  const hasImage = Boolean(post.image);

  const inner = (
    <div className="flex h-full min-h-0 min-w-0 flex-1 flex-col gap-2 rounded-[16px] bg-white/90 p-3 ring-1 ring-black/[0.05] transition-colors hover:bg-white">
      {post.text && (
        <p
          className={`shrink-0 text-[12.5px] leading-[1.45] text-[#262626] ${
            hasImage ? 'line-clamp-2' : compactText ? 'line-clamp-5' : 'line-clamp-6'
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
            referrerPolicy="no-referrer"
            loading="lazy"
            draggable={false}
            className="h-full w-full object-cover"
          />
        </div>
      )}

      {showStats && (post.likes || post.comments) ? (
        <div className="flex shrink-0 items-center gap-3 pt-0.5 text-[11px] tabular-nums text-[#737373]">
          {post.likes ? (
            <span className="inline-flex items-center gap-1">
              <Heart className="h-3 w-3" strokeWidth={1.9} />
              {formatCount(post.likes)}
            </span>
          ) : null}
          {post.comments ? (
            <span className="inline-flex items-center gap-1">
              <MessageCircle className="h-3 w-3" strokeWidth={1.9} />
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

export function View1x1({ data }: WidgetViewProps<WeiboWidgetData>) {
  return (
    <WidgetFrame tone="peach" href={data.url || undefined}>
      <div className="flex h-full flex-col justify-between gap-2">
        <div className="min-w-0">
          <div className="h-10 w-10 shrink-0 overflow-hidden rounded-[11px] shadow-[0_1px_2px_rgba(230,22,45,0.2)] ring-1 ring-black/6">
          <WeiboIcon size={40} />
        </div>
          <h3 className="mt-2.5 truncate text-[14.5px] font-semibold leading-[1.25] tracking-[-0.015em] text-[#111111]">
              {data.name || '微博'}
            </h3>
            <p className="mt-0.5 truncate text-[12px] text-[#737373]">
              {data.bio || getSubtitle(data)}
            </p>
          </div>
        <div className="shrink-0">
          <FollowPill followers={data.followers} />
        </div>
      </div>
    </WidgetFrame>
  );
}

export function View2x1({ data }: WidgetViewProps<WeiboWidgetData>) {
  const latestPost = data.posts?.[0];

  return (
    <WidgetFrame tone="peach" href={data.url || undefined}>
      <div className="flex h-full items-stretch gap-4">
        <div className="flex w-[42%] min-w-0 shrink-0 flex-col justify-between">
          <div className="min-w-0">
          <div className="h-10 w-10 shrink-0 overflow-hidden rounded-[11px] shadow-[0_1px_2px_rgba(230,22,45,0.2)] ring-1 ring-black/6">
            <WeiboIcon size={40} />
          </div>
          <h3 className="mt-2.5 truncate text-[14.5px] font-semibold leading-[1.25] tracking-[-0.015em] text-[#111111]">
                {data.name || '微博'}
              </h3>
              <p className="mt-0.5 truncate text-[12px] text-[#737373]">
                {getSubtitle(data)}
              </p>
            </div>
        <div className="shrink-0">
          <FollowPill followers={data.followers} />
        </div>
        </div>

        <div className="flex min-h-0 min-w-0 flex-1 items-stretch">
          {latestPost ? (
            <PostCard post={latestPost} compactText />
          ) : (
            <div className="flex flex-1 flex-col justify-center rounded-[16px] bg-white/90 p-3.5 ring-1 ring-black/[0.05]">
              <p className="line-clamp-4 text-[12.5px] leading-[1.5] text-[#525252]">
                {data.bio || 'weibo.com'}
              </p>
            </div>
          )}
        </div>
      </div>
    </WidgetFrame>
  );
}

export function View1x2({ data }: WidgetViewProps<WeiboWidgetData>) {
  const latestPost = data.posts?.[0];

  return (
    <WidgetFrame tone="peach" href={data.url || undefined}>
      <div className="flex h-full flex-col gap-3">
        <div className="shrink-0 min-w-0">
          <div className="h-10 w-10 shrink-0 overflow-hidden rounded-[11px] shadow-[0_1px_2px_rgba(230,22,45,0.2)] ring-1 ring-black/6">
            <WeiboIcon size={40} />
          </div>
          <h3 className="mt-2.5 truncate text-[14.5px] font-semibold leading-[1.25] tracking-[-0.015em] text-[#111111]">
              {data.name || '微博'}
            </h3>
            <p className="mt-0.5 truncate text-[12px] text-[#737373]">
              {getSubtitle(data)}
            </p>
          </div>

        <div className="flex min-h-0 flex-1 flex-col">
          {latestPost ? (
            <PostCard post={latestPost} />
          ) : (
            <div className="flex flex-1 flex-col justify-center rounded-[16px] bg-white/90 p-3.5 ring-1 ring-black/[0.05]">
              <p className="line-clamp-6 text-[12.5px] leading-[1.5] text-[#525252]">
                {data.bio || 'weibo.com'}
              </p>
            </div>
          )}
        </div>

        <FollowPill followers={data.followers} />
      </div>
    </WidgetFrame>
  );
}

export function View2x2({ data }: WidgetViewProps<WeiboWidgetData>) {
  const posts = data.posts?.slice(0, 2) ?? [];

  return (
    <WidgetFrame tone="peach" href={data.url || undefined}>
      <div className="flex h-full flex-col gap-3.5">
        <div className="flex shrink-0 items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <div className="h-10 w-10 shrink-0 overflow-hidden rounded-[11px] shadow-[0_1px_2px_rgba(230,22,45,0.2)] ring-1 ring-black/6">
              <WeiboIcon size={40} />
            </div>
            <div className="min-w-0">
              <h3 className="truncate text-[15.5px] font-semibold leading-tight tracking-[-0.02em] text-[#111111]">
                {data.name || '微博'}
              </h3>
              <p className="mt-0.5 truncate text-[12px] text-[#737373]">
                {getSubtitle(data)}
              </p>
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
                <PostCard post={post} showStats />
              </div>
            ))}
          </div>
        ) : (
          <div className="flex flex-1 flex-col justify-center rounded-[16px] bg-white/90 p-4 ring-1 ring-black/[0.05]">
            <p className="text-[13.5px] leading-[1.6] text-[#525252]">
              {data.bio || 'weibo.com'}
            </p>
          </div>
        )}
      </div>
    </WidgetFrame>
  );
}
