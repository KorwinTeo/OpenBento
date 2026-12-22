import { WidgetFrame, type WidgetViewProps } from '../../../sdk';
import { useI18n } from '../../../i18n';
import { DoubanIcon } from '../DoubanIcon';
import type { DoubanSubject, DoubanWidgetData } from '../types';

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
    <span className="inline-flex h-7 w-fit shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full bg-[#00B51D] px-3 text-[12px] font-semibold text-white shadow-[0_1px_2px_rgba(0,181,29,0.22)]">
      <span>{t.follow}</span>
      {count && <span className="font-medium text-white/85">{count}</span>}
    </span>
  );
}

function getSubtitle(data: DoubanWidgetData): string {
  if (data.handle) return `@${data.handle}`;
  return 'douban.com';
}

function PosterTile({
  item,
  showTitle = false,
}: {
  item: DoubanSubject;
  showTitle?: boolean;
}) {
  return (
    <a
      href={item.url}
      target="_blank"
      rel="noopener noreferrer"
      title={item.title}
      onClick={(e) => e.stopPropagation()}
      className="group/poster flex h-full min-h-0 min-w-0 flex-col gap-1.5"
    >
      <div className="min-h-0 flex-1 overflow-hidden rounded-[10px] bg-[#E8F2E9] ring-1 ring-black/[0.06]">
        <img
          src={item.cover}
          alt={item.title}
          loading="lazy"
          draggable={false}
          className="h-full w-full object-cover transition-transform duration-300 group-hover/poster:scale-[1.03]"
        />
      </div>
      {showTitle && (
        <span className="shrink-0 truncate text-[11px] font-medium text-[#3B3E3B]">
          {item.title}
        </span>
      )}
    </a>
  );
}

export function View1x1({ data }: WidgetViewProps<DoubanWidgetData>) {
  return (
    <WidgetFrame tone="mint" href={data.url || undefined}>
      <div className="flex h-full flex-col justify-between gap-2">
        <div className="min-w-0">
          <div className="h-10 w-10 shrink-0 overflow-hidden rounded-[11px] shadow-[0_1px_2px_rgba(0,181,29,0.2)] ring-1 ring-black/6">
          <DoubanIcon size={40} />
        </div>
          <h3 className="mt-2.5 truncate text-[14.5px] font-semibold leading-[1.25] tracking-[-0.015em] text-[#111111]">
              {data.name || '豆瓣'}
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

export function View2x1({ data }: WidgetViewProps<DoubanWidgetData>) {
  const items = data.items?.slice(0, 2) ?? [];

  return (
    <WidgetFrame tone="mint" href={data.url || undefined}>
      <div className="flex h-full items-stretch gap-4">
        <div className="flex w-[42%] min-w-0 shrink-0 flex-col justify-between">
          <div className="min-w-0">
          <div className="h-10 w-10 shrink-0 overflow-hidden rounded-[11px] shadow-[0_1px_2px_rgba(0,181,29,0.2)] ring-1 ring-black/6">
            <DoubanIcon size={40} />
          </div>
          <h3 className="mt-2.5 truncate text-[14.5px] font-semibold leading-[1.25] tracking-[-0.015em] text-[#111111]">
                {data.name || '豆瓣'}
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
          {items.length > 0 ? (
            <div className="grid h-full min-h-0 flex-1 grid-cols-2 gap-2">
              {items.map((item) => (
                <PosterTile key={`${item.kind}-${item.id}`} item={item} />
              ))}
            </div>
          ) : (
            <div className="flex flex-1 flex-col justify-center rounded-[16px] bg-white/90 p-3.5 ring-1 ring-black/[0.05]">
              <p className="line-clamp-4 text-[12.5px] leading-[1.5] text-[#525252]">
                {data.bio || 'douban.com'}
              </p>
            </div>
          )}
        </div>
      </div>
    </WidgetFrame>
  );
}

export function View1x2({ data }: WidgetViewProps<DoubanWidgetData>) {
  const items = data.items?.slice(0, 4) ?? [];

  return (
    <WidgetFrame tone="mint" href={data.url || undefined}>
      <div className="flex h-full flex-col gap-3">
        <div className="shrink-0 min-w-0">
          <div className="h-10 w-10 shrink-0 overflow-hidden rounded-[11px] shadow-[0_1px_2px_rgba(0,181,29,0.2)] ring-1 ring-black/6">
            <DoubanIcon size={40} />
          </div>
          <h3 className="mt-2.5 truncate text-[14.5px] font-semibold leading-[1.25] tracking-[-0.015em] text-[#111111]">
              {data.name || '豆瓣'}
            </h3>
            <p className="mt-0.5 truncate text-[12px] text-[#737373]">
              {getSubtitle(data)}
            </p>
          </div>

        <div className="flex min-h-0 flex-1 flex-col">
          {items.length > 0 ? (
            <div className="grid h-full min-h-0 flex-1 grid-cols-2 grid-rows-2 gap-2">
              {items.map((item) => (
                <PosterTile key={`${item.kind}-${item.id}`} item={item} />
              ))}
            </div>
          ) : (
            <div className="flex flex-1 flex-col justify-center rounded-[16px] bg-white/90 p-3.5 ring-1 ring-black/[0.05]">
              <p className="line-clamp-6 text-[12.5px] leading-[1.5] text-[#525252]">
                {data.bio || 'douban.com'}
              </p>
            </div>
          )}
        </div>

        <FollowPill followers={data.followers} />
      </div>
    </WidgetFrame>
  );
}

export function View2x2({ data }: WidgetViewProps<DoubanWidgetData>) {
  const items = data.items?.slice(0, 4) ?? [];

  return (
    <WidgetFrame tone="mint" href={data.url || undefined}>
      <div className="flex h-full flex-col gap-3.5">
        <div className="flex shrink-0 items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <div className="h-10 w-10 shrink-0 overflow-hidden rounded-[11px] shadow-[0_1px_2px_rgba(0,181,29,0.2)] ring-1 ring-black/6">
              <DoubanIcon size={40} />
            </div>
            <div className="min-w-0">
              <h3 className="truncate text-[15.5px] font-semibold leading-tight tracking-[-0.02em] text-[#111111]">
                {data.name || '豆瓣'}
              </h3>
              <p className="mt-0.5 truncate text-[12px] text-[#737373]">
                {getSubtitle(data)}
              </p>
            </div>
          </div>
          <FollowPill followers={data.followers} />
        </div>

        {items.length > 0 ? (
          <div className="grid min-h-0 flex-1 grid-cols-2 grid-rows-2 gap-2.5 sm:grid-cols-4 sm:grid-rows-1">
            {items.map((item) => (
              <PosterTile
                key={`${item.kind}-${item.id}`}
                item={item}
                showTitle
              />
            ))}
          </div>
        ) : (
          <div className="flex flex-1 flex-col justify-center rounded-[16px] bg-white/90 p-4 ring-1 ring-black/[0.05]">
            <p className="text-[13.5px] leading-[1.6] text-[#525252]">
              {data.bio || 'douban.com'}
            </p>
          </div>
        )}
      </div>
    </WidgetFrame>
  );
}
