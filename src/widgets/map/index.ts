import { defineWidget } from '../../sdk';
import { mapManifest } from './manifest';
import type { MapWidgetData } from './types';
import { MapView } from './views/Views';
import { MapEditor } from './Editor';

export default defineWidget<MapWidgetData>({
  manifest: mapManifest,
  defaultData: {
    label: '上海市',
    lat: 31.2304,
    lon: 121.4737,
    zoom: 11,
    url: 'https://maps.apple.com/?ll=31.2304,121.4737&q=Shanghai',
  },
  views: {
    '1x1': MapView,
    '2x1': MapView,
    '1x2': MapView,
    '2x2': MapView,
  },
  Editor: MapEditor,
});
