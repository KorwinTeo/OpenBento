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
    items: [
      {
        id: 'sample-movie-1',
        title: '花样年华',
        kind: 'movie',
        cover: '',
        status: 'done',
        rating: 5,
        year: '2000',
        subtitle: '王家卫',
        note: '旗袍与慢镜头里的克制浪漫。',
        url: 'https://movie.douban.com/subject/1291557/',
        source: 'douban',
      },
      {
        id: 'sample-anime-1',
        title: '葬送的芙莉莲',
        kind: 'anime',
        cover: '',
        status: 'doing',
        rating: 5,
        year: '2023',
        subtitle: 'Madhouse',
        note: '温柔又漫长的告别之旅。',
        url: 'https://bgm.tv/subject/400602',
        source: 'bangumi',
      },
      {
        id: 'sample-book-1',
        title: '置身事内',
        kind: 'book',
        cover: '',
        status: 'done',
        rating: 4,
        year: '2021',
        subtitle: '兰小欢',
        note: '理解中国地方治理与经济的极佳入门。',
        url: 'https://book.douban.com/subject/35546622/',
        source: 'douban',
      },
      {
        id: 'sample-music-1',
        title: 'Random Access Memories',
        kind: 'music',
        cover: '',
        status: 'done',
        rating: 5,
        year: '2013',
        subtitle: 'Daft Punk',
        note: '模拟合成器与迪斯科的黄金时代。',
        url: 'https://music.douban.com/subject/22792099/',
        source: 'douban',
      },
    ],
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
