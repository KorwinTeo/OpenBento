import type { WidgetManifest } from '../../sdk';
import { ShelfIcon } from './ShelfIcon';

export const shelfManifest: WidgetManifest = {
  id: 'shelf',
  name: '书影音',
  description: '书影音海报墙，支持搜索豆瓣、Bangumi、TMDB 或粘贴链接记录影视、番剧、书籍与音乐。',
  icon: ShelfIcon,
  version: '1.0.0',
  author: 'openbento',
  category: 'content',
  supportedSizes: ['1x1', '2x1', '1x2', '2x2', '4x1'],
  defaultSize: '2x2',
  tone: 'white',
  permissions: {
    network: [
      'https://movie.douban.com',
      'https://book.douban.com',
      'https://music.douban.com',
      'https://img2.doubanio.com',
      'https://api.bgm.tv',
      'https://bgm.tv',
      'https://api.themoviedb.org',
      'https://image.tmdb.org',
    ],
  },
};
