import type { WidgetManifest } from '../../sdk';
import { JikeIcon } from './JikeIcon';

export const jikeManifest: WidgetManifest = {
  id: 'jike',
  name: '即刻',
  description: '展示即刻个人主页、粉丝数与最新动态。',
  icon: JikeIcon,
  version: '1.0.0',
  author: 'korwin',
  category: 'social',
  supportedSizes: ['1x1', '2x1', '1x2', '2x2'],
  defaultSize: '2x1',
  tone: 'butter',
  permissions: {
    network: ['https://m.okjike.com', 'https://okjk.co'],
  },
};
