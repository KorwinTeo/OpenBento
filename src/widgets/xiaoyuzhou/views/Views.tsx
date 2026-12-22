import type { MouseEvent } from 'react';
import { Loader2, Pause, Play, Radio } from 'lucide-react';
import { useI18n } from '../../../i18n';
import { WidgetFrame, type WidgetViewProps } from '../../../sdk';
import { useAudioPlayer } from '../../music/audioManager';
import { XiaoyuzhouIcon } from '../XiaoyuzhouIcon';
import type { XiaoyuzhouEpisode, XiaoyuzhouWidgetData } from '../types';

function formatCount(n?: number): string | undefined {
  if (typeof n !== 'number' || !Number.isFinite(n) || n <= 0) return undefined;
  if (n >= 100_000_000) return `${(n / 100_000_000).toFixed(1)}亿`;
  if (n >= 10_000) return `${(n / 10_000).toFixed(n >= 1_000_000 ? 0 : 1)}w`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}k`;
  return String(n);
}

function formatDuration(sec?: number): string {
  if (!sec || !Number.isFinite(sec) || sec <= 0) return '';
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

function SubscribePill({ subscribers }: { subscribers?: number }) {
  const { t } = useI18n();
  const count = formatCount(subscribers);
  return (
    <span className="inline-flex h-7 w-fit shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full bg-[#29B6F6] px-3 text-[12px] font-semibold text-white shadow-[0_1px_2px_rgba(41,182,246,0.28)]">
      <span>{t.subscribe}</span>
      {count && <span className="font-medium text-white/85">{count}</span>}
    </span>
  );
}

function PlayCircle({
  playing,
  loading,
  size = 'md',
  onClick,
}: {
  playing: boolean;
  loading: boolean;
  size?: 'sm' | 'md';
  onClick: (e: MouseEvent) => void;
}) {
  const dim = size === 'sm' ? 'h-7 w-7' : 'h-8 w-8';
  const icon = size === 'sm' ? 'h-3 w-3' : 'h-3.5 w-3.5';
  return (
    <button
      type="button"
      aria-label={playing ? '暂停' : '播放'}
      onClick={onClick}
      className={`flex ${dim} shrink-0 cursor-pointer items-center justify-center rounded-full bg-[#29B6F6] text-white shadow-[0_2px_8px_rgba(41,182,246,0.32)] transition-transform hover:scale-105 active:scale-95`}
    >
      {loading ? (
        <Loader2 className={`${icon} animate-spin`} strokeWidth={2.2} />
      ) : playing ? (
        <Pause className={icon} fill="currentColor" strokeWidth={1.8} />
      ) : (
        <Play className={`${icon} translate-x-[1px]`} fill="currentColor" strokeWidth={1.8} />
      )}
    </button>
  );
}

function CoverArt({
  src,
  alt,
  className,
}: {
  src?: string;
  alt: string;
  className: string;
}) {
  return (
    <div
      className={`shrink-0 overflow-hidden bg-[#E5F4FD] ring-1 ring-black/[0.06] ${className}`}
    >
      {src ? (
        <img
          src={src}
          alt={alt}
          loading="lazy"
          draggable={false}
          className="h-full w-full object-cover"
        />
      ) : (
        <div className="flex h-full w-full items-center justify-center text-[#29B6F6]">
          <Radio className="h-1/2 w-1/2" strokeWidth={1.8} />
        </div>
      )}
    </div>
  );
}

function getEpKey(ep: XiaoyuzhouEpisode): string {
  return `xiaoyuzhou:ep:${ep.id}`;
}

export function View1x1({ data }: WidgetViewProps<XiaoyuzhouWidgetData>) {
  const player = useAudioPlayer();
  const ep = data.episodes?.[0];
  const epKey = ep ? getEpKey(ep) : '';
  const playing = Boolean(ep && player.activeKey === epKey && player.isPlaying);
  const loading = Boolean(ep && player.activeKey === epKey && player.isLoading);

  const onPlay = (e: MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!ep?.audioUrl) return;
    void player.toggleTrack({
      key: epKey,
      primaryUrl: ep.audioUrl,
      title: ep.title,
      artist: data.title,
    });
  };

  return (
    <WidgetFrame tone="sky" href={data.url || undefined}>
      <div className="flex h-full flex-col justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-start justify-between gap-2">
            <div className="h-10 w-10 shrink-0 overflow-hidden rounded-[11px] shadow-[0_1px_2px_rgba(41,182,246,0.22)] ring-1 ring-black/6">
              <XiaoyuzhouIcon size={40} />
            </div>
            {ep?.audioUrl && (
              <PlayCircle playing={playing} loading={loading} size="sm" onClick={onPlay} />
            )}
          </div>

          <h3 className="mt-2.5 truncate text-[14.5px] font-semibold leading-[1.25] tracking-[-0.015em] text-[#111111]">
            {data.title || '小宇宙'}
          </h3>
          {data.author && (
            <p className="mt-0.5 truncate text-[12px] text-[#737373]">
              {data.author}
            </p>
          )}
        </div>

        <div className="shrink-0">
          <SubscribePill subscribers={data.subscribers} />
        </div>
      </div>
    </WidgetFrame>
  );
}

