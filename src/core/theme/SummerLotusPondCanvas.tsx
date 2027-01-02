import { memo, useEffect, useRef, type RefObject } from 'react';
import {
  createRng,
  easeOutCubic,
  getAdaptiveDpr,
  measureCardRects,
} from './canvasUtils';

interface SummerLotusPondCanvasProps {
  gridRef: RefObject<HTMLDivElement | null>;
  layoutKey: string;
}

type BeachItemKind = 'umbrella' | 'watermelon' | 'coconut' | 'scallop' | 'starfish';

interface BeachItem {
  kind: BeachItemKind;
  variant: number;
  x: number;
  y: number;
  size: number;
  rot: number;
  spinOffset: number;
  spinVel: number;
  color: string;
  alpha: number;
  delay: number;
  dur: number;
  growth: number;
  glint: number;
}

interface SandRipple {
  x0: number;
  y0: number;
  cx: number;
  cy: number;
  x1: number;
  y1: number;
  alpha: number;
}

interface ShimmerRing {
  x: number;
  y: number;
  age: number;
  dur: number;
  maxR: number;
}

const PAD_X = 80;
const PAD_Y = 64;
const MAX_RINGS = 6;
const RING_SPAWN_DIST = 46;

function drawBeachUmbrella(
  ctx: CanvasRenderingContext2D,
  size: number,
  colorA: string,
) {
  const r = size * 0.56;
  const colorB = '#FFFDF7';

  // Soft offset sunlight sand shadow
  ctx.save();
  ctx.translate(3.2, 4.2);
  ctx.fillStyle = 'rgba(138, 108, 72, 0.16)';
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.98, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // 8-panel striped top-down beach parasol
  const panels = 8;
  for (let i = 0; i < panels; i++) {
    const a0 = (i * Math.PI * 2) / panels;
    const a1 = ((i + 1) * Math.PI * 2) / panels;
    ctx.fillStyle = i % 2 === 0 ? colorA : colorB;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, r, a0, a1);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(148, 120, 88, 0.22)';
    ctx.lineWidth = 0.55;
    ctx.stroke();
  }

  // Subtle rim highlight
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.65)';
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.arc(0, 0, r - 0.5, 0, Math.PI * 2);
  ctx.stroke();

  // Wooden center finial button
  ctx.fillStyle = '#9D6E49';
  ctx.beginPath();
  ctx.arc(0, 0, Math.max(2, r * 0.15), 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 240, 220, 0.45)';
  ctx.beginPath();
  ctx.arc(-r * 0.04, -r * 0.04, Math.max(0.8, r * 0.06), 0, Math.PI * 2);
  ctx.fill();
}

