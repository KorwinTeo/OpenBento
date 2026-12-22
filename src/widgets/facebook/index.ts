import { defineWidget } from '../../sdk';
import { facebookManifest } from './manifest';
import {
  detectFacebookUrl,
  extractFacebookHandle,
  fetchFacebookProfile,
  normalizeFacebookUrl,
} from './fetchFacebookData';
import type { FacebookWidgetData } from './types';
import { View1x1, View1x2, View2x1, View2x2 } from './views/Views';
import { FacebookEditor } from './Editor';

export default defineWidget<FacebookWidgetData>({
  manifest: facebookManifest,
  defaultData: {
    url: '',
    handle: '',
    name: 'Facebook',
  },
  views: {
    '1x1': View1x1,
    '2x1': View2x1,
    '1x2': View1x2,
    '2x2': View2x2,
  },
  Editor: FacebookEditor,
  matchUrl(url) {
    return detectFacebookUrl(url);
  },
  async fromUrl(url) {
    const raw = url.toString();
    const resolved = await fetchFacebookProfile(raw).catch(() => null);
    if (!resolved) {
      const handle = extractFacebookHandle(raw) ?? '';
      return {
        size: '1x1',
        data: {
          url: normalizeFacebookUrl(raw),
          handle,
          name: handle || 'Facebook',
        },
      };
    }

    return {
      size: resolved.bio || resolved.avatar ? '2x1' : '1x1',
      data: resolved,
    };
  },
});
