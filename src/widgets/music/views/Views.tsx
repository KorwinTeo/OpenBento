import { useEffect, type MouseEvent } from 'react';
import { Loader2, Music2, Pause, Play } from 'lucide-react';
import { motion } from 'framer-motion';
import { WidgetFrame, type WidgetViewProps } from '../../../sdk';
import { useI18n, type Locale } from '../../../i18n';
import { useAudioPlayer, type PlayRequest } from '../audioManager';
import {
  PLATFORM_ACCENT,
  getPlatformLabel,
  PlatformIcon,
} from '../PlatformIcons';
import type { MusicPlayMode, MusicTrack, MusicWidgetData } from '../types';

function formatDuration(sec?: number): string {
  if (!sec || !Number.isFinite(sec) || sec <= 0) return '';
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

function getKindSuffix(
  data: MusicWidgetData,
  trackCount: number,
  locale: Locale,
): string {
  if (data.kind === 'playlist') {
    if (locale === 'zh') return trackCount > 0 ? ` · 歌单 · ${trackCount}首` : ' · 歌单';
    return trackCount > 0 ? ` · Playlist · ${trackCount}` : ' · Playlist';
  }
  if (data.kind === 'album') {
    if (locale === 'zh') return trackCount > 0 ? ` · 专辑 · ${trackCount}首` : ' · 专辑';
    return trackCount > 0 ? ` · Album · ${trackCount}` : ' · Album';
  }
  return '';
}

function getMainKey(data: MusicWidgetData): string {
  return `${data.platform}:${data.kind}:${data.url || data.audioUrl || data.title}`;
}

function getTrackKey(data: MusicWidgetData, track: MusicTrack): string {
  return `${data.platform}:track:${track.id}`;
}

function EqualizerBars({ color }: { color: string }) {
  return (
    <span className="inline-flex h-3 items-end gap-[2px]" aria-hidden="true">
      {[0, 1, 2].map((i) => (
        <motion.span
          key={i}
          animate={{ height: ['28%', '100%', '40%'] }}
          transition={{
            duration: 0.72 + i * 0.14,
            repeat: Infinity,
            ease: 'easeInOut',
            delay: i * 0.1,
          }}
          style={{ backgroundColor: color }}
          className="w-[2.5px] rounded-full"
        />
      ))}
    </span>
  );
}

function optimizeMusicCoverUrl(src?: string): string | undefined {
  if (!src) return undefined;
  if (!/^https?:\/\//i.test(src)) return src;
  try {
    const parsed = new URL(src);
    const host = parsed.hostname.toLowerCase();
    if (
      (host === 'music.126.net' || host.endsWith('.music.126.net')) &&
      !parsed.searchParams.has('param')
    ) {
      parsed.searchParams.set('param', '300y300');
      return parsed.toString();
    }
    return src;
  } catch {
    return src;
  }
}

function Artwork({
  src,
  alt,
  sizeClass,
}: {
  src?: string;
  alt: string;
  sizeClass: string;
}) {
  const optimizedSrc = optimizeMusicCoverUrl(src);
  return (
    <div
      className={`relative shrink-0 overflow-hidden rounded-[14px] bg-black/[0.05] ring-1 ring-black/[0.06] ${sizeClass}`}
    >
      {optimizedSrc ? (
        <img
          src={optimizedSrc}
          alt={alt}
          loading="lazy"
          draggable={false}
          className="h-full w-full object-cover"
        />
      ) : (
        <div className="flex h-full w-full items-center justify-center text-[#595959]">
          <Music2 className="h-1/3 w-1/3" strokeWidth={1.7} />
        </div>
      )}
    </div>
  );
}

function PlayButton({
  playing,
  loading,
  accent,
  size = 'md',
  onClick,
}: {
  playing: boolean;
  loading: boolean;
  accent: string;
  size?: 'sm' | 'md' | 'lg';
  onClick: (e: MouseEvent) => void;
}) {
  const { locale } = useI18n();
  const dim =
    size === 'sm' ? 'h-7 w-7' : size === 'lg' ? 'h-10 w-10' : 'h-9 w-9';
  const iconSize =
    size === 'sm' ? 'h-3 w-3' : size === 'lg' ? 'h-4 w-4' : 'h-3.5 w-3.5';

  return (
    <button
      type="button"
      aria-label={
        playing
          ? locale === 'zh'
            ? '暂停'
            : 'Pause'
          : locale === 'zh'
            ? '播放'
            : 'Play'
      }
      onClick={onClick}
      style={{ backgroundColor: accent }}
      className={`flex ${dim} shrink-0 cursor-pointer items-center justify-center rounded-full text-white shadow-[0_3px_10px_rgba(0,0,0,0.14)] transition-transform hover:scale-105 active:scale-95`}
    >
      {loading ? (
        <Loader2 className={`${iconSize} animate-spin`} strokeWidth={2.2} />
      ) : playing ? (
        <Pause className={iconSize} fill="currentColor" strokeWidth={1.8} />
      ) : (
        <Play
          className={`${iconSize} translate-x-[0.5px]`}
          fill="currentColor"
          strokeWidth={1.8}
        />
      )}
    </button>
  );
}

function ProgressBar({
  progress,
  accent,
  onSeek,
}: {
  progress: number;
  accent: string;
  onSeek: (ratio: number) => void;
}) {
  return (
    <div
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(progress * 100)}
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        const rect = e.currentTarget.getBoundingClientRect();
        if (rect.width > 0) {
          onSeek((e.clientX - rect.left) / rect.width);
        }
      }}
      className="group/bar flex h-3 w-full cursor-pointer items-center"
    >
      <div className="h-[3px] w-full overflow-hidden rounded-full bg-black/[0.08] transition-[height] group-hover/bar:h-[4px]">
        <div
          style={{ width: `${progress * 100}%`, backgroundColor: accent }}
          className="h-full rounded-full transition-[width] duration-150"
        />
      </div>
    </div>
  );
}

