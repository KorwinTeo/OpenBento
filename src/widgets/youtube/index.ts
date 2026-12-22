import { defineWidget } from '../../sdk';
import { youtubeManifest } from './manifest';
import { fetchYoutubeChannel } from './fetchYoutubeData';
import type { YoutubeWidgetData } from './types';
import { View1x1, View1x2, View2x1, View2x2 } from './views/Views';
import { YoutubeEditor } from './Editor';

export default defineWidget<YoutubeWidgetData>({
  manifest: youtubeManifest,
  defaultData: {
    channelName: 'YouTube',
    url: 'https://www.youtube.com',
  },
  views: {
    '1x1': View1x1,
    '2x1': View2x1,
    '1x2': View1x2,
    '2x2': View2x2,
  },
  Editor: YoutubeEditor,
  matchUrl(url) {
    const host = url.hostname.replace(/^www\./i, '').toLowerCase();
    return host === 'youtube.com' || host === 'm.youtube.com' || host === 'youtu.be';
  },
  async fromUrl(url) {
    const raw = url.toString();
    const live = await fetchYoutubeChannel(raw).catch(() => null);
    return {
      size: live?.videos?.length ? '2x2' : '1x1',
      data: {
        channelName: live?.channelName || 'YouTube',
        url: live?.url || raw,
        subscribers: live?.subscribers,
        videos: live?.videos,
        thumbnails: live?.videos?.map((v) => v.thumbnail),
      },
    };
  },
});
