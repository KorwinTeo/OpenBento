import {
  lazy,
  Suspense,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import { motion } from 'framer-motion';
import { X } from 'lucide-react';
import {
  SIZE_SPANS,
  type CardSize,
  type GridPosition,
  type PageSection,
  type ResolvedPageTheme,
  type WidgetInstance,
} from '../sdk';
import { getWidget } from '../registry/widgetRegistry';
import { useI18n } from '../i18n';
import { useGridMetrics } from './useGridMetrics';
import { WidgetRenderer } from './WidgetRenderer';
import { CardThemeOverlay, getHailPrimaryImpact } from './theme/CardThemeOverlay';
import { hashCardVariant } from './theme/themes';

const SpringPeachTreeCanvas = lazy(() =>
  import('./theme/SpringPeachTreeCanvas').then((m) => ({
    default: m.SpringPeachTreeCanvas,
  })),
);

const SummerLotusPondCanvas = lazy(() =>
  import('./theme/SummerLotusPondCanvas').then((m) => ({
    default: m.SummerLotusPondCanvas,
  })),
);

const AutumnFoliageCanvas = lazy(() =>
  import('./theme/AutumnFoliageCanvas').then((m) => ({
    default: m.AutumnFoliageCanvas,
  })),
);

const WinterFrostCanvas = lazy(() =>
  import('./theme/WinterFrostCanvas').then((m) => ({
    default: m.WinterFrostCanvas,
  })),
);
import { CardEditOverlay } from './editor/CardEditOverlay';
import { FlippableCard } from './editor/FlippableCard';
import {
  getSectionRowCount,
  placeItemWithCollision,
} from './editor/gridLayout';

const TITLE_ROW_HEIGHT = 56;
const MOBILE_TITLE_ROW_HEIGHT = 44;

const SPRING_LAYOUT = {
  type: 'spring' as const,
  stiffness: 400,
  damping: 34,
  mass: 0.85,
};

function computeRowHeights(
  items: WidgetInstance[],
  totalRows: number,
  defaultHeight: number,
  titleRowHeight = TITLE_ROW_HEIGHT,
): number[] {
  const titleRows = new Set<number>();
  for (const item of items) {
    if (item.widget === 'title' && item.position) {
      titleRows.add(item.position.y);
    }
  }
  return Array.from({ length: totalRows }, (_, i) =>
    titleRows.has(i + 1) ? titleRowHeight : defaultHeight,
  );
}

function getEffectiveRowSpan(item: WidgetInstance, cols: number): number {
  if (cols === 2 && item.size === '4x1' && item.widget !== 'title') {
    return 2;
  }
  return SIZE_SPANS[item.size].y;
}

/**
 * Pack items cleanly into a 2-column mobile grid following desktop reading order.
 * Prevents desktop `y=1` title rows from colliding with or squashing mobile cards.
 */
function layoutForMobile(items: WidgetInstance[]): WidgetInstance[] {
  const sorted = [...items].sort((a, b) => {
    const ay = a.position?.y ?? 999;
    const by = b.position?.y ?? 999;
    if (ay !== by) return ay - by;
    const ax = a.position?.x ?? 999;
    const bx = b.position?.x ?? 999;
    return ax - bx;
  });

  const occupied = new Set<string>();
  const key = (x: number, y: number) => `${x}:${y}`;

  return sorted.map((item) => {
    const span = SIZE_SPANS[item.size];
    const w = Math.min(span.x, 2);
    const h = getEffectiveRowSpan(item, 2);

    let placedX = 1;
    let placedY = 1;
    outer: for (let y = 1; ; y++) {
      for (let x = 1; x <= 2 - w + 1; x++) {
        let free = true;
        for (let dy = 0; dy < h && free; dy++) {
          for (let dx = 0; dx < w && free; dx++) {
            if (occupied.has(key(x + dx, y + dy))) free = false;
          }
        }
        if (free) {
          placedX = x;
          placedY = y;
          break outer;
        }
      }
    }

    for (let dy = 0; dy < h; dy++) {
      for (let dx = 0; dx < w; dx++) {
        occupied.add(key(placedX + dx, placedY + dy));
      }
    }

    return {
      ...item,
      position: { x: placedX, y: placedY },
    };
  });
}

function yOffsetToGridRow(
  offsetY: number,
  rowHeights: number[],
  gap: number,
  defaultHeight: number,
): number {
  if (offsetY <= 0) return 1;
  let acc = 0;
  for (let i = 0; i < rowHeights.length; i++) {
    const h = rowHeights[i];
    if (offsetY < acc + h + gap / 2) return i + 1;
    acc += h + gap;
  }
  const extra = Math.floor((offsetY - acc) / (defaultHeight + gap));
  return rowHeights.length + 1 + Math.max(0, extra);
}

function getItemStyle(item: WidgetInstance, cols: number): CSSProperties {
  const span = SIZE_SPANS[item.size];
  const colSpan = Math.min(span.x, cols);
  const rowSpan = getEffectiveRowSpan(item, cols);

  if (item.position) {
    const startX = Math.max(1, Math.min(item.position.x, cols - colSpan + 1));
    const startY = Math.max(1, item.position.y);
    return {
      gridColumn: `${startX} / span ${colSpan}`,
      gridRow: `${startY} / span ${rowSpan}`,
    };
  }

  return {
    gridColumn: `span ${colSpan} / span ${colSpan}`,
    gridRow: `span ${rowSpan} / span ${rowSpan}`,
  };
}

interface DragSession {
  itemId: string;
  size: CardSize;
  startClientX: number;
  startClientY: number;
  startScrollY: number;
  initialGridHeight: number;
  lastClientX: number;
  lastClientY: number;
  dx: number;
  dy: number;
  tilt: number;
  originRect: { left: number; top: number; width: number; height: number };
  active: boolean;
  targetPos: GridPosition;
}

interface ActiveDragSnapshot {
  itemId: string;
  size: CardSize;
  originRect: { left: number; top: number; width: number; height: number };
  initialGridHeight: number;
  targetPos: GridPosition;
}

function formatFloatingTransform(s: Pick<DragSession, 'originRect' | 'dx' | 'dy' | 'tilt'>): string {
  return `translate3d(${s.originRect.left + s.dx}px, ${s.originRect.top + s.dy}px, 0) scale(1.03) rotate(${s.tilt.toFixed(2)}deg)`;
}

interface SectionBlockProps {
  section: PageSection;
  sectionIndex: number;
  theme: ResolvedPageTheme;
  forceMobile: boolean;
  editMode: boolean;
  flippedId: string | null;
  highlightedId: string | null;
  onFlipItem: (id: string | null) => void;
  onNotify: (message: string) => void;
  onMoveItem?: (sectionId: string, itemId: string, position: GridPosition) => void;
  onResizeItem?: (sectionId: string, itemId: string, size: CardSize) => void;
  onUpdateItemData?: (sectionId: string, itemId: string, data: Record<string, unknown>) => void;
  onDeleteItem?: (sectionId: string, itemId: string) => void;
  onUpdateSectionTitle?: (sectionId: string, title: string) => void;
  onRemoveSectionTitle?: (sectionId: string) => void;
}

function SectionBlock({
  section,
  sectionIndex,
  theme,
  forceMobile,
  editMode,
  flippedId,
  highlightedId,
  onFlipItem,
  onNotify,
  onMoveItem,
  onResizeItem,
  onUpdateItemData,
  onDeleteItem,
  onUpdateSectionTitle,
  onRemoveSectionTitle,
}: SectionBlockProps) {
  const { locale, t } = useI18n();
  const gridRef = useRef<HTMLDivElement | null>(null);
  const { cols, gap, cellSize } = useGridMetrics(gridRef, forceMobile);
  const canDrag = editMode && cols === 4;

  const [isPointerTracking, setIsPointerTracking] = useState(false);
  const [activeDrag, setActiveDrag] = useState<ActiveDragSnapshot | null>(null);
  const dragSessionRef = useRef<DragSession | null>(null);
  const floatingRef = useRef<HTMLDivElement | null>(null);

  const isDragging = activeDrag !== null;
  const activeItemId = activeDrag?.itemId ?? null;
  const activeTargetX = activeDrag?.targetPos.x ?? 0;
  const activeTargetY = activeDrag?.targetPos.y ?? 0;

  const displayItems = useMemo(() => {
    if (cols === 2) return layoutForMobile(section.items);
    if (!activeItemId) return section.items;
    return placeItemWithCollision(section.items, activeItemId, {
      x: activeTargetX,
      y: activeTargetY,
    });
  }, [cols, section.items, activeItemId, activeTargetX, activeTargetY]);

  const springLayoutKey = useMemo(
    () =>
      `${cols}|${section.items
        .map((it) => `${it.id}:${it.size}:${it.position?.x ?? 0},${it.position?.y ?? 0}`)
        .join('|')}`,
    [cols, section.items],
  );

  const totalRows = useMemo(() => {
    const base = getSectionRowCount(displayItems);
    const effectiveMax =
      cols === 2
        ? Math.max(
            base,
            ...displayItems.map(
              (it) => (it.position?.y ?? 1) + getEffectiveRowSpan(it, cols) - 1,
            ),
          )
        : base;
    if (activeDrag) {
      return Math.max(
        effectiveMax,
        activeDrag.targetPos.y + SIZE_SPANS[activeDrag.size].y - 1,
      );
    }
    return effectiveMax;
  }, [displayItems, cols, activeDrag]);

  const rowHeights = useMemo(
    () =>
      computeRowHeights(
        displayItems,
        totalRows,
        cellSize,
        cols === 2 ? MOBILE_TITLE_ROW_HEIGHT : TITLE_ROW_HEIGHT,
      ),
    [displayItems, totalRows, cellSize, cols],
  );
  const rowHeightsRef = useRef<number[]>(rowHeights);
  rowHeightsRef.current = rowHeights;

  useEffect(() => {
    if (!isPointerTracking) return;

    const TOP_EDGE_ZONE = 56;
    const BOTTOM_EDGE_ZONE = 80;
    const MAX_PX_PER_SEC = 420;
    let rafId = 0;
    let lastFrameTime = performance.now();
    let scrollCarry = 0;

    const applyFloatingTransform = (s: DragSession) => {
      const el = floatingRef.current;
      if (el) {
        el.style.transform = formatFloatingTransform(s);
      }
    };

    const updateDrag = (clientX: number, clientY: number) => {
      const s = dragSessionRef.current;
      if (!s) return;

      const dx = clientX - s.startClientX;
      const dy = clientY - s.startClientY + (window.scrollY - s.startScrollY);
      const wasActive = s.active;
      if (!wasActive && Math.hypot(dx, dy) <= 4) return;

      const vx = clientX - s.lastClientX;
      s.lastClientX = clientX;
      s.lastClientY = clientY;
      s.dx = dx;
      s.dy = dy;
      s.tilt = Math.max(-3, Math.min(3, s.tilt * 0.65 + vx * 0.22 * 0.35));
      s.active = true;

      const step = cellSize + gap;
      const span = SIZE_SPANS[s.size];
      const rawX = Math.round((s.originRect.left + dx) / step) + 1;
      const rawY = yOffsetToGridRow(
        s.originRect.top + dy + Math.min(s.originRect.height, cellSize) * 0.4,
        rowHeightsRef.current,
        gap,
        cellSize,
      );
      const nextX = Math.max(1, Math.min(rawX, cols - span.x + 1));
      const nextY = Math.max(1, rawY);
      const cellChanged =
        !wasActive || s.targetPos.x !== nextX || s.targetPos.y !== nextY;

      s.targetPos = { x: nextX, y: nextY };
      applyFloatingTransform(s);

      if (cellChanged) {
        setActiveDrag({
          itemId: s.itemId,
          size: s.size,
          originRect: s.originRect,
          initialGridHeight: s.initialGridHeight,
          targetPos: { x: nextX, y: nextY },
        });
      }
    };

    const tickAutoScroll = (now: number) => {
      const dt = Math.min(0.05, Math.max(0, (now - lastFrameTime) / 1000));
      lastFrameTime = now;
      const s = dragSessionRef.current;
      if (s?.active) {
        const y = s.lastClientY;
        const vh = window.innerHeight;
        let speedPxPerSec = 0;

        if (y < TOP_EDGE_ZONE) {
          const ratio = Math.min(1, (TOP_EDGE_ZONE - y) / TOP_EDGE_ZONE);
          speedPxPerSec = -(ratio * ratio * MAX_PX_PER_SEC);
        } else if (y > vh - BOTTOM_EDGE_ZONE) {
          const ratio = Math.min(1, (y - (vh - BOTTOM_EDGE_ZONE)) / BOTTOM_EDGE_ZONE);
          speedPxPerSec = ratio * ratio * MAX_PX_PER_SEC;
        } else {
          scrollCarry = 0;
        }

        let scrolled = false;
        if (speedPxPerSec !== 0) {
          scrollCarry += speedPxPerSec * dt;
          const step = scrollCarry < 0 ? Math.ceil(scrollCarry) : Math.floor(scrollCarry);
          if (step !== 0) {
            scrollCarry -= step;
            const prevY = window.scrollY;
            try {
              window.scrollBy({
                top: step,
                behavior: 'instant' as ScrollBehavior,
              });
            } catch {
              window.scrollBy(0, step);
            }
            if (window.scrollY !== prevY) {
              scrolled = true;
              updateDrag(s.lastClientX, s.lastClientY);
            }
          }
        }

        if (!scrolled && Math.abs(s.tilt) > 0.02) {
          s.tilt *= Math.pow(0.001, dt);
          if (Math.abs(s.tilt) <= 0.02) s.tilt = 0;
          applyFloatingTransform(s);
        }
      }
      rafId = window.requestAnimationFrame(tickAutoScroll);
    };

    const handlePointerMove = (e: PointerEvent) => {
      updateDrag(e.clientX, e.clientY);
    };

    const handleScroll = () => {
      const s = dragSessionRef.current;
      if (s?.active) {
        updateDrag(s.lastClientX, s.lastClientY);
      }
    };

    const handlePointerUp = () => {
      const s = dragSessionRef.current;
      if (s?.active && onMoveItem) {
        onMoveItem(section.id, s.itemId, s.targetPos);
      }
      dragSessionRef.current = null;
      setActiveDrag(null);
      setIsPointerTracking(false);
    };

    rafId = window.requestAnimationFrame(tickAutoScroll);
    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('scroll', handleScroll, { passive: true });
    window.addEventListener('pointerup', handlePointerUp);
    window.addEventListener('pointercancel', handlePointerUp);
    window.addEventListener('blur', handlePointerUp);
    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('scroll', handleScroll);
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('pointercancel', handlePointerUp);
      window.removeEventListener('blur', handlePointerUp);
    };
  }, [isPointerTracking, cellSize, gap, cols, onMoveItem, section.id]);

  const handleCardPointerDown = (
    e: ReactPointerEvent<HTMLDivElement>,
    item: WidgetInstance,
  ) => {
    if (editMode) e.stopPropagation();
    if (!canDrag || e.button !== 0 || flippedId === item.id) return;
    const gridEl = gridRef.current;
    if (!gridEl) return;

    if (flippedId && flippedId !== item.id) {
      onFlipItem(null);
    }
    const gridRect = gridEl.getBoundingClientRect();
    const cardRect = e.currentTarget.getBoundingClientRect();

    dragSessionRef.current = {
      itemId: item.id,
      size: item.size,
      startClientX: e.clientX,
      startClientY: e.clientY,
      startScrollY: window.scrollY,
      initialGridHeight: gridRect.height,
      lastClientX: e.clientX,
      lastClientY: e.clientY,
      dx: 0,
      dy: 0,
      tilt: 0,
      originRect: {
        left: cardRect.left - gridRect.left,
        top: cardRect.top - gridRect.top,
        width: cardRect.width,
        height: cardRect.height,
      },
      active: false,
      targetPos: item.position ?? { x: 1, y: 1 },
    };
    setIsPointerTracking(true);
  };

  const draggedItem = useMemo(
    () => (activeItemId ? section.items.find((i) => i.id === activeItemId) ?? null : null),
    [activeItemId, section.items],
  );

  const gridTemplateRows = rowHeights.map((h) => `${h}px`).join(' ');
  const minHeight =
    isDragging && activeDrag
      ? Math.max(
          activeDrag.initialGridHeight,
          rowHeights.reduce((sum, h) => sum + h, 0) +
            Math.max(0, rowHeights.length - 1) * gap,
        )
      : undefined;

  return (
    <section
      className="space-y-5"
      onPointerDown={(e) => {
        if (editMode && e.button === 0) {
          onFlipItem(null);
        }
      }}
    >
      {section.title !== undefined && (
        editMode ? (
          <div className="group/title flex items-center gap-2">
            <input
              type="text"
              value={section.title}
              placeholder="Section title"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => e.stopPropagation()}
              onChange={(e) => onUpdateSectionTitle?.(section.id, e.target.value)}
              className="-mx-2 w-full max-w-[360px] rounded-[10px] border-0 bg-transparent px-2 py-1 text-[18px] font-semibold tracking-[-0.02em] text-[#111111] transition-colors placeholder:font-normal placeholder:text-[#D4D4D8] hover:bg-black/[0.035] focus:bg-black/[0.035] focus:outline-none"
            />
            <button
              type="button"
              aria-label="Remove section title"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => {
                e.stopPropagation();
                onRemoveSectionTitle?.(section.id);
              }}
              className="flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center rounded-full text-[#A1A1AA] opacity-0 transition-all hover:bg-black/[0.06] hover:text-[#111111] group-hover/title:opacity-100"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        ) : (
          section.title.trim() !== '' && (
            <h2 className="px-0.5 text-[18px] font-semibold tracking-[-0.02em] text-[#111111]">
              {section.title}
            </h2>
          )
        )
      )}

      <div className="relative">
        {theme === 'spring' && (
          <Suspense fallback={null}>
            <SpringPeachTreeCanvas
              gridRef={gridRef}
              layoutKey={springLayoutKey}
              enableSwallows={sectionIndex === 0 && !forceMobile}
            />
          </Suspense>
        )}
        {theme === 'summer' && (
          <Suspense fallback={null}>
            <SummerLotusPondCanvas gridRef={gridRef} layoutKey={springLayoutKey} />
          </Suspense>
        )}
        {theme === 'autumn' && (
          <Suspense fallback={null}>
            <AutumnFoliageCanvas gridRef={gridRef} layoutKey={springLayoutKey} />
          </Suspense>
        )}
        {theme === 'winter' && (
          <Suspense fallback={null}>
            <WinterFrostCanvas gridRef={gridRef} layoutKey={springLayoutKey} />
          </Suspense>
        )}
        <div
          ref={gridRef}
          className="relative z-[2] grid"
          style={{
            gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`,
            gridTemplateRows,
            gridAutoRows: `${cellSize}px`,
            gap: `${gap}px`,
            minHeight: minHeight ? `${minHeight}px` : undefined,
            overflowAnchor: 'none',
          }}
        >
          {/* Quiet soft-gray landing placeholder slot while dragging */}
          {isDragging && activeDrag && (
            <motion.div
              layout="position"
              transition={SPRING_LAYOUT}
              aria-hidden="true"
              className="pointer-events-none rounded-[24px] bg-black/[0.045]"
              style={{
                gridColumn: `${activeDrag.targetPos.x} / span ${SIZE_SPANS[activeDrag.size].x}`,
                gridRow: `${activeDrag.targetPos.y} / span ${SIZE_SPANS[activeDrag.size].y}`,
              }}
            />
          )}

          {displayItems.map((item) => {
            if (isDragging && activeDrag?.itemId === item.id) return null;

            const widgetDef = getWidget(item.widget);
            const supportedSizes = widgetDef?.manifest.supportedSizes ?? [item.size];
            const Editor = widgetDef?.Editor;
            const hasEditor = Boolean(Editor);
            const isInlineTitle = canDrag && item.widget === 'title';
            const isFlipped = canDrag && hasEditor && flippedId === item.id;
            const motionStyle: CSSProperties | undefined =
              !editMode && item.widget !== 'title'
                ? theme === 'windy'
                  ? {
                      animationDelay: `${(
                        -((item.position?.x ?? 1) - 1) * 0.22 -
                        hashCardVariant(item.id, 4) * 0.11
                      ).toFixed(2)}s`,
                    }
                  : theme === 'hail'
                    ? (() => {
                        const imp = getHailPrimaryImpact(item.id, item.size);
                        return {
                          '--dur': imp.duration,
                          '--delay': imp.delay,
                        } as CSSProperties;
                      })()
                    : undefined
                : undefined;
            const motionClass =
              !editMode && item.widget !== 'title'
                ? theme === 'windy'
                  ? 'bento-theme-wind-card'
                  : theme === 'hail'
                    ? 'bento-theme-hail-jolt'
                    : ''
                : '';

            return (
              <motion.div
                key={item.id}
                data-widget-id={item.id}
                layout="position"
                transition={SPRING_LAYOUT}
                style={getItemStyle(item, cols)}
                onPointerDown={(e) => handleCardPointerDown(e, item)}
                onDoubleClick={(e) => {
                  if (editMode && hasEditor && !isFlipped) {
                    e.stopPropagation();
                    onFlipItem(item.id);
                  }
                }}
                className={`group/edit group/card relative min-w-0 rounded-[24px] transition-shadow duration-500 ${
                  highlightedId === item.id
                    ? 'ring-2 ring-[#111111]/25 ring-offset-2 ring-offset-white'
                    : ''
                } ${
                  isFlipped
                    ? 'z-20'
                    : canDrag
                      ? 'cursor-grab select-none touch-none'
                      : ''
                }`}
              >
                {isInlineTitle ? (
                  <div className="flex h-full w-full items-center rounded-[24px] px-4 transition-colors duration-200 hover:bg-black/[0.045] focus-within:bg-black/[0.045]">
                    <input
                      type="text"
                      value={
                        typeof item.data.text === 'string'
                          ? item.data.text === 'New Section' && locale === 'zh'
                            ? t.newSection
                            : item.data.text
                          : ''
                      }
                      placeholder={t.sectionTitlePlaceholder}
                      onPointerDown={(e) => e.stopPropagation()}
                      onClick={(e) => {
                        e.stopPropagation();
                      }}
                      onChange={(e) =>
                        onUpdateItemData?.(section.id, item.id, {
                          ...item.data,
                          text: e.target.value,
                        })
                      }
                      className="w-full max-w-[420px] cursor-text border-0 bg-transparent p-0 text-[22px] font-semibold leading-none tracking-[-0.025em] text-[#111111] placeholder:font-normal placeholder:text-[#C4C4C4] focus:outline-none sm:text-[24px]"
                    />
                  </div>
                ) : canDrag && hasEditor && Editor && widgetDef ? (
                  <FlippableCard
                    isFlipped={isFlipped}
                    icon={widgetDef.manifest.icon}
                    name={widgetDef.manifest.name}
                    tone={item.tone ?? widgetDef.manifest.tone ?? 'white'}
                    onDone={() => onFlipItem(null)}
                    front={
                      <div className="relative h-full w-full">
                        <div className="pointer-events-none h-full w-full">
                          <WidgetRenderer instance={item} onNotify={onNotify} />
                        </div>
                        {theme !== 'default' && item.widget !== 'title' && (
                          <CardThemeOverlay theme={theme} itemId={item.id} size={item.size} />
                        )}
                      </div>
                    }
                    back={
                      <Editor
                        data={item.data}
                        onChange={(nextData) =>
                          onUpdateItemData?.(section.id, item.id, nextData)
                        }
                      />
                    }
                  />
                ) : (
                  <div
                    style={motionStyle}
                    className={`relative h-full w-full ${canDrag ? 'pointer-events-none' : ''} ${motionClass}`}
                  >
                    <WidgetRenderer instance={item} onNotify={onNotify} />
                    {theme !== 'default' && item.widget !== 'title' && (
                      <CardThemeOverlay theme={theme} itemId={item.id} size={item.size} />
                    )}
                  </div>
                )}

                {canDrag && !isFlipped && (
                  <CardEditOverlay
                    currentSize={item.size}
                    supportedSizes={supportedSizes}
                    visible={false}
                    showEdit={hasEditor}
                    onSelectSize={(nextSize) => onResizeItem?.(section.id, item.id, nextSize)}
                    onEdit={() => onFlipItem(item.id)}
                    onDelete={() => onDeleteItem?.(section.id, item.id)}
                  />
                )}
              </motion.div>
            );
          })}
        </div>

        {/* Floating dragged card layer with subtle tilt & soft Bento elevation */}
        {isDragging && activeDrag && draggedItem && (
          <div
            ref={floatingRef}
            className="pointer-events-none absolute top-0 left-0 z-30 rounded-[24px] shadow-[0_24px_48px_-12px_rgba(0,0,0,0.16),0_8px_20px_-6px_rgba(0,0,0,0.08)] will-change-transform"
            style={{
              width: activeDrag.originRect.width,
              height: activeDrag.originRect.height,
              transform: formatFloatingTransform(
                dragSessionRef.current ?? {
                  originRect: activeDrag.originRect,
                  dx: 0,
                  dy: 0,
                  tilt: 0,
                },
              ),
            }}
          >
            <WidgetRenderer instance={draggedItem} onNotify={onNotify} />
            {theme !== 'default' && draggedItem.widget !== 'title' && (
              <CardThemeOverlay
                theme={theme}
                itemId={draggedItem.id}
                size={draggedItem.size}
              />
            )}
          </div>
        )}
      </div>
    </section>
  );
}

interface BentoGridProps {
  sections: PageSection[];
  theme?: ResolvedPageTheme;
  forceMobile?: boolean;
  editMode?: boolean;
  focusItemId?: string | null;
  onFocusHandled?: () => void;
  onNotify: (message: string) => void;
  onMoveItem?: (sectionId: string, itemId: string, position: GridPosition) => void;
  onResizeItem?: (sectionId: string, itemId: string, size: CardSize) => void;
  onUpdateItemData?: (sectionId: string, itemId: string, data: Record<string, unknown>) => void;
  onDeleteItem?: (sectionId: string, itemId: string) => void;
  onUpdateSectionTitle?: (sectionId: string, title: string) => void;
  onRemoveSectionTitle?: (sectionId: string) => void;
}

export function BentoGrid({
  sections,
  theme = 'default',
  forceMobile = false,
  editMode = false,
  focusItemId = null,
  onFocusHandled,
  onNotify,
  onMoveItem,
  onResizeItem,
  onUpdateItemData,
  onDeleteItem,
  onUpdateSectionTitle,
  onRemoveSectionTitle,
}: BentoGridProps) {
  const { locale } = useI18n();
  const [flippedId, setFlippedId] = useState<string | null>(null);
  const [highlightedId, setHighlightedId] = useState<string | null>(null);

  useEffect(() => {
    if (!editMode) {
      setFlippedId(null);
    }
  }, [editMode]);

  useEffect(() => {
    if (!focusItemId) return;

    setFlippedId(null);
    setHighlightedId(focusItemId);

    let raf1 = 0;
    let raf2 = 0;

    raf1 = window.requestAnimationFrame(() => {
      raf2 = window.requestAnimationFrame(() => {
        const el = document.querySelector(
          `[data-widget-id="${CSS.escape(focusItemId)}"]`,
        );
        if (el instanceof HTMLElement) {
          el.scrollIntoView({
            behavior: 'smooth',
            block: 'center',
            inline: 'nearest',
          });
        }
        onFocusHandled?.();
      });
    });

    return () => {
      window.cancelAnimationFrame(raf1);
      window.cancelAnimationFrame(raf2);
    };
  }, [focusItemId, onFocusHandled]);

  useEffect(() => {
    if (!highlightedId) return;
    const timer = window.setTimeout(() => {
      setHighlightedId(null);
    }, 1200);
    return () => window.clearTimeout(timer);
  }, [highlightedId]);

  return (
    <main className="min-w-0 flex-1 space-y-12">
      <h2 className="sr-only">{locale === 'zh' ? '内容卡片' : 'Content'}</h2>
      {sections.map((section, idx) => (
        <SectionBlock
          key={section.id}
          section={section}
          sectionIndex={idx}
          theme={theme}
          forceMobile={forceMobile}
          editMode={editMode}
          flippedId={flippedId}
          highlightedId={highlightedId}
          onFlipItem={setFlippedId}
          onNotify={onNotify}
          onMoveItem={onMoveItem}
          onResizeItem={onResizeItem}
          onUpdateItemData={onUpdateItemData}
          onDeleteItem={onDeleteItem}
          onUpdateSectionTitle={onUpdateSectionTitle}
          onRemoveSectionTitle={onRemoveSectionTitle}
        />
      ))}
    </main>
  );
}
