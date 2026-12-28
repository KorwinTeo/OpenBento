import { memo, useEffect, useRef, type RefObject } from 'react';
import {
  createOffscreenCanvas,
  createRng,
  easeOutCubic,
  getAdaptiveDpr,
  measureCardRects,
} from './canvasUtils';

interface WinterFrostCanvasProps {
  gridRef: RefObject<HTMLDivElement | null>;
  layoutKey: string;
}

interface Pt {
  x: number;
  y: number;
}

interface FrostBarb {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

interface FrostNeedle {
  t: number; // position along spine (0..1)
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  side: -1 | 1;
  width: number;
  barbs: FrostBarb[];
}

interface FrostFrond {
  spine: Pt[];
  needles: FrostNeedle[];
  baseX: number;
  baseY: number;
  midX: number;
  midY: number;
  tipX: number;
  tipY: number;
  haloR: number;
  delay: number;
  dur: number;
  growth: number;
  melt: number; // 0 frozen -> 1 melted
  refreezeCooldown: number;
  glintPhase: number;
  glintFreq: number;
}

const PAD_X = 80;
const PAD_Y = 64;

export const WinterFrostCanvas = memo(function WinterFrostCanvas({
  gridRef,
  layoutKey,
}: WinterFrostCanvasProps) {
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

    let fronds: FrostFrond[] = [];
    let pointerX = -9999;
    let pointerY = -9999;
    let pointerActive = false;
    let cachedRect: DOMRect | null = null;
    let staticCanvas: HTMLCanvasElement | null = null;
    let staticBaked = false;
    let isVisible = true;
    let idleAccum = 0;

    const refreshRect = () => {
      cachedRect = canvas.getBoundingClientRect();
    };

    const clampPt = (x: number, y: number): Pt => ({
      x: Math.max(16, Math.min(width - 16, x)),
      y: Math.max(16, Math.min(height - 16, y)),
    });

    const buildFrond = (
      sx: number,
      sy: number,
      angle: number,
      length: number,
      curveBend: number,
      delay: number,
      rng: () => number,
    ): FrostFrond => {
      const steps = 14;
      const nx = -Math.sin(angle);
      const ny = Math.cos(angle);
      const spine: Pt[] = [];
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const wave = Math.sin(t * Math.PI) * curveBend;
        const px = sx + Math.cos(angle) * length * t + nx * wave;
        const py = sy + Math.sin(angle) * length * t + ny * wave;
        spine.push(clampPt(px, py));
      }

      const needles: FrostNeedle[] = [];
      const pairCount = Math.max(4, Math.round(length / 11));
      const baseAngleSpread = 0.92 + rng() * 0.14; // ~53°–60° hexagonal ice crystal geometry

      for (let i = 1; i <= pairCount; i++) {
        const t = 0.14 + (0.78 * i) / pairCount;
        const sIdx = Math.min(steps - 1, Math.floor(t * steps));
        const p0 = spine[sIdx];
        const p1 = spine[sIdx + 1];
        const segAng = Math.atan2(p1.y - p0.y, p1.x - p0.x);
        const taper = Math.sin(Math.pow(t, 0.72) * Math.PI);
        const needleLen = Math.max(5.5, length * (0.22 + 0.16 * taper) * (0.86 + rng() * 0.28));

        for (const side of [-1, 1] as const) {
          const nAng = segAng + side * (baseAngleSpread + (rng() - 0.5) * 0.12);
          const end = clampPt(
            p0.x + Math.cos(nAng) * needleLen,
            p0.y + Math.sin(nAng) * needleLen,
          );
          const barbs: FrostBarb[] = [];
          if (needleLen > 12) {
            const barbCount = needleLen > 19 ? 2 : 1;
            for (let b = 0; b < barbCount; b++) {
              const bt = barbCount === 2 ? 0.42 + b * 0.28 : 0.5;
              const bx = p0.x + (end.x - p0.x) * bt;
              const by = p0.y + (end.y - p0.y) * bt;
              const barbLen = needleLen * (0.34 - b * 0.08);
              for (const bSide of [-1, 1] as const) {
                const bAng = nAng + bSide * 0.98;
                const bEnd = clampPt(
                  bx + Math.cos(bAng) * barbLen,
                  by + Math.sin(bAng) * barbLen,
                );
                barbs.push({ x0: bx, y0: by, x1: bEnd.x, y1: bEnd.y });
              }
            }
          }

          needles.push({
            t,
            x0: p0.x,
            y0: p0.y,
            x1: end.x,
            y1: end.y,
            side,
            width: Math.max(0.65, 1.35 * (1 - t * 0.48)),
            barbs,
          });
        }
      }

      const mid = spine[Math.floor(spine.length * 0.5)];
      const tip = spine[spine.length - 1];
      return {
        spine,
        needles,
        baseX: spine[0].x,
        baseY: spine[0].y,
        midX: mid.x,
        midY: mid.y,
        tipX: tip.x,
        tipY: tip.y,
        haloR: Math.max(24, length * 0.48),
        delay,
        dur: 1.05 + rng() * 0.55,
        growth: reducedMotion ? 1 : 0,
        melt: 0,
        refreezeCooldown: 0,
        glintPhase: rng() * Math.PI * 2,
        glintFreq: 1.4 + rng() * 1.4,
      };
    };

    const buildFrostScene = () => {
      const rng = createRng(20261222);
      fronds = [];
      staticCanvas = null;
      staticBaked = false;
      elapsed = 0;

      const cardRects = measureCardRects(gridEl, PAD_X, PAD_Y);

      // Anchor 4–5 feathery crystalline frost fronds 10px inside each card's corners & edges
      for (const rect of cardRects) {
        const baseDelay = Math.min(1.25, (rect.top / Math.max(1, height)) * 0.95);
        const specs: Array<{ x: number; y: number; ang: number; len: number }> = [
          // Top-left corner crystal
          {
            x: rect.left + 10,
            y: rect.top + 10,
            ang: -Math.PI * 0.75 + (rng() - 0.5) * 0.32,
            len: 44 + rng() * 38,
          },
          // Top-right corner crystal
          {
            x: rect.right - 10,
            y: rect.top + 10,
            ang: -Math.PI * 0.25 + (rng() - 0.5) * 0.32,
            len: 44 + rng() * 38,
          },
          // Bottom-left corner crystal
          {
            x: rect.left + 10,
            y: rect.bottom - 10,
            ang: Math.PI * 0.75 + (rng() - 0.5) * 0.32,
            len: 40 + rng() * 34,
          },
          // Bottom-right corner crystal
          {
            x: rect.right - 10,
            y: rect.bottom - 10,
            ang: Math.PI * 0.25 + (rng() - 0.5) * 0.32,
            len: 40 + rng() * 34,
          },
        ];

        // Occasional 5th side-edge frost plume reaching into card gutters
        if (rng() < 0.78) {
          const onLeft = rng() < 0.5;
          const midY = rect.top + (rect.bottom - rect.top) * (0.28 + rng() * 0.44);
          specs.push({
            x: onLeft ? rect.left + 10 : rect.right - 10,
            y: midY,
            ang: (onLeft ? Math.PI : 0) + (rng() - 0.5) * 0.36,
            len: 36 + rng() * 36,
          });
        }

        for (let i = 0; i < specs.length; i++) {
          const sp = specs[i];
          const bend = (rng() - 0.5) * sp.len * 0.26;
          fronds.push(buildFrond(sp.x, sp.y, sp.ang, sp.len, bend, baseDelay + i * 0.1 + rng() * 0.18, rng));
        }
      }
    };

    const drawDiamondGlint = (x: number, y: number, r: number, alpha: number) => {
      if (alpha <= 0.04) return;
      ctx.save();
      ctx.translate(x, y);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(0, 0, Math.max(0.7, r * 0.32), 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.92)';
      ctx.lineWidth = 0.75;
      ctx.beginPath();
      ctx.moveTo(-r, 0);
      ctx.lineTo(r, 0);
      ctx.moveTo(0, -r);
      ctx.lineTo(0, r);
      ctx.stroke();
      ctx.restore();
    };

    const drawFrond = (f: FrostFrond, target: CanvasRenderingContext2D, includeGlint = true) => {
      const visible = Math.max(0, Math.min(1, f.growth * (1 - f.melt)));
      if (visible <= 0.02 || f.spine.length < 2) return;

      const fadeAlpha = Math.min(1, visible * 1.45);
      const steps = f.spine.length - 1;
      const lastIdx = Math.max(1, Math.min(steps, Math.round(visible * steps)));

      // 1. Soft frosted-glass condensation halo beneath the crystal base
      const halo = target.createRadialGradient(
        f.baseX,
        f.baseY,
        2,
        f.baseX,
        f.baseY,
        f.haloR * (0.45 + 0.55 * visible),
      );
      halo.addColorStop(0, `rgba(255, 255, 255, ${(0.58 * fadeAlpha).toFixed(3)})`);
      halo.addColorStop(0.45, `rgba(210, 228, 246, ${(0.24 * fadeAlpha).toFixed(3)})`);
      halo.addColorStop(1, 'rgba(210, 228, 246, 0)');
      target.fillStyle = halo;
      target.beginPath();
      target.arc(f.baseX, f.baseY, f.haloR * (0.45 + 0.55 * visible), 0, Math.PI * 2);
      target.fill();

      const strokeCrystalPass = (
        color: string,
        widthAdd: number,
        widthMul: number,
        dx: number,
        dy: number,
      ) => {
        target.save();
        target.translate(dx, dy);
        target.strokeStyle = color;
        target.lineCap = 'round';
        target.lineJoin = 'round';

        // Primary ice spine
        target.lineWidth = (1.65 + widthAdd) * widthMul;
        target.beginPath();
        target.moveTo(f.spine[0].x, f.spine[0].y);
        for (let i = 1; i <= lastIdx; i++) {
          target.lineTo(f.spine[i].x, f.spine[i].y);
        }
        target.stroke();

        // Paired hexagonal side needles & secondary barbs
        for (const n of f.needles) {
          if (n.t > visible) continue;
          const nScale = Math.min(1, (visible - n.t) / 0.16);
          const ex = n.x0 + (n.x1 - n.x0) * nScale;
          const ey = n.y0 + (n.y1 - n.y0) * nScale;
          target.lineWidth = (n.width + widthAdd * 0.65) * widthMul;
          target.beginPath();
          target.moveTo(n.x0, n.y0);
          target.lineTo(ex, ey);
          target.stroke();

          if (nScale > 0.68 && n.barbs.length > 0) {
            const bScale = (nScale - 0.68) / 0.32;
            target.lineWidth = Math.max(0.45, (0.65 + widthAdd * 0.4) * widthMul);
            for (const b of n.barbs) {
              target.beginPath();
              target.moveTo(b.x0, b.y0);
              target.lineTo(b.x0 + (b.x1 - b.x0) * bScale, b.y0 + (b.y1 - b.y0) * bScale);
              target.stroke();
            }
          }
        }
        target.restore();
      };

      // Pass 1: Soft glacial-blue refraction underlay for crystalline depth against pale canvas
      strokeCrystalPass(
        `rgba(116, 162, 210, ${(0.36 * fadeAlpha).toFixed(3)})`,
        0.95,
        1.0,
        0.9,
        1.2,
      );

      // Pass 2: Crisp luminous white-ice hairline core
      strokeCrystalPass(
        `rgba(255, 255, 255, ${(0.92 * fadeAlpha).toFixed(3)})`,
        0,
        1.0,
        0,
        0,
      );

      // Faint glistening meltwater shimmer at the receding edge when melting
      if (f.melt > 0.08 && visible > 0.08) {
        const edge = f.spine[lastIdx];
        const shimmer = target.createRadialGradient(edge.x, edge.y, 1, edge.x, edge.y, 16);
        shimmer.addColorStop(0, `rgba(220, 240, 255, ${(0.48 * Math.min(1, f.melt * 1.4)).toFixed(3)})`);
        shimmer.addColorStop(1, 'rgba(220, 240, 255, 0)');
        target.fillStyle = shimmer;
        target.beginPath();
        target.arc(edge.x, edge.y, 16, 0, Math.PI * 2);
        target.fill();
      }

      // Delicate twinkling 4-point diamond ice glints on fully frozen tips
      if (includeGlint && !reducedMotion && visible > 0.85) {
        const twinkle = Math.pow(0.5 + 0.5 * Math.sin(elapsed * f.glintFreq + f.glintPhase), 6);
        if (twinkle > 0.35) {
          drawDiamondGlint(f.tipX, f.tipY, 3.6 + twinkle * 3.2, twinkle * 0.88);
        }
      }
    };

    const isSceneSteady = () =>
      fronds.length > 0 && fronds.every((f) => f.growth >= 1 && f.melt <= 0.001);

    const render = () => {
      const steady = isSceneSteady();
      if (steady && !staticBaked) {
        const off = createOffscreenCanvas(width, height, dpr);
        if (off.ctx) {
          off.ctx.clearRect(0, 0, width, height);
          for (const f of fronds) drawFrond(f, off.ctx, false);
          staticCanvas = off.canvas;
          staticBaked = true;
        }
      }

      ctx.clearRect(0, 0, width, height);
      if (steady && staticBaked && staticCanvas) {
        ctx.drawImage(staticCanvas, 0, 0, width, height);
        if (!reducedMotion) {
          for (const f of fronds) {
            const twinkle = Math.pow(0.5 + 0.5 * Math.sin(elapsed * f.glintFreq + f.glintPhase), 6);
            if (twinkle > 0.35) {
              drawDiamondGlint(f.tipX, f.tipY, 3.6 + twinkle * 3.2, twinkle * 0.88);
            }
          }
        }
      } else {
        for (const f of fronds) drawFrond(f, ctx, true);
      }
    };

    const stepSimulation = (dt: number) => {
      elapsed += dt;
      for (const f of fronds) {
        if (elapsed >= f.delay && f.growth < 1) {
          f.growth = easeOutCubic((elapsed - f.delay) / f.dur);
        }

        // Interactive warm-cursor melt & gentle delayed refreeze
        if (pointerActive) {
          const dMid = Math.hypot(f.midX - pointerX, f.midY - pointerY);
          const dTip = Math.hypot(f.tipX - pointerX, f.tipY - pointerY);
          const dist = Math.min(dMid, dTip);
          if (dist < 82) {
            const warmth = 1 - dist / 82;
            f.melt = Math.min(1, f.melt + dt * (1.35 + warmth * 2.1));
            f.refreezeCooldown = 2.8 + (1 - warmth) * 1.1;
            continue;
          }
        }

        if (f.refreezeCooldown > 0) {
          f.refreezeCooldown = Math.max(0, f.refreezeCooldown - dt);
        } else if (f.melt > 0) {
          f.melt = Math.max(0, f.melt - dt * 0.22);
        }
      }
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
      buildFrostScene();
      render();
    };

    const tick = (now: number) => {
      if (!document.hidden && isVisible) {
        const dt = Math.min(0.045, Math.max(0, (now - lastTime) / 1000));
        stepSimulation(dt);
        if (isSceneSteady() && !pointerActive) {
          idleAccum += dt;
          if (idleAccum >= 1 / 30) {
            idleAccum = 0;
            render();
          }
        } else {
          idleAccum = 0;
          render();
        }
      }
      lastTime = now;
      rafId = window.requestAnimationFrame(tick);
    };

    const onVis = () => {
      if (!document.hidden) lastTime = performance.now();
    };

    const onPointerMove = (e: PointerEvent) => {
      const rect = cachedRect ?? canvas.getBoundingClientRect();
      cachedRect = rect;
      const nx = e.clientX - rect.left;
      const ny = e.clientY - rect.top;
      pointerX = nx;
      pointerY = ny;
      pointerActive = nx >= 0 && nx <= rect.width && ny >= 0 && ny <= rect.height;
    };

    const onPointerLeave = () => {
      pointerActive = false;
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
      window.addEventListener('pointerleave', onPointerLeave);
      window.addEventListener('scroll', refreshRect, { passive: true });
      rafId = window.requestAnimationFrame(tick);
    }

    return () => {
      window.cancelAnimationFrame(initRaf);
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(resizeTimer);
      document.removeEventListener('visibilitychange', onVis);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerleave', onPointerLeave);
      window.removeEventListener('scroll', refreshRect);
      ro?.disconnect();
      io?.disconnect();
      staticCanvas = null;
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
