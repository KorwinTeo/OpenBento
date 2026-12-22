import type { WidgetManifest } from '../../sdk';
import { ZhihuIcon } from './ZhihuIcon';

export const zhihuManifest: WidgetManifest = {
  id: 'zhihu',
  name: '知乎',
  description: '展示知乎个人主页、关注者、赞同数与回答文章数据。',
  icon: ZhihuIcon,
  version: '1.0.0',
  author: 'korwin',
  category: 'social',
  supportedSizes: ['1x1', '2x1', '1x2', '2x2'],
  defaultSize: '1x1',
  tone: 'sky',
  permissions: {
    network: ['https://www.zhihu.com', 'https://zhuanlan.zhihu.com'],
  },
};
