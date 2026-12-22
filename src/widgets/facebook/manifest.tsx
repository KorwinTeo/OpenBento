import type { WidgetManifest } from '../../sdk';
import { FacebookIcon } from './FacebookIcon';

export const facebookManifest: WidgetManifest = {
  id: 'facebook',
  name: 'Facebook',
  description: '展示 Facebook 主页、粉丝数与简介。',
  icon: FacebookIcon,
  version: '1.0.0',
  author: 'korwin',
  category: 'social',
  supportedSizes: ['1x1', '2x1', '1x2', '2x2'],
  defaultSize: '2x1',
  tone: 'sky',
  permissions: {
    network: ['https://www.facebook.com'],
  },
};
