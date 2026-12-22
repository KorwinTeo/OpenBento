import type { BrandIconName } from '../../sdk';

export type LinkKind = 'web' | 'app';

export interface LinkWidgetData {
  title: string;
  domain: string;
  url: string;
  kind?: LinkKind;
  description?: string;
  icon?: BrandIconName;
  iconUrl?: string;
  iconFit?: 'cover' | 'contain';
  thumbnail?: string;
  rating?: number;
  price?: string;
  category?: string;
}
