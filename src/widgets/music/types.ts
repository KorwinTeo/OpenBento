export type MusicPlatform = 'spotify' | 'netease' | 'qq' | 'qishui' | 'local';

export type MusicKind = 'track' | 'playlist' | 'album';

export type MusicPlayMode = 'once' | 'loop' | 'list';

export interface MusicTrack {
  id: string;
  title: string;
  artist: string;
  cover?: string;
  audioUrl?: string;
  fallbackAudioUrl?: string;
  duration?: number;
}

export interface MusicWidgetData {
  platform: MusicPlatform;
  kind: MusicKind;
  url: string;
  title: string;
  artist: string;
  cover?: string;
  audioUrl?: string;
  fallbackAudioUrl?: string;
  tracks?: MusicTrack[];
  autoPlay?: boolean;
  playMode?: MusicPlayMode;
}
