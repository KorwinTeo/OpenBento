export interface XPostSnapshot {
  text: string;
  url: string;
  createdAt?: string;
  likes?: number;
}

export interface XWidgetData {
  profileUrl: string;
  latestPostUrl?: string;
  handle?: string;
  name?: string;
  followers?: number;
  bio?: string;
  latestPost?: XPostSnapshot;
}
