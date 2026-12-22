export interface BilibiliVideo {
  bvid: string;
  title: string;
  thumbnail: string;
  url: string;
}

export interface BilibiliWidgetData {
  url: string;
  mid: string;
  name: string;
  sign?: string;
  followers?: number;
  likes?: number;
  videos?: BilibiliVideo[];
}
