import type { WidgetManifest } from '../../sdk';

export const githubManifest: WidgetManifest = {
  id: 'github',
  name: 'GitHub',
  description: 'Locked monochrome card with live contribution heatmap.',
  icon: 'github',
  version: '2.0.0',
  author: 'korwin',
  category: 'showcase',
  supportedSizes: ['1x1', '2x1', '1x2', '2x2'],
  defaultSize: '1x2',
  permissions: {
    network: ['https://github-contributions-api.jogruber.de'],
  },
};
