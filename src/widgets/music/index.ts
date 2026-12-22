import { defineWidget } from '../../sdk';
import { musicManifest } from './manifest';
import { detectMusicPlatform, fetchMusicData } from './fetchMusicData';
import type { MusicWidgetData } from './types';
import { View1x1, View1x2, View2x1, View2x2 } from './views/Views';
import { MusicEditor } from './Editor';

export default defineWidget<MusicWidgetData>({
  manifest: musicManifest,
  defaultData: {
    platform: 'spotify',
    kind: 'track',
    url: '',
    title: '添加音乐',
    artist: '网易云 / QQ / 汽水 / Spotify',
  },
  views: {
    '1x1': View1x1,
    '2x1': View2x1,
    '1x2': View1x2,
    '2x2': View2x2,
  },
  Editor: MusicEditor,
  matchUrl(url) {
    return detectMusicPlatform(url) !== null;
  },
  async fromUrl(url) {
    if (url.protocol === 'music:') {
      return {
        size: '2x1',
        data: {
          platform: 'local',
          kind: 'track',
          url: '',
          title: '音乐',
          artist: '在背面上传音频或粘贴链接',
        },
      };
    }
    const raw = url.toString();
    const resolved = await fetchMusicData(raw).catch(() => null);
    if (!resolved) {
      const platform = detectMusicPlatform(url) ?? 'spotify';
      return {
        size: '2x1',
        data: {
          platform,
          kind: 'track',
          url: raw,
          title: '音乐链接',
          artist: url.hostname,
        },
      };
    }

    return {
      size:
        (resolved.kind === 'playlist' || resolved.kind === 'album') &&
        resolved.tracks?.length
          ? '2x2'
          : '2x1',
      data: resolved,
    };
  },
});
