import type { WidgetManifest } from '../../sdk';
import { XiaohongshuIcon } from './XiaohongshuIcon';

export const xiaohongshuManifest: WidgetManifest = {
  id: 'xiaohongshu',
  name: '小红书',
  description: '展示小红书个人主页、粉丝数、简介与最新笔记。',
  icon: XiaohongshuIcon,
  version: '1.0.0',
  author: 'korwin',
  category: 'social',
  supportedSizes: ['1x1', '2x1', '1x2', '2x2'],
  defaultSize: '1x1',
  tone: 'rose',
  permissions: {
    network: ['https://www.xiaohongshu.com', 'https://xhslink.com'],
  },
};
