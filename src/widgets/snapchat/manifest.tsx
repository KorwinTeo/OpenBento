import type { WidgetManifest } from '../../sdk';
import { SnapchatIcon } from './SnapchatIcon';

export const snapchatManifest: WidgetManifest = {
  id: 'snapchat',
  name: 'Snapchat',
  description: '展示 Snapchat 主页、Snapcode 与订阅数。',
  icon: SnapchatIcon,
  version: '1.0.0',
  author: 'korwin',
  category: 'social',
  supportedSizes: ['1x1', '2x1', '1x2', '2x2'],
  defaultSize: '1x1',
  tone: 'butter',
  permissions: {
    network: ['https://www.snapchat.com'],
  },
};
