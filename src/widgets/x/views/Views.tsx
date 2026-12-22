import { useEffect, useState } from 'react';
import { useI18n } from '../../../i18n';
import { Heart } from 'lucide-react';
import {
  ActionPill,
  BrandIcon,
  WidgetFrame,
  type WidgetViewProps,
} from '../../../sdk';
import {
  fetchXPostByUrl,
  fetchXProfile,
  fetchXTimelineInDev,
  formatCompactNumber,
  parseXHandle,
} from '../fetchXData';
import type { XPostSnapshot, XWidgetData } from '../types';

function useLiveXData(data: XWidgetData) {
  const [live, setLive] = useState<{
    name?: string;
    handle?: string;
    followers?: number;
    bio?: string;
    latestPost?: XPostSnapshot;
  }>({
    name: data.name,
    handle: data.handle,
    followers: data.followers,
    bio: data.bio,
    latestPost: data.latestPost,
  });

  useEffect(() => {
    setLive({
      name: data.name,
      handle: data.handle,
      followers: data.followers,
      bio: data.bio,
      latestPost: data.latestPost,
    });
  }, [data.name, data.handle, data.followers, data.bio, data.latestPost]);

  useEffect(() => {
    const handle = data.handle || parseXHandle(data.profileUrl);
    if (!handle) return;

    let active = true;
    fetchXProfile(handle)
      .then((res) => {
        if (!active || !res) return;
        setLive((prev) => ({
          ...prev,
          name: res.name,
          handle: res.handle,
          followers: res.followers,
          bio: res.bio ?? prev.bio,
        }));
      })
      .catch(() => {});

    if (data.latestPostUrl) {
      fetchXPostByUrl(data.latestPostUrl)
        .then((post) => {
          if (active && post) {
            setLive((prev) => ({ ...prev, latestPost: post }));
          }
        })
        .catch(() => {});
    } else if (!data.latestPost) {
      fetchXTimelineInDev(handle)
        .then((post) => {
          if (active && post) {
            setLive((prev) => ({ ...prev, latestPost: post }));
          }
        })
        .catch(() => {});
    }

    return () => {
      active = false;
    };
  }, [data.profileUrl, data.handle, data.latestPostUrl, data.latestPost]);

  const handle = live.handle || parseXHandle(data.profileUrl) || '';
  const displayName = live.name || (handle ? `@${handle}` : 'X');
  const followersText = formatCompactNumber(live.followers);
  const href = data.profileUrl || (handle ? `https://x.com/${handle}` : 'https://x.com');

  return {
    handle,
    displayName,
    followersText,
    href,
    bio: live.bio,
    latestPost: live.latestPost,
  };
}

