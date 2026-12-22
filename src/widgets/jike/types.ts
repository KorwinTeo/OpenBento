export interface JikePost {
  id: string;
  content: string;
  topic?: string;
  image?: string;
  createdAt?: string;
  likeCount?: number;
  commentCount?: number;
}

export interface JikeWidgetData {
  url: string;
  username: string;
  screenName: string;
  briefIntro?: string;
  avatar?: string;
  followers?: number;
  posts?: JikePost[];
}
