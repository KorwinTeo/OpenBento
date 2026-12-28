import type { ComponentType } from 'react';
import type { BrandIconName } from './icons/BrandIcons';

export type CardSize = '1x1' | '2x1' | '1x2' | '2x2' | '4x1';

export type SurfaceTone =
  | 'white'
  | 'sky'
  | 'peach'
  | 'rose'
  | 'butter'
  | 'mint'
  | 'violet'
  | 'dark';

export interface GridPosition {
  /** 1-indexed desktop column start (1..4) */
  x: number;
  /** 1-indexed desktop row start (1..n) */
  y: number;
}

export type WidgetCategory = 'showcase' | 'social' | 'content' | 'special';

/** Built-in icon name OR a self-contained custom SVG React component */
export type WidgetIcon = BrandIconName | ComponentType<{ size?: number }>;

export interface WidgetManifest {
  id: string;
  name: string;
  description: string;
  icon: WidgetIcon;
  version: string;
  author: string;
  category: WidgetCategory;
  supportedSizes: readonly CardSize[];
  defaultSize: CardSize;
  /** Default surface tone so the flipped back face matches the card's front surface */
  tone?: SurfaceTone;
  /** Declarative permissions reviewed before publishing to a widget marketplace */
  permissions?: {
    network?: string[];
  };
}

export interface WidgetViewProps<TData = Record<string, unknown>> {
  size: CardSize;
  data: TData;
  tone?: SurfaceTone;
  onNotify?: (message: string) => void;
}

export type WidgetViewComponent<TData = Record<string, unknown>> =
  ComponentType<WidgetViewProps<TData>>;

export interface WidgetEditorProps<TData = Record<string, unknown>> {
  data: TData;
  onChange: (nextData: TData) => void;
}

export type WidgetEditorComponent<TData = Record<string, unknown>> =
  ComponentType<WidgetEditorProps<TData>>;

export interface WidgetDefinition<TData = Record<string, unknown>> {
  manifest: WidgetManifest;
  validate?: (data: unknown) => data is TData;
  defaultData: TData;
  views: Partial<Record<CardSize, WidgetViewComponent<TData>>>;
  /** Each widget owns its own bespoke editor UI rendered on the 3D card back */
  Editor?: WidgetEditorComponent<TData>;
  /** Optional URL auto-detection hook so new widgets plug in with zero changes to core */
  matchUrl?: (url: URL) => boolean;
  /** Optional async parser turning a matched URL into ready-to-render widget data */
  fromUrl?: (url: URL) => Promise<{ size?: CardSize; data: TData } | null>;
}

export interface WidgetInstance {
  id: string;
  widget: string;
  size: CardSize;
  /** Optional 1-indexed desktop coordinates for intentional whitespace */
  position?: GridPosition;
  tone?: SurfaceTone;
  data: Record<string, unknown>;
}

export interface PageSection {
  id: string;
  /** Optional single-line section header; omit for a pure Bento canvas */
  title?: string;
  items: WidgetInstance[];
}

export interface ProfileData {
  name: string;
  avatar: string;
  bio: string[];
}

export type WeatherVisualTheme =
  | 'sunny'
  | 'cloudy'
  | 'fog'
  | 'rain'
  | 'thunderstorm'
  | 'sleet'
  | 'hail'
  | 'snow'
  | 'windy'
  | 'sandstorm';

export type SeasonVisualTheme = 'spring' | 'summer' | 'autumn' | 'winter';

export type ResolvedPageTheme =
  | 'default'
  | WeatherVisualTheme
  | SeasonVisualTheme;

export type PageTheme = ResolvedPageTheme | 'weather' | 'season';

export interface PageConfig {
  theme?: PageTheme;
  profile: ProfileData;
  sections: PageSection[];
}

export const SIZE_SPANS: Record<CardSize, { x: number; y: number }> = {
  '1x1': { x: 1, y: 1 },
  '2x1': { x: 2, y: 1 },
  '1x2': { x: 1, y: 2 },
  '2x2': { x: 2, y: 2 },
  '4x1': { x: 4, y: 1 },
};
