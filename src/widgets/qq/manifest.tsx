import type { WidgetManifest } from '../../sdk';
import { QQIcon } from './QQIcon';

export const qqManifest: WidgetManifest = {
  id: 'qq',
  name: 'QQ',
  description: '展示 QQ 号、一键复制与 QQ 二维码卡片。',
  icon: QQIcon,
  version: '1.0.0',
  author: 'korwin',
  category: 'social',
  supportedSizes: ['1x1', '2x1', '1x2', '2x2'],
  defaultSize: '1x1',
  tone: 'sky',
};
