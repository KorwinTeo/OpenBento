import { defineWidget } from '../../sdk';
import { discordManifest } from './manifest';
import { detectDiscordUrl, fetchDiscordData } from './fetchDiscordData';
import type { DiscordWidgetData } from './types';
import { View1x1, View1x2, View2x1, View2x2 } from './views/Views';
import { DiscordEditor } from './Editor';

export default defineWidget<DiscordWidgetData>({
  manifest: discordManifest,
  defaultData: {
    url: '',
    name: 'Discord',
  },
  views: {
    '1x1': View1x1,
    '2x1': View2x1,
    '1x2': View1x2,
    '2x2': View2x2,
  },
  Editor: DiscordEditor,
  matchUrl(url) {
    return detectDiscordUrl(url);
  },
  async fromUrl(url) {
    const raw = url.toString();
    const resolved = await fetchDiscordData(raw).catch(() => null);
    if (!resolved) {
      return {
        size: '1x1',
        data: {
          url: raw,
          name: 'Discord',
        },
      };
    }

    return {
      size: resolved.banner || resolved.description ? '2x1' : '1x1',
      data: resolved,
    };
  },
});
