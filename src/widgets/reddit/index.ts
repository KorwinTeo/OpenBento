import { defineWidget } from '../../sdk';
import { redditManifest } from './manifest';
import { detectRedditUrl, fetchRedditData } from './fetchRedditData';
import type { RedditWidgetData } from './types';
import { View1x1, View1x2, View2x1, View2x2 } from './views/Views';
import { RedditEditor } from './Editor';

export default defineWidget<RedditWidgetData>({
  manifest: redditManifest,
  defaultData: {
    url: '',
    name: 'Reddit',
  },
  views: {
    '1x1': View1x1,
    '2x1': View2x1,
    '1x2': View1x2,
    '2x2': View2x2,
  },
  Editor: RedditEditor,
  matchUrl(url) {
    return detectRedditUrl(url);
  },
  async fromUrl(url) {
    const raw = url.toString();
    const resolved = await fetchRedditData(raw).catch(() => null);
    if (!resolved) {
      return {
        size: '1x1',
        data: {
          url: raw,
          name: 'Reddit',
        },
      };
    }

    return {
      size: resolved.posts?.length ? '2x1' : '1x1',
      data: resolved,
    };
  },
});
