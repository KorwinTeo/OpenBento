import { defineWidget } from '../../sdk';
import { doubanManifest } from './manifest';
import { detectDoubanUrl, fetchDoubanData } from './fetchDoubanData';
import type { DoubanWidgetData } from './types';
import { View1x1, View1x2, View2x1, View2x2 } from './views/Views';
import { DoubanEditor } from './Editor';

export default defineWidget<DoubanWidgetData>({
  manifest: doubanManifest,
  defaultData: {
    url: '',
    name: '豆瓣',
  },
  views: {
    '1x1': View1x1,
    '2x1': View2x1,
    '1x2': View1x2,
    '2x2': View2x2,
  },
  Editor: DoubanEditor,
  matchUrl(url) {
    return detectDoubanUrl(url);
  },
  async fromUrl(url) {
    const raw = url.toString();
    const resolved = await fetchDoubanData(raw).catch(() => null);
    if (!resolved) {
      return {
        size: '1x1',
        data: {
          url: raw,
          name: '豆瓣',
        },
      };
    }

    return {
      size: resolved.items?.length ? '2x1' : '1x1',
      data: resolved,
    };
  },
});