function useCardPlayback(data: MusicWidgetData) {
  const player = useAudioPlayer();
  const mainKey = getMainKey(data);
  const playMode: MusicPlayMode = data.playMode ?? 'once';
  const trackQueue: PlayRequest[] | undefined = data.tracks?.length
    ? data.tracks.map((track) => ({
        key: getTrackKey(data, track),
        platform: data.platform,
        trackId: track.id,
        primaryUrl: track.audioUrl,
        fallbackUrl: track.fallbackAudioUrl,
        title: track.title,
        artist: track.artist,
      }))
    : undefined;

  const firstTrack = data.tracks?.[0];
  const primaryRequest: PlayRequest = {
    key: firstTrack ? getTrackKey(data, firstTrack) : mainKey,
    platform: data.platform,
    trackId: firstTrack?.id,
    primaryUrl: firstTrack ? firstTrack.audioUrl : data.audioUrl,
    fallbackUrl: firstTrack ? firstTrack.fallbackAudioUrl : data.fallbackAudioUrl,
    title: firstTrack?.title ?? data.title,
    artist: firstTrack?.artist ?? data.artist,
    playMode,
    queue: trackQueue,
  };
  const activeTrack = data.tracks?.find(
    (t) => getTrackKey(data, t) === player.activeKey,
  );
  const isCardActive =
    player.activeKey === primaryRequest.key || Boolean(activeTrack);
  const isCardPlaying = isCardActive && player.isPlaying;
  const isCardLoading = isCardActive && player.isLoading;
  const activeKey = activeTrack
    ? getTrackKey(data, activeTrack)
    : primaryRequest.key;

  const hasPlayable = Boolean(
    primaryRequest.primaryUrl || primaryRequest.fallbackUrl || primaryRequest.trackId,
  );

  useEffect(() => {
    if (!hasPlayable) return;
    return player.registerCard(primaryRequest.key, primaryRequest);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    primaryRequest.key,
    primaryRequest.primaryUrl,
    primaryRequest.fallbackUrl,
    primaryRequest.title,
    primaryRequest.artist,
    playMode,
    hasPlayable,
  ]);

  useEffect(() => {
    player.updateActivePlayMode(activeKey, playMode);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeKey, playMode]);

  useEffect(() => {
    if (!data.autoPlay || !hasPlayable) return;
    void player.autoPlayTrack(primaryRequest);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data.autoPlay, primaryRequest.key, hasPlayable]);

  return {
    player,
    activeTrack,
    activeKey,
    isCardActive,
    isCardPlaying,
    isCardLoading,
    toggleMain: (e: MouseEvent) => {
      e.preventDefault();
      e.stopPropagation();
      if (activeTrack) {
        void player.toggleTrack({
          key: getTrackKey(data, activeTrack),
          platform: data.platform,
          trackId: activeTrack.id,
          primaryUrl: activeTrack.audioUrl,
          fallbackUrl: activeTrack.fallbackAudioUrl,
          title: activeTrack.title,
          artist: activeTrack.artist,
          playMode,
          queue: trackQueue,
        });
        return;
      }
      void player.toggleTrack(primaryRequest);
    },
    toggleRow: (e: MouseEvent, track: MusicTrack) => {
      e.preventDefault();
      e.stopPropagation();
      void player.toggleTrack({
        key: getTrackKey(data, track),
        platform: data.platform,
        trackId: track.id,
        primaryUrl: track.audioUrl,
        fallbackUrl: track.fallbackAudioUrl,
        title: track.title,
        artist: track.artist,
        playMode,
        queue: trackQueue,
      });
    },
  };
}

