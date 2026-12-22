import { defineWidget } from '../../sdk';
import { titleManifest } from './manifest';
import type { TitleWidgetData } from './types';
import { TitleView } from './views/Views';

export default defineWidget<TitleWidgetData>({
  manifest: titleManifest,
  defaultData: {
    text: 'New Section',
  },
  views: {
    '4x1': TitleView,
  },
});
