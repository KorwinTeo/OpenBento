import type { WidgetManifest } from '../../sdk';
import { XiaoyuzhouIcon } from './XiaoyuzhouIcon';

export const xiaoyuzhouManifest: WidgetManifest = {
  id: 'xiaoyuzhou',
  name: '小宇宙',
  description: '展示小宇宙播客主页、单集列表并支持在线播放。',
  icon: XiaoyuzhouIcon,
  version: '1.0.0',
  author: 'korwin',
  category: 'social',
  supportedSizes: ['1x1', '2x1', '1x2', '2x2'],
  defaultSize: '2x1',
  tone: 'sky',
  permissions: {
    network: [
      'https://www.xiaoyuzhoufm.com',
      'https://image.xyzcdn.net',
      'https://media.xyzcdn.net',
    ],
  },
};