function drawWatermelonSlice(ctx: CanvasRenderingContext2D, size: number) {
  const r = size * 0.58;

  // Soft warm sand shadow
  ctx.save();
  ctx.translate(1.8, 2.6);
  ctx.fillStyle = 'rgba(138, 108, 72, 0.15)';
  ctx.beginPath();
  ctx.arc(0, -r * 0.15, r * 0.96, 0.12 * Math.PI, 0.88 * Math.PI);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Green outer rind
  ctx.fillStyle = '#48A868';
  ctx.beginPath();
  ctx.arc(0, -r * 0.2, r, 0.08 * Math.PI, 0.92 * Math.PI);
  ctx.closePath();
  ctx.fill();

  // Pale inner rind
  ctx.fillStyle = '#ECF7E4';
  ctx.beginPath();
  ctx.arc(0, -r * 0.2, r * 0.84, 0.08 * Math.PI, 0.92 * Math.PI);
  ctx.closePath();
  ctx.fill();

  // Juicy coral-red flesh
  ctx.fillStyle = '#F06464';
  ctx.beginPath();
  ctx.arc(0, -r * 0.2, r * 0.72, 0.08 * Math.PI, 0.92 * Math.PI);
  ctx.closePath();
  ctx.fill();

  // Tiny dark teardrop seeds
  ctx.fillStyle = '#262626';
  const seeds = [
    { x: -r * 0.28, y: r * 0.16, a: -0.35 },
    { x: 0, y: r * 0.24, a: 0 },
    { x: r * 0.28, y: r * 0.16, a: 0.35 },
  ];
  for (const s of seeds) {
    ctx.save();
    ctx.translate(s.x, s.y);
    ctx.rotate(s.a);
    ctx.beginPath();
    ctx.ellipse(0, 0, Math.max(0.8, size * 0.036), Math.max(1.3, size * 0.062), 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function drawCoconut(
  ctx: CanvasRenderingContext2D,
  size: number,
  isGreen: boolean,
) {
  const r = size * 0.5;

  // Soft sand shadow
  ctx.save();
  ctx.translate(1.8, 2.5);
  ctx.fillStyle = 'rgba(138, 108, 72, 0.16)';
  ctx.beginPath();
  ctx.ellipse(0, r * 0.1, r * 0.96, r * 0.85, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  if (isGreen) {
    // Tiny striped sipping straw peeking out
    ctx.save();
    ctx.translate(r * 0.12, -r * 0.35);
    ctx.rotate(0.32);
    ctx.fillStyle = '#FFFDF7';
    ctx.fillRect(-1.4, -r * 0.95, 2.8, r * 0.95);
    ctx.fillStyle = '#E67663';
    for (let y = -r * 0.85; y < -2; y += 4.2) {
      ctx.fillRect(-1.4, y, 2.8, 1.8);
    }
    ctx.restore();

    // Fresh young green coconut body
    const grad = ctx.createRadialGradient(-r * 0.25, -r * 0.2, 1, 0, 0, r * 1.1);
    grad.addColorStop(0, '#9AD98E');
    grad.addColorStop(0.6, '#6EB16F');
    grad.addColorStop(1, '#4C8B52');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Classic warm-brown coconut
    const grad = ctx.createRadialGradient(-r * 0.25, -r * 0.25, 1, 0, 0, r * 1.1);
    grad.addColorStop(0, '#A66F4F');
    grad.addColorStop(0.65, '#835236');
    grad.addColorStop(1, '#5D3722');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();

    // Three classic coconut eyes
    ctx.fillStyle = '#3D2316';
    for (const [ex, ey] of [
      [-r * 0.22, -r * 0.1],
      [r * 0.18, -r * 0.14],
      [-r * 0.02, r * 0.18],
    ]) {
      ctx.beginPath();
      ctx.arc(ex, ey, Math.max(0.9, r * 0.12), 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Soft sunlit specular highlight
  ctx.fillStyle = 'rgba(255, 255, 255, 0.24)';
  ctx.beginPath();
  ctx.ellipse(-r * 0.3, -r * 0.32, r * 0.24, r * 0.12, -0.5, 0, Math.PI * 2);
  ctx.fill();
}

function drawScallopShell(ctx: CanvasRenderingContext2D, size: number, color: string) {
  ctx.save();
  ctx.translate(1.4, 2.2);
  ctx.fillStyle = 'rgba(138, 108, 72, 0.16)';
  ctx.beginPath();
  ctx.moveTo(0, size * 0.45);
  ctx.arc(0, size * 0.35, size * 0.56, -Math.PI * 0.88, -Math.PI * 0.12);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  const grad = ctx.createRadialGradient(0, size * 0.3, 1, 0, size * 0.15, size * 0.72);
  grad.addColorStop(0, '#FFFDF9');
  grad.addColorStop(0.55, color);
  grad.addColorStop(1, '#E2C3A3');

  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(-size * 0.16, size * 0.46);
  ctx.lineTo(-size * 0.54, -size * 0.02);
  ctx.quadraticCurveTo(0, -size * 0.62, size * 0.54, -size * 0.02);
  ctx.lineTo(size * 0.16, size * 0.46);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = 'rgba(176, 138, 102, 0.38)';
  ctx.lineWidth = 0.6;
  ctx.stroke();

  ctx.strokeStyle = 'rgba(168, 128, 92, 0.32)';
  ctx.lineWidth = 0.55;
  for (let i = -3; i <= 3; i++) {
    const a = -Math.PI * 0.5 + i * 0.2;
    ctx.beginPath();
    ctx.moveTo(0, size * 0.4);
    ctx.lineTo(Math.cos(a) * size * 0.56, size * 0.34 + Math.sin(a) * size * 0.56);
    ctx.stroke();
  }
}

function drawStarfish(ctx: CanvasRenderingContext2D, size: number, color: string) {
  const traceStar = () => {
    ctx.beginPath();
    for (let i = 0; i < 5; i++) {
      const outerAng = -Math.PI * 0.5 + (i * Math.PI * 2) / 5;
      const innerAng = outerAng + Math.PI / 5;
      const ox = Math.cos(outerAng) * size * 0.56;
      const oy = Math.sin(outerAng) * size * 0.56;
      const ix = Math.cos(innerAng) * size * 0.22;
      const iy = Math.sin(innerAng) * size * 0.22;
      if (i === 0) ctx.moveTo(ox, oy);
      else
        ctx.quadraticCurveTo(
          Math.cos(outerAng - 0.18) * size * 0.36,
          Math.sin(outerAng - 0.18) * size * 0.36,
          ox,
          oy,
        );
      ctx.quadraticCurveTo(
        Math.cos(outerAng + 0.18) * size * 0.36,
        Math.sin(outerAng + 0.18) * size * 0.36,
        ix,
        iy,
      );
    }
    ctx.closePath();
  };

  ctx.save();
  ctx.translate(1.5, 2.3);
  ctx.fillStyle = 'rgba(138, 108, 72, 0.16)';
  traceStar();
  ctx.fill();
  ctx.restore();

  const grad = ctx.createRadialGradient(-size * 0.1, -size * 0.1, 1, 0, 0, size * 0.6);
  grad.addColorStop(0, '#F6C2B0');
  grad.addColorStop(0.65, color);
  grad.addColorStop(1, '#C97B66');
  ctx.fillStyle = grad;
  traceStar();
  ctx.fill();

  ctx.fillStyle = 'rgba(255, 248, 240, 0.72)';
  ctx.beginPath();
  ctx.arc(0, 0, Math.max(0.9, size * 0.06), 0, Math.PI * 2);
  ctx.fill();
}

/**
 * Summer · 热带阳光沙滩 (Beach Umbrellas, Watermelon, Coconuts & Shells)
 * Places crisp, playful beach resort treasures cleanly in the outer sandy margins
 * around Bento cards (zero overlap inside cards), with gentle umbrella spin nudge
 * and warm-sand shimmer ripples on pointer sweep.
 */
export const SummerLotusPondCanvas = memo(function SummerLotusPondCanvas({
  gridRef,
  layoutKey,
}: SummerLotusPondCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const gridEl = gridRef.current;
    if (!canvas || !gridEl) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let width = 0;
    let height = 0;
    let dpr = 1;
    let rafId = 0;
    let lastTime = performance.now();
    let elapsed = 0;

    let items: BeachItem[] = [];
    let ripples: SandRipple[] = [];
    let shimmers: ShimmerRing[] = [];
    let lastShimmerX = -9999;
    let lastShimmerY = -9999;
    let cachedRect: DOMRect | null = null;
    let isVisible = true;
    let hasBuilt = false;
    let needsRender = true;

    const refreshRect = () => {
      cachedRect = canvas.getBoundingClientRect();
    };

    const buildScene = () => {
      const rng = createRng(20260722);
      items = [];
      ripples = [];
      elapsed = 0;

      const cardRects = measureCardRects(gridEl, PAD_X, PAD_Y);

      const isInsideAnyCard = (px: number, py: number, pad: number) =>
        cardRects.some(
          (r) =>
            px >= r.left - pad &&
            px <= r.right + pad &&
            py >= r.top - pad &&
            py <= r.bottom + pad,
        );

      const isTooClose = (px: number, py: number, minDist: number) =>
        items.some((it) => Math.hypot(it.x - px, it.y - py) < minDist);

      const tryPlace = (px: number, py: number, kind: BeachItemKind, size: number) => {
        if (px < 20 || px > width - 20 || py < 20 || py > height - 20) return false;
        if (isInsideAnyCard(px, py, size * 0.55 + 4)) return false;
        if (isTooClose(px, py, kind === 'umbrella' ? 46 : 36)) return false;

        const color =
          kind === 'umbrella'
            ? rng() < 0.5
              ? '#E67663'
              : '#38B2AC'
            : kind === 'starfish'
              ? '#E09A84'
              : '#F7E9D7';

        items.push({
          kind,
          variant: rng() < 0.5 ? 0 : 1,
          x: px,
          y: py,
          size,
          rot: rng() * Math.PI * 2,
          spinOffset: 0,
          spinVel: 0,
          color,
          alpha: 0.94,
          delay: items.length * 0.055,
          dur: 0.72 + rng() * 0.32,
          growth: reducedMotion || hasBuilt ? 1 : 0,
          glint: 0,
        });
        return true;
      };

      const sideSequence: BeachItemKind[] = [
        'umbrella',
        'watermelon',
        'coconut',
        'scallop',
        'umbrella',
        'starfish',
        'coconut',
        'watermelon',
      ];

      let sIdx = 0;
      for (let i = 0; i < 6; i++) {
        const y = 78 + (i / 5) * Math.max(120, height - 180) + (rng() - 0.5) * 32;
        const leftX = 34 + rng() * 28;
        const rightX = width - 34 - rng() * 28;

        const kL = sideSequence[sIdx++ % sideSequence.length];
        const kR = sideSequence[sIdx++ % sideSequence.length];
        const szL = kL === 'umbrella' ? 28 + rng() * 6 : kL === 'watermelon' ? 19 + rng() * 5 : kL === 'coconut' ? 17 + rng() * 5 : 15 + rng() * 6;
        const szR = kR === 'umbrella' ? 28 + rng() * 6 : kR === 'watermelon' ? 19 + rng() * 5 : kR === 'coconut' ? 17 + rng() * 5 : 15 + rng() * 6;

        tryPlace(leftX, y, kL, szL);
        tryPlace(rightX, y + (rng() - 0.5) * 44, kR, szR);
      }

      // Top sandy margin accents
      const topKinds: BeachItemKind[] = ['watermelon', 'umbrella', 'coconut', 'scallop'];
      for (let i = 0; i < 4; i++) {
        const x = 110 + (i / 3) * Math.max(140, width - 220) + (rng() - 0.5) * 40;
        const y = 28 + rng() * 18;
        const kind = topKinds[i % topKinds.length];
        const size = kind === 'umbrella' ? 28 : kind === 'watermelon' ? 20 : kind === 'coconut' ? 17 : 15;
        tryPlace(x, y, kind, size);
      }

      // Subtle wind-swept sand ripple arcs in outer margins
      for (let i = 0; i < 4; i++) {
        const onLeft = i % 2 === 0;
        const y = 110 + i * Math.max(95, (height - 200) / 4);
        const x0 = onLeft ? 12 : width - 68;
        const x1 = onLeft ? 68 : width - 12;
        ripples.push({
          x0,
          y0: y,
          cx: (x0 + x1) * 0.5,
          cy: y - 10 + (rng() - 0.5) * 14,
          x1,
          y1: y + 6,
          alpha: 0.14 + rng() * 0.06,
        });
      }
      hasBuilt = true;
    };

    const render = () => {
      ctx.clearRect(0, 0, width, height);

      ctx.save();
      ctx.strokeStyle = 'rgba(186, 152, 110, 0.2)';
      ctx.lineWidth = 1.1;
      ctx.lineCap = 'round';
      for (const rp of ripples) {
        ctx.globalAlpha = rp.alpha;
        ctx.beginPath();
        ctx.moveTo(rp.x0, rp.y0);
        ctx.quadraticCurveTo(rp.cx, rp.cy, rp.x1, rp.y1);
        ctx.stroke();
      }
      ctx.restore();

      for (const it of items) {
        if (it.growth <= 0.02) continue;
        ctx.save();
        ctx.translate(it.x, it.y);
        ctx.rotate(it.rot + it.spinOffset);
        const sc = 0.72 + 0.28 * it.growth;
        ctx.scale(sc, sc);
        ctx.globalAlpha = it.alpha * Math.min(1, it.growth * 1.25);

        switch (it.kind) {
          case 'umbrella':
            drawBeachUmbrella(ctx, it.size, it.color);
            break;
          case 'watermelon':
            drawWatermelonSlice(ctx, it.size);
            break;
          case 'coconut':
            drawCoconut(ctx, it.size, it.variant === 0);
            break;
          case 'scallop':
            drawScallopShell(ctx, it.size, it.color);
            break;
          case 'starfish':
            drawStarfish(ctx, it.size, it.color);
            break;
        }

        if (it.glint > 0.05) {
          ctx.globalAlpha = it.glint * 0.85;
          ctx.strokeStyle = '#FFFFFF';
          ctx.lineWidth = 0.9;
          const gr = 4 + it.glint * 4;
          ctx.beginPath();
          ctx.moveTo(-gr, 0);
          ctx.lineTo(gr, 0);
          ctx.moveTo(0, -gr);
          ctx.lineTo(0, gr);
          ctx.stroke();
        }
        ctx.restore();
      }

      for (const sh of shimmers) {
        const t = sh.age / sh.dur;
        const ease = 1 - Math.pow(1 - t, 3);
        const fade = Math.pow(1 - t, 1.7);
        const r = 8 + (sh.maxR - 8) * ease;
        ctx.save();
        ctx.beginPath();
        ctx.arc(sh.x, sh.y, r, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(217, 174, 114, ${(0.28 * fade).toFixed(3)})`;
        ctx.lineWidth = 1.2 - 0.5 * t;
        ctx.stroke();
        ctx.restore();
      }

      ctx.globalAlpha = 1;
    };

    const stepSimulation = (dt: number): boolean => {
      elapsed += dt;
      let active = false;
      for (const it of items) {
        if (elapsed >= it.delay && it.growth < 1) {
          it.growth = easeOutCubic((elapsed - it.delay) / it.dur);
          active = true;
        }
        if (it.glint > 0) {
          it.glint = Math.max(0, it.glint - dt * 1.4);
          active = true;
        }
        if (it.kind === 'umbrella' && (Math.abs(it.spinOffset) > 0.001 || Math.abs(it.spinVel) > 0.001)) {
          const acc = -10 * it.spinOffset - 3.6 * it.spinVel;
          it.spinVel += acc * dt;
          it.spinOffset += it.spinVel * dt;
          active = true;
        }
      }

      for (let i = shimmers.length - 1; i >= 0; i--) {
        shimmers[i].age += dt;
        active = true;
        if (shimmers[i].age >= shimmers[i].dur) {
          shimmers.splice(i, 1);
        }
      }
      return active;
    };

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      cachedRect = rect;
      width = Math.max(260, rect.width);
      height = Math.max(260, rect.height);
      dpr = getAdaptiveDpr(width, height);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      buildScene();
      needsRender = false;
      render();
    };

    const tick = (now: number) => {
      if (!document.hidden && isVisible) {
        const dt = Math.min(0.045, Math.max(0, (now - lastTime) / 1000));
        const active = stepSimulation(dt);
        if (active || needsRender) {
          render();
          needsRender = false;
        }
      }
      lastTime = now;
      rafId = window.requestAnimationFrame(tick);
    };

    const onVis = () => {
      if (!document.hidden) lastTime = performance.now();
    };

    const onPointerMove = (e: PointerEvent) => {
      if (reducedMotion || !cachedRect) return;
      const lx = e.clientX - cachedRect.left;
      const ly = e.clientY - cachedRect.top;
      if (lx < 0 || lx > width || ly < 0 || ly > height) return;

      for (const it of items) {
        const d = Math.hypot(it.x - lx, it.y - ly);
        if (d < 85) {
          it.glint = Math.max(it.glint, 0.85);
          needsRender = true;
          if (it.kind === 'umbrella' && d < 54) {
            it.spinVel += (it.x >= lx ? 1 : -1) * 0.45;
          }
        }
      }

      if (Math.hypot(lx - lastShimmerX, ly - lastShimmerY) >= RING_SPAWN_DIST) {
        lastShimmerX = lx;
        lastShimmerY = ly;
        shimmers.push({
          x: lx,
          y: ly,
          age: 0,
          dur: 1.15,
          maxR: 44,
        });
        if (shimmers.length > MAX_RINGS) {
          shimmers.shift();
        }
        needsRender = true;
      }
    };

    const initRaf = window.requestAnimationFrame(() => resize());
    let resizeTimer = 0;
    const ro =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(() => {
            window.clearTimeout(resizeTimer);
            resizeTimer = window.setTimeout(resize, 160);
          })
        : null;
    ro?.observe(gridEl);

    const io =
      typeof IntersectionObserver !== 'undefined'
        ? new IntersectionObserver(([entry]) => {
            isVisible = entry.isIntersecting;
            if (isVisible) lastTime = performance.now();
          })
        : null;
    io?.observe(canvas);

    if (!reducedMotion) {
      document.addEventListener('visibilitychange', onVis);
      window.addEventListener('pointermove', onPointerMove, { passive: true });
      window.addEventListener('scroll', refreshRect, { passive: true });
      rafId = window.requestAnimationFrame(tick);
    }

    return () => {
      window.cancelAnimationFrame(initRaf);
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(resizeTimer);
      document.removeEventListener('visibilitychange', onVis);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('scroll', refreshRect);
      ro?.disconnect();
      io?.disconnect();
    };
  }, [gridRef, layoutKey]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none select-none absolute -inset-x-20 -inset-y-16 z-[1] h-[calc(100%+8rem)] w-[calc(100%+10rem)]"
    />
  );
});
