export type MediaFit = 'cover' | 'contain';
export type MediaPosition = 'center' | 'top' | 'bottom' | 'left' | 'right';
export type MediaCaptionAlign = 'left' | 'center' | 'right';

export interface MediaWidgetData {
  image?: string;
  video?: string;
  sound?: boolean;
  fit?: MediaFit;
  position?: MediaPosition;
  caption?: string;
  captionAlign?: MediaCaptionAlign;
  url?: string;
}
