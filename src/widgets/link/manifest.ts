import type { WidgetManifest } from '../../sdk';

export const linkManifest: WidgetManifest = {
  id: 'link',
  name: '网页 / App',
  description: '展示任意网页或 App Store / Google Play 应用卡片，自动提取高清 Logo 与封面。',
  icon: 'globe',
  version: '2.1.0',
  author: 'korwin',
  category: 'content',
  supportedSizes: ['1x1', '2x1', '1x2', '2x2'],
  defaultSize: '1x1',
};
