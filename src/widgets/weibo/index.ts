import { defineWidget } from '../../sdk';
import { weiboManifest } from './manifest';
import { detectWeiboUrl, fetchWeiboProfile } from './fetchWeiboData';
import type { WeiboWidgetData } from './types';
import { View1x1, View1x2, View2x1, View2x2 } from './views/Views';
import { WeiboEditor } from './Editor';

export default defineWidget<WeiboWidgetData>({
  manifest: weiboManifest,
  defaultData: {
    url: '',
    name: '微博',
  },
  views: {
    '1x1': View1x1,
    '2x1': View2x1,
    '1x2': View1x2,
    '2x2': View2x2,
  },
  Editor: WeiboEditor,
  matchUrl(url) {
    return detectWeiboUrl(url);
  },
  async fromUrl(url) {
    const raw = url.toString();
    const resolved = await fetchWeiboProfile(raw).catch(() => null);
    if (!resolved) {
      return {
        size: '1x1',
        data: {
          url: raw,
          name: '微博',
        },
      };
    }

    return {
      size: resolved.posts?.length ? '2x1' : '1x1',
      data: resolved,
    };
  },
});
