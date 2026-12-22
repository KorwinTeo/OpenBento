import type { WidgetManifest } from '../../sdk';

export const mediaManifest: WidgetManifest = {
  id: 'media',
  name: 'Media',
  description: 'Full-bleed image or hover-to-play looping video.',
  icon: 'snap',
  version: '2.0.0',
  author: 'korwin',
  category: 'content',
  supportedSizes: ['1x1', '2x1', '1x2', '2x2'],
  defaultSize: '2x1',
};
