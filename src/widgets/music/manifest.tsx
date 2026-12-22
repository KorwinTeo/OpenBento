import type { WidgetManifest } from '../../sdk';
import { MusicWidgetIcon } from './PlatformIcons';

export const musicManifest: WidgetManifest = {
  id: 'music',
  name: '音乐',
  description: '支持网易云、QQ音乐、汽水音乐与 Spotify 单曲或歌单识别与在线播放。',
  icon: MusicWidgetIcon,
  version: '1.0.0',
  author: 'korwin',
  category: 'special',
  supportedSizes: ['1x1', '2x1', '1x2', '2x2'],
  defaultSize: '2x1',
  tone: 'white',
  permissions: {
    network: [
      'https://open.spotify.com',
      'https://music.163.com',
      'https://c.y.qq.com',
      'https://y.qq.com',
      'https://qishui.douyin.com',
      'https://itunes.apple.com',
    ],
  },
};
