import type { WidgetManifest } from '../../sdk';
import { WeiboIcon } from './WeiboIcon';

export const weiboManifest: WidgetManifest = {
  id: 'weibo',
  name: '微博',
  description: '展示微博个人主页、粉丝数、简介与最新动态。',
  icon: WeiboIcon,
  version: '1.0.0',
  author: 'korwin',
  category: 'social',
  supportedSizes: ['1x1', '2x1', '1x2', '2x2'],
  defaultSize: '1x1',
  tone: 'peach',
  permissions: {
    network: ['https://m.weibo.cn', 'https://weibo.com'],
  },
};
