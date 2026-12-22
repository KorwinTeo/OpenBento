import type { WidgetManifest } from '../../sdk';
import { TelegramIcon } from './TelegramIcon';

export const telegramManifest: WidgetManifest = {
  id: 'telegram',
  name: 'Telegram',
  description: '展示 Telegram 频道、群组或个人卡片，支持最新消息、订阅数与简介。',
  icon: TelegramIcon,
  version: '1.0.0',
  author: 'korwin',
  category: 'social',
  supportedSizes: ['1x1', '2x1', '1x2', '2x2'],
  defaultSize: '1x1',
  tone: 'sky',
  permissions: {
    network: ['https://t.me'],
  },
};
