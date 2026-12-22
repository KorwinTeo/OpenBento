import { WidgetFrame, type WidgetViewProps } from '../../../sdk';
import { useI18n } from '../../../i18n';
import { ZhihuIcon } from '../ZhihuIcon';
import type { ZhihuWidgetData } from '../types';

function formatCount(n?: number): string | undefined {
  if (typeof n !== 'number' || !Number.isFinite(n) || n <= 0) return undefined;
  if (n >= 100_000_000) return `${(n / 100_000_000).toFixed(1)}亿`;
  if (n >= 10_000) return `${(n / 10_000).toFixed(n >= 1_000_000 ? 0 : 1)}w`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}k`;
  return String(n);
}

function formatStatCount(n?: number): string | undefined {
  if (typeof n !== 'number' || !Number.isFinite(n) || n < 0) return undefined;
  if (n === 0) return '0';
  return formatCount(n);
}

function FollowPill({ followers }: { followers?: number }) {
  const { t } = useI18n();
  const count = formatCount(followers);
  return (
    <span className="inline-flex h-7 w-fit shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full bg-[#0066FF] px-3 text-[12px] font-semibold text-white shadow-[0_1px_2px_rgba(0,102,255,0.22)]">
      <span>{t.follow}</span>
      {count && <span className="font-medium text-white/85">{count}</span>}
    </span>
  );
}

function getSubtitle(data: ZhihuWidgetData): string {
  if (data.handle) return `@${data.handle}`;
  return 'zhihu.com';
}

function StatsCard({
  data,
  compact = false,
}: {
  data: ZhihuWidgetData;
  compact?: boolean;
}) {
  const { t } = useI18n();
  const stats = [
    typeof data.voteups === 'number'
      ? { label: t.upvotes, value: formatStatCount(data.voteups)! }
      : null,
    typeof data.answers === 'number'
      ? { label: t.answers, value: formatStatCount(data.answers)! }
      : null,
    typeof data.articles === 'number'
      ? { label: t.articles, value: formatStatCount(data.articles)! }
      : null,
  ].filter((item): item is { label: string; value: string } => Boolean(item));

  const hasContent = Boolean(data.headline || stats.length > 0);

  if (!hasContent) {
    return (
      <div className="flex flex-1 flex-col justify-center rounded-[16px] bg-white/90 p-3.5 ring-1 ring-black/[0.05]">
        <p className="text-[12.5px] leading-[1.5] text-[#525252]">zhihu.com</p>
      </div>
    );
  }

  return (
    <div className="flex h-full min-h-0 min-w-0 flex-1 flex-col justify-between gap-2.5 rounded-[16px] bg-white/90 p-3.5 ring-1 ring-black/[0.05]">
      {data.headline && (
        <p
          className={`text-[12.5px] leading-[1.5] text-[#2B2F36] ${
            compact ? 'line-clamp-2' : 'line-clamp-4'
          }`}
        >
          {data.headline}
        </p>
      )}

      {stats.length > 0 && (
        <div
          className={`mt-auto grid gap-2 border-t border-black/[0.05] pt-2.5 ${
            stats.length === 1
              ? 'grid-cols-1'
              : stats.length === 2
                ? 'grid-cols-2'
                : 'grid-cols-3'
          }`}
        >
          {stats.map((s) => (
            <div key={s.label} className="min-w-0">
              <p className="truncate text-[13.5px] font-semibold leading-tight tabular-nums text-[#111111]">
                {s.value}
              </p>
              <p className="mt-0.5 text-[10.5px] text-[#7A8089]">{s.label}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function View1x1({ data }: WidgetViewProps<ZhihuWidgetData>) {
  return (
    <WidgetFrame tone="sky" href={data.url || undefined}>
      <div className="flex h-full flex-col justify-between gap-2">
        <div className="min-w-0">
          <div className="h-10 w-10 shrink-0 overflow-hidden rounded-[11px] shadow-[0_1px_2px_rgba(0,102,255,0.2)] ring-1 ring-black/6">
          <ZhihuIcon size={40} />
        </div>
          <h3 className="mt-2.5 truncate text-[14.5px] font-semibold leading-[1.25] tracking-[-0.015em] text-[#111111]">
              {data.name || '知乎'}
            </h3>
            <p className="mt-0.5 truncate text-[12px] text-[#737373]">
              {data.headline || getSubtitle(data)}
            </p>
          </div>
        <div className="shrink-0">
          <FollowPill followers={data.followers} />
        </div>
      </div>
    </WidgetFrame>
  );
}

export function View2x1({ data }: WidgetViewProps<ZhihuWidgetData>) {
  return (
    <WidgetFrame tone="sky" href={data.url || undefined}>
      <div className="flex h-full items-stretch gap-4">
        <div className="flex w-[40%] min-w-0 shrink-0 flex-col justify-between">
          <div className="min-w-0">
          <div className="h-10 w-10 shrink-0 overflow-hidden rounded-[11px] shadow-[0_1px_2px_rgba(0,102,255,0.2)] ring-1 ring-black/6">
            <ZhihuIcon size={40} />
          </div>
          <h3 className="mt-2.5 truncate text-[14.5px] font-semibold leading-[1.25] tracking-[-0.015em] text-[#111111]">
                {data.name || '知乎'}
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
          <StatsCard data={data} compact />
        </div>
      </div>
    </WidgetFrame>
  );
}

export function View1x2({ data }: WidgetViewProps<ZhihuWidgetData>) {
  return (
    <WidgetFrame tone="sky" href={data.url || undefined}>
      <div className="flex h-full flex-col gap-3">
        <div className="shrink-0 min-w-0">
          <div className="h-10 w-10 shrink-0 overflow-hidden rounded-[11px] shadow-[0_1px_2px_rgba(0,102,255,0.2)] ring-1 ring-black/6">
            <ZhihuIcon size={40} />
          </div>
          <h3 className="mt-2.5 truncate text-[14.5px] font-semibold leading-[1.25] tracking-[-0.015em] text-[#111111]">
              {data.name || '知乎'}
            </h3>
            <p className="mt-0.5 truncate text-[12px] text-[#737373]">
              {getSubtitle(data)}
            </p>
          </div>

        <div className="flex min-h-0 flex-1 flex-col">
          <StatsCard data={data} />
        </div>

        <FollowPill followers={data.followers} />
      </div>
    </WidgetFrame>
  );
}

export function View2x2({ data }: WidgetViewProps<ZhihuWidgetData>) {
  return (
    <WidgetFrame tone="sky" href={data.url || undefined}>
      <div className="flex h-full flex-col gap-3.5">
        <div className="flex shrink-0 items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <div className="h-10 w-10 shrink-0 overflow-hidden rounded-[11px] shadow-[0_1px_2px_rgba(0,102,255,0.2)] ring-1 ring-black/6">
              <ZhihuIcon size={40} />
            </div>
            <div className="min-w-0">
              <h3 className="truncate text-[15.5px] font-semibold leading-tight tracking-[-0.02em] text-[#111111]">
                {data.name || '知乎'}
              </h3>
              <p className="mt-0.5 truncate text-[12px] text-[#737373]">
                {getSubtitle(data)}
              </p>
            </div>
          </div>
          <FollowPill followers={data.followers} />
        </div>

        <div className="flex min-h-0 flex-1 flex-col">
          <StatsCard data={data} />
        </div>
      </div>
    </WidgetFrame>
  );
}
