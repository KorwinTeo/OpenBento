export type DoubanSubjectKind = 'movie' | 'book' | 'music';

export interface DoubanSubject {
  id: string;
  title: string;
  kind: DoubanSubjectKind;
  cover: string;
  url: string;
}

export interface DoubanWidgetData {
  url: string;
  handle?: string;
  name: string;
  bio?: string;
  followers?: number;
  items?: DoubanSubject[];
}
