import type { WidgetManifest } from '../../sdk';
import { WeChatIcon } from './WeChatIcon';

export const wechatManifest: WidgetManifest = {
  id: 'wechat',
  name: '微信',
  description: '展示微信号、一键复制与微信二维码卡片。',
  icon: WeChatIcon,
  version: '1.0.0',
  author: 'korwin',
  category: 'social',
  supportedSizes: ['1x1', '2x1', '1x2', '2x2'],
  defaultSize: '1x1',
  tone: 'mint',
};
