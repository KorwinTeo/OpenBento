import { defineWidget } from '../../sdk';
import { xManifest } from './manifest';
import { fetchXProfileAndPost, parseXHandle } from './fetchXData';
import type { XWidgetData } from './types';
import { View1x1, View1x2, View2x1, View2x2 } from './views/Views';
import { XEditor } from './Editor';

export default defineWidget<XWidgetData>({
  manifest: xManifest,
  defaultData: {
    profileUrl: 'https://x.com/vercel',
    handle: 'vercel',
  },
  views: {
    '1x1': View1x1,
    '2x1': View2x1,
    '1x2': View1x2,
    '2x2': View2x2,
  },
  Editor: XEditor,
  matchUrl(url) {
    const host = url.hostname.replace(/^www\./i, '').toLowerCase();
    return host === 'x.com' || host === 'twitter.com';
  },
  async fromUrl(url) {
    const raw = url.toString();
    const handle = parseXHandle(raw);
    const live = await fetchXProfileAndPost(raw).catch(() => null);
    return {
      size: '1x1',
      data: {
        profileUrl: live?.profileUrl || (handle ? `https://x.com/${handle}` : raw),
        handle: live?.handle || handle || undefined,
        name: live?.name,
        followers: live?.followers,
        bio: live?.bio,
        latestPost: live?.latestPost,
      },
    };
  },
});
