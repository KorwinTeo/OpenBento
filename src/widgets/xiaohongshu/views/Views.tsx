import { Heart, Play } from 'lucide-react';
import { useI18n } from '../../../i18n';
import { WidgetFrame, type WidgetViewProps } from '../../../sdk';
import { XiaohongshuIcon } from '../XiaohongshuIcon';
import type { XiaohongshuNote, XiaohongshuWidgetData } from '../types';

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
    <span className="inline-flex h-7 w-fit shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full bg-[#D11732] px-3 text-[12px] font-semibold text-white shadow-[0_1px_2px_rgba(255,36,66,0.22)]">
      <span>{t.follow}</span>
      {count && <span className="font-medium text-white/85">{count}</span>}
    </span>
  );
}

function getSubtitle(data: XiaohongshuWidgetData): string {
  if (data.redId) return `@${data.redId.replace(/^@/, '')}`;
  return 'xiaohongshu.com';
}

function NoteCard({
  note,
  showLikes = false,
}: {
  note: XiaohongshuNote;
  showLikes?: boolean;
}) {
  const hasImage = Boolean(note.image);

  const inner = (
    <div className="flex h-full min-h-0 min-w-0 flex-1 flex-col overflow-hidden rounded-[16px] bg-white/90 ring-1 ring-black/[0.05] transition-colors hover:bg-white">
      {hasImage && (
        <div className="relative min-h-0 flex-1 overflow-hidden bg-[#F7F1F2]">
          <img
            src={note.image}
            alt=""
            referrerPolicy="no-referrer"
            loading="lazy"
            draggable={false}
            className="h-full w-full object-cover"
          />
          {note.isVideo && (
            <span className="absolute top-2 right-2 flex h-5 w-5 items-center justify-center rounded-full bg-black/45 text-white backdrop-blur-sm">
              <Play className="h-2.5 w-2.5 fill-current pl-0.5" />
            </span>
          )}
        </div>
      )}

      {(note.title || (showLikes && note.likes)) && (
        <div className="flex shrink-0 flex-col gap-1 p-2.5">
          {note.title && (
            <p
              className={`text-[12px] font-medium leading-[1.35] text-[#262626] ${
                hasImage ? 'line-clamp-2' : 'line-clamp-5'
              }`}
            >
              {note.title}
            </p>
          )}
          {showLikes && note.likes ? (
            <span className="inline-flex items-center gap-1 text-[11px] tabular-nums text-[#595959]">
              <Heart className="h-3 w-3" strokeWidth={1.9} />
              {formatCount(note.likes)}
            </span>
          ) : null}
        </div>
      )}
    </div>
  );

  if (note.url) {
    return (
      <a
        href={note.url}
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

export function View1x1({ data }: WidgetViewProps<XiaohongshuWidgetData>) {
  return (
    <WidgetFrame tone="rose" href={data.url || undefined}>
      <div className="flex h-full flex-col justify-between gap-2">
        <div className="min-w-0">
          <div className="h-10 w-10 shrink-0 overflow-hidden rounded-[11px] shadow-[0_1px_2px_rgba(255,36,66,0.2)] ring-1 ring-black/6">
          <XiaohongshuIcon size={40} />
        </div>
          <h3 className="mt-2.5 truncate text-[14.5px] font-semibold leading-[1.25] tracking-[-0.015em] text-[#111111]">
              {data.name || '小红书'}
            </h3>
            <p className="mt-0.5 truncate text-[12px] text-[#595959]">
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

export function View2x1({ data }: WidgetViewProps<XiaohongshuWidgetData>) {
  const latestNote = data.notes?.[0];

  return (
    <WidgetFrame tone="rose" href={data.url || undefined}>
      <div className="flex h-full items-stretch gap-4">
        <div className="flex w-[42%] min-w-0 shrink-0 flex-col justify-between">
          <div className="min-w-0">
          <div className="h-10 w-10 shrink-0 overflow-hidden rounded-[11px] shadow-[0_1px_2px_rgba(255,36,66,0.2)] ring-1 ring-black/6">
            <XiaohongshuIcon size={40} />
          </div>
          <h3 className="mt-2.5 truncate text-[14.5px] font-semibold leading-[1.25] tracking-[-0.015em] text-[#111111]">
                {data.name || '小红书'}
              </h3>
              <p className="mt-0.5 truncate text-[12px] text-[#595959]">
                {getSubtitle(data)}
              </p>
            </div>
        <div className="shrink-0">
          <FollowPill followers={data.followers} />
        </div>
        </div>

        <div className="flex min-h-0 min-w-0 flex-1 items-stretch">
          {latestNote ? (
            <NoteCard note={latestNote} />
          ) : (
            <div className="flex flex-1 flex-col justify-center rounded-[16px] bg-white/90 p-3.5 ring-1 ring-black/[0.05]">
              <p className="line-clamp-4 text-[12.5px] leading-[1.5] text-[#525252]">
                {data.bio || 'xiaohongshu.com'}
              </p>
            </div>
          )}
        </div>
      </div>
    </WidgetFrame>
  );
}

export function View1x2({ data }: WidgetViewProps<XiaohongshuWidgetData>) {
  const latestNote = data.notes?.[0];

  return (
    <WidgetFrame tone="rose" href={data.url || undefined}>
      <div className="flex h-full flex-col gap-3">
        <div className="shrink-0 min-w-0">
          <div className="h-10 w-10 shrink-0 overflow-hidden rounded-[11px] shadow-[0_1px_2px_rgba(255,36,66,0.2)] ring-1 ring-black/6">
            <XiaohongshuIcon size={40} />
          </div>
          <h3 className="mt-2.5 truncate text-[14.5px] font-semibold leading-[1.25] tracking-[-0.015em] text-[#111111]">
              {data.name || '小红书'}
            </h3>
            <p className="mt-0.5 truncate text-[12px] text-[#595959]">
              {getSubtitle(data)}
            </p>
          </div>

        <div className="flex min-h-0 flex-1 flex-col">
          {latestNote ? (
            <NoteCard note={latestNote} showLikes />
          ) : (
            <div className="flex flex-1 flex-col justify-center rounded-[16px] bg-white/90 p-3.5 ring-1 ring-black/[0.05]">
              <p className="line-clamp-6 text-[12.5px] leading-[1.5] text-[#525252]">
                {data.bio || 'xiaohongshu.com'}
              </p>
            </div>
          )}
        </div>

        <FollowPill followers={data.followers} />
      </div>
    </WidgetFrame>
  );
}

export function View2x2({ data }: WidgetViewProps<XiaohongshuWidgetData>) {
  const notes = data.notes?.slice(0, 2) ?? [];

  return (
    <WidgetFrame tone="rose" href={data.url || undefined}>
      <div className="flex h-full flex-col gap-3.5">
        <div className="flex shrink-0 items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <div className="h-10 w-10 shrink-0 overflow-hidden rounded-[11px] shadow-[0_1px_2px_rgba(255,36,66,0.2)] ring-1 ring-black/6">
              <XiaohongshuIcon size={40} />
            </div>
            <div className="min-w-0">
              <h3 className="truncate text-[15.5px] font-semibold leading-tight tracking-[-0.02em] text-[#111111]">
                {data.name || '小红书'}
              </h3>
              <p className="mt-0.5 truncate text-[12px] text-[#595959]">
                {getSubtitle(data)}
              </p>
            </div>
          </div>
          <FollowPill followers={data.followers} />
        </div>

        {notes.length > 0 ? (
          <div className="grid min-h-0 flex-1 grid-cols-2 gap-2.5">
            {notes.map((note) => (
              <div
                key={note.id}
                className={`flex min-h-0 min-w-0 ${
                  notes.length === 1 ? 'col-span-2' : ''
                }`}
              >
                <NoteCard note={note} showLikes />
              </div>
            ))}
          </div>
        ) : (
          <div className="flex flex-1 flex-col justify-center rounded-[16px] bg-white/90 p-4 ring-1 ring-black/[0.05]">
            <p className="text-[13.5px] leading-[1.6] text-[#525252]">
              {data.bio || 'xiaohongshu.com'}
            </p>
          </div>
        )}
      </div>
    </WidgetFrame>
  );
}
