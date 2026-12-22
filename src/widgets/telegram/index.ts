import { defineWidget } from '../../sdk';
import { telegramManifest } from './manifest';
import { detectTelegramUrl, fetchTelegramData } from './fetchTelegramData';
import type { TelegramWidgetData } from './types';
import { View1x1, View1x2, View2x1, View2x2 } from './views/Views';
import { TelegramEditor } from './Editor';

export default defineWidget<TelegramWidgetData>({
  manifest: telegramManifest,
  defaultData: {
    url: '',
    name: 'Telegram',
  },
  views: {
    '1x1': View1x1,
    '2x1': View2x1,
    '1x2': View1x2,
    '2x2': View2x2,
  },
  Editor: TelegramEditor,
  matchUrl(url) {
    return detectTelegramUrl(url);
  },
  async fromUrl(url) {
    const raw =
      url.protocol === 'telegram:'
        ? ''
        : url.toString();

    if (!raw) {
      return {
        size: '1x1',
        data: {
          url: '',
          name: 'Telegram',
        },
      };
    }

    const resolved = await fetchTelegramData(raw).catch(() => null);
    if (!resolved) {
      return {
        size: '1x1',
        data: {
          url: raw,
          name: 'Telegram',
        },
      };
    }

    return {
      size:
        (resolved.messages && resolved.messages.length > 0) ||
        resolved.description
          ? '2x1'
          : '1x1',
      data: resolved,
    };
  },
});
