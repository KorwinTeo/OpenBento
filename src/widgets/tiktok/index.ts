import { defineWidget } from '../../sdk';
import { tiktokManifest } from './manifest';
import { detectTiktokPlatform, fetchTiktokProfile } from './fetchTiktokData';
import type { TiktokWidgetData } from './types';
import { View1x1, View1x2, View2x1, View2x2 } from './views/Views';
import { TiktokEditor } from './Editor';

export default defineWidget<TiktokWidgetData>({
  manifest: tiktokManifest,
  defaultData: {
    platform: 'tiktok',
    url: '',
    handle: '',
    name: 'TikTok',
  },
  views: {
    '1x1': View1x1,
    '2x1': View2x1,
    '1x2': View1x2,
    '2x2': View2x2,
  },
  Editor: TiktokEditor,
  matchUrl(url) {
    return detectTiktokPlatform(url) !== null;
  },
  async fromUrl(url) {
    const raw = url.toString();
    const platform = detectTiktokPlatform(url) ?? 'tiktok';
    const resolved = await fetchTiktokProfile(raw).catch(() => null);
    if (!resolved) {
      return {
        size: '1x1',
        data: {
          platform,
          url: raw,
          handle: '',
          name: platform === 'douyin' ? '抖音' : 'TikTok',
        },
      };
    }

    return {
      size: resolved.avatar || resolved.bio ? '2x1' : '1x1',
      data: resolved,
    };
  },
});