export function View1x1({ data }: WidgetViewProps<MusicWidgetData>) {
  const accent = PLATFORM_ACCENT[data.platform];
  const playback = useCardPlayback(data);

  return (
    <WidgetFrame tone="white">
      <div className="flex h-full flex-col justify-between gap-2.5">
        <div className="flex items-start justify-between gap-2">
          <Artwork
            src={playback.activeTrack?.cover ?? data.cover}
            alt={data.title}
            sizeClass="h-14 w-14"
          />
          <PlatformIcon platform={data.platform} size={20} />
        </div>

        <div className="flex items-end justify-between gap-2">
          <div className="min-w-0 flex-1">
            <div className="truncate text-[13.5px] font-semibold leading-tight tracking-[-0.015em] text-[#111111]">
              {playback.activeTrack?.title ?? data.title}
            </div>
            <div className="mt-0.5 truncate text-[11.5px] text-[#737373]">
              {playback.isCardActive && playback.player.error
                ? playback.player.error
                : (playback.activeTrack?.artist ?? data.artist)}
            </div>
          </div>
          <PlayButton
            playing={playback.isCardPlaying}
            loading={playback.isCardLoading}
            accent={accent}
            size="sm"
            onClick={playback.toggleMain}
          />
        </div>
      </div>
    </WidgetFrame>
  );
}

export function View2x1({ data }: WidgetViewProps<MusicWidgetData>) {
  const { locale } = useI18n();
  const accent = PLATFORM_ACCENT[data.platform];
  const playback = useCardPlayback(data);
  const displayTitle = playback.activeTrack?.title ?? data.title;
  const displayArtist = playback.activeTrack?.artist ?? data.artist;
  const trackCount = data.tracks?.length ?? 0;

  return (
    <WidgetFrame tone="white">
      <div className="flex h-full items-center gap-4">
        <div className="relative">
          <Artwork
            src={playback.activeTrack?.cover ?? data.cover}
            alt={displayTitle}
            sizeClass="h-[96px] w-[96px] sm:h-[108px] sm:w-[108px]"
          />
          <span className="absolute -right-1.5 -bottom-1.5 rounded-full bg-white p-[2px] shadow-[0_2px_6px_rgba(0,0,0,0.12)]">
            <PlatformIcon platform={data.platform} size={18} />
          </span>
        </div>

        <div className="flex min-w-0 flex-1 flex-col justify-between self-stretch py-0.5">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="truncate text-[11px] font-medium text-[#595959]">
                {getPlatformLabel(data.platform, locale)}
                {getKindSuffix(data, trackCount, locale)}
              </span>
              {playback.isCardPlaying && <EqualizerBars color={accent} />}
            </div>
            <h3 className="mt-1 line-clamp-1 text-[15.5px] font-semibold leading-snug tracking-[-0.02em] text-[#111111]">
              {displayTitle}
            </h3>
            <p className="mt-0.5 truncate text-[12.5px] text-[#737373]">
              {playback.isCardActive && playback.player.error
                ? playback.player.error
                : displayArtist}
            </p>
          </div>

          <div className="flex items-center gap-3 pt-2">
            <PlayButton
              playing={playback.isCardPlaying}
              loading={playback.isCardLoading}
              accent={accent}
              size="md"
              onClick={playback.toggleMain}
            />
            <div className="min-w-0 flex-1">
              <ProgressBar
                progress={playback.isCardActive ? playback.player.progress : 0}
                accent={accent}
                onSeek={(ratio) => playback.player.seek(playback.activeKey, ratio)}
              />
            </div>
          </div>
        </div>
      </div>
    </WidgetFrame>
  );
}

export function View1x2({ data }: WidgetViewProps<MusicWidgetData>) {
  const { locale } = useI18n();
  const accent = PLATFORM_ACCENT[data.platform];
  const playback = useCardPlayback(data);
  const displayTitle = playback.activeTrack?.title ?? data.title;
  const displayArtist = playback.activeTrack?.artist ?? data.artist;

  return (
    <WidgetFrame tone="white">
      <div className="flex h-full flex-col justify-between gap-3">
        <div className="flex items-center gap-1.5">
          <PlatformIcon platform={data.platform} size={18} />
          <span className="text-[11.5px] font-medium text-[#737373]">
            {getPlatformLabel(data.platform, locale)}
          </span>
        </div>

        <Artwork
          src={playback.activeTrack?.cover ?? data.cover}
          alt={displayTitle}
          sizeClass="aspect-square w-full"
        />

        <div className="space-y-2.5">
          <div className="min-w-0">
            <div className="truncate text-[14px] font-semibold tracking-[-0.015em] text-[#111111]">
              {displayTitle}
            </div>
            <div className="mt-0.5 truncate text-[12px] text-[#737373]">
              {playback.isCardActive && playback.player.error
                ? playback.player.error
                : displayArtist}
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <PlayButton
              playing={playback.isCardPlaying}
              loading={playback.isCardLoading}
              accent={accent}
              size="sm"
              onClick={playback.toggleMain}
            />
            <div className="min-w-0 flex-1">
              <ProgressBar
                progress={playback.isCardActive ? playback.player.progress : 0}
                accent={accent}
                onSeek={(ratio) => playback.player.seek(playback.activeKey, ratio)}
              />
            </div>
          </div>
        </div>
      </div>
    </WidgetFrame>
  );
}

