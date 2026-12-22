import type { WidgetManifest } from '../../sdk';
import { TikTokIcon } from './TikTokIcon';

export const tiktokManifest: WidgetManifest = {
  id: 'tiktok',
  name: 'TikTok / 抖音',
  description: '展示 TikTok 或抖音主页、粉丝数、获赞数与简介。',
  icon: TikTokIcon,
  version: '1.0.0',
  author: 'korwin',
  category: 'social',
  supportedSizes: ['1x1', '2x1', '1x2', '2x2'],
  defaultSize: '2x1',
  tone: 'white',
  permissions: {
    network: [
      'https://www.tiktok.com',
      'https://www.douyin.com',
      'https://v.douyin.com',
    ],
  },
};
