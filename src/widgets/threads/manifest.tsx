import type { WidgetManifest } from '../../sdk';
import { ThreadsIcon } from './ThreadsIcon';

export const threadsManifest: WidgetManifest = {
  id: 'threads',
  name: 'Threads',
  description: '展示 Threads 个人主页、粉丝数、串文数与简介。',
  icon: ThreadsIcon,
  version: '1.0.0',
  author: 'korwin',
  category: 'social',
  supportedSizes: ['1x1', '2x1', '1x2', '2x2'],
  defaultSize: '2x1',
  tone: 'white',
  permissions: {
    network: ['https://www.threads.com', 'https://www.threads.net'],
  },
};
