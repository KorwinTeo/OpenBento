export type MediaFit = 'cover' | 'contain';
export type MediaPosition = 'center' | 'top' | 'bottom' | 'left' | 'right';
export type MediaCaptionAlign = 'left' | 'center' | 'right';

export interface MediaSlide {
  image: string;
  caption?: string;
  url?: string;
  position?: MediaPosition;
}

export interface MediaWidgetData {
  image?: string;
  video?: string;
  slides?: MediaSlide[];
  interval?: number;
  sound?: boolean;
  fit?: MediaFit;
  position?: MediaPosition;
  caption?: string;
  captionAlign?: MediaCaptionAlign;
  showCaption?: boolean;
  url?: string;
}
