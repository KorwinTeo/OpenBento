export interface SplinePt {
  x: number;
  y: number;
  w: number;
}

export interface MeasuredCardRect {
  left: number;
  top: number;
  right: number;
  bottom: number;
  cx: number;
  cy: number;
}

export function createRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function easeOutCubic(t: number): number {
  const k = Math.max(0, Math.min(1, t));
  return 1 - Math.pow(1 - k, 3);
}

export function easeOutBack(t: number, overshoot = 1.38): number {
  const k = Math.max(0, Math.min(1, t));
  const c3 = overshoot + 1;
  return 1 + c3 * Math.pow(k - 1, 3) + overshoot * Math.pow(k - 1, 2);
}

/**
 * Sample a smooth Catmull-Rom spline through control points with organic wood gnarl & width taper.
 */
export function sampleGnarledSpline(
  anchors: Array<{ x: number; y: number }>,
  startW: number,
  endW: number,
  gnarlAmp: number,
  rng: () => number,
  subdivisions = 14,
): { pts: SplinePt[]; cumLen: number[]; totalLen: number } {
  const pts: SplinePt[] = [];
  const cumLen: number[] = [];
  if (anchors.length < 2) return { pts, cumLen, totalLen: 0 };

  const padded = [anchors[0], ...anchors, anchors[anchors.length - 1]];
  const totalSteps = (anchors.length - 1) * subdivisions;
  const phase = rng() * Math.PI * 2;
  const freq = 2.4 + rng() * 2.2;
  let stepIdx = 0;

  for (let i = 0; i < anchors.length - 1; i++) {
    const p0 = padded[i];
    const p1 = padded[i + 1];
    const p2 = padded[i + 2];
    const p3 = padded[i + 3];
    for (let j = i === 0 ? 0 : 1; j <= subdivisions; j++) {
      const t = j / subdivisions;
      const t2 = t * t;
      const t3 = t2 * t;
      const x =
        0.5 *
        (2 * p1.x +
          (-p0.x + p2.x) * t +
          (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * t2 +
          (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * t3);
      const y =
        0.5 *
        (2 * p1.y +
          (-p0.y + p2.y) * t +
          (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * t2 +
          (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * t3);
      const u = Math.min(1, stepIdx / Math.max(1, totalSteps));
      const knot = 1 + Math.sin(u * Math.PI * freq + phase) * 0.08;
      const w = Math.max(0.65, (startW + (endW - startW) * Math.pow(u, 0.84)) * knot);
      pts.push({ x, y, w });
      stepIdx++;
    }
  }

  for (let i = 1; i < pts.length - 1; i++) {
    const u = i / (pts.length - 1);
    const fade = Math.sin(u * Math.PI);
    const dx = pts[i + 1].x - pts[i - 1].x;
    const dy = pts[i + 1].y - pts[i - 1].y;
    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len;
    const ny = dx / len;
    const wave =
      Math.sin(u * Math.PI * 5.0 + phase) * gnarlAmp +
      Math.cos(u * Math.PI * 11.0 + phase * 1.6) * gnarlAmp * 0.35;
    pts[i].x += nx * wave * fade;
    pts[i].y += ny * wave * fade;
  }

  let acc = 0;
  cumLen.push(0);
  for (let i = 1; i < pts.length; i++) {
    acc += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
    cumLen.push(acc);
  }
  return { pts, cumLen, totalLen: acc };
}

export function getAdaptiveDpr(width: number, height: number): number {
  const raw = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
  const maxDpr = width * height > 900_000 ? 1.5 : 2;
  return Math.min(raw, maxDpr);
}

export function createOffscreenCanvas(
  width: number,
  height: number,
  dpr: number,
): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D | null } {
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(width * dpr));
  canvas.height = Math.max(1, Math.round(height * dpr));
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  return { canvas, ctx };
}

export function measureCardRects(
  gridEl: HTMLElement,
  padX: number,
  padY: number,
): MeasuredCardRect[] {
  const gridRect = gridEl.getBoundingClientRect();
  const cardEls = Array.from(gridEl.querySelectorAll<HTMLElement>('[data-widget-id]'));
  return cardEls.map((el) => {
    const r = el.getBoundingClientRect();
    const left = r.left - gridRect.left + padX;
    const top = r.top - gridRect.top + padY;
    const right = r.right - gridRect.left + padX;
    const bottom = r.bottom - gridRect.top + padY;
    return {
      left,
      top,
      right,
      bottom,
      cx: (left + right) * 0.5,
      cy: (top + bottom) * 0.5,
    };
  });
}
