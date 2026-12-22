import { Eye } from 'lucide-react';
import { WidgetFrame, type WidgetViewProps } from '../../../sdk';
import { useI18n } from '../../../i18n';
import { TelegramIcon } from '../TelegramIcon';
import type { TelegramMessage, TelegramWidgetData } from '../types';

function formatCount(n?: number): string | undefined {
  if (typeof n !== 'number' || !Number.isFinite(n) || n <= 0) return undefined;
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(n >= 100_000 ? 0 : 1)}k`;
  return String(n);
}

function formatShortDate(iso?: string): string | undefined {
  if (!iso) return undefined;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return undefined;
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${mm}/${dd}`;
}

function getSubtitle(data: TelegramWidgetData): string {
  if (data.handle) return `@${data.handle.replace(/^@+/, '')}`;
  return 't.me';
}

function ActionPill({
  kind,
  subscribers,
}: {
  kind?: TelegramWidgetData['kind'];
  subscribers?: number;
}) {
  const { t } = useI18n();
  const count = formatCount(subscribers);
  const isCommunity = kind === 'channel' || kind === 'group' || Boolean(count);

  return (
    <span className="inline-flex h-7 w-fit shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full bg-[#26A5E4] px-3 text-[12px] font-semibold text-white shadow-[0_1px_2px_rgba(38,165,228,0.28)]">
      <span>{isCommunity ? t.join : t.message}</span>
      {isCommunity && count && (
        <span className="font-medium text-white/85">{count}</span>
      )}
    </span>
  );
}

