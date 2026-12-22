import { useEffect, useRef, useState, type RefObject } from 'react';
import { Film, Star } from 'lucide-react';
import { WidgetFrame, type WidgetViewProps } from '../../../sdk';
import { sanitizeHref } from '../../../sdk/utils/sanitizeHref';
import { useI18n } from '../../../i18n';
import {
  getShelfKindLabel,
  getShelfStatusLabel,
  type ShelfItem,
  type ShelfKind,
  type ShelfStatus,
  type ShelfWidgetData,
} from '../types';

const FALLBACK_GRADIENT: Record<ShelfKind, string> = {
  movie: 'from-[#1f2937] via-[#2b3444] to-[#111827]',
  tv: 'from-[#1e293b] via-[#334155] to-[#0f172a]',
  anime: 'from-[#312e81] via-[#4338ca]/90 to-[#1e1b4b]',
  book: 'from-[#44403c] via-[#57534e] to-[#292524]',
  music: 'from-[#3b0764]/90 via-[#581c87]/85 to-[#1e1b4b]',
};

const STATUS_DOT_COLOR: Record<ShelfStatus, string> = {
  doing: 'bg-emerald-400',
  done: 'bg-white/75',
  wish: 'bg-amber-300',
};

function useContainerWidth(ref: RefObject<HTMLDivElement | null>): number {
  const [width, setWidth] = useState(0);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    const update = (nextWidth?: number) => {
      const next = nextWidth ?? el.clientWidth;
      if (next > 0) {
        setWidth((prev) => (Math.abs(prev - next) < 1 ? prev : next));
      }
    };

    update();
    const observer = new ResizeObserver((entries) => {
      const w = entries[0]?.contentRect.width;
      update(w && w > 0 ? w : el.clientWidth);
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [ref]);

  return width;
}

function StarRow({
  rating,
  compact = false,
  className = '',
}: {
  rating?: number;
  compact?: boolean;
  className?: string;
}) {
  if (!rating || rating <= 0) return null;
  const clamped = Math.max(1, Math.min(5, Math.round(rating)));

  if (compact) {
    return (
      <span
        className={`inline-flex shrink-0 items-center gap-0.5 text-[10px] font-medium tabular-nums text-amber-300 ${className}`}
      >
        <Star className="h-2.5 w-2.5 fill-amber-300 text-amber-300" />
        {clamped}
      </span>
    );
  }

  return (
    <span
      className={`inline-flex items-center gap-0.5 ${className}`}
      aria-label={`${clamped} / 5`}
    >
      {[1, 2, 3, 4, 5].map((n) => (
        <Star
          key={n}
          className={`h-3 w-3 ${
            n <= clamped
              ? 'fill-amber-400 text-amber-400'
              : 'fill-transparent text-current opacity-25'
          }`}
        />
      ))}
    </span>
  );
}

function PosterTile({
  item,
  featured = false,
  compact = false,
  topLeftLabel,
  className = '',
}: {
  item: ShelfItem;
  featured?: boolean;
  compact?: boolean;
  topLeftLabel?: string;
  className?: string;
}) {
  const { locale } = useI18n();
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [item.cover]);

  const showImage = Boolean(item.cover && !imgFailed);
  const safeHref = sanitizeHref(item.url);
  const statusLabel = getShelfStatusLabel(item.kind, item.status, locale);
  const showBadge = featured
    ? Boolean(topLeftLabel)
    : item.status === 'doing' || item.status === 'wish';

  const inner = (
    <div
      className={`group/poster relative h-full min-h-0 w-full min-w-0 overflow-hidden ${
        featured ? '' : 'rounded-[12px] ring-1 ring-black/[0.08]'
      } bg-[#18181b] ${className}`}
    >
      {showImage ? (
        <img
          src={item.cover}
          alt={item.title}
          loading="lazy"
          onError={() => setImgFailed(true)}
          className="absolute inset-0 h-full w-full object-cover transition-transform duration-300 ease-out group-hover/poster:scale-[1.045]"
        />
      ) : (
        <div
          className={`absolute inset-0 flex h-full w-full flex-col justify-between bg-gradient-to-br p-2.5 text-white ${FALLBACK_GRADIENT[item.kind]}`}
        >
          <div className="flex items-center justify-between gap-1">
            {!featured && (
              <span className="inline-flex items-center rounded-full bg-white/14 px-1.5 py-0.5 text-[9px] font-medium tracking-wide text-white/90 backdrop-blur-sm">
                {getShelfKindLabel(item.kind, locale)}
              </span>
            )}
          </div>
          <div className="min-w-0 pb-6">
            <p
              className={`font-serif font-medium leading-snug tracking-[-0.01em] text-white/95 line-clamp-3 ${
                featured ? 'text-[17px]' : compact ? 'text-[11px]' : 'text-[12.5px]'
              }`}
            >
              {item.title}
            </p>
            {item.year && (
              <p className="mt-1 text-[10px] tabular-nums text-white/60">
                {item.year}
              </p>
            )}
          </div>
        </div>
      )}

      {/* Top-left frosted badge */}
      {showBadge && (
        <div className="pointer-events-none absolute top-2 left-2 z-10 flex max-w-[60%] items-center gap-1 rounded-full bg-black/45 px-2 py-0.5 text-[9.5px] font-medium text-white/95 backdrop-blur-md">
          {!featured && (
            <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${STATUS_DOT_COLOR[item.status]}`} />
          )}
          <span className="truncate leading-none">
            {featured ? topLeftLabel : statusLabel}
          </span>
        </div>
      )}

      {/* Bottom dark scrim with title, rating, and hover note */}
      <div
        className={`pointer-events-none absolute inset-x-0 bottom-0 z-10 bg-gradient-to-t from-black/85 via-black/45 to-transparent px-2.5 pb-2 pt-8 text-white ${
          featured ? 'px-3.5 pb-3 pt-12' : ''
        }`}
      >
        <div className="flex items-end justify-between gap-1.5">
          <p
            className={`min-w-0 truncate font-medium tracking-[-0.01em] text-white ${
              featured ? 'text-[14.5px]' : compact ? 'text-[10.5px]' : 'text-[11.5px]'
            }`}
          >
            {item.title}
          </p>
          <StarRow rating={item.rating} compact />
        </div>
        {item.note && (
          <p
            className={`mt-0.5 overflow-hidden text-[10px] leading-snug text-white/80 transition-all duration-200 line-clamp-1 ${
              featured
                ? 'max-h-6 opacity-90'
                : 'max-h-0 opacity-0 group-hover/poster:max-h-6 group-hover/poster:opacity-100'
            }`}
          >
            {item.note}
          </p>
        )}
      </div>
    </div>
  );

  if (safeHref) {
    return (
      <a
        href={safeHref}
        target="_blank"
        rel="noopener noreferrer"
        onClick={(e) => e.stopPropagation()}
        className="block h-full min-h-0 w-full min-w-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-black/20"
        title={item.title}
      >
        {inner}
      </a>
    );
  }

  return <div className="h-full min-h-0 w-full min-w-0">{inner}</div>;
}

function EmptyShelfState({ isDark }: { isDark: boolean }) {
  const { locale } = useI18n();
  return (
    <div
      className={`flex h-full w-full flex-col items-center justify-center gap-2 rounded-[14px] border border-dashed px-4 text-center ${
        isDark
          ? 'border-white/15 bg-white/[0.03] text-white/55'
          : 'border-black/12 bg-black/[0.02] text-[#737373]'
      }`}
    >
      <Film className="h-5 w-5 opacity-60" strokeWidth={1.6} />
      <p className="text-[12px] font-medium">
        {locale === 'zh' ? '添加你的第一部书影音' : 'Add your first title'}
      </p>
    </div>
  );
}

export function View1x1({ data, tone }: WidgetViewProps<ShelfWidgetData>) {
  const items = data.items ?? [];
  const [index, setIndex] = useState(0);
  const [isHovered, setIsHovered] = useState(false);
  const isDark = tone === 'dark';

  const intervalSec = data.carouselInterval ?? 4;
  const autoPlay = data.carouselAutoPlay !== false && intervalSec > 0;

  useEffect(() => {
    if (items.length <= 1 || !autoPlay || isHovered) return;
    const timer = window.setInterval(() => {
      setIndex((prev) => (prev + 1) % items.length);
    }, Math.max(2, intervalSec) * 1000);
    return () => window.clearInterval(timer);
  }, [items.length, autoPlay, isHovered, intervalSec]);

  if (items.length === 0) {
    return (
      <WidgetFrame tone={tone} padding="compact">
        <EmptyShelfState isDark={isDark} />
      </WidgetFrame>
    );
  }

  const safeIdx = Math.min(index, items.length - 1);
  const current = items[safeIdx];
  const topLeftLabel =
    data.showHeader !== false && data.title?.trim() ? data.title.trim() : undefined;

  return (
    <WidgetFrame tone={tone} padding="none" className="relative">
      <div
        className="relative h-full w-full"
        onMouseEnter={() => setIsHovered(true)}
        onMouseLeave={() => setIsHovered(false)}
      >
        <PosterTile item={current} featured topLeftLabel={topLeftLabel} />
      </div>
    </WidgetFrame>
  );
}

export function View2x1({ data, tone }: WidgetViewProps<ShelfWidgetData>) {
  const { locale } = useI18n();
  const items = data.items ?? [];
  const isDark = tone === 'dark';
  const showHeader = data.showHeader !== false && Boolean(data.title);

  if (items.length === 0) {
    return (
      <WidgetFrame tone={tone} padding="compact">
        <EmptyShelfState isDark={isDark} />
      </WidgetFrame>
    );
  }

  // Single-item editorial card
  if (items.length === 1) {
    const item = items[0];
    const safeHref = sanitizeHref(item.url);
    const content = (
      <div className="flex h-full min-h-0 w-full items-stretch gap-3.5">
        <div className="aspect-[2/3] h-full min-h-0 shrink-0 overflow-hidden rounded-[12px]">
          <PosterTile item={item} compact />
        </div>
        <div className="flex min-w-0 flex-1 flex-col justify-between py-0.5">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <span
                className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-medium ${
                  isDark ? 'bg-white/12 text-white/85' : 'bg-black/[0.06] text-[#525252]'
                }`}
              >
                {getShelfKindLabel(item.kind, locale)} · {getShelfStatusLabel(item.kind, item.status, locale)}
              </span>
              {item.year && (
                <span
                  className={`text-[10.5px] tabular-nums ${
                    isDark ? 'text-white/45' : 'text-[#8A8A8A]'
                  }`}
                >
                  {item.year}
                </span>
              )}
            </div>
            <h3
              className={`mt-2 truncate text-[15px] font-semibold tracking-[-0.015em] ${
                isDark ? 'text-white' : 'text-[#111111]'
              }`}
            >
              {item.title}
            </h3>
            {item.subtitle && (
              <p
                className={`mt-0.5 truncate text-[11.5px] ${
                  isDark ? 'text-white/55' : 'text-[#737373]'
                }`}
              >
                {item.subtitle}
              </p>
            )}
            {item.note && (
              <p
                className={`mt-1.5 text-[12px] leading-relaxed line-clamp-2 ${
                  isDark ? 'text-white/75' : 'text-[#525252]'
                }`}
              >
                “{item.note}”
              </p>
            )}
          </div>
          <StarRow rating={item.rating} />
        </div>
      </div>
    );

    return (
      <WidgetFrame tone={tone} padding="compact" href={safeHref}>
        {content}
      </WidgetFrame>
    );
  }

  // With header -> 4 posters; without header -> 3 posters for natural proportions
  const maxItems = showHeader ? 4 : 3;
  const visible = items.slice(0, maxItems);

  return (
    <WidgetFrame tone={tone} padding="compact">
      <div className="flex h-full min-h-0 w-full flex-col gap-2">
        {showHeader && (
          <div className="flex shrink-0 items-center justify-between gap-2 px-0.5">
            <span
              className={`truncate text-[12px] font-semibold tracking-[-0.01em] ${
                isDark ? 'text-white/90' : 'text-[#111111]'
              }`}
            >
              {data.title}
            </span>
            <span
              className={`shrink-0 text-[11px] tabular-nums ${
                isDark ? 'text-white/45' : 'text-[#8A8A8A]'
              }`}
            >
              {locale === 'zh' ? `${items.length} 部` : items.length}
            </span>
          </div>
        )}
        <div
          className="grid min-h-0 flex-1 grid-rows-1 gap-2"
          style={{ gridTemplateColumns: `repeat(${visible.length}, minmax(0, 1fr))` }}
        >
          {visible.map((item) => (
            <PosterTile key={item.id} item={item} compact />
          ))}
        </div>
      </div>
    </WidgetFrame>
  );
}

export function View1x2({ data, tone }: WidgetViewProps<ShelfWidgetData>) {
  const items = data.items ?? [];
  const isDark = tone === 'dark';
  const showHeader = data.showHeader !== false && Boolean(data.title);

  if (items.length === 0) {
    return (
      <WidgetFrame tone={tone} padding="compact">
        <EmptyShelfState isDark={isDark} />
      </WidgetFrame>
    );
  }

  const visible = items.slice(0, 2);
  const gridClass =
    visible.length <= 1 ? 'grid-cols-1 grid-rows-1' : 'grid-cols-1 grid-rows-2';

  return (
    <WidgetFrame tone={tone} padding="compact">
      <div className="flex h-full min-h-0 w-full flex-col gap-2.5">
        {showHeader && (
          <div className="flex shrink-0 items-center justify-between gap-2 px-0.5">
            <span
              className={`truncate text-[12.5px] font-semibold tracking-[-0.01em] ${
                isDark ? 'text-white/90' : 'text-[#111111]'
              }`}
            >
              {data.title}
            </span>
            <span
              className={`shrink-0 text-[11px] tabular-nums ${
                isDark ? 'text-white/45' : 'text-[#8A8A8A]'
              }`}
            >
              {items.length}
            </span>
          </div>
        )}
        <div className={`grid min-h-0 flex-1 gap-2 ${gridClass}`}>
          {visible.map((item) => (
            <PosterTile key={item.id} item={item} />
          ))}
        </div>
      </div>
    </WidgetFrame>
  );
}

export function View2x2({ data, tone }: WidgetViewProps<ShelfWidgetData>) {
  const { locale } = useI18n();
  const items = data.items ?? [];
  const isDark = tone === 'dark';
  const [filterKind, setFilterKind] = useState<'all' | ShelfKind>('all');

  const presentKinds = Array.from(new Set(items.map((it) => it.kind)));
  const showTitle = data.showHeader !== false && Boolean(data.title);
  const showFilter = data.showFilter !== false && presentKinds.length >= 2;
  const activeFilter =
    showFilter && filterKind !== 'all' && presentKinds.includes(filterKind)
      ? filterKind
      : 'all';

  const filtered =
    activeFilter === 'all'
      ? items
      : items.filter((it) => it.kind === activeFilter);
  const visible = filtered.slice(0, 6);
  const gridClass =
    visible.length <= 1
      ? 'grid-cols-1 grid-rows-1'
      : visible.length <= 4
        ? 'grid-cols-2 grid-rows-2'
        : 'grid-cols-3 grid-rows-2';

  const showTopBar = showTitle || showFilter;

  if (items.length === 0) {
    return (
      <WidgetFrame tone={tone} padding="default">
        <EmptyShelfState isDark={isDark} />
      </WidgetFrame>
    );
  }

  return (
    <WidgetFrame tone={tone} padding="compact">
      <div className="flex h-full min-h-0 w-full flex-col gap-2.5">
        {showTopBar && (
          <div
            className={`flex shrink-0 items-center gap-2 px-0.5 ${
              showTitle && showFilter
                ? 'justify-between'
                : showTitle
                  ? 'justify-between'
                  : 'justify-start'
            }`}
          >
            {showTitle && (
              <div className="flex min-w-0 items-baseline gap-1.5">
                <h3
                  className={`truncate text-[13px] font-semibold tracking-[-0.015em] ${
                    isDark ? 'text-white' : 'text-[#111111]'
                  }`}
                >
                  {data.title}
                </h3>
                <span
                  className={`shrink-0 text-[11px] tabular-nums ${
                    isDark ? 'text-white/45' : 'text-[#8A8A8A]'
                  }`}
                >
                  {filtered.length}
                </span>
              </div>
            )}

            {showFilter && (
              <div
                className="no-scrollbar flex shrink-0 items-center gap-1 overflow-x-auto"
                onClick={(e) => e.stopPropagation()}
              >
                <button
                  type="button"
                  onClick={() => setFilterKind('all')}
                  className={`cursor-pointer whitespace-nowrap rounded-full px-2 py-0.5 text-[10px] font-medium transition-colors ${
                    activeFilter === 'all'
                      ? isDark
                        ? 'bg-white text-[#111111]'
                        : 'bg-[#111111] text-white'
                      : isDark
                        ? 'bg-white/10 text-white/65 hover:bg-white/15'
                        : 'bg-black/[0.05] text-[#666666] hover:bg-black/[0.09]'
                  }`}
                >
                  {locale === 'zh' ? '全部' : 'All'}
                </button>
                {presentKinds.slice(0, 4).map((k) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => setFilterKind(k)}
                    className={`cursor-pointer whitespace-nowrap rounded-full px-2 py-0.5 text-[10px] font-medium transition-colors ${
                      activeFilter === k
                        ? isDark
                          ? 'bg-white text-[#111111]'
                          : 'bg-[#111111] text-white'
                        : isDark
                          ? 'bg-white/10 text-white/65 hover:bg-white/15'
                          : 'bg-black/[0.05] text-[#666666] hover:bg-black/[0.09]'
                    }`}
                  >
                    {getShelfKindLabel(k, locale)}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        <div className={`grid min-h-0 flex-1 gap-2 ${gridClass}`}>
          {visible.map((item) => (
            <PosterTile
              key={item.id}
              item={item}
              compact={visible.length > 4}
            />
          ))}
        </div>
      </div>
    </WidgetFrame>
  );
}

export function View4x1({ data, tone }: WidgetViewProps<ShelfWidgetData>) {
  const { locale } = useI18n();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const width = useContainerWidth(containerRef);
  const items = data.items ?? [];
  const isDark = tone === 'dark';
  const showHeader = data.showHeader !== false && Boolean(data.title);

  if (items.length === 0) {
    return (
      <WidgetFrame tone={tone} padding="compact">
        <EmptyShelfState isDark={isDark} />
      </WidgetFrame>
    );
  }

  const isCompactWidth = width > 0 && width < 500;
  const visible = items.slice(0, 6);

  return (
    <WidgetFrame tone={tone} padding="compact">
      <div ref={containerRef} className="flex h-full min-h-0 w-full flex-col gap-2">
        {showHeader && (
          <div className="flex shrink-0 items-center justify-between gap-2 px-0.5">
            <h3
              className={`truncate text-[12.5px] font-semibold tracking-[-0.01em] ${
                isDark ? 'text-white/95' : 'text-[#111111]'
              }`}
            >
              {data.title}
            </h3>
            <span
              className={`shrink-0 text-[11px] tabular-nums ${
                isDark ? 'text-white/45' : 'text-[#8A8A8A]'
              }`}
            >
              {locale === 'zh' ? `${items.length} 部记录` : `${items.length} items`}
            </span>
          </div>
        )}
        <div
          className={`grid min-h-0 flex-1 ${
            isCompactWidth ? 'grid-cols-3 grid-rows-2 gap-2' : 'grid-cols-6 grid-rows-1 gap-3.5'
          }`}
        >
          {visible.map((item) => (
            <PosterTile key={item.id} item={item} compact />
          ))}
        </div>
      </div>
    </WidgetFrame>
  );
}
