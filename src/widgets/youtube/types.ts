export interface YoutubeVideoItem {
  id: string;
  title: string;
  url: string;
  thumbnail: string;
}

export interface YoutubeWidgetData {
  channelName: string;
  url: string;
  subscribers?: string;
  videos?: YoutubeVideoItem[];
  thumbnails?: string[];
}