function PresenceRow({
  online,
  subscribers,
}: {
  online?: number;
  subscribers?: number;
}) {
  const { t } = useI18n();
  const onlineText = formatCount(online);
  const memberText = formatCount(subscribers);
  if (!onlineText && !memberText) return null;

  return (
    <div className="flex shrink-0 flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-medium tabular-nums text-[#5E6166]">
      {onlineText && (
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-2 shrink-0 rounded-full bg-[#23A55A]" />
          <span>
            {onlineText} {t.online}
          </span>
        </span>
      )}
      {memberText && (
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-2 shrink-0 rounded-full bg-[#26A5E4]" />
          <span>
            {memberText} {t.members}
          </span>
        </span>
      )}
    </div>
  );
}

function MessageCard({
  msg,
  clampClass = 'line-clamp-3',
}: {
  msg: TelegramMessage;
  clampClass?: string;
}) {
  const dateText = formatShortDate(msg.date);
  return (
    <div className="flex min-h-0 flex-1 flex-col justify-between gap-2 rounded-[14px] bg-white/90 p-3 ring-1 ring-black/[0.05]">
      <p className={`text-[12.5px] leading-[1.45] text-[#26292E] ${clampClass}`}>
        {msg.text}
      </p>
      {(dateText || msg.views) && (
        <div className="flex shrink-0 items-center justify-between gap-2 text-[11px] tabular-nums text-[#7A828C]">
          <span>{dateText ?? ''}</span>
          {msg.views && (
            <span className="inline-flex items-center gap-1">
              <Eye className="h-3 w-3 shrink-0" />
              <span>{msg.views}</span>
            </span>
          )}
        </div>
      )}
    </div>
  );
}

function InfoFallbackCard({
  data,
  clampClass = 'line-clamp-4',
}: {
  data: TelegramWidgetData;
  clampClass?: string;
}) {
  const hasContent = Boolean(data.description || data.online || data.subscribers);
  if (!hasContent) {
    return (
      <div className="flex flex-1 flex-col justify-center rounded-[14px] bg-white/90 p-3.5 ring-1 ring-black/[0.05]">
        <p className="text-[12.5px] leading-[1.5] text-[#525252]">
          {getSubtitle(data)}
        </p>
      </div>
    );
  }

  return (
    <div className="flex h-full min-h-0 flex-1 flex-col justify-between gap-2.5 rounded-[14px] bg-white/90 p-3.5 ring-1 ring-black/[0.05]">
      {data.description && (
        <p className={`text-[12.5px] leading-[1.48] text-[#26292E] ${clampClass}`}>
          {data.description}
        </p>
      )}
      <PresenceRow online={data.online} subscribers={data.subscribers} />
    </div>
  );
}

export function View1x1({ data }: WidgetViewProps<TelegramWidgetData>) {
  return (
    <WidgetFrame tone="sky" href={data.url || undefined}>
      <div className="flex h-full flex-col justify-between gap-2">
        <div className="min-w-0">
          <div className="h-10 w-10 shrink-0 overflow-hidden rounded-[11px] shadow-[0_1px_2px_rgba(38,165,228,0.22)] ring-1 ring-black/6">
            <TelegramIcon size={40} />
          </div>
          <h3 className="mt-2.5 truncate text-[14.5px] font-semibold leading-[1.25] tracking-[-0.015em] text-[#111111]">
            {data.name || 'Telegram'}
          </h3>
          <p className="mt-0.5 truncate text-[12px] text-[#737373]">
            {getSubtitle(data)}
          </p>
        </div>
        <div className="shrink-0">
          <ActionPill kind={data.kind} subscribers={data.subscribers} />
        </div>
      </div>
    </WidgetFrame>
  );
}

export function View2x1({ data }: WidgetViewProps<TelegramWidgetData>) {
  const latest = data.messages?.[0];
  return (
    <WidgetFrame tone="sky" href={data.url || undefined}>
      <div className="flex h-full items-stretch gap-4">
        <div className="flex w-[42%] min-w-0 shrink-0 flex-col justify-between">
          <div className="min-w-0">
            <div className="h-10 w-10 shrink-0 overflow-hidden rounded-[11px] shadow-[0_1px_2px_rgba(38,165,228,0.22)] ring-1 ring-black/6">
              <TelegramIcon size={40} />
            </div>
            <h3 className="mt-2.5 truncate text-[14.5px] font-semibold leading-[1.25] tracking-[-0.015em] text-[#111111]">
              {data.name || 'Telegram'}
            </h3>
            <p className="mt-0.5 truncate text-[12px] text-[#737373]">
              {getSubtitle(data)}
            </p>
          </div>
          <div className="shrink-0">
            <ActionPill kind={data.kind} subscribers={data.subscribers} />
          </div>
        </div>

        <div className="flex min-h-0 min-w-0 flex-1 items-stretch">
          {latest ? (
            <MessageCard msg={latest} clampClass="line-clamp-4" />
          ) : (
            <InfoFallbackCard data={data} clampClass="line-clamp-4" />
          )}
        </div>
      </div>
    </WidgetFrame>
  );
}

export function View1x2({ data }: WidgetViewProps<TelegramWidgetData>) {
  const items = data.messages?.slice(0, 2) ?? [];
  return (
    <WidgetFrame tone="sky" href={data.url || undefined}>
      <div className="flex h-full flex-col gap-3">
        <div className="min-w-0 shrink-0">
          <div className="h-10 w-10 shrink-0 overflow-hidden rounded-[11px] shadow-[0_1px_2px_rgba(38,165,228,0.22)] ring-1 ring-black/6">
            <TelegramIcon size={40} />
          </div>
          <h3 className="mt-2.5 truncate text-[14.5px] font-semibold leading-[1.25] tracking-[-0.015em] text-[#111111]">
            {data.name || 'Telegram'}
          </h3>
          <p className="mt-0.5 truncate text-[12px] text-[#737373]">
            {getSubtitle(data)}
          </p>
        </div>

        <div className="flex min-h-0 flex-1 flex-col gap-2">
          {items.length > 0 ? (
            items.map((msg) => (
              <MessageCard
                key={msg.id}
                msg={msg}
                clampClass={items.length === 1 ? 'line-clamp-6' : 'line-clamp-3'}
              />
            ))
          ) : (
            <InfoFallbackCard data={data} clampClass="line-clamp-7" />
          )}
        </div>

        <ActionPill kind={data.kind} subscribers={data.subscribers} />
      </div>
    </WidgetFrame>
  );
}

export function View2x2({ data }: WidgetViewProps<TelegramWidgetData>) {
  const items = data.messages?.slice(0, 3) ?? [];
  return (
    <WidgetFrame tone="sky" href={data.url || undefined}>
      <div className="flex h-full flex-col gap-3.5">
        <div className="flex shrink-0 items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <div className="h-10 w-10 shrink-0 overflow-hidden rounded-[11px] shadow-[0_1px_2px_rgba(38,165,228,0.22)] ring-1 ring-black/6">
              <TelegramIcon size={40} />
            </div>
            <div className="min-w-0">
              <h3 className="truncate text-[15.5px] font-semibold leading-tight tracking-[-0.02em] text-[#111111]">
                {data.name || 'Telegram'}
              </h3>
              <p className="mt-0.5 truncate text-[12px] text-[#737373]">
                {getSubtitle(data)}
              </p>
            </div>
          </div>
          <ActionPill kind={data.kind} subscribers={data.subscribers} />
        </div>

        <div className="flex min-h-0 flex-1 flex-col gap-2">
          {items.length > 0 ? (
            items.map((msg) => (
              <MessageCard
                key={msg.id}
                msg={msg}
                clampClass={items.length >= 3 ? 'line-clamp-2' : 'line-clamp-3'}
              />
            ))
          ) : (
            <InfoFallbackCard data={data} clampClass="line-clamp-6" />
          )}
        </div>
      </div>
    </WidgetFrame>
  );
}
