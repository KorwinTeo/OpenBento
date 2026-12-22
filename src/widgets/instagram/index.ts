import { defineWidget } from '../../sdk';
import { instagramManifest } from './manifest';
import {
  detectInstagramUrl,
  extractInstagramUsername,
  fetchInstagramProfile,
} from './fetchInstagramData';
import type { InstagramWidgetData } from './types';
import { View1x1, View1x2, View2x1, View2x2 } from './views/Views';
import { InstagramEditor } from './Editor';

export default defineWidget<InstagramWidgetData>({
  manifest: instagramManifest,
  defaultData: {
    url: '',
    username: '',
    fullName: 'Instagram',
  },
  views: {
    '1x1': View1x1,
    '2x1': View2x1,
    '1x2': View1x2,
    '2x2': View2x2,
  },
  Editor: InstagramEditor,
  matchUrl(url) {
    return detectInstagramUrl(url);
  },
  async fromUrl(url) {
    const raw = url.toString();
    const resolved = await fetchInstagramProfile(raw).catch(() => null);
    if (!resolved) {
      const username = extractInstagramUsername(raw) ?? '';
      return {
        size: '1x1',
        data: {
          url: raw,
          username,
          fullName: username || 'Instagram',
        },
      };
    }

    return {
      size: resolved.posts?.length ? '2x2' : '1x1',
      data: resolved,
    };
  },
});
