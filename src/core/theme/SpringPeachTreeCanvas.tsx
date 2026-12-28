import { memo, useEffect, useRef, type RefObject } from 'react';
import {
  createOffscreenCanvas,
  createRng,
  easeOutBack,
  easeOutCubic,
  getAdaptiveDpr,
  measureCardRects,
  sampleGnarledSpline,
  type SplinePt,
} from './canvasUtils';

interface SpringPeachTreeCanvasProps {
  gridRef: RefObject<HTMLDivElement | null>;
  layoutKey: string;
}

interface TreeBranch {
  pts: SplinePt[];
  cumLen: number[];
  totalLen: number;
  depth: number;
  delay: number;
  duration: number;
  growth: number;
  lenticels: Array<{ idx: number; off: number; len: number }>;
}

interface BlossomNode {
  x: number;
  y: number;
  r: number;
  rot: number;
  delay: number;
  dur: number;
  progress: number;
  isBud: boolean;
  tone: number; // 0 rich rose, 1 soft peach-pink, 2 pale blush
  jitter: number[];
}

interface LeafNode {
  x: number;
  y: number;
  angle: number;
  len: number;
  delay: number;
  progress: number;
  tone: number;
}

interface DriftPetal {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  angle: number;
  spin: number;
  phase: number;
  alpha: number;
  color: string;
}

const PAD_X = 40;
const PAD_Y = 32;

