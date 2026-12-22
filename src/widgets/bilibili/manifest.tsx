import type { WidgetManifest } from '../../sdk';
import { BilibiliIcon } from './BilibiliIcon';

export const bilibiliManifest: WidgetManifest = {
  id: 'bilibili',
  name: '哔哩哔哩',
  description: '展示 B 站 UP 主主页、粉丝数与最新视频。',
  icon: BilibiliIcon,
  version: '1.0.0',
  author: 'korwin',
  category: 'social',
  supportedSizes: ['1x1', '2x1', '1x2', '2x2'],
  defaultSize: '2x2',
  tone: 'rose',
  permissions: {
    network: ['https://api.bilibili.com', 'https://b23.tv'],
  },
};
