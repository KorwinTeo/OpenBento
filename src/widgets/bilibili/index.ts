import { defineWidget } from '../../sdk';
import { bilibiliManifest } from './manifest';
import { detectBilibiliUrl, fetchBilibiliProfile } from './fetchBilibiliData';
import type { BilibiliWidgetData } from './types';
import { View1x1, View1x2, View2x1, View2x2 } from './views/Views';
import { BilibiliEditor } from './Editor';

export default defineWidget<BilibiliWidgetData>({
  manifest: bilibiliManifest,
  defaultData: {
    url: '',
    mid: '',
    name: '哔哩哔哩',
  },
  views: {
    '1x1': View1x1,
    '2x1': View2x1,
    '1x2': View1x2,
    '2x2': View2x2,
  },
  Editor: BilibiliEditor,
  matchUrl(url) {
    return detectBilibiliUrl(url);
  },
  async fromUrl(url) {
    const raw = url.toString();
    const resolved = await fetchBilibiliProfile(raw).catch(() => null);
    if (!resolved) {
      return {
        size: '1x1',
        data: {
          url: raw,
          mid: '',
          name: '哔哩哔哩',
        },
      };
    }

    const videoCount = resolved.videos?.length ?? 0;
    return {
      size: videoCount >= 2 ? '2x2' : videoCount === 1 ? '2x1' : '1x1',
      data: resolved,
    };
  },
});
