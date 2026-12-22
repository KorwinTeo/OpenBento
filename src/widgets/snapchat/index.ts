import { defineWidget } from '../../sdk';
import { snapchatManifest } from './manifest';
import {
  detectSnapchatUrl,
  extractSnapchatUsername,
  fetchSnapchatProfile,
  normalizeSnapchatUrl,
} from './fetchSnapchatData';
import type { SnapchatWidgetData } from './types';
import { View1x1, View1x2, View2x1, View2x2 } from './views/Views';
import { SnapchatEditor } from './Editor';

export default defineWidget<SnapchatWidgetData>({
  manifest: snapchatManifest,
  defaultData: {
    url: '',
    username: '',
    displayName: 'Snapchat',
  },
  views: {
    '1x1': View1x1,
    '2x1': View2x1,
    '1x2': View1x2,
    '2x2': View2x2,
  },
  Editor: SnapchatEditor,
  matchUrl(url) {
    return detectSnapchatUrl(url);
  },
  async fromUrl(url) {
    const raw = url.toString();
    const resolved = await fetchSnapchatProfile(raw).catch(() => null);
    if (!resolved) {
      const username = extractSnapchatUsername(raw) ?? '';
      return {
        size: '1x1',
        data: {
          url: normalizeSnapchatUrl(raw),
          username,
          displayName: username || 'Snapchat',
        },
      };
    }

    return {
      size: resolved.snapcode || resolved.bio ? '2x1' : '1x1',
      data: resolved,
    };
  },
});
