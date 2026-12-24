import { useEffect, useState } from 'react';
import { useI18n } from '../../../i18n';
import { Heart } from 'lucide-react';
import { WidgetFrame, type WidgetViewProps } from '../../../sdk';
import { fetchTiktokProfile } from '../fetchTiktokData';
import { TikTokIcon } from '../TikTokIcon';
import type { TiktokWidgetData } from '../types';

function useLiveTiktok(data: TiktokWidgetData): TiktokWidgetData {
  const [live, setLive] = useState<TiktokWidgetData | null>(null);

  useEffect(() => {
    setLive(null);
    if (!import.meta.env.DEV) return;
    if (data.avatar || !data.url) return;

    let cancelled = false;
    fetchTiktokProfile(data.url)
      .then((res) => {
        if (!cancelled && res) setLive(res);
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, [data.url, data.avatar]);

  return live ?? data;
}

function formatCount(n?: number): string | undefined {
  if (typeof n !== 'number' || !Number.isFinite(n) || n <= 0) return undefined;
  if (n >= 100_000_000) return `${(n / 100_000_000).toFixed(1)}亿`;
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(n >= 100_000 ? 0 : 1)}k`;
  return String(n);
}

function FollowPill({ followers }: { followers?: number }) {
  const { t } = useI18n();
  const count = formatCount(followers);
  return (
    <span className="inline-flex h-7 w-fit shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full bg-[#D1193E] px-3 text-[12px] font-semibold text-white shadow-[0_1px_2px_rgba(254,44,85,0.22)]">
      <span>{t.follow}</span>
      {count && <span className="font-medium text-white/85">{count}</span>}
    </span>
  );
}

function getSubtitle(data: TiktokWidgetData): string {
  if (data.handle) return `@${data.handle}`;
  return data.platform === 'douyin' ? '抖音' : 'TikTok';
}

export function View1x1({ data: rawData }: WidgetViewProps<TiktokWidgetData>) {
  const data = useLiveTiktok(rawData);

  return (
    <WidgetFrame tone="white" href={data.url || undefined}>
      <div className="flex h-full flex-col justify-between gap-2">
        <div className="min-w-0">
          <div className="h-10 w-10 shrink-0 overflow-hidden rounded-[11px] shadow-[0_1px_2px_rgba(0,0,0,0.08)] ring-1 ring-black/6">
          <TikTokIcon size={40} />
        </div>
          <h3 className="mt-2.5 truncate text-[14.5px] font-semibold leading-[1.25] tracking-[-0.015em] text-[#111111]">
              {data.name || data.handle || (data.platform === 'douyin' ? '抖音' : 'TikTok')}
            </h3>
            <p className="mt-0.5 truncate text-[12px] text-[#737373]">
              {getSubtitle(data)}
            </p>
          </div>
        <div className="shrink-0">
          <FollowPill followers={data.followers} />
        </div>
      </div>
    </WidgetFrame>
  );
}

export function View2x1({ data: rawData }: WidgetViewProps<TiktokWidgetData>) {
  const data = useLiveTiktok(rawData);
  const likes = formatCount(data.likes);

  return (
    <WidgetFrame tone="white" href={data.url || undefined}>
      <div className="flex h-full items-stretch gap-4">
        <div className="flex w-[44%] min-w-0 shrink-0 flex-col justify-between">
          <div className="min-w-0">
          <div className="h-10 w-10 shrink-0 overflow-hidden rounded-[11px] shadow-[0_1px_2px_rgba(0,0,0,0.08)] ring-1 ring-black/6">
            <TikTokIcon size={40} />
          </div>
          <h3 className="mt-2.5 truncate text-[14.5px] font-semibold leading-[1.25] tracking-[-0.015em] text-[#111111]">
                {data.name || data.handle || (data.platform === 'douyin' ? '抖音' : 'TikTok')}
              </h3>
              <p className="mt-0.5 truncate text-[12px] text-[#737373]">
                {getSubtitle(data)}
              </p>
            </div>
        <div className="shrink-0">
          <FollowPill followers={data.followers} />
        </div>
        </div>

        {data.avatar ? (
          <div className="relative h-full min-h-0 min-w-0 flex-1 overflow-hidden rounded-[16px] bg-black/[0.04] ring-1 ring-black/[0.06]">
            <img
              src={data.avatar}
              alt={data.name || data.bio || ''}
              loading="lazy"
              draggable={false}
              className="h-full w-full object-cover transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.03]"
            />
            {data.bio && (
              <div className="pointer-events-none absolute inset-x-0 bottom-0 h-[52%] bg-gradient-to-t from-black/50 via-black/15 to-transparent" />
            )}
            {likes && (
              <span className="absolute top-2.5 right-2.5 inline-flex items-center gap-1 rounded-full bg-black/22 px-2.5 py-1 text-[11px] font-semibold tabular-nums text-white drop-shadow-[0_1px_1px_rgba(0,0,0,0.25)] ring-1 ring-white/25 backdrop-blur-md">
                <Heart className="h-3 w-3 text-[#FE2C55]" fill="#FE2C55" />
                {likes}
              </span>
            )}
            {data.bio && (
              <p className="pointer-events-none absolute inset-x-0 bottom-0 line-clamp-2 px-3 py-2.5 text-[12px] font-medium leading-[1.4] text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.4)]">
                {data.bio}
              </p>
            )}
          </div>
        ) : (
          <div className="flex min-h-0 min-w-0 flex-1 flex-col justify-between rounded-[16px] bg-black/[0.03] p-3 ring-1 ring-black/[0.04]">
            <p className="line-clamp-4 text-[12px] leading-[1.45] text-[#525252]">
              {data.bio || (data.platform === 'douyin' ? 'douyin.com' : 'tiktok.com')}
            </p>
            {likes && (
              <span className="inline-flex w-fit items-center gap-1 text-[11.5px] font-medium tabular-nums text-[#525252]">
                <Heart className="h-3 w-3 text-[#FE2C55]" fill="#FE2C55" />
                {likes}
              </span>
            )}
          </div>
        )}
      </div>
    </WidgetFrame>
  );
}

export function View1x2({ data: rawData }: WidgetViewProps<TiktokWidgetData>) {
  const data = useLiveTiktok(rawData);
  const likes = formatCount(data.likes);

  return (
    <WidgetFrame tone="white" href={data.url || undefined}>
      <div className="flex h-full flex-col gap-3">
        <div className="shrink-0 min-w-0">
          <div className="h-10 w-10 shrink-0 overflow-hidden rounded-[11px] shadow-[0_1px_2px_rgba(0,0,0,0.08)] ring-1 ring-black/6">
            <TikTokIcon size={40} />
          </div>
          <h3 className="mt-2.5 truncate text-[14.5px] font-semibold leading-[1.25] tracking-[-0.015em] text-[#111111]">
              {data.name || data.handle || (data.platform === 'douyin' ? '抖音' : 'TikTok')}
            </h3>
            <p className="mt-0.5 truncate text-[12px] text-[#737373]">
              {getSubtitle(data)}
            </p>
          </div>

        <div className="flex min-h-0 flex-1 flex-col gap-2.5 rounded-[16px] bg-black/[0.03] p-3 ring-1 ring-black/[0.04]">
          {data.avatar && (
            <div className="min-h-0 flex-1 overflow-hidden rounded-[10px] ring-1 ring-black/[0.05]">
              <img
                src={data.avatar}
                alt={data.name}
                loading="lazy"
                draggable={false}
                className="h-full w-full object-cover"
              />
            </div>
          )}
          {likes && (
            <span className="inline-flex w-fit shrink-0 items-center gap-1 text-[11.5px] font-medium tabular-nums text-[#525252]">
              <Heart className="h-3 w-3 text-[#FE2C55]" fill="#FE2C55" />
              {likes}
            </span>
          )}
          {data.bio && (
            <p className="line-clamp-3 shrink-0 text-[12px] leading-[1.45] text-[#525252]">
              {data.bio}
            </p>
          )}
        </div>

        <FollowPill followers={data.followers} />
      </div>
    </WidgetFrame>
  );
}

export function View2x2({ data: rawData }: WidgetViewProps<TiktokWidgetData>) {
  const data = useLiveTiktok(rawData);
  const likes = formatCount(data.likes);

  return (
    <WidgetFrame tone="white" href={data.url || undefined}>
      <div className="flex h-full flex-col gap-3.5">
        <div className="flex shrink-0 items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <div className="h-10 w-10 shrink-0 overflow-hidden rounded-[11px] shadow-[0_1px_2px_rgba(0,0,0,0.08)] ring-1 ring-black/6">
              <TikTokIcon size={40} />
            </div>
            <div className="min-w-0">
              <h3 className="truncate text-[15.5px] font-semibold leading-tight tracking-[-0.02em] text-[#111111]">
                {data.name || data.handle || (data.platform === 'douyin' ? '抖音' : 'TikTok')}
              </h3>
              <p className="mt-0.5 truncate text-[12px] text-[#737373]">
                {getSubtitle(data)}
              </p>
            </div>
          </div>
          <FollowPill followers={data.followers} />
        </div>

        <div className="flex min-h-0 flex-1 flex-col gap-3 rounded-[16px] bg-black/[0.03] p-3.5 ring-1 ring-black/[0.04]">
          {data.avatar && (
            <div className="min-h-0 flex-1 overflow-hidden rounded-[12px] ring-1 ring-black/[0.05]">
              <img
                src={data.avatar}
                alt={data.name}
                loading="lazy"
                draggable={false}
                className="h-full w-full object-cover"
              />
            </div>
          )}
          <div className="shrink-0 space-y-1.5">
            {likes && (
              <span className="inline-flex items-center gap-1.5 text-[12px] font-medium tabular-nums text-[#262626]">
                <Heart className="h-3.5 w-3.5 text-[#FE2C55]" fill="#FE2C55" />
                {likes}
              </span>
            )}
            {data.bio && (
              <p className="line-clamp-2 text-[12.5px] leading-[1.45] text-[#525252]">
                {data.bio}
              </p>
            )}
          </div>
        </div>
      </div>
    </WidgetFrame>
  );
}