function formatShortDate(dateStr?: string): string | null {
  if (!dateStr) return null;
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return null;
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

function PostContentBox({
  post,
  bio,
  compact = false,
  large = false,
}: {
  post?: XPostSnapshot;
  bio?: string;
  compact?: boolean;
  large?: boolean;
}) {
  const body = post?.text || bio;
  if (!body) return null;

  const dateLabel = formatShortDate(post?.createdAt);
  const likesLabel = formatCompactNumber(post?.likes);

  return (
    <div
      className={`rounded-[14px] bg-[#F6F6F7] ring-1 ring-black/[0.05] ${
        large ? 'px-5 py-4' : 'px-3.5 py-3'
      }`}
    >
      <p
        className={`whitespace-pre-line text-[#18181B] ${
          large
            ? 'line-clamp-5 text-[14.5px] leading-[1.6]'
            : compact
              ? 'line-clamp-3 text-[12px] leading-[1.45]'
              : 'line-clamp-5 text-[12.5px] leading-[1.5]'
        }`}
      >
        {body}
      </p>
      {(likesLabel || dateLabel) && (
        <div className="mt-2.5 flex items-center gap-3 text-[11px] font-medium text-[#71717A] tabular-nums">
          {dateLabel && <span>{dateLabel}</span>}
          {likesLabel && (
            <span className="inline-flex items-center gap-1">
              <Heart className="h-3 w-3" strokeWidth={2} />
              {likesLabel}
            </span>
          )}
        </div>
      )}
    </div>
  );
}

export function View1x1({ data }: WidgetViewProps<XWidgetData>) {
  const { t } = useI18n();
  const x = useLiveXData(data);
  return (
    <WidgetFrame tone="white" href={x.href} className="flex flex-col justify-between gap-2">
      <div className="min-w-0">
        <BrandIcon icon="x" alt="X" />
        <h3 className="mt-2.5 truncate text-[14.5px] font-semibold leading-[1.25] tracking-[-0.015em] text-[#111111]">
          {x.displayName}
        </h3>
        {x.handle && (
          <p className="mt-0.5 truncate text-[12px] text-[#737373]">
            @{x.handle}
          </p>
        )}
      </div>
      <div className="shrink-0">
        <ActionPill tone="dark" count={x.followersText}>
          {t.follow}
        </ActionPill>
      </div>
    </WidgetFrame>
  );
}

export function View2x1({ data }: WidgetViewProps<XWidgetData>) {
  const { t } = useI18n();
  const x = useLiveXData(data);
  return (
    <WidgetFrame tone="white" href={x.href} className="flex items-stretch justify-between gap-4">
      <div className="flex min-w-0 flex-1 flex-col justify-between gap-2">
        <div className="min-w-0">
          <BrandIcon icon="x" alt="X" />
          <h3 className="mt-2.5 truncate text-[14.5px] font-semibold leading-[1.25] tracking-[-0.015em] text-[#111111]">
            {x.displayName}
          </h3>
          {x.handle && (
            <p className="mt-0.5 truncate text-[12px] text-[#737373]">
              @{x.handle}
            </p>
          )}
        </div>
        <div className="shrink-0">
          <ActionPill tone="dark" count={x.followersText}>
            {t.follow}
          </ActionPill>
        </div>
      </div>

      {(x.latestPost || x.bio) && (
        <div className="hidden w-[52%] shrink-0 self-center sm:block">
          <PostContentBox post={x.latestPost} bio={x.bio} compact />
        </div>
      )}
    </WidgetFrame>
  );
}

export function View1x2({ data }: WidgetViewProps<XWidgetData>) {
  const { t } = useI18n();
  const x = useLiveXData(data);
  return (
    <WidgetFrame tone="white" href={x.href} className="flex flex-col justify-between gap-4">
      <div className="min-w-0">
        <BrandIcon icon="x" alt="X" />
        <h3 className="mt-2.5 truncate text-[14.5px] font-semibold leading-[1.25] tracking-[-0.015em] text-[#111111]">
          {x.displayName}
        </h3>
        {x.handle && (
          <p className="mt-0.5 truncate text-[12px] text-[#737373]">
            @{x.handle}
          </p>
        )}
      </div>

      {(x.latestPost || x.bio) && (
        <div className="my-auto">
          <PostContentBox post={x.latestPost} bio={x.bio} />
        </div>
      )}

      <div className="shrink-0">
        <ActionPill tone="dark" count={x.followersText}>
          {t.follow}
        </ActionPill>
      </div>
    </WidgetFrame>
  );
}

export function View2x2({ data }: WidgetViewProps<XWidgetData>) {
  const { t } = useI18n();
  const x = useLiveXData(data);
  return (
    <WidgetFrame tone="white" href={x.href} className="flex flex-col justify-between gap-4">
      <div className="flex shrink-0 items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <BrandIcon icon="x" alt="X" size={40} />
          <div className="min-w-0">
            <h3 className="truncate text-[15.5px] font-semibold leading-tight tracking-[-0.02em] text-[#111111]">
              {x.displayName}
            </h3>
            {x.handle && (
              <p className="mt-0.5 truncate text-[12px] text-[#737373]">@{x.handle}</p>
            )}
          </div>
        </div>
        <ActionPill tone="dark" count={x.followersText}>
          {t.follow}
        </ActionPill>
      </div>

      {(x.latestPost || x.bio) && (
        <div className="my-auto">
          <PostContentBox post={x.latestPost} bio={x.bio} large />
        </div>
      )}
    </WidgetFrame>
  );
}
