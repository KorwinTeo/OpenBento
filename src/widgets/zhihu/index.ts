import { defineWidget } from '../../sdk';
import { zhihuManifest } from './manifest';
import { detectZhihuUrl, fetchZhihuData } from './fetchZhihuData';
import type { ZhihuWidgetData } from './types';
import { View1x1, View1x2, View2x1, View2x2 } from './views/Views';
import { ZhihuEditor } from './Editor';

export default defineWidget<ZhihuWidgetData>({
  manifest: zhihuManifest,
  defaultData: {
    url: '',
    name: '知乎',
  },
  views: {
    '1x1': View1x1,
    '2x1': View2x1,
    '1x2': View1x2,
    '2x2': View2x2,
  },
  Editor: ZhihuEditor,
  matchUrl(url) {
    return detectZhihuUrl(url);
  },
  async fromUrl(url) {
    const raw = url.toString();
    const resolved = await fetchZhihuData(raw).catch(() => null);
    if (!resolved) {
      return {
        size: '1x1',
        data: {
          url: raw,
          name: '知乎',
        },
      };
    }

    return {
      size:
        resolved.headline || resolved.voteups || resolved.answers || resolved.articles
          ? '2x1'
          : '1x1',
      data: resolved,
    };
  },
});
