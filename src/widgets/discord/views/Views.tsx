import { WidgetFrame, type WidgetViewProps } from '../../../sdk';
import { useI18n } from '../../../i18n';
import { DiscordIcon } from '../DiscordIcon';
import type { DiscordWidgetData } from '../types';

function formatCount(n?: number): string | undefined {
  if (typeof n !== 'number' || !Number.isFinite(n) || n <= 0) return undefined;
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(n >= 100_000 ? 0 : 1)}k`;
  return String(n);
}

function JoinPill({ members }: { members?: number }) {
  const { t } = useI18n();
  const count = formatCount(members);
  return (
    <span className="inline-flex h-7 w-fit shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full bg-[#5865F2] px-3 text-[12px] font-semibold text-white shadow-[0_1px_2px_rgba(88,101,242,0.28)]">
      <span>{t.join}</span>
      {count && <span className="font-medium text-white/85">{count}</span>}
    </span>
  );
}

function getSubtitle(data: DiscordWidgetData): string {
  if (data.code) return `discord.gg/${data.code}`;
  return 'discord.com';
}

function PresenceRow({
  online,
  members,
}: {
  online?: number;
  members?: number;
}) {
  const { t } = useI18n();
  const onlineText = formatCount(online);
  const memberText = formatCount(members);
  if (!onlineText && !memberText) return null;

  return (
    <div className="flex shrink-0 flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-medium tabular-nums text-[#5E6166]">
      {onlineText && (
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-2 shrink-0 rounded-full bg-[#23A55A]" />
          <span>{onlineText} {t.online}</span>
        </span>
      )}
      {memberText && (
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-2 shrink-0 rounded-full bg-[#80848E]" />
          <span>{memberText} {t.members}</span>
        </span>
      )}
    </div>
  );
}

function ServerPreviewCard({
  data,
  compact = false,
  bannerHeightClass = 'flex-1',
}: {
  data: DiscordWidgetData;
  compact?: boolean;
  bannerHeightClass?: string;
}) {
  const hasBanner = Boolean(data.banner);
  const hasBody = Boolean(hasBanner || data.description || data.online || data.members);

  if (!hasBody) {
    return (
      <div className="flex flex-1 flex-col justify-center rounded-[16px] bg-white/90 p-3.5 ring-1 ring-black/[0.05]">
        <p className="text-[12.5px] leading-[1.5] text-[#525252]">discord.gg</p>
      </div>
    );
  }

  return (
    <div className="flex h-full min-h-0 min-w-0 flex-1 flex-col overflow-hidden rounded-[16px] bg-white/90 ring-1 ring-black/[0.05]">
      {hasBanner && (
        <div
          className={`min-h-0 w-full overflow-hidden bg-[#ECEEF7] ${
            data.description ? bannerHeightClass : 'flex-1'
          }`}
        >
          <img
            src={data.banner}
            alt={data.name ? `${data.name} banner` : 'Discord server banner'}
            loading="lazy"
            draggable={false}
            className="h-full w-full object-cover"
          />
        </div>
      )}

      {(data.description || data.online || data.members) && (
        <div className="flex shrink-0 flex-col gap-2 p-3">
          {data.description && (
            <p
              className={`text-[12.5px] leading-[1.45] text-[#33363C] ${
                hasBanner
                  ? compact
                    ? 'line-clamp-2'
                    : 'line-clamp-3'
                  : compact
                    ? 'line-clamp-4'
                    : 'line-clamp-6'
              }`}
            >
              {data.description}
            </p>
          )}
          <PresenceRow online={data.online} members={data.members} />
        </div>
      )}
    </div>
  );
}

export function View1x1({ data }: WidgetViewProps<DiscordWidgetData>) {
  const { t } = useI18n();
  return (
    <WidgetFrame tone="violet" href={data.url || undefined}>
      <div className="flex h-full flex-col justify-between gap-2">
        <div className="min-w-0">
          <div className="h-10 w-10 shrink-0 overflow-hidden rounded-[11px] shadow-[0_1px_2px_rgba(88,101,242,0.22)] ring-1 ring-black/6">
          <DiscordIcon size={40} />
        </div>
          <h3 className="mt-2.5 truncate text-[14.5px] font-semibold leading-[1.25] tracking-[-0.015em] text-[#111111]">
              {data.name || 'Discord'}
            </h3>
            <p className="mt-0.5 truncate text-[12px] text-[#737373]">
            {data.online
              ? `${formatCount(data.online)} ${t.online}`
              : getSubtitle(data)}
            </p>
          </div>
        <div className="shrink-0">
          <JoinPill members={data.members} />
        </div>
      </div>
    </WidgetFrame>
  );
}

export function View2x1({ data }: WidgetViewProps<DiscordWidgetData>) {
  return (
    <WidgetFrame tone="violet" href={data.url || undefined}>
      <div className="flex h-full items-stretch gap-4">
        <div className="flex w-[42%] min-w-0 shrink-0 flex-col justify-between">
          <div className="min-w-0">
          <div className="h-10 w-10 shrink-0 overflow-hidden rounded-[11px] shadow-[0_1px_2px_rgba(88,101,242,0.22)] ring-1 ring-black/6">
            <DiscordIcon size={40} />
          </div>
          <h3 className="mt-2.5 truncate text-[14.5px] font-semibold leading-[1.25] tracking-[-0.015em] text-[#111111]">
                {data.name || 'Discord'}
              </h3>
              <p className="mt-0.5 truncate text-[12px] text-[#737373]">
                {getSubtitle(data)}
              </p>
            </div>
        <div className="shrink-0">
          <JoinPill members={data.members} />
        </div>
        </div>

        <div className="flex min-h-0 min-w-0 flex-1 items-stretch">
          <ServerPreviewCard data={data} compact />
        </div>
      </div>
    </WidgetFrame>
  );
}

export function View1x2({ data }: WidgetViewProps<DiscordWidgetData>) {
  return (
    <WidgetFrame tone="violet" href={data.url || undefined}>
      <div className="flex h-full flex-col gap-3">
        <div className="shrink-0 min-w-0">
          <div className="h-10 w-10 shrink-0 overflow-hidden rounded-[11px] shadow-[0_1px_2px_rgba(88,101,242,0.22)] ring-1 ring-black/6">
            <DiscordIcon size={40} />
          </div>
          <h3 className="mt-2.5 truncate text-[14.5px] font-semibold leading-[1.25] tracking-[-0.015em] text-[#111111]">
              {data.name || 'Discord'}
            </h3>
            <p className="mt-0.5 truncate text-[12px] text-[#737373]">
              {getSubtitle(data)}
            </p>
          </div>

        <div className="flex min-h-0 flex-1 flex-col">
          <ServerPreviewCard data={data} bannerHeightClass="flex-1" />
        </div>

        <JoinPill members={data.members} />
      </div>
    </WidgetFrame>
  );
}

export function View2x2({ data }: WidgetViewProps<DiscordWidgetData>) {
  return (
    <WidgetFrame tone="violet" href={data.url || undefined}>
      <div className="flex h-full flex-col gap-3.5">
        <div className="flex shrink-0 items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <div className="h-10 w-10 shrink-0 overflow-hidden rounded-[11px] shadow-[0_1px_2px_rgba(88,101,242,0.22)] ring-1 ring-black/6">
              <DiscordIcon size={40} />
            </div>
            <div className="min-w-0">
              <h3 className="truncate text-[15.5px] font-semibold leading-tight tracking-[-0.02em] text-[#111111]">
                {data.name || 'Discord'}
              </h3>
              <p className="mt-0.5 truncate text-[12px] text-[#737373]">
                {getSubtitle(data)}
              </p>
            </div>
          </div>
          <JoinPill members={data.members} />
        </div>

        <div className="flex min-h-0 flex-1 flex-col">
          <ServerPreviewCard data={data} bannerHeightClass="flex-1" />
        </div>
      </div>
    </WidgetFrame>
  );
}
