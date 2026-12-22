import type { WidgetManifest } from '../../sdk';

export const youtubeManifest: WidgetManifest = {
  id: 'youtube',
  name: 'YouTube',
  description: 'Locked red channel card with subscribe pill & 4-grid videos.',
  icon: 'youtube',
  version: '1.0.0',
  author: 'korwin',
  category: 'social',
  supportedSizes: ['1x1', '2x1', '1x2', '2x2'],
  defaultSize: '2x2',
  tone: 'rose',
};
