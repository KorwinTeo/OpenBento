export interface XiaoyuzhouEpisode {
  id: string;
  title: string;
  duration?: number;
  audioUrl?: string;
  cover?: string;
  url: string;
}

export interface XiaoyuzhouWidgetData {
  url: string;
  kind?: 'podcast' | 'episode';
  title: string;
  author?: string;
  brief?: string;
  cover?: string;
  subscribers?: number;
  episodes?: XiaoyuzhouEpisode[];
}
