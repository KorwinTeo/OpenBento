import type { WidgetManifest } from '../../sdk';
import { BuyMeACoffeeIcon } from './BuyMeACoffeeIcon';

export const buyMeACoffeeManifest: WidgetManifest = {
  id: 'buymeacoffee',
  name: 'Buy Me a Coffee',
  description: '展示 Buy Me a Coffee 创作者打赏卡片与支持档位。',
  icon: BuyMeACoffeeIcon,
  version: '1.0.0',
  author: 'korwin',
  category: 'social',
  supportedSizes: ['1x1', '2x1', '1x2', '2x2'],
  defaultSize: '1x1',
  tone: 'butter',
  permissions: {
    network: ['https://buymeacoffee.com', 'https://cdn.buymeacoffee.com'],
  },
};
