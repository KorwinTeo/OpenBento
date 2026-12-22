export interface WeiboPost {
  id: string;
  text: string;
  image?: string;
  likes?: number;
  comments?: number;
  url?: string;
}

export interface WeiboWidgetData {
  url: string;
  uid?: string;
  handle?: string;
  name: string;
  bio?: string;
  followers?: number;
  posts?: WeiboPost[];
}
