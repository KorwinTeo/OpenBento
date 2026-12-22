import { defineWidget } from '../../sdk';
import { xiaohongshuManifest } from './manifest';
import { detectXiaohongshuUrl, fetchXiaohongshuData } from './fetchXiaohongshuData';
import type { XiaohongshuWidgetData } from './types';
import { View1x1, View1x2, View2x1, View2x2 } from './views/Views';
import { XiaohongshuEditor } from './Editor';

export default defineWidget<XiaohongshuWidgetData>({
  manifest: xiaohongshuManifest,
  defaultData: {
    url: '',
    name: '小红书',
  },
  views: {
    '1x1': View1x1,
    '2x1': View2x1,
    '1x2': View1x2,
    '2x2': View2x2,
  },
  Editor: XiaohongshuEditor,
  matchUrl(url) {
    return detectXiaohongshuUrl(url);
  },
  async fromUrl(url) {
    const raw = url.toString();
    const resolved = await fetchXiaohongshuData(raw).catch(() => null);
    if (!resolved) {
      return {
        size: '1x1',
        data: {
          url: raw,
          name: '小红书',
        },
      };
    }

    return {
      size: resolved.notes?.length ? '2x1' : '1x1',
      data: resolved,
    };
  },
});
