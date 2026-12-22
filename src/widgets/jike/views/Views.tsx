import { Heart, MessageCircle } from 'lucide-react';
import { useI18n } from '../../../i18n';
import { WidgetFrame, type WidgetViewProps } from '../../../sdk';
import { JikeIcon } from '../JikeIcon';
import type { JikePost, JikeWidgetData } from '../types';

function formatCount(n?: number): string | undefined {
  if (typeof n !== 'number' || !Number.isFinite(n) || n <= 0) return undefined;
  if (n >= 10000) return `${(n / 10000).toFixed(n >= 100000 ? 0 : 1)}w`;
  if (n >= 1000) return `${(n / 1000).toFixed(1)}k`;
  return String(n);
}

function FollowPill({ followers }: { followers?: number }) {
  const { t } = useI18n();
  const count = formatCount(followers);
  return (
    <span className="inline-flex h-7 w-fit items-center gap-1.5 whitespace-nowrap rounded-full bg-[#FFE411] px-3 text-[12px] font-semibold text-[#111111] shadow-[0_1px_2px_rgba(0,0,0,0.06)]">
      <span>{t.follow}</span>
      {count && <span className="font-medium text-black/65">{count}</span>}
    </span>
  );
}

function VerticalPostCard({
  post,
  showStats = false,
  compactText = false,
}: {
  post: JikePost;
  showStats?: boolean;
  compactText?: boolean;
}) {
  const hasImage = Boolean(post.image);

  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col gap-2 rounded-[16px] bg-white/90 p-3 ring-1 ring-black/[0.05]">
      <div className="shrink-0 space-y-1">
        {post.topic && (
          <div className="truncate text-[11px] font-medium text-[#03A9F4]">
            #{post.topic}
          </div>
        )}
        <p
          className={`text-[12.5px] leading-[1.45] text-[#262626] ${
            hasImage
              ? compactText
                ? 'line-clamp-1'
                : 'line-clamp-2'
              : compactText
                ? 'line-clamp-5'
                : 'line-clamp-6'
          }`}
        >
          {post.content || '分享了一张图片'}
        </p>
      </div>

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

      {showStats && (post.likeCount || post.commentCount) ? (
        <div className="flex shrink-0 items-center gap-3 pt-0.5 text-[11px] tabular-nums text-[#8A8A8A]">
          {post.likeCount ? (
            <span className="inline-flex items-center gap-1">
              <Heart className="h-3 w-3" strokeWidth={1.9} />
              {formatCount(post.likeCount)}
            </span>
          ) : null}
          {post.commentCount ? (
            <span className="inline-flex items-center gap-1">
              <MessageCircle className="h-3 w-3" strokeWidth={1.9} />
              {formatCount(post.commentCount)}
            </span>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

export function View1x1({ data }: WidgetViewProps<JikeWidgetData>) {
  return (
    <WidgetFrame tone="butter" href={data.url || undefined}>
      <div className="flex h-full flex-col justify-between gap-2">
        <div className="min-w-0">
          <div className="h-10 w-10 shrink-0 overflow-hidden rounded-[11px] shadow-[0_1px_2px_rgba(0,0,0,0.06)] ring-1 ring-black/6">
          <JikeIcon size={40} />
        </div>
          <h3 className="mt-2.5 truncate text-[14.5px] font-semibold leading-[1.25] tracking-[-0.015em] text-[#111111]">
              {data.screenName}
            </h3>
            {data.briefIntro && (
              <p className="mt-0.5 truncate text-[12px] text-[#737373]">
                {data.briefIntro}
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

export function View2x1({ data }: WidgetViewProps<JikeWidgetData>) {
  const latestPost = data.posts?.[0];

  return (
    <WidgetFrame tone="butter" href={data.url || undefined}>
      <div className="flex h-full items-stretch gap-4">
        <div className="flex w-[42%] min-w-0 shrink-0 flex-col justify-between">
          <div className="min-w-0">
          <div className="h-10 w-10 shrink-0 overflow-hidden rounded-[11px] shadow-[0_1px_2px_rgba(0,0,0,0.06)] ring-1 ring-black/6">
            <JikeIcon size={40} />
          </div>
          <h3 className="mt-2.5 truncate text-[14.5px] font-semibold leading-[1.25] tracking-[-0.015em] text-[#111111]">
                {data.screenName}
              </h3>
              {data.briefIntro && (
                <p className="mt-0.5 truncate text-[12px] text-[#737373]">
                  {data.briefIntro}
                </p>
              )}
            </div>
        <div className="shrink-0">
          <FollowPill followers={data.followers} />
        </div>
        </div>

        <div className="flex min-h-0 min-w-0 flex-1 items-stretch">
          {latestPost ? (
            <VerticalPostCard post={latestPost} compactText />
          ) : (
            <div className="flex flex-1 items-center justify-center rounded-[16px] bg-white/65 p-3 text-[12px] text-[#8A8A8A] ring-1 ring-black/[0.04]">
              暂无最新动态
            </div>
          )}
        </div>
      </div>
    </WidgetFrame>
  );
}

export function View1x2({ data }: WidgetViewProps<JikeWidgetData>) {
  const latestPost = data.posts?.[0];

  return (
    <WidgetFrame tone="butter" href={data.url || undefined}>
      <div className="flex h-full flex-col justify-between gap-3">
        <div className="space-y-2.5">
          <div className="h-10 w-10 shrink-0 overflow-hidden rounded-[11px] shadow-[0_1px_2px_rgba(0,0,0,0.06)] ring-1 ring-black/6">
            <JikeIcon size={40} />
          </div>
          <div className="min-w-0">
            <h3 className="truncate text-[14.5px] font-semibold leading-[1.25] tracking-[-0.015em] text-[#111111]">
              {data.screenName}
            </h3>
            {data.briefIntro && (
              <p className="mt-0.5 line-clamp-2 text-[12px] text-[#737373]">
                {data.briefIntro}
              </p>
            )}
          </div>
        </div>

        {latestPost ? (
          <VerticalPostCard post={latestPost} />
        ) : null}

        <FollowPill followers={data.followers} />
      </div>
    </WidgetFrame>
  );
}

export function View2x2({ data }: WidgetViewProps<JikeWidgetData>) {
  const posts = data.posts?.slice(0, 2) ?? [];

  return (
    <WidgetFrame tone="butter" href={data.url || undefined}>
      <div className="flex h-full flex-col gap-3.5">
        <div className="flex shrink-0 items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <div className="shrink-0 overflow-hidden rounded-[11px] shadow-[0_1px_2px_rgba(0,0,0,0.06)] ring-1 ring-black/6">
              <JikeIcon size={40} />
            </div>
            <div className="min-w-0">
              <h3 className="truncate text-[15.5px] font-semibold leading-tight tracking-[-0.02em] text-[#111111]">
                {data.screenName}
              </h3>
              {data.briefIntro && (
                <p className="mt-0.5 truncate text-[12px] text-[#737373]">
                  {data.briefIntro}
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
                <VerticalPostCard post={post} showStats />
              </div>
            ))}
          </div>
        ) : (
          <div className="flex flex-1 items-center justify-center rounded-[16px] bg-white/65 text-[12.5px] text-[#8A8A8A] ring-1 ring-black/[0.04]">
            暂无最新动态
          </div>
        )}
      </div>
    </WidgetFrame>
  );
}
