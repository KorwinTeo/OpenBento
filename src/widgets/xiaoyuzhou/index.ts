import { defineWidget } from '../../sdk';
import { xiaoyuzhouManifest } from './manifest';
import {
  detectXiaoyuzhouUrl,
  fetchXiaoyuzhouData,
} from './fetchXiaoyuzhouData';
import type { XiaoyuzhouWidgetData } from './types';
import { View1x1, View1x2, View2x1, View2x2 } from './views/Views';
import { XiaoyuzhouEditor } from './Editor';

export default defineWidget<XiaoyuzhouWidgetData>({
  manifest: xiaoyuzhouManifest,
  defaultData: {
    url: '',
    title: '小宇宙',
  },
  views: {
    '1x1': View1x1,
    '2x1': View2x1,
    '1x2': View1x2,
    '2x2': View2x2,
  },
  Editor: XiaoyuzhouEditor,
  matchUrl(url) {
    return detectXiaoyuzhouUrl(url);
  },
  async fromUrl(url) {
    const raw = url.toString();
    const resolved = await fetchXiaoyuzhouData(raw).catch(() => null);
    if (!resolved) {
      return {
        size: '1x1',
        data: {
          url: raw,
          title: '小宇宙',
        },
      };
    }

    return {
      size: resolved.episodes?.length ? '2x1' : '1x1',
      data: resolved,
    };
  },
});
