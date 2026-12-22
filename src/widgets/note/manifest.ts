import type { WidgetManifest } from '../../sdk';

export const noteManifest: WidgetManifest = {
  id: 'note',
  name: 'Note',
  description: 'Calm editorial text card for thoughts or status notes.',
  icon: 'note',
  version: '1.0.0',
  author: 'korwin',
  category: 'content',
  supportedSizes: ['1x1', '2x1', '1x2', '2x2'],
  defaultSize: '1x1',
};
