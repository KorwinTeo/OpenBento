import type { WidgetManifest } from '../../sdk';

export const xManifest: WidgetManifest = {
  id: 'x',
  name: 'X',
  description: 'Monochrome X card with real followers and latest post.',
  icon: 'x',
  version: '2.0.0',
  author: 'korwin',
  category: 'social',
  supportedSizes: ['1x1', '2x1', '1x2', '2x2'],
  defaultSize: '1x1',
  permissions: {
    network: ['https://api.fxtwitter.com'],
  },
};
