export type TiktokPlatform = 'tiktok' | 'douyin';

export interface TiktokWidgetData {
  platform: TiktokPlatform;
  url: string;
  handle: string;
  name: string;
  bio?: string;
  avatar?: string;
  followers?: number;
  likes?: number;
}