export const SpringPeachTreeCanvas = memo(function SpringPeachTreeCanvas({
  gridRef,
  layoutKey,
}: SpringPeachTreeCanvasProps) {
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
    let petalTimer = 0;

    let branches: TreeBranch[] = [];
    let blossoms: BlossomNode[] = [];
    let leaves: LeafNode[] = [];
    let driftPetals: DriftPetal[] = [];
    let staticCanvas: HTMLCanvasElement | null = null;
    let staticBaked = false;
    let isVisible = true;

    const buildTreeForCards = () => {
      const rng = createRng(20260405);
      branches = [];
      blossoms = [];
      leaves = [];
      driftPetals = [];
      staticCanvas = null;
      staticBaked = false;
      elapsed = 0;
      petalTimer = 0;

      const cardRects = measureCardRects(gridEl, PAD_X, PAD_Y);

      const addBranch = (
        anchors: Array<{ x: number; y: number }>,
        startW: number,
        endW: number,
        depth: number,
        delay: number,
        duration: number,
        gnarlAmp: number,
      ): TreeBranch => {
        const sampled = sampleGnarledSpline(
          anchors,
          startW,
          endW,
          gnarlAmp,
          rng,
          depth === 0 ? 18 : 12,
        );
        const lenticels: Array<{ idx: number; off: number; len: number }> = [];
        if (depth <= 1) {
          for (let i = 4; i < sampled.pts.length - 4; i += Math.floor(6 + rng() * 5)) {
            lenticels.push({
              idx: i,
              off: (rng() - 0.5) * 0.45,
              len: 3.5 + rng() * 4.5,
            });
          }
        }
        const b: TreeBranch = {
          ...sampled,
          depth,
          delay,
          duration,
          growth: reducedMotion ? 1 : 0,
          lenticels,
        };
        branches.push(b);
        return b;
      };

      const canPlaceBlossom = (x: number, y: number, minDist = 10) => {
        if (x < 6 || x > width - 6 || y < 6 || y > height - 6) return false;
        for (const bl of blossoms) {
          if (Math.hypot(bl.x - x, bl.y - y) < minDist) return false;
        }
        return true;
      };

      const addBlossomCluster = (
        x: number,
        y: number,
        baseDelay: number,
        dense = false,
      ) => {
        const count = dense
          ? 3 + Math.floor(rng() * 3)
          : 2 + (rng() < 0.65 ? 1 : 0);
        for (let i = 0; i < count; i++) {
          const ox = i === 0 ? 0 : (rng() - 0.5) * (dense ? 30 : 24);
          const oy = i === 0 ? 0 : (rng() - 0.5) * (dense ? 24 : 20);
          const bx = x + ox;
          const by = y + oy;
          const isBud = rng() < 0.24;
          if (!canPlaceBlossom(bx, by, isBud ? 7 : 9.5)) continue;
          const tr = rng();
          blossoms.push({
            x: bx,
            y: by,
            r: isBud ? 3.2 + rng() * 1.6 : 6.5 + rng() * 6.0,
            rot: rng() * Math.PI * 2,
            delay: baseDelay + i * 0.1 + rng() * 0.18,
            dur: 0.68 + rng() * 0.28,
            progress: reducedMotion ? 1 : 0,
            isBud,
            tone: tr < 0.36 ? 0 : tr < 0.76 ? 1 : 2,
            jitter: Array.from({ length: 5 }, () => (rng() - 0.5) * 0.22),
          });
        }
        // Tender spring green leaves beside flower cluster
        const leafCount = dense ? (rng() < 0.5 ? 2 : 1) : rng() < 0.78 ? 1 : 0;
        for (let i = 0; i < leafCount; i++) {
          leaves.push({
            x: x + (rng() - 0.5) * 14,
            y: y + (rng() - 0.5) * 12,
            angle: rng() * Math.PI * 2,
            len: 9.5 + rng() * 8,
            delay: baseDelay + 0.16 + rng() * 0.22,
            progress: reducedMotion ? 1 : 0,
            tone: rng() < 0.5 ? 0 : 1,
          });
        }
      };

      const decorateBranch = (b: TreeBranch, density: number, denseTips: boolean) => {
        const n = b.pts.length;
        if (n < 4) return;
        for (let i = 2; i < n - 1; i++) {
          const u = i / (n - 1);
          if (b.depth === 0 && u < 0.1) continue;
          if (rng() < density) {
            const p = b.pts[i];
            const timing = b.delay + b.duration * Math.min(1, u * 1.02) + 0.06;
            addBlossomCluster(p.x, p.y, timing, false);
          }
        }
        const tip = b.pts[n - 1];
        addBlossomCluster(tip.x, tip.y, b.delay + b.duration + 0.04, denseTips);
      };

      const innerW = Math.max(240, width - PAD_X * 2);
      const innerH = Math.max(260, height - PAD_Y * 2);
      const bandCount = Math.max(1, Math.round(innerH / 230));
      const boughs: TreeBranch[] = [];

      // Weave a thick, gnarled primary peach bough across every height band
      // so the tree scales organically from 4 cards to 40+ cards.
      for (let bandIdx = 0; bandIdx < bandCount; bandIdx++) {
        const leftToRight = bandIdx % 2 === 0;
        const bandCenterY =
          PAD_Y + ((bandIdx + 0.5) / bandCount) * innerH;
        const clampY = (y: number) =>
          Math.max(PAD_Y * 0.65, Math.min(height - PAD_Y * 0.65, y));

        let anchors: Array<{ x: number; y: number }>;
        if (bandIdx === 0) {
          anchors = [
            { x: 4, y: clampY(bandCenterY + (rng() - 0.5) * 44) },
            { x: PAD_X + innerW * 0.24, y: clampY(bandCenterY - 26 + (rng() - 0.5) * 34) },
            { x: PAD_X + innerW * 0.54, y: clampY(bandCenterY + 30 + (rng() - 0.5) * 36) },
            { x: PAD_X + innerW * 0.82, y: clampY(bandCenterY - 22 + (rng() - 0.5) * 30) },
            { x: width - 10, y: clampY(bandCenterY + (rng() - 0.5) * 38) },
          ];
        } else {
          const prev = boughs[boughs.length - 1];
          const attachFrac = leftToRight
            ? 0.2 + rng() * 0.22
            : 0.58 + rng() * 0.22;
          const attachPt =
            prev.pts[
              Math.min(prev.pts.length - 2, Math.floor(prev.pts.length * attachFrac))
            ];
          if (leftToRight) {
            anchors = [
              { x: attachPt.x, y: attachPt.y },
              { x: Math.max(14, attachPt.x + innerW * 0.14), y: clampY(bandCenterY - 22 + (rng() - 0.5) * 32) },
              { x: PAD_X + innerW * 0.58, y: clampY(bandCenterY + 26 + (rng() - 0.5) * 34) },
              { x: width - 12, y: clampY(bandCenterY - 12 + (rng() - 0.5) * 38) },
            ];
          } else {
            anchors = [
              { x: attachPt.x, y: attachPt.y },
              { x: Math.min(width - 14, attachPt.x - innerW * 0.14), y: clampY(bandCenterY - 22 + (rng() - 0.5) * 32) },
              { x: PAD_X + innerW * 0.42, y: clampY(bandCenterY + 26 + (rng() - 0.5) * 34) },
              { x: 12, y: clampY(bandCenterY - 12 + (rng() - 0.5) * 38) },
            ];
          }
        }

        const isMain = bandIdx === 0;
        const startW = isMain ? 24 : Math.max(10.5, 16.5 - bandIdx * 1.1);
        const endW = isMain ? 8.2 : Math.max(3.6, 5.2 - bandIdx * 0.25);
        const delay = bandIdx * 0.42;
        const duration = isMain ? 2.05 : 1.75;
        const bough = addBranch(
          anchors,
          startW,
          endW,
          isMain ? 0 : 1,
          delay,
          duration,
          isMain ? 10 : 8.5,
        );
        boughs.push(bough);
        decorateBranch(bough, isMain ? 0.18 : 0.22, true);
      }

      // Sprout lush curving secondary twigs and sub-twigs along every band bough
      const twigsPerBough = Math.max(5, Math.round(innerW / 145));
      for (const bough of boughs) {
        const sourcePts = bough.pts;
        for (let i = 0; i < twigsPerBough; i++) {
          const u = 0.08 + (0.86 * i) / Math.max(1, twigsPerBough - 1);
          const idx = Math.min(
            sourcePts.length - 2,
            Math.floor(u * (sourcePts.length - 1)),
          );
          const origin = sourcePts[idx];
          const goUp = (i + bough.depth) % 2 === 0;
          const reachX = (rng() - 0.32) * 165;
          const reachY = (goUp ? -1 : 1) * (54 + rng() * 112);
          const endX = Math.max(12, Math.min(width - 12, origin.x + reachX));
          const endY = Math.max(12, Math.min(height - 12, origin.y + reachY));
          const midX = (origin.x + endX) * 0.5 + (rng() - 0.5) * 52;
          const midY =
            (origin.y + endY) * 0.5 + (goUp ? -18 : 18) + (rng() - 0.5) * 30;
          const startDelay = bough.delay + 0.3 + u * 1.15 + rng() * 0.2;
          const twig = addBranch(
            [
              { x: origin.x, y: origin.y },
              { x: midX, y: midY },
              { x: endX, y: endY },
            ],
            Math.max(3.6, origin.w * 0.52),
            1.1,
            2,
            startDelay,
            1.0 + rng() * 0.5,
            5.5,
          );
          decorateBranch(twig, 0.34, true);

          // Fine tertiary sub-twig branching off mid-point for rich natural canopy
          if (twig.pts.length > 6 && rng() < 0.72) {
            const subOrigin = twig.pts[Math.floor(twig.pts.length * (0.42 + rng() * 0.22))];
            const subX = Math.max(10, Math.min(width - 10, subOrigin.x + (rng() - 0.5) * 90));
            const subY = Math.max(
              10,
              Math.min(height - 10, subOrigin.y + (goUp ? -1 : 1) * (28 + rng() * 52)),
            );
            const subTwig = addBranch(
              [
                { x: subOrigin.x, y: subOrigin.y },
                { x: (subOrigin.x + subX) * 0.5 + (rng() - 0.5) * 20, y: (subOrigin.y + subY) * 0.5 },
                { x: subX, y: subY },
              ],
              Math.max(2.0, subOrigin.w * 0.62),
              0.85,
              2,
              startDelay + 0.48,
              0.78,
              3.5,
            );
            decorateBranch(subTwig, 0.4, true);
          }
        }
      }

      // Every card sprouts 1–2 graceful flowering peach sprays around its corners/edges
      // so adding more cards automatically grows more branches and blossoms.
      for (const rect of cardRects) {
        const sprayCount = rng() < 0.55 ? 2 : 1;
        for (let s = 0; s < sprayCount; s++) {
          const pickRight = s === 0 ? rng() < 0.5 : rng() < 0.5;
          const pickTop = s === 0 ? rng() < 0.58 : rng() < 0.48;
          const startX = pickRight ? rect.right - 12 : rect.left + 12;
          const startY = pickTop ? rect.top + 10 : rect.bottom - 12;
          const dirX = pickRight ? 1 : -1;
          const dirY = pickTop ? -1 : 1;
          const endX = Math.max(
            10,
            Math.min(width - 10, startX + dirX * (26 + rng() * 44)),
          );
          const endY = Math.max(
            10,
            Math.min(height - 10, startY + dirY * (22 + rng() * 38)),
          );
          const twig = addBranch(
            [
              { x: startX, y: startY },
              {
                x: (startX + endX) * 0.5 + dirX * (6 + rng() * 10),
                y: (startY + endY) * 0.5 + dirY * (4 + rng() * 8),
              },
              { x: endX, y: endY },
            ],
            4.4,
            0.95,
            2,
            0.55 + Math.min(1.6, (rect.top / Math.max(1, height)) * 1.55) + s * 0.22,
            0.9,
            4.2,
          );
          decorateBranch(twig, 0.38, true);
        }
      }
    };

    const drawBranch = (b: TreeBranch, target: CanvasRenderingContext2D) => {
      if (b.growth <= 0.005 || b.pts.length < 2) return;
      const targetLen = b.growth * b.totalLen;
      target.lineCap = 'round';
      target.lineJoin = 'round';

      // Find visible tip index
      let lastIdx = 1;
      for (let i = 1; i < b.pts.length; i++) {
        lastIdx = i;
        if (b.cumLen[i] >= targetLen) break;
      }

      // Pass 1: Soft ambient shadow cast onto the light spring canvas
      if (b.depth <= 1) {
        target.save();
        target.translate(2.5, 4.5);
        for (let i = 1; i <= lastIdx; i++) {
          const p0 = b.pts[i - 1];
          const p1 = b.pts[i];
          target.strokeStyle = 'rgba(72, 46, 36, 0.1)';
          target.lineWidth = (p0.w + p1.w) * 0.52;
          target.beginPath();
          target.moveTo(p0.x, p0.y);
          target.lineTo(p1.x, p1.y);
          target.stroke();
        }
        target.restore();
      }

      // Pass 2: Deep peach-bark umber core
      for (let i = 1; i <= lastIdx; i++) {
        const p0 = b.pts[i - 1];
        const p1 = b.pts[i];
        target.strokeStyle = b.depth === 0 ? '#3A251D' : b.depth === 1 ? '#472E24' : '#583A2E';
        target.lineWidth = (p0.w + p1.w) * 0.5;
        target.beginPath();
        target.moveTo(p0.x, p0.y);
        target.lineTo(p1.x, p1.y);
        target.stroke();
      }

      // Pass 3: Warm reddish-brown sunlit bark ridge & dark shadow crevice
      if (b.depth <= 1) {
        for (let i = 1; i <= lastIdx; i++) {
          const p0 = b.pts[i - 1];
          const p1 = b.pts[i];
          const w = (p0.w + p1.w) * 0.5;
          if (w < 3.2) continue;
          const dx = p1.x - p0.x;
          const dy = p1.y - p0.y;
          const len = Math.hypot(dx, dy) || 1;
          const nx = -dy / len;
          const ny = dx / len;

          // Lit upper ridge
          target.strokeStyle = 'rgba(138, 92, 72, 0.42)';
          target.lineWidth = w * 0.28;
          target.beginPath();
          target.moveTo(p0.x - nx * w * 0.2, p0.y - ny * w * 0.2);
          target.lineTo(p1.x - nx * w * 0.2, p1.y - ny * w * 0.2);
          target.stroke();

          // Shaded underside
          target.strokeStyle = 'rgba(32, 18, 13, 0.38)';
          target.lineWidth = w * 0.2;
          target.beginPath();
          target.moveTo(p0.x + nx * w * 0.28, p0.y + ny * w * 0.28);
          target.lineTo(p1.x + nx * w * 0.28, p1.y + ny * w * 0.28);
          target.stroke();
        }

        // Authentic horizontal peach-bark lenticels (皮孔纹)
        target.strokeStyle = 'rgba(168, 122, 98, 0.48)';
        target.lineWidth = 0.9;
        for (const lt of b.lenticels) {
          if (lt.idx > lastIdx || lt.idx >= b.pts.length - 1) continue;
          const p = b.pts[lt.idx];
          const n = b.pts[lt.idx + 1];
          const dx = n.x - p.x;
          const dy = n.y - p.y;
          const len = Math.hypot(dx, dy) || 1;
          const nx = -dy / len;
          const ny = dx / len;
          const cx = p.x + nx * p.w * lt.off;
          const cy = p.y + ny * p.w * lt.off;
          target.beginPath();
          target.moveTo(cx - nx * lt.len * 0.5, cy - ny * lt.len * 0.5);
          target.lineTo(cx + nx * lt.len * 0.5, cy + ny * lt.len * 0.5);
          target.stroke();
        }
      }
    };

    const drawLeaf = (l: LeafNode, target: CanvasRenderingContext2D) => {
      if (l.progress <= 0.01) return;
      const s = easeOutBack(l.progress);
      target.save();
      target.translate(l.x, l.y);
      target.rotate(l.angle);
      target.scale(s, s);
      const grad = target.createLinearGradient(0, 0, l.len, 0);
      grad.addColorStop(0, l.tone === 0 ? '#4D7C3C' : '#5D8F47');
      grad.addColorStop(1, l.tone === 0 ? '#8BC36A' : '#A3D180');
      target.fillStyle = grad;
      target.beginPath();
      target.moveTo(0, 0);
      target.quadraticCurveTo(l.len * 0.45, -l.len * 0.34, l.len, 0);
      target.quadraticCurveTo(l.len * 0.45, l.len * 0.34, 0, 0);
      target.fill();
      target.strokeStyle = 'rgba(255, 255, 255, 0.35)';
      target.lineWidth = 0.6;
      target.beginPath();
      target.moveTo(0, 0);
      target.lineTo(l.len * 0.88, 0);
      target.stroke();
      target.restore();
    };

    const drawBlossom = (fl: BlossomNode, target: CanvasRenderingContext2D) => {
      if (fl.progress <= 0.01) return;
      const s = fl.isBud ? Math.min(1, fl.progress * 1.08) : easeOutBack(fl.progress);
      target.save();
      target.translate(fl.x, fl.y);
      target.rotate(fl.rot);
      target.scale(s, s);

      if (fl.isBud) {
        const g = target.createRadialGradient(-0.8, -1, 0.3, 0, 0, fl.r);
        g.addColorStop(0, '#FFD6E0');
        g.addColorStop(0.55, '#E26D8E');
        g.addColorStop(1, '#A63A59');
        target.fillStyle = g;
        target.beginPath();
        target.ellipse(0, 0, fl.r * 0.82, fl.r * 1.08, 0, 0, Math.PI * 2);
        target.fill();
        target.restore();
        return;
      }

      const outer = fl.tone === 0 ? '#E46A8E' : fl.tone === 1 ? '#F29BB2' : '#FAD0DC';
      const inner = fl.tone === 0 ? '#FFE2EA' : '#FFF4F7';

      for (let i = 0; i < 5; i++) {
        const ang = (i * Math.PI * 2) / 5 + fl.jitter[i];
        target.save();
        target.rotate(ang);
        target.translate(0, -fl.r * 0.56);
        const pg = target.createRadialGradient(0, fl.r * 0.3, 0.3, 0, 0, fl.r * 0.9);
        pg.addColorStop(0, inner);
        pg.addColorStop(0.58, outer);
        pg.addColorStop(1, outer);
        target.globalAlpha = 0.92;
        target.fillStyle = pg;
        target.beginPath();
        target.ellipse(0, 0, fl.r * 0.55, fl.r * 0.66, 0, 0, Math.PI * 2);
        target.fill();
        target.restore();
      }

      // Carmine peach-blossom center & delicate golden stamens
      target.globalAlpha = 0.95;
      target.fillStyle = '#9D2D50';
      target.beginPath();
      target.arc(0, 0, fl.r * 0.16, 0, Math.PI * 2);
      target.fill();
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI * 2) / 6 + 0.25;
        const len = fl.r * (0.36 + (i % 2) * 0.08);
        const x2 = Math.cos(a) * len;
        const y2 = Math.sin(a) * len;
        target.strokeStyle = 'rgba(255, 244, 214, 0.9)';
        target.lineWidth = 0.6;
        target.beginPath();
        target.moveTo(0, 0);
        target.lineTo(x2, y2);
        target.stroke();
        target.fillStyle = '#F59E0B';
        target.beginPath();
        target.arc(x2, y2, Math.max(0.6, fl.r * 0.07), 0, Math.PI * 2);
        target.fill();
      }

      target.restore();
    };

    const stepSimulation = (dt: number) => {
      elapsed += dt;
      for (const b of branches) {
        if (elapsed >= b.delay && b.growth < 1) {
          b.growth = easeOutCubic((elapsed - b.delay) / b.duration);
        }
      }
      for (const l of leaves) {
        if (elapsed >= l.delay && l.progress < 1) {
          l.progress = Math.min(1, l.progress + dt * 1.45);
        }
      }
      for (const fl of blossoms) {
        if (elapsed >= fl.delay && fl.progress < 1) {
          fl.progress = Math.min(1, fl.progress + dt / fl.dur);
        }
      }

      if (elapsed > 2.8 && blossoms.length > 0) {
        petalTimer += dt;
        if (petalTimer > 1.2 && driftPetals.length < 10) {
          petalTimer = 0;
          const open = blossoms.filter((f) => !f.isBud && f.progress > 0.85);
          if (open.length > 0) {
            const src = open[Math.floor(Math.random() * open.length)];
            driftPetals.push({
              x: src.x,
              y: src.y,
              vx: 14 + Math.random() * 22,
              vy: 18 + Math.random() * 20,
              size: 3.8 + Math.random() * 2.4,
              angle: Math.random() * Math.PI * 2,
              spin: (Math.random() - 0.5) * 2.4,
              phase: Math.random() * Math.PI * 2,
              alpha: 0.82,
              color: src.tone === 2 ? '#FAD0DC' : src.tone === 1 ? '#F29BB2' : '#E46A8E',
            });
          }
        }
      }

      for (let i = driftPetals.length - 1; i >= 0; i--) {
        const p = driftPetals[i];
        p.x += (p.vx + Math.sin(elapsed * 1.5 + p.phase) * 14) * dt;
        p.y += p.vy * dt;
        p.angle += p.spin * dt;
        if (p.y > height - 40) p.alpha -= dt * 0.65;
        if (p.alpha <= 0 || p.y > height + 16 || p.x > width + 16) {
          driftPetals.splice(i, 1);
        }
      }
    };

    const drawStaticLayers = (target: CanvasRenderingContext2D) => {
      target.clearRect(0, 0, width, height);
      for (const b of branches) drawBranch(b, target);
      for (const l of leaves) drawLeaf(l, target);
      for (const fl of blossoms) drawBlossom(fl, target);
    };

    const render = () => {
      if (!staticBaked) {
        const allDone =
          branches.every((b) => b.growth >= 1) &&
          leaves.every((l) => l.progress >= 1) &&
          blossoms.every((fl) => fl.progress >= 1);
        if (allDone && branches.length > 0) {
          const off = createOffscreenCanvas(width, height, dpr);
          if (off.ctx) {
            drawStaticLayers(off.ctx);
            staticCanvas = off.canvas;
            staticBaked = true;
          }
        }
      }

      ctx.clearRect(0, 0, width, height);
      if (staticBaked && staticCanvas) {
        ctx.drawImage(staticCanvas, 0, 0, width, height);
      } else {
        drawStaticLayers(ctx);
      }

      for (const p of driftPetals) {
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.angle);
        ctx.globalAlpha = p.alpha;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.ellipse(0, 0, p.size, p.size * 0.64, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    };

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      width = Math.max(260, rect.width);
      height = Math.max(260, rect.height);
      dpr = getAdaptiveDpr(width, height);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      buildTreeForCards();
      render();
    };

    const tick = (now: number) => {
      if (!document.hidden && isVisible) {
        const dt = Math.min(0.045, Math.max(0, (now - lastTime) / 1000));
        stepSimulation(dt);
        render();
      }
      lastTime = now;
      rafId = window.requestAnimationFrame(tick);
    };

    const onVis = () => {
      if (!document.hidden) lastTime = performance.now();
    };

    // Wait one frame for layout cards to settle before measuring card rects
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
      rafId = window.requestAnimationFrame(tick);
    }

    return () => {
      window.cancelAnimationFrame(initRaf);
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(resizeTimer);
      document.removeEventListener('visibilitychange', onVis);
      ro?.disconnect();
      io?.disconnect();
      staticCanvas = null;
    };
  }, [gridRef, layoutKey]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none select-none absolute -inset-x-10 -inset-y-8 z-[1] h-[calc(100%+4rem)] w-[calc(100%+5rem)]"
    />
  );
});
