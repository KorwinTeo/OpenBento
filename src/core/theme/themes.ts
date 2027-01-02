import type { PageTheme, SeasonVisualTheme } from '../../sdk/types.ts';

export type PageThemeCategory = 'base' | 'auto' | 'weather' | 'season';

export interface PageThemeMeta {
  id: PageTheme;
  category: PageThemeCategory;
  canvas: string;
  accent: string;
  swatchBg: string;
  swatchBorder: string;
}

export const PAGE_THEMES: readonly PageThemeMeta[] = [
  {
    id: 'default',
    category: 'base',
    canvas: '#ffffff',
    accent: '#111111',
    swatchBg: 'linear-gradient(135deg, #ffffff 0%, #f4f4f5 100%)',
    swatchBorder: 'rgba(0, 0, 0, 0.12)',
  },
  {
    id: 'weather',
    category: 'auto',
    canvas: '#f3f7fc',
    accent: '#2563eb',
    swatchBg: 'linear-gradient(135deg, #fef3c7 0%, #dbeafe 55%, #bfdbfe 100%)',
    swatchBorder: 'rgba(37, 99, 235, 0.36)',
  },
  {
    id: 'season',
    category: 'auto',
    canvas: '#f8faf7',
    accent: '#0d9488',
    swatchBg: 'linear-gradient(135deg, #fce7f3 0%, #d1fae5 36%, #fef3c7 70%, #dbeafe 100%)',
    swatchBorder: 'rgba(13, 148, 136, 0.34)',
  },
  // Weather themes (10 total)
  {
    id: 'sunny',
    category: 'weather',
    canvas: '#fffaf0',
    accent: '#f59e0b',
    swatchBg: 'linear-gradient(135deg, #fde68a 0%, #fef3c7 55%, #fffbeb 100%)',
    swatchBorder: 'rgba(245, 158, 11, 0.45)',
  },
  {
    id: 'cloudy',
    category: 'weather',
    canvas: '#eaeff6',
    accent: '#64748b',
    swatchBg: 'linear-gradient(135deg, #cbd5e1 0%, #e2e8f0 58%, #f8fafc 100%)',
    swatchBorder: 'rgba(100, 116, 139, 0.38)',
  },
  {
    id: 'fog',
    category: 'weather',
    canvas: '#edf1f5',
    accent: '#94a3b8',
    swatchBg: 'linear-gradient(135deg, #cfd8e3 0%, #e5ebf1 60%, #f4f7f9 100%)',
    swatchBorder: 'rgba(148, 163, 184, 0.44)',
  },
  {
    id: 'rain',
    category: 'weather',
    canvas: '#f3f6fa',
    accent: '#3b82f6',
    swatchBg: 'linear-gradient(135deg, #cbd5e1 0%, #e2e8f0 55%, #f8fafc 100%)',
    swatchBorder: 'rgba(100, 116, 139, 0.38)',
  },
  {
    id: 'thunderstorm',
    category: 'weather',
    canvas: '#dde4ef',
    accent: '#4f46e5',
    swatchBg: 'linear-gradient(135deg, #1e293b 0%, #334155 58%, #6366f1 100%)',
    swatchBorder: 'rgba(79, 70, 229, 0.48)',
  },
  {
    id: 'sleet',
    category: 'weather',
    canvas: '#eef3f9',
    accent: '#38bdf8',
    swatchBg: 'linear-gradient(135deg, #bae6fd 0%, #e0f2fe 56%, #f8fafc 100%)',
    swatchBorder: 'rgba(56, 189, 248, 0.42)',
  },
  {
    id: 'hail',
    category: 'weather',
    canvas: '#e6ecf4',
    accent: '#0284c7',
    swatchBg: 'linear-gradient(135deg, #cbd5e1 0%, #bae6fd 58%, #f8fafc 100%)',
    swatchBorder: 'rgba(2, 132, 199, 0.4)',
  },
  {
    id: 'snow',
    category: 'weather',
    canvas: '#f5f9ff',
    accent: '#60a5fa',
    swatchBg: 'linear-gradient(135deg, #dbeafe 0%, #f5f9ff 60%, #ffffff 100%)',
    swatchBorder: 'rgba(96, 165, 250, 0.4)',
  },
  {
    id: 'windy',
    category: 'weather',
    canvas: '#eef7f7',
    accent: '#14b8a6',
    swatchBg: 'linear-gradient(135deg, #99f6e4 0%, #ccfbf1 58%, #f0fdfa 100%)',
    swatchBorder: 'rgba(20, 184, 166, 0.42)',
  },
  {
    id: 'sandstorm',
    category: 'weather',
    canvas: '#f5efe6',
    accent: '#b45309',
    swatchBg: 'linear-gradient(135deg, #fde68a 0%, #d6c2a3 58%, #f5efe6 100%)',
    swatchBorder: 'rgba(180, 83, 9, 0.38)',
  },
  // Season themes (4 total)
  {
    id: 'spring',
    category: 'season',
    canvas: '#f5faf3',
    accent: '#5ea368',
    swatchBg: 'linear-gradient(135deg, #dcf2da 0%, #eef8eb 56%, #f5faf3 100%)',
    swatchBorder: 'rgba(94, 163, 104, 0.36)',
  },
  {
    id: 'summer',
    category: 'season',
    canvas: '#faf4e8',
    accent: '#0ea5a4',
    swatchBg: 'linear-gradient(135deg, #bae6fd 0%, #99f6e4 38%, #fef3c7 72%, #faf4e8 100%)',
    swatchBorder: 'rgba(14, 165, 164, 0.36)',
  },
  {
    id: 'autumn',
    category: 'season',
    canvas: '#111a2e',
    accent: '#f5c451',
    swatchBg: 'linear-gradient(135deg, #0f172a 0%, #1e293b 58%, #334155 100%)',
    swatchBorder: 'rgba(245, 196, 81, 0.45)',
  },
  {
    id: 'winter',
    category: 'season',
    canvas: '#edf2f8',
    accent: '#476b8f',
    swatchBg: 'linear-gradient(135deg, #c9d9eb 0%, #e1eaf4 58%, #f2f6fb 100%)',
    swatchBorder: 'rgba(71, 107, 143, 0.4)',
  },
] as const;

const THEME_ID_SET = new Set<string>(PAGE_THEMES.map((t) => t.id));

export const PRIMARY_THEMES: readonly PageThemeMeta[] = PAGE_THEMES.filter(
  (t) => t.category === 'base' || t.category === 'auto',
);

export const WEATHER_THEMES: readonly PageThemeMeta[] = PAGE_THEMES.filter(
  (t) => t.category === 'weather',
);

export const SEASON_THEMES: readonly PageThemeMeta[] = PAGE_THEMES.filter(
  (t) => t.category === 'season',
);

export function getCurrentSeasonTheme(date: Date = new Date()): SeasonVisualTheme {
  const month = date.getMonth() + 1; // 1..12
  if (month >= 3 && month <= 5) return 'spring';
  if (month >= 6 && month <= 8) return 'summer';
  if (month >= 9 && month <= 11) return 'autumn';
  return 'winter';
}

export function isPageTheme(value: unknown): value is PageTheme {
  return typeof value === 'string' && THEME_ID_SET.has(value);
}

export function resolvePageTheme(value: unknown): PageTheme {
  return isPageTheme(value) ? value : 'default';
}

export function hashCardVariant(id: string, variants: number): number {
  if (variants <= 1) return 0;
  let hash = 2166136261;
  for (let i = 0; i < id.length; i++) {
    hash ^= id.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0) % variants;
}
