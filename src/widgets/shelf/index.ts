import { defineWidget } from '../../sdk';
import { shelfManifest } from './manifest';
import { detectShelfUrl, resolveShelfUrl } from './fetchShelfData';
import type { ShelfWidgetData } from './types';
import { View1x1, View1x2, View2x1, View2x2, View4x1 } from './views/Views';
import { ShelfEditor } from './Editor';

export default defineWidget<ShelfWidgetData>({
  manifest: shelfManifest,
  defaultData: {
    title: '书影音档案',
    showHeader: true,
    carouselAutoPlay: true,
    carouselInterval: 4,
    items: [],
  },
  views: {
    '1x1': View1x1,
    '2x1': View2x1,
    '1x2': View1x2,
    '2x2': View2x2,
    '4x1': View4x1,
  },
  Editor: ShelfEditor,
  matchUrl(url) {
    return detectShelfUrl(url);
  },
  async fromUrl(url) {
    const raw = url.toString();
    const resolved = await resolveShelfUrl(raw).catch(() => null);
    if (!resolved) {
      return {
        size: '1x1',
        data: {
          title: '书影音档案',
          showHeader: true,
          items: [
            {
              id: `shelf-${Date.now().toString(36)}`,
              title: '未命名作品',
              kind: 'movie',
              cover: '',
              status: 'done',
              url: raw,
              source: 'manual',
            },
          ],
        },
      };
    }

    return {
      size: '1x1',
      data: {
        title: '书影音档案',
        showHeader: true,
        items: [resolved],
      },
    };
  },
});
