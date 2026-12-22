import { useEffect, useState } from 'react';
import { useI18n } from '../../../i18n';
import { WidgetFrame, type WidgetViewProps } from '../../../sdk';
import { FacebookIcon } from '../FacebookIcon';
import { fetchFacebookProfile } from '../fetchFacebookData';
import type { FacebookWidgetData } from '../types';

function useLiveFacebook(data: FacebookWidgetData): FacebookWidgetData {
  const [live, setLive] = useState<FacebookWidgetData | null>(null);

  useEffect(() => {
    setLive(null);
    if (!import.meta.env.DEV) return;
    if (data.followers && data.avatar) return;
    const target = data.url || data.handle;
    if (!target) return;

    let cancelled = false;
    fetchFacebookProfile(target)
      .then((res) => {
        if (!cancelled && res) setLive(res);
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, [data.url, data.handle, data.followers, data.avatar]);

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
    <span className="inline-flex h-7 w-fit items-center gap-1.5 whitespace-nowrap rounded-full bg-[#1877F2] px-3 text-[12px] font-semibold text-white shadow-[0_1px_2px_rgba(24,119,242,0.22)]">
      <span>{t.follow}</span>
      {count && <span className="font-medium text-white/85">{count}</span>}
    </span>
  );
}

export function View1x1({ data: rawData }: WidgetViewProps<FacebookWidgetData>) {
  const data = useLiveFacebook(rawData);

  return (
    <WidgetFrame tone="sky" href={data.url || undefined}>
      <div className="flex h-full flex-col justify-between gap-2">
        <div className="min-w-0">
          <div className="h-10 w-10 shrink-0 overflow-hidden rounded-[11px] shadow-[0_1px_2px_rgba(0,0,0,0.06)] ring-1 ring-black/6">
          <FacebookIcon size={40} />
        </div>
          <h3 className="mt-2.5 truncate text-[14.5px] font-semibold leading-[1.25] tracking-[-0.015em] text-[#111111]">
              {data.name || data.handle || 'Facebook'}
            </h3>
            {data.handle && (
              <p className="mt-0.5 truncate text-[12px] text-[#64748B]">
                @{data.handle}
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

export function View2x1({ data: rawData }: WidgetViewProps<FacebookWidgetData>) {
  const data = useLiveFacebook(rawData);

  return (
    <WidgetFrame tone="sky" href={data.url || undefined}>
      <div className="flex h-full items-stretch gap-4">
        <div className="flex w-[44%] min-w-0 shrink-0 flex-col justify-between">
          <div className="min-w-0">
          <div className="h-10 w-10 shrink-0 overflow-hidden rounded-[11px] shadow-[0_1px_2px_rgba(0,0,0,0.06)] ring-1 ring-black/6">
            <FacebookIcon size={40} />
          </div>
          <h3 className="mt-2.5 truncate text-[14.5px] font-semibold leading-[1.25] tracking-[-0.015em] text-[#111111]">
                {data.name || data.handle || 'Facebook'}
              </h3>
              {data.handle && (
                <p className="mt-0.5 truncate text-[12px] text-[#64748B]">
                  @{data.handle}
                </p>
              )}
            </div>
        <div className="shrink-0">
          <FollowPill followers={data.followers} />
        </div>
        </div>

        <div className="flex min-w-0 flex-1 flex-col justify-between rounded-[16px] bg-white/90 p-3 ring-1 ring-black/[0.05]">
          {data.avatar && (
            <img
              src={data.avatar}
              alt={data.name}
              loading="lazy"
              draggable={false}
              className="h-11 w-11 rounded-full object-cover ring-1 ring-black/[0.06]"
            />
          )}
          <p className="line-clamp-3 text-[12.5px] leading-[1.48] text-[#334155]">
            {data.bio || 'facebook.com'}
          </p>
        </div>
      </div>
    </WidgetFrame>
  );
}

export function View1x2({ data: rawData }: WidgetViewProps<FacebookWidgetData>) {
  const data = useLiveFacebook(rawData);

  return (
    <WidgetFrame tone="sky" href={data.url || undefined}>
      <div className="flex h-full flex-col justify-between gap-3">
        <div className="space-y-2.5">
          <div className="h-10 w-10 shrink-0 overflow-hidden rounded-[11px] shadow-[0_1px_2px_rgba(0,0,0,0.06)] ring-1 ring-black/6">
            <FacebookIcon size={40} />
          </div>
          <div className="min-w-0">
            <h3 className="truncate text-[14.5px] font-semibold leading-[1.25] tracking-[-0.015em] text-[#111111]">
              {data.name || data.handle || 'Facebook'}
            </h3>
            {data.handle && (
              <p className="mt-0.5 truncate text-[12px] text-[#64748B]">
                @{data.handle}
              </p>
            )}
          </div>
        </div>

        <div className="flex min-h-0 flex-1 flex-col gap-2.5 rounded-[16px] bg-white/90 p-3 ring-1 ring-black/[0.05]">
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
          {data.bio && (
            <p className="line-clamp-3 shrink-0 text-[12px] leading-[1.45] text-[#334155]">
              {data.bio}
            </p>
          )}
        </div>

        <FollowPill followers={data.followers} />
      </div>
    </WidgetFrame>
  );
}

export function View2x2({ data: rawData }: WidgetViewProps<FacebookWidgetData>) {
  const data = useLiveFacebook(rawData);

  return (
    <WidgetFrame tone="sky" href={data.url || undefined}>
      <div className="flex h-full flex-col gap-3.5">
        <div className="flex shrink-0 items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <div className="shrink-0 overflow-hidden rounded-[11px] shadow-[0_1px_2px_rgba(0,0,0,0.06)] ring-1 ring-black/6">
              <FacebookIcon size={40} />
            </div>
            <div className="min-w-0">
              <h3 className="truncate text-[15.5px] font-semibold leading-tight tracking-[-0.02em] text-[#111111]">
                {data.name || data.handle || 'Facebook'}
              </h3>
              {data.handle && (
                <p className="mt-0.5 truncate text-[12.5px] text-[#64748B]">
                  @{data.handle}
                </p>
              )}
            </div>
          </div>
          <FollowPill followers={data.followers} />
        </div>

        <div className="flex min-h-0 flex-1 flex-col gap-3 rounded-[16px] bg-white/90 p-3.5 ring-1 ring-black/[0.05]">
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
          {data.bio && (
            <p className="line-clamp-3 shrink-0 text-[13px] leading-[1.5] text-[#334155]">
              {data.bio}
            </p>
          )}
        </div>
      </div>
    </WidgetFrame>
  );
}
