import type { Locale } from '../../i18n';

export type ShelfKind = 'movie' | 'tv' | 'anime' | 'book' | 'music';

export type ShelfStatus = 'doing' | 'done' | 'wish';

export type ShelfSource = 'douban' | 'bangumi' | 'tmdb' | 'manual';

export interface ShelfItem {
  id: string;
  title: string;
  kind: ShelfKind;
  cover: string;
  status: ShelfStatus;
  rating?: number;
  year?: string;
  subtitle?: string;
  note?: string;
  url?: string;
  source?: ShelfSource;
}

export interface ShelfWidgetData {
  title?: string;
  showHeader?: boolean;
  showFilter?: boolean;
  carouselAutoPlay?: boolean;
  carouselInterval?: number;
  items: ShelfItem[];
}

export interface ShelfSearchResult {
  id: string;
  title: string;
  kind: ShelfKind;
  cover: string;
  year?: string;
  subtitle?: string;
  url: string;
  source: Exclude<ShelfSource, 'manual'>;
}

export const SHELF_KIND_LABEL: Record<ShelfKind, string> = {
  movie: '电影',
  tv: '剧集',
  anime: '番剧',
  book: '书籍',
  music: '音乐',
};

const SHELF_KIND_LABEL_EN: Record<ShelfKind, string> = {
  movie: 'Movie',
  tv: 'TV',
  anime: 'Anime',
  book: 'Book',
  music: 'Music',
};

export function getShelfKindLabel(kind: ShelfKind, locale: Locale = 'zh'): string {
  return locale === 'zh' ? SHELF_KIND_LABEL[kind] : SHELF_KIND_LABEL_EN[kind];
}

export const SHELF_SOURCE_LABEL: Record<ShelfSource, string> = {
  douban: '豆瓣',
  bangumi: 'Bangumi',
  tmdb: 'TMDB',
  manual: '手动',
};

const SHELF_SOURCE_LABEL_EN: Record<ShelfSource, string> = {
  douban: 'Douban',
  bangumi: 'Bangumi',
  tmdb: 'TMDB',
  manual: 'Manual',
};

export function getShelfSourceLabel(source: ShelfSource, locale: Locale = 'zh'): string {
  return locale === 'zh' ? SHELF_SOURCE_LABEL[source] : SHELF_SOURCE_LABEL_EN[source];
}

export function getShelfStatusLabel(
  kind: ShelfKind,
  status: ShelfStatus,
  locale: Locale = 'zh',
): string {
  if (locale !== 'zh') {
    if (kind === 'book') {
      if (status === 'doing') return 'Reading';
      if (status === 'done') return 'Read';
      return 'Want';
    }
    if (kind === 'music') {
      if (status === 'doing') return 'Listening';
      if (status === 'done') return 'Listened';
      return 'Want';
    }
    if (status === 'doing') return 'Watching';
    if (status === 'done') return 'Watched';
    return 'Want';
  }
  if (kind === 'book') {
    if (status === 'doing') return '在读';
    if (status === 'done') return '读过';
    return '想读';
  }
  if (kind === 'music') {
    if (status === 'doing') return '在听';
    if (status === 'done') return '听过';
    return '想听';
  }
  if (status === 'doing') return '在看';
  if (status === 'done') return '看过';
  return '想看';
}
