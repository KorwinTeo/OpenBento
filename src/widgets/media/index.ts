import { defineWidget } from '../../sdk';
import { mediaManifest } from './manifest';
import type { MediaWidgetData } from './types';
import { MediaView } from './views/MediaView';
import { MediaEditor } from './Editor';

export default defineWidget<MediaWidgetData>({
  manifest: mediaManifest,
  defaultData: {
    image: '/screens/media-default.svg',
  },
  views: {
    '1x1': MediaView,
    '2x1': MediaView,
    '1x2': MediaView,
    '2x2': MediaView,
  },
  Editor: MediaEditor,
});
