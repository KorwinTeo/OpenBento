import type { WidgetManifest } from '../../sdk';
import { DoubanIcon } from './DoubanIcon';

export const doubanManifest: WidgetManifest = {
  id: 'douban',
  name: '豆瓣',
  description: '展示豆瓣个人主页、简介与最近看过的书影音封面。',
  icon: DoubanIcon,
  version: '1.0.0',
  author: 'korwin',
  category: 'social',
  supportedSizes: ['1x1', '2x1', '1x2', '2x2'],
  defaultSize: '1x1',
  tone: 'mint',
  permissions: {
    network: ['https://www.douban.com', 'https://img2.doubanio.com'],
  },
};