export function View2x1({ data }: WidgetViewProps<XiaoyuzhouWidgetData>) {
  const player = useAudioPlayer();
  const ep = data.episodes?.[0];
  const epKey = ep ? getEpKey(ep) : '';
  const playing = Boolean(ep && player.activeKey === epKey && player.isPlaying);
  const loading = Boolean(ep && player.activeKey === epKey && player.isLoading);

  const onPlay = (e: MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!ep?.audioUrl) return;
    void player.toggleTrack({
      key: epKey,
      primaryUrl: ep.audioUrl,
      title: ep.title,
      artist: data.title,
    });
  };

  return (
    <WidgetFrame tone="sky" href={data.url || undefined}>
      <div className="flex h-full items-stretch gap-4">
        <div className="flex w-[42%] min-w-0 shrink-0 flex-col justify-between">
          <div className="min-w-0">
            <div className="h-10 w-10 shrink-0 overflow-hidden rounded-[11px] shadow-[0_1px_2px_rgba(41,182,246,0.22)] ring-1 ring-black/6">
              <XiaoyuzhouIcon size={40} />
            </div>
            <h3 className="mt-2.5 truncate text-[14.5px] font-semibold leading-[1.25] tracking-[-0.015em] text-[#111111]">
              {data.title || '小宇宙'}
            </h3>
            {data.author && (
              <p className="mt-0.5 truncate text-[12px] text-[#737373]">
                {data.author}
              </p>
            )}
          </div>
          <div className="shrink-0">
            <SubscribePill subscribers={data.subscribers} />
          </div>
        </div>

        <div className="flex min-h-0 min-w-0 flex-1 items-stretch">
          {ep ? (
            <div className="flex h-full min-h-0 flex-1 flex-col justify-between gap-2 rounded-[16px] bg-white/90 p-3 ring-1 ring-black/[0.05]">
              <div className="flex min-w-0 items-center gap-2.5">
                <CoverArt
                  src={ep.cover || data.cover}
                  alt={ep.title}
                  className="h-10 w-10 rounded-[10px]"
                />
                <div className="min-w-0 flex-1">
                  <p className="line-clamp-2 text-[12px] font-medium leading-[1.35] text-[#1F2328]">
                    {ep.title}
                  </p>
                </div>
              </div>

              <div className="mt-auto flex items-center justify-between gap-2">
                <span className="truncate text-[11px] font-medium tabular-nums text-[#7A8089]">
                  {formatDuration(ep.duration)}
                </span>
                {ep.audioUrl && (
                  <PlayCircle playing={playing} loading={loading} size="sm" onClick={onPlay} />
                )}
              </div>
            </div>
          ) : (
            <div className="flex flex-1 flex-col justify-center rounded-[16px] bg-white/90 p-3.5 ring-1 ring-black/[0.05]">
              <p className="line-clamp-4 text-[12.5px] leading-[1.5] text-[#525252]">
                {data.brief || 'xiaoyuzhoufm.com'}
              </p>
            </div>
          )}
        </div>
      </div>
    </WidgetFrame>
  );
}

