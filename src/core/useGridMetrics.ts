import { useEffect, useState, type RefObject } from 'react';

interface GridMetrics {
  cols: number;
  gap: number;
  cellSize: number;
}

export function useGridMetrics(
  containerRef: RefObject<HTMLDivElement | null>,
  forceMobile = false,
): GridMetrics {
  const [metrics, setMetrics] = useState<GridMetrics>({
    cols: forceMobile ? 2 : 4,
    gap: forceMobile ? 16 : 32,
    cellSize: forceMobile ? 168 : 172,
  });

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const update = () => {
      const width = el.clientWidth || el.getBoundingClientRect().width;
      if (width <= 0) return;
      const isMobile = forceMobile || width < 660;
      const cols = isMobile ? 2 : 4;
      const gap = isMobile ? (width < 360 ? 12 : 16) : width >= 760 ? 28 : 20;
      const cellSize = Math.max(120, Math.floor((width - gap * (cols - 1)) / cols));
      setMetrics((prev) =>
        prev.cols === cols && prev.gap === gap && prev.cellSize === cellSize
          ? prev
          : { cols, gap, cellSize },
      );
    };

    update();
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => observer.disconnect();
  }, [containerRef, forceMobile]);

  return metrics;
}
