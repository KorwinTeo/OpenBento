export type RedditKind = 'user' | 'subreddit' | 'post';

export interface RedditPost {
  id: string;
  title: string;
  subreddit?: string;
  score?: number;
  comments?: number;
  image?: string;
  url?: string;
}

export interface RedditWidgetData {
  url: string;
  kind?: RedditKind;
  name: string;
  handle?: string;
  bio?: string;
  metric?: number;
  posts?: RedditPost[];
}
