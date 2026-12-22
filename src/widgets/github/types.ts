export interface GithubRepoItem {
  name: string;
  description: string;
  stars: number;
  url: string;
}

export interface GithubWidgetData {
  url: string;
  username: string;
  kind?: 'user' | 'repo';
  repoName?: string;
  name?: string;
  description?: string;
  followers?: number;
  stars?: number;
  forks?: number;
  language?: string;
  mediaUrl?: string;
  mediaType?: 'image' | 'video';
  mediaPoster?: string;
  customCover?: string;
  contributions?: number[];
  repos?: GithubRepoItem[];
}
