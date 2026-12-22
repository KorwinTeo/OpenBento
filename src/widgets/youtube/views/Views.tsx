import { useEffect, useState } from 'react';
import { useI18n } from '../../../i18n';
import {
  ActionPill,
  BrandIcon,
  WidgetFrame,
  type WidgetViewProps,
} from '../../../sdk';
import { fetchYoutubeChannel, isYoutubeUrl } from '../fetchYoutubeData';
import type { YoutubeVideoItem, YoutubeWidgetData } from '../types';

function resolveVideos(
  videos?: YoutubeVideoItem[],
  thumbnails?: string[],
  channelName = 'YouTube',
  url = 'https://www.youtube.com',
): YoutubeVideoItem[] {
  if (videos && videos.length > 0) return videos;
  return (thumbnails ?? []).map((src, i) => ({
    id: `thumb-${i}`,
    title: channelName,
    url,
    thumbnail: src,
  }));
}

function useLiveYoutube(data: YoutubeWidgetData) {
  const [live, setLive] = useState<{
    channelName: string;
    subscribers?: string;
    videos: YoutubeVideoItem[];
  }>({
    channelName: data.channelName,
    subscribers: data.subscribers,
    videos: resolveVideos(data.videos, data.thumbnails, data.channelName, data.url),
  });

  useEffect(() => {
    setLive({
      channelName: data.channelName,
      subscribers: data.subscribers,
      videos: resolveVideos(data.videos, data.thumbnails, data.channelName, data.url),
    });
  }, [data.channelName, data.subscribers, data.videos, data.thumbnails, data.url]);

  useEffect(() => {
    if (!data.url || !isYoutubeUrl(data.url)) return;
    if (data.subscribers && (data.videos?.length || data.thumbnails?.length)) return;

    let active = true;
    fetchYoutubeChannel(data.url)
      .then((res) => {
        if (!active || !res) return;
        setLive({
          channelName: res.channelName,
          subscribers: res.subscribers,
          videos: res.videos,
        });
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, [data.url, data.subscribers, data.videos, data.thumbnails]);

  return live;
}

function parseYoutubeHandle(url?: string): string | undefined {
  if (!url) return undefined;
  const match = url.match(/youtube\.com\/(@[^/?#]+)/i);
  if (!match?.[1]) return undefined;
  try {
    return decodeURIComponent(match[1]);
  } catch {
    return match[1];
  }
}

function VideoGrid({
  videos,
  cols,
  max,
  showTitles = false,
}: {
  videos: YoutubeVideoItem[];
  cols: 1 | 2;
  max: number;
  showTitles?: boolean;
}) {
  const list = videos.slice(0, max);
  if (list.length === 0) return null;

  return (
    <div
      className={`grid ${cols === 2 ? 'grid-cols-2' : 'grid-cols-1'} ${
        showTitles ? 'gap-x-2.5 gap-y-3' : 'gap-2'
      }`}
    >
      {list.map((video) => (
        <a
          key={video.id}
          href={video.url}
          target="_blank"
          rel="noopener noreferrer"
          title={video.title}
          className="group/yt block min-w-0"
        >
          <div className="aspect-video overflow-hidden rounded-[10px] bg-black/5 ring-1 ring-black/6 transition-transform duration-200 group-hover/yt:scale-[1.02]">
            <img
              src={video.thumbnail}
              alt={video.title}
              loading="lazy"
              className="h-full w-full object-cover"
            />
          </div>
          {showTitles && (
            <p className="mt-1.5 line-clamp-1 text-[11.5px] font-medium text-[#27272A]">
              {video.title}
            </p>
          )}
        </a>
      ))}
    </div>
  );
}

export function View1x1({ data }: WidgetViewProps<YoutubeWidgetData>) {
  const { t } = useI18n();
  const yt = useLiveYoutube(data);
  const handle = parseYoutubeHandle(data.url);
  return (
    <WidgetFrame tone="rose" href={data.url} className="flex flex-col justify-between gap-2">
      <div className="min-w-0">
        <BrandIcon icon="youtube" alt="YouTube" />
        <h3 className="mt-2.5 truncate text-[14.5px] font-semibold leading-[1.25] tracking-[-0.015em] text-[#111111]">
          {yt.channelName}
        </h3>
        {handle && (
          <p className="mt-0.5 truncate text-[12px] text-[#737373]">{handle}</p>
        )}
      </div>
      <div className="shrink-0">
        <ActionPill tone="red" count={yt.subscribers}>
          {t.subscribe}
        </ActionPill>
      </div>
    </WidgetFrame>
  );
}

export function View2x1({ data }: WidgetViewProps<YoutubeWidgetData>) {
  const { t } = useI18n();
  const yt = useLiveYoutube(data);
  const handle = parseYoutubeHandle(data.url);
  return (
    <WidgetFrame tone="rose" className="flex items-center justify-between gap-4">
      <div className="flex h-full min-w-0 flex-1 flex-col justify-between">
        <a
          href={data.url}
          target="_blank"
          rel="noopener noreferrer"
          className="block min-w-0"
        >
          <BrandIcon icon="youtube" alt="YouTube" />
          <h3 className="mt-2.5 truncate text-[14.5px] font-semibold leading-[1.25] tracking-[-0.015em] text-[#111111]">
            {yt.channelName}
          </h3>
          {handle && (
            <p className="mt-0.5 truncate text-[12px] text-[#737373]">{handle}</p>
          )}
        </a>
        <a href={data.url} target="_blank" rel="noopener noreferrer" className="w-fit shrink-0">
          <ActionPill tone="red" count={yt.subscribers}>
            {t.subscribe}
          </ActionPill>
        </a>
      </div>

      {yt.videos.length > 0 && (
        <div className="w-[46%] shrink-0">
          <VideoGrid videos={yt.videos} cols={1} max={1} />
        </div>
      )}
    </WidgetFrame>
  );
}

export function View1x2({ data }: WidgetViewProps<YoutubeWidgetData>) {
  const { t } = useI18n();
  const yt = useLiveYoutube(data);
  const handle = parseYoutubeHandle(data.url);
  return (
    <WidgetFrame tone="rose" className="flex flex-col justify-between gap-3">
      <a href={data.url} target="_blank" rel="noopener noreferrer" className="block min-w-0">
        <BrandIcon icon="youtube" alt="YouTube" />
        <h3 className="mt-2.5 truncate text-[14.5px] font-semibold leading-[1.25] tracking-[-0.015em] text-[#111111]">
          {yt.channelName}
        </h3>
        {handle && (
          <p className="mt-0.5 truncate text-[12px] text-[#737373]">{handle}</p>
        )}
      </a>

      {yt.videos.length > 0 && <VideoGrid videos={yt.videos} cols={1} max={2} />}

      <a href={data.url} target="_blank" rel="noopener noreferrer" className="w-fit shrink-0">
        <ActionPill tone="red" count={yt.subscribers}>
          {t.subscribe}
        </ActionPill>
      </a>
    </WidgetFrame>
  );
}

export function View2x2({ data }: WidgetViewProps<YoutubeWidgetData>) {
  const { t } = useI18n();
  const yt = useLiveYoutube(data);
  const handle = parseYoutubeHandle(data.url);
  return (
    <WidgetFrame tone="rose" className="flex flex-col gap-3.5">
      <div className="flex shrink-0 items-center justify-between gap-3">
        <a
          href={data.url}
          target="_blank"
          rel="noopener noreferrer"
          className="flex min-w-0 items-center gap-3"
        >
          <BrandIcon icon="youtube" alt="YouTube" size={40} />
          <div className="min-w-0">
            <h3 className="truncate text-[15.5px] font-semibold leading-tight tracking-[-0.02em] text-[#111111]">
              {yt.channelName}
            </h3>
            {handle && (
              <p className="mt-0.5 truncate text-[12px] text-[#737373]">{handle}</p>
            )}
          </div>
        </a>
        <a href={data.url} target="_blank" rel="noopener noreferrer" className="shrink-0">
          <ActionPill tone="red" count={yt.subscribers}>
            {t.subscribe}
          </ActionPill>
        </a>
      </div>

      {yt.videos.length > 0 && (
        <div className="my-auto min-h-0">
          <VideoGrid videos={yt.videos} cols={2} max={4} showTitles />
        </div>
      )}
    </WidgetFrame>
  );
}
