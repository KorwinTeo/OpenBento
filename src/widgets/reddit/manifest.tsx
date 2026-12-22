import type { WidgetManifest } from '../../sdk';
import { RedditIcon } from './RedditIcon';

export const redditManifest: WidgetManifest = {
  id: 'reddit',
  name: 'Reddit',
  description: '展示 Reddit 用户主页、社区与帖子动态。',
  icon: RedditIcon,
  version: '1.0.0',
  author: 'korwin',
  category: 'social',
  supportedSizes: ['1x1', '2x1', '1x2', '2x2'],
  defaultSize: '1x1',
  tone: 'peach',
  permissions: {
    network: ['https://www.reddit.com'],
  },
};
