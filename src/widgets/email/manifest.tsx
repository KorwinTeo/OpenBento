import type { WidgetManifest } from '../../sdk';
import { EmailIcon } from './EmailIcon';

export const emailManifest: WidgetManifest = {
  id: 'email',
  name: '邮箱',
  description: '展示电子邮箱地址、一键复制与快速发信卡片。',
  icon: EmailIcon,
  version: '1.0.0',
  author: 'korwin',
  category: 'social',
  supportedSizes: ['1x1', '2x1', '1x2', '2x2'],
  defaultSize: '1x1',
  tone: 'sky',
};
