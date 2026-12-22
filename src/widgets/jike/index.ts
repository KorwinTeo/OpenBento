import { defineWidget } from '../../sdk';
import { jikeManifest } from './manifest';
import { detectJikeUrl, fetchJikeProfile } from './fetchJikeData';
import type { JikeWidgetData } from './types';
import { View1x1, View1x2, View2x1, View2x2 } from './views/Views';
import { JikeEditor } from './Editor';

export default defineWidget<JikeWidgetData>({
  manifest: jikeManifest,
  defaultData: {
    url: '',
    username: '',
    screenName: '即刻',
  },
  views: {
    '1x1': View1x1,
    '2x1': View2x1,
    '1x2': View1x2,
    '2x2': View2x2,
  },
  Editor: JikeEditor,
  matchUrl(url) {
    return detectJikeUrl(url);
  },
  async fromUrl(url) {
    const raw = url.toString();
    const resolved = await fetchJikeProfile(raw).catch(() => null);
    if (!resolved) {
      return {
        size: '1x1',
        data: {
          url: raw,
          username: '',
          screenName: '即刻',
        },
      };
    }

    return {
      size: resolved.posts?.length ? '2x1' : '1x1',
      data: resolved,
    };
  },
});
