export interface XiaohongshuNote {
  id: string;
  title: string;
  image?: string;
  likes?: number;
  isVideo?: boolean;
  url?: string;
}

export interface XiaohongshuWidgetData {
  url: string;
  userId?: string;
  redId?: string;
  name: string;
  bio?: string;
  followers?: number;
  notes?: XiaohongshuNote[];
}
