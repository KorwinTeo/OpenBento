import { WidgetFrame, type WidgetViewProps } from '../../../sdk';
import { useI18n } from '../../../i18n';
import { SnapchatIcon } from '../SnapchatIcon';
import type { SnapchatWidgetData } from '../types';

function formatCount(n?: number): string | undefined {
  if (typeof n !== 'number' || !Number.isFinite(n) || n <= 0) return undefined;
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(n >= 100_000 ? 0 : 1)}k`;
  return String(n);
}

function AddPill({ subscribers }: { subscribers?: number }) {
  const { t } = useI18n();
  const count = formatCount(subscribers);
  return (
    <span className="inline-flex h-7 w-fit shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full bg-[#FFFC00] px-3 text-[12px] font-semibold text-[#111111] shadow-[0_1px_2px_rgba(0,0,0,0.08)]">
      <span>{t.add}</span>
      {count && <span className="font-medium text-black/65">{count}</span>}
    </span>
  );
}

function SnapcodeVisual({
  snapcode,
  avatar,
  name,
  compact = false,
}: {
  snapcode?: string;
  avatar?: string;
  name: string;
  compact?: boolean;
}) {
  const media = snapcode || avatar;
  if (media) {
    return (
      <div className="flex h-full w-full items-center justify-center overflow-hidden rounded-[12px] bg-white p-2 ring-1 ring-black/[0.05]">
        <img
          src={media}
          alt={name}
          loading="lazy"
          draggable={false}
          className="h-full w-full rounded-[8px] object-contain"
        />
      </div>
    );
  }

  return (
    <div className="flex h-full w-full items-center justify-center rounded-[14px] bg-[#FFFC00] ring-1 ring-black/[0.06]">
      <div className={compact ? 'h-12 w-12 shrink-0' : 'h-16 w-16 shrink-0'}>
        <SnapchatIcon size={compact ? 48 : 64} />
      </div>
    </div>
  );
}

export function View1x1({ data }: WidgetViewProps<SnapchatWidgetData>) {
  return (
    <WidgetFrame tone="butter" href={data.url || undefined}>
      <div className="flex h-full flex-col justify-between gap-2">
        <div className="min-w-0">
          <div className="h-10 w-10 shrink-0 overflow-hidden rounded-[11px] shadow-[0_1px_2px_rgba(0,0,0,0.06)] ring-1 ring-black/6">
          <SnapchatIcon size={40} />
        </div>
          <h3 className="mt-2.5 truncate text-[14.5px] font-semibold leading-[1.25] tracking-[-0.015em] text-[#111111]">
              {data.displayName || data.username || 'Snapchat'}
            </h3>
            {data.username && (
              <p className="mt-0.5 truncate text-[12px] text-[#737373]">
                @{data.username}
              </p>
            )}
          </div>
        <div className="shrink-0">
          <AddPill subscribers={data.subscribers} />
        </div>
      </div>
    </WidgetFrame>
  );
}

export function View2x1({ data }: WidgetViewProps<SnapchatWidgetData>) {
  return (
    <WidgetFrame tone="butter" href={data.url || undefined}>
      <div className="flex h-full items-stretch gap-4">
        <div className="flex w-[44%] min-w-0 shrink-0 flex-col justify-between">
          <div className="min-w-0">
          <div className="h-10 w-10 shrink-0 overflow-hidden rounded-[11px] shadow-[0_1px_2px_rgba(0,0,0,0.06)] ring-1 ring-black/6">
            <SnapchatIcon size={40} />
          </div>
          <h3 className="mt-2.5 truncate text-[14.5px] font-semibold leading-[1.25] tracking-[-0.015em] text-[#111111]">
                {data.displayName || data.username || 'Snapchat'}
              </h3>
              {data.username && (
                <p className="mt-0.5 truncate text-[12px] text-[#737373]">
                  @{data.username}
                </p>
              )}
            </div>
        <div className="shrink-0">
          <AddPill subscribers={data.subscribers} />
        </div>
        </div>

        <div className="flex min-h-0 min-w-0 flex-1 flex-col gap-2 rounded-[16px] bg-white/85 p-2.5 ring-1 ring-black/[0.05]">
          <div className="min-h-0 flex-1">
            <SnapcodeVisual
              snapcode={data.snapcode}
              avatar={data.avatar}
              name={data.displayName || data.username}
              compact
            />
          </div>
          {data.bio && (
            <p className="line-clamp-2 shrink-0 text-[11.5px] leading-snug text-[#525252]">
              {data.bio}
            </p>
          )}
        </div>
      </div>
    </WidgetFrame>
  );
}

export function View1x2({ data }: WidgetViewProps<SnapchatWidgetData>) {
  return (
    <WidgetFrame tone="butter" href={data.url || undefined}>
      <div className="flex h-full flex-col gap-3">
        <div className="shrink-0 min-w-0">
          <div className="h-10 w-10 shrink-0 overflow-hidden rounded-[11px] shadow-[0_1px_2px_rgba(0,0,0,0.06)] ring-1 ring-black/6">
            <SnapchatIcon size={40} />
          </div>
          <h3 className="mt-2.5 truncate text-[14.5px] font-semibold leading-[1.25] tracking-[-0.015em] text-[#111111]">
              {data.displayName || data.username || 'Snapchat'}
            </h3>
            {data.username && (
              <p className="mt-0.5 truncate text-[12px] text-[#737373]">
                @{data.username}
              </p>
            )}
        </div>

        <div className="flex min-h-0 flex-1 flex-col gap-2.5 rounded-[16px] bg-white/85 p-3 ring-1 ring-black/[0.05]">
          <div className="min-h-0 flex-1">
            <SnapcodeVisual
              snapcode={data.snapcode}
              avatar={data.avatar}
              name={data.displayName || data.username}
            />
          </div>
          {data.bio && (
            <p className="line-clamp-3 shrink-0 text-[12px] leading-[1.45] text-[#525252]">
              {data.bio}
            </p>
          )}
        </div>

        <AddPill subscribers={data.subscribers} />
      </div>
    </WidgetFrame>
  );
}

export function View2x2({ data }: WidgetViewProps<SnapchatWidgetData>) {
  return (
    <WidgetFrame tone="butter" href={data.url || undefined}>
      <div className="flex h-full flex-col gap-3.5">
        <div className="flex shrink-0 items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <div className="h-10 w-10 shrink-0 overflow-hidden rounded-[11px] shadow-[0_1px_2px_rgba(0,0,0,0.06)] ring-1 ring-black/6">
              <SnapchatIcon size={40} />
            </div>
            <div className="min-w-0">
              <h3 className="truncate text-[15.5px] font-semibold leading-tight tracking-[-0.02em] text-[#111111]">
                {data.displayName || data.username || 'Snapchat'}
              </h3>
              {data.username && (
                <p className="mt-0.5 truncate text-[12px] text-[#737373]">
                  @{data.username}
                </p>
              )}
            </div>
          </div>
          <AddPill subscribers={data.subscribers} />
        </div>

        <div className="flex min-h-0 flex-1 flex-col gap-3 rounded-[16px] bg-white/85 p-3.5 ring-1 ring-black/[0.05]">
          <div className="min-h-0 flex-1">
            <SnapcodeVisual
              snapcode={data.snapcode}
              avatar={data.avatar}
              name={data.displayName || data.username}
            />
          </div>
          {data.bio && (
            <p className="line-clamp-3 shrink-0 text-[13px] leading-[1.5] text-[#525252]">
              {data.bio}
            </p>
          )}
        </div>
      </div>
    </WidgetFrame>
  );
}