export function View1x2({ data }: WidgetViewProps<XiaoyuzhouWidgetData>) {
  const player = useAudioPlayer();
  const ep = data.episodes?.[0];
  const epKey = ep ? getEpKey(ep) : '';
  const playing = Boolean(ep && player.activeKey === epKey && player.isPlaying);
  const loading = Boolean(ep && player.activeKey === epKey && player.isLoading);

  const onPlay = (e: MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!ep?.audioUrl) return;
    void player.toggleTrack({
      key: epKey,
      primaryUrl: ep.audioUrl,
      title: ep.title,
      artist: data.title,
    });
  };

  return (
    <WidgetFrame tone="sky" href={data.url || undefined}>
      <div className="flex h-full flex-col gap-3">
        <div className="shrink-0 min-w-0">
          <div className="h-10 w-10 shrink-0 overflow-hidden rounded-[11px] shadow-[0_1px_2px_rgba(41,182,246,0.22)] ring-1 ring-black/6">
            <XiaoyuzhouIcon size={40} />
          </div>
          <h3 className="mt-2.5 truncate text-[14.5px] font-semibold leading-[1.25] tracking-[-0.015em] text-[#111111]">
            {data.title || '小宇宙'}
          </h3>
          {data.author && (
            <p className="mt-0.5 truncate text-[12px] text-[#737373]">
              {data.author}
            </p>
          )}
        </div>

        <div className="flex min-h-0 flex-1 flex-col">
          {ep ? (
            <div className="flex h-full min-h-0 flex-1 flex-col gap-2.5 overflow-hidden rounded-[16px] bg-white/90 p-3 ring-1 ring-black/[0.05]">
              <CoverArt
                src={ep.cover || data.cover}
                alt={ep.title}
                className="aspect-square w-full rounded-[12px]"
              />
              <p className="line-clamp-2 text-[12px] font-medium leading-[1.35] text-[#1F2328]">
                {ep.title}
              </p>
              <div className="mt-auto flex items-center justify-between gap-2">
                <span className="truncate text-[11px] font-medium tabular-nums text-[#7A8089]">
                  {formatDuration(ep.duration)}
                </span>
                {ep.audioUrl && (
                  <PlayCircle playing={playing} loading={loading} size="sm" onClick={onPlay} />
                )}
              </div>
            </div>
          ) : (
            <div className="flex flex-1 flex-col justify-center rounded-[16px] bg-white/90 p-3.5 ring-1 ring-black/[0.05]">
              <p className="line-clamp-5 text-[12.5px] leading-[1.5] text-[#525252]">
                {data.brief || 'xiaoyuzhoufm.com'}
              </p>
            </div>
          )}
        </div>

        <SubscribePill subscribers={data.subscribers} />
      </div>
    </WidgetFrame>
  );
}

export function View2x2({ data }: WidgetViewProps<XiaoyuzhouWidgetData>) {
  const player = useAudioPlayer();
  const episodes = data.episodes?.slice(0, 4) ?? [];

  return (
    <WidgetFrame tone="sky" href={data.url || undefined}>
      <div className="flex h-full flex-col gap-3.5">
        <div className="flex shrink-0 items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <div className="h-10 w-10 shrink-0 overflow-hidden rounded-[11px] shadow-[0_1px_2px_rgba(41,182,246,0.22)] ring-1 ring-black/6">
              <XiaoyuzhouIcon size={40} />
            </div>
            <div className="min-w-0">
              <h3 className="truncate text-[15.5px] font-semibold leading-tight tracking-[-0.02em] text-[#111111]">
                {data.title || '小宇宙'}
              </h3>
              {data.author && (
                <p className="mt-0.5 truncate text-[12px] text-[#737373]">
                  {data.author}
                </p>
              )}
            </div>
          </div>
          <SubscribePill subscribers={data.subscribers} />
        </div>

        {episodes.length > 0 ? (
          <div className="flex min-h-0 flex-1 flex-col justify-between gap-1.5 overflow-hidden rounded-[16px] bg-white/90 p-2.5 ring-1 ring-black/[0.05]">
            {episodes.map((ep) => {
              const key = getEpKey(ep);
              const playing = player.activeKey === key && player.isPlaying;
              const loading = player.activeKey === key && player.isLoading;

              return (
                <div
                  key={ep.id}
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    if (!ep.audioUrl) return;
                    void player.toggleTrack({
                      key,
                      primaryUrl: ep.audioUrl,
                      title: ep.title,
                      artist: data.title,
                    });
                  }}
                  className={`flex min-w-0 flex-1 cursor-pointer items-center gap-2.5 rounded-[11px] px-2 py-1 transition-colors ${
                    playing ? 'bg-[#E9F7FE]' : 'hover:bg-black/[0.03]'
                  }`}
                >
                  <CoverArt
                    src={ep.cover || data.cover}
                    alt={ep.title}
                    className="h-9 w-9 rounded-[8px]"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[12.5px] font-medium text-[#111111]">
                      {ep.title}
                    </p>
                    {ep.duration ? (
                      <p className="mt-0.5 text-[11px] tabular-nums text-[#7A8089]">
                        {formatDuration(ep.duration)}
                      </p>
                    ) : null}
                  </div>
                  {ep.audioUrl && (
                    <PlayCircle
                      playing={playing}
                      loading={loading}
                      size="sm"
                      onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        void player.toggleTrack({
                          key,
                          primaryUrl: ep.audioUrl,
                          title: ep.title,
                          artist: data.title,
                        });
                      }}
                    />
                  )}
                </div>
              );
            })}
          </div>
        ) : (
          <div className="flex flex-1 flex-col justify-center rounded-[16px] bg-white/90 p-4 ring-1 ring-black/[0.05]">
            <p className="text-[13.5px] leading-[1.6] text-[#525252]">
              {data.brief || 'xiaoyuzhoufm.com'}
            </p>
          </div>
        )}
      </div>
    </WidgetFrame>
  );
}