export function View2x2({ data }: WidgetViewProps<MusicWidgetData>) {
  const { locale } = useI18n();
  const accent = PLATFORM_ACCENT[data.platform];
  const playback = useCardPlayback(data);
  const tracks = data.tracks ?? [];
  const hasTracks = tracks.length > 0 && data.kind !== 'track';

  return (
    <WidgetFrame tone="white">
      <div className="flex h-full flex-col gap-3">
        {/* Header */}
        <div className="flex shrink-0 items-center gap-3.5">
          <div className="relative">
            <Artwork
              src={playback.activeTrack?.cover ?? data.cover}
              alt={data.title}
              sizeClass="h-14 w-14"
            />
            <span className="absolute -right-1 -bottom-1 rounded-full bg-white p-[2px] shadow-[0_2px_6px_rgba(0,0,0,0.12)]">
              <PlatformIcon platform={data.platform} size={16} />
            </span>
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5">
              <span className="truncate text-[11px] font-medium text-[#595959]">
                {getPlatformLabel(data.platform, locale)}
                {getKindSuffix(data, tracks.length, locale)}
              </span>
              {playback.isCardPlaying && <EqualizerBars color={accent} />}
            </div>
            <h3 className="mt-0.5 truncate text-[16px] font-semibold tracking-[-0.02em] text-[#111111]">
              {data.title}
            </h3>
            <p className="truncate text-[12.5px] text-[#737373]">
              {playback.isCardActive && playback.player.error
                ? playback.player.error
                : data.artist}
            </p>
          </div>

          <PlayButton
            playing={playback.isCardPlaying}
            loading={playback.isCardLoading}
            accent={accent}
            size="md"
            onClick={playback.toggleMain}
          />
        </div>

        {/* Scrollable Playlist / Album tracks OR single-track immersive cover */}
        {hasTracks ? (
          <div className="no-scrollbar overscroll-contain min-h-0 flex-1 space-y-0.5 overflow-y-auto pr-0.5">
            {tracks.map((track, idx) => {
              const key = getTrackKey(data, track);
              const isActive = playback.player.activeKey === key;
              const isPlaying = isActive && playback.player.isPlaying;
              const isLoading = isActive && playback.player.isLoading;

              return (
                <button
                  key={`${track.id}-${idx}`}
                  type="button"
                  onClick={(e) => playback.toggleRow(e, track)}
                  className={`flex w-full cursor-pointer items-center gap-2.5 rounded-[12px] px-2.5 py-2 text-left transition-colors ${
                    isActive ? 'bg-black/[0.055]' : 'hover:bg-black/[0.035]'
                  }`}
                >
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center text-[11.5px] font-medium tabular-nums text-[#595959]">
                    {isLoading ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin text-[#525252]" />
                    ) : isPlaying ? (
                      <EqualizerBars color={accent} />
                    ) : (
                      idx + 1
                    )}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div
                      className={`truncate text-[13px] font-medium leading-tight ${
                        isActive ? 'text-[#111111]' : 'text-[#262626]'
                      }`}
                    >
                      {track.title}
                    </div>
                    <div className="truncate text-[11px] text-[#595959]">
                      {track.artist}
                    </div>
                  </div>
                  {track.duration ? (
                    <span className="shrink-0 text-[11px] tabular-nums text-[#595959]">
                      {formatDuration(track.duration)}
                    </span>
                  ) : null}
                </button>
              );
            })}
          </div>
        ) : (
          <div className="flex flex-1 flex-col items-center justify-center gap-3 rounded-[16px] bg-black/[0.025] p-4">
            <Artwork
              src={data.cover}
              alt={data.title}
              sizeClass="h-28 w-28 shadow-[0_8px_24px_rgba(0,0,0,0.08)]"
            />
            {playback.isCardActive && playback.player.error && (
              <span className="text-[11.5px] text-[#595959]">
                {playback.player.error}
              </span>
            )}
          </div>
        )}
      </div>
    </WidgetFrame>
  );
}
