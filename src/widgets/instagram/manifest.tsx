import type { WidgetManifest } from '../../sdk';
import { InstagramIcon } from './InstagramIcon';

export const instagramManifest: WidgetManifest = {
  id: 'instagram',
  name: 'Instagram',
  description: '展示 Instagram 个人主页、粉丝数与最新照片网格。',
  icon: InstagramIcon,
  version: '1.0.0',
  author: 'korwin',
  category: 'social',
  supportedSizes: ['1x1', '2x1', '1x2', '2x2'],
  defaultSize: '2x2',
  tone: 'white',
  permissions: {
    network: ['https://www.instagram.com'],
  },
};
