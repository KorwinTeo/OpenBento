export interface ThreadsPost {
  id: string;
  text: string;
  image?: string;
  likeCount?: number;
  replyCount?: number;
  url?: string;
}

export interface ThreadsWidgetData {
  url: string;
  username: string;
  name: string;
  bio?: string;
  avatar?: string;
  followers?: number;
  threadsCount?: number;
  posts?: ThreadsPost[];
}
