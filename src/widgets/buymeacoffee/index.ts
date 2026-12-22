import { defineWidget } from '../../sdk';
import { buyMeACoffeeManifest } from './manifest';
import {
  detectBuyMeACoffeeUrl,
  fetchBuyMeACoffeeData,
} from './fetchBuyMeACoffeeData';
import type { BuyMeACoffeeWidgetData } from './types';
import { View1x1, View1x2, View2x1, View2x2 } from './views/Views';
import { BuyMeACoffeeEditor } from './Editor';

export default defineWidget<BuyMeACoffeeWidgetData>({
  manifest: buyMeACoffeeManifest,
  defaultData: {
    url: '',
    name: 'Buy Me a Coffee',
    price: 5,
    currency: 'USD',
    unit: 'coffee',
  },
  views: {
    '1x1': View1x1,
    '2x1': View2x1,
    '1x2': View1x2,
    '2x2': View2x2,
  },
  Editor: BuyMeACoffeeEditor,
  matchUrl(url) {
    return detectBuyMeACoffeeUrl(url);
  },
  async fromUrl(url) {
    const raw = url.toString();
    const resolved = await fetchBuyMeACoffeeData(raw).catch(() => null);
    if (!resolved) {
      return {
        size: '1x1',
        data: {
          url: raw,
          name: 'Buy Me a Coffee',
          price: 5,
          currency: 'USD',
          unit: 'coffee',
        },
      };
    }

    return {
      size: resolved.bio || resolved.cover ? '2x1' : '1x1',
      data: resolved,
    };
  },
});
