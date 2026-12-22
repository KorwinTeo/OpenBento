export interface InstagramPost {
  id: string;
  shortcode: string;
  isVideo: boolean;
  thumbnail: string;
  url: string;
}

export interface InstagramWidgetData {
  url: string;
  username: string;
  fullName: string;
  followers?: number;
  postsCount?: number;
  posts?: InstagramPost[];
}
