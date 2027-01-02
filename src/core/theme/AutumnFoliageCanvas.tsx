import { memo, useEffect, useRef, type RefObject } from 'react';
import {
  createRng,
  easeOutCubic,
  getAdaptiveDpr,
  measureCardRects,
} from './canvasUtils';

type CardRect = ReturnType<typeof measureCardRects>[number];

interface AutumnFoliageCanvasProps {
  gridRef: RefObject<HTMLDivElement | null>;
  layoutKey: string;
}

type MidAutumnKind = 'mooncake' | 'lantern' | 'osmanthus_cluster';

interface MidAutumnItem {
  kind: MidAutumnKind;
  x: number;
  y: number;
  size: number;
  rot: number;
  swayOffset: number;
  swayVel: number;
  phase: number;
  alpha: number;
  delay: number;
  dur: number;
  growth: number;
  glint: number;
}

interface OsmanthusFloret {
  x: number;
  y: number;
  vx: number;
  vy: number;
  baseVX: number;
  baseVY: number;
  size: number;
  rot: number;
  spin: number;
  phase: number;
  alpha: number;
  color: string;
  cluster: boolean;
}

interface LiveRabbit {
  cardIdx: number;
  x: number;
  y: number;
  dir: 1 | -1;
  state: 'idle' | 'crouch' | 'hop' | 'land';
  timer: number;
  earTwitch: number;
  earTimer: number;
  hopStartX: number;
  hopStartY: number;
  hopEndX: number;
  hopEndY: number;
  hopTargetCard: number;
  hopDuration: number;
  hopArc: number;
  hopProgress: number;
  crouchCooldown: number;
  nextHopEndX: number;
  nextHopEndY: number;
  nextHopCard: number;
  nextHopArc: number;
  nextHopDur: number;
}

const PAD_X = 80;
const PAD_Y = 64;
const OSMANTHUS_COLORS = ['#F9D56E', '#F4BE46', '#FCE59B'];

function drawOsmanthusFloret(
  ctx: CanvasRenderingContext2D,
  size: number,
  color: string,
) {
  ctx.fillStyle = color;
  for (let k = 0; k < 4; k++) {
    ctx.save();
    ctx.rotate((k * Math.PI) / 2);
    ctx.beginPath();
    ctx.ellipse(size * 0.42, 0, size * 0.42, size * 0.34, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  // Warm cream center + subtle dark-olive calyx dot
  ctx.fillStyle = '#FFF9E0';
  ctx.beginPath();
  ctx.arc(0, 0, Math.max(0.9, size * 0.2), 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(107, 90, 40, 0.72)';
  ctx.beginPath();
  ctx.arc(0, 0, Math.max(0.45, size * 0.085), 0, Math.PI * 2);
  ctx.fill();
}

/**
 * Pre-renders a 64x64 top-down 12-petal scalloped golden-baked Cantonese mooncake sprite
 * so render loops only blit via drawImage without allocating gradients per frame.
 */
function createMooncakeSprite(): HTMLCanvasElement {
  const spriteSize = 64;
  const off = document.createElement('canvas');
  off.width = spriteSize;
  off.height = spriteSize;
  const ctx = off.getContext('2d');
  if (!ctx) return off;

  const size = 44;
  const r = size * 0.52;
  ctx.translate(spriteSize * 0.5, spriteSize * 0.5);

  ctx.save();
  ctx.translate(1.8, 2.6);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
  ctx.beginPath();
  ctx.arc(0, 0, r * 1.02, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  const petals = 12;
  ctx.fillStyle = '#D99443';
  ctx.beginPath();
  for (let i = 0; i < petals; i++) {
    const a = (i * Math.PI * 2) / petals;
    const px = Math.cos(a) * r * 0.86;
    const py = Math.sin(a) * r * 0.86;
    ctx.moveTo(px + r * 0.26, py);
    ctx.arc(px, py, r * 0.26, 0, Math.PI * 2);
  }
  ctx.fill();

  const crustGrad = ctx.createRadialGradient(-r * 0.2, -r * 0.2, 1, 0, 0, r * 0.96);
  crustGrad.addColorStop(0, '#F0BE74');
  crustGrad.addColorStop(0.62, '#D99443');
  crustGrad.addColorStop(1, '#B87228');
  ctx.fillStyle = crustGrad;
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.92, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = 'rgba(138, 76, 22, 0.42)';
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.66, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = '#EBB56A';
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.56, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = 'rgba(156, 88, 28, 0.45)';
  ctx.lineWidth = 0.65;
  ctx.beginPath();
  ctx.moveTo(-r * 0.36, 0);
  ctx.lineTo(r * 0.36, 0);
  ctx.moveTo(0, -r * 0.36);
  ctx.lineTo(0, r * 0.36);
  ctx.rect(-r * 0.22, -r * 0.22, r * 0.44, r * 0.44);
  ctx.stroke();

  return off;
}

/**
 * Warm glowing Mid-Autumn round paper lantern (中秋小花灯).
 */
function drawLantern(
  ctx: CanvasRenderingContext2D,
  size: number,
  elapsed: number,
  phase: number,
  glint: number,
) {
  const rx = size * 0.46;
  const ry = size * 0.42;
  const pulse = 0.86 + 0.14 * Math.sin(elapsed * 2.1 + phase) + glint * 0.28;

  const halo = ctx.createRadialGradient(0, 0, rx * 0.25, 0, 0, rx * 2.65);
  halo.addColorStop(0, `rgba(255, 206, 112, ${(0.52 * pulse).toFixed(3)})`);
  halo.addColorStop(0.5, `rgba(244, 168, 72, ${(0.2 * pulse).toFixed(3)})`);
  halo.addColorStop(1, 'rgba(244, 168, 72, 0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(0, 0, rx * 2.65, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = 'rgba(146, 94, 42, 0.55)';
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.moveTo(0, -ry - 9);
  ctx.lineTo(0, -ry - 1);
  ctx.stroke();

  ctx.strokeStyle = '#C97B2E';
  ctx.lineWidth = 1.2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, ry + 2);
  ctx.quadraticCurveTo(
    Math.sin(elapsed * 2.2 + phase) * 2.2,
    ry + 6.5,
    Math.sin(elapsed * 2.2 + phase) * 3.0,
    ry + 11,
  );
  ctx.stroke();

  const grad = ctx.createRadialGradient(0, -ry * 0.12, 1, 0, 0, rx * 1.15);
  grad.addColorStop(0, '#FFF0BA');
  grad.addColorStop(0.55, '#F4B86A');
  grad.addColorStop(1, '#E07A50');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = 'rgba(168, 86, 40, 0.28)';
  ctx.lineWidth = 0.6;
  ctx.beginPath();
  ctx.ellipse(0, 0, rx * 0.45, ry, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(0, -ry);
  ctx.lineTo(0, ry);
  ctx.stroke();

  ctx.fillStyle = '#9E622B';
  ctx.fillRect(-rx * 0.34, -ry - 2.2, rx * 0.68, 2.8);
  ctx.fillRect(-rx * 0.28, ry - 0.8, rx * 0.56, 2.6);
}

/**
 * Draws the live animated Jade Rabbit with feet anchored at (0, 0) in local space,
 * facing +X (flip with ctx.scale(-1, 1) for facing left).
 */
function drawLiveRabbit(
  ctx: CanvasRenderingContext2D,
  rabbit: LiveRabbit,
  groundY: number,
  drawY: number,
) {
  const airH = Math.max(0, groundY - drawY);
  const shadowScale = Math.max(0.35, 1 - airH / 38);
  const shadowAlpha = Math.max(0.08, 0.34 * shadowScale);

  // Soft contact shadow directly on the card's top rim
  ctx.save();
  ctx.translate(rabbit.x, groundY + 1);
  ctx.fillStyle = `rgba(12, 18, 34, ${shadowAlpha.toFixed(3)})`;
  ctx.beginPath();
  ctx.ellipse(0, 0, 9.5 * shadowScale, 2.2 * shadowScale, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.save();
  ctx.translate(rabbit.x, drawY);
  ctx.scale(rabbit.dir, 1);

  let scaleX = 1;
  let scaleY = 1;
  let bodyRot = 0;
  let earSweep = 0;
  let kickLegs = false;

  if (rabbit.state === 'crouch') {
    const k = Math.min(1, 1 - rabbit.timer / 0.14);
    scaleX = 1 + 0.18 * k;
    scaleY = 1 - 0.22 * k;
    bodyRot = 0.08 * k;
    earSweep = -0.35 * k;
  } else if (rabbit.state === 'hop') {
    const p = rabbit.hopProgress;
    // Ascending stretches upward/forward; descending tucks lightly
    const slope = (0.5 - p) * 2;
    scaleX = 1.12;
    scaleY = 0.92;
    bodyRot = -0.26 * slope;
    earSweep = -0.78;
    kickLegs = true;
  } else if (rabbit.state === 'land') {
    const k = Math.max(0, rabbit.timer / 0.16);
    scaleX = 1 + 0.16 * k;
    scaleY = 1 - 0.18 * k;
    earSweep = -0.28 * k;
  }

  ctx.scale(scaleX, scaleY);
  ctx.rotate(bodyRot);

  const earTwitch = rabbit.state === 'idle' ? rabbit.earTwitch : 0;

  // Far ear (behind head)
  ctx.save();
  ctx.translate(4.8, -12.6);
  ctx.rotate(-0.18 + earSweep + earTwitch * 0.6);
  ctx.fillStyle = '#F7F3EA';
  ctx.strokeStyle = 'rgba(182, 162, 134, 0.42)';
  ctx.lineWidth = 0.7;
  ctx.beginPath();
  ctx.ellipse(0, -4.6, 1.85, 5.2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // Fluffy cotton tail
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.arc(-8.4, -4.2, 2.7, 0, Math.PI * 2);
  ctx.fill();

  // Hind leg (kicked back during hop arc, tucked haunch when idle)
  ctx.fillStyle = '#F9F5EC';
  ctx.strokeStyle = 'rgba(182, 162, 134, 0.42)';
  ctx.lineWidth = 0.7;
  if (kickLegs) {
    ctx.save();
    ctx.translate(-5.8, -2.5);
    ctx.rotate(0.68);
    ctx.beginPath();
    ctx.ellipse(-3.6, 1.4, 4.6, 2.1, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  } else {
    ctx.beginPath();
    ctx.ellipse(-3.4, -2.2, 4.2, 2.7, -0.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Plump ivory-white body
  ctx.fillStyle = '#FFFDF9';
  ctx.beginPath();
  ctx.ellipse(-1.2, -5.6, 7.6, 5.6, -0.08, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Front paw
  if (kickLegs) {
    ctx.save();
    ctx.translate(4.8, -3.2);
    ctx.rotate(-0.45);
    ctx.beginPath();
    ctx.ellipse(1.6, 1.2, 2.8, 1.4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  } else {
    ctx.beginPath();
    ctx.ellipse(3.6, -1.2, 2.4, 1.35, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Near ear (with soft pink inner ear)
  ctx.save();
  ctx.translate(2.5, -12.8);
  ctx.rotate(-0.28 + earSweep - earTwitch);
  ctx.fillStyle = '#FFFDF9';
  ctx.beginPath();
  ctx.ellipse(0, -5.0, 2.0, 5.6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = 'rgba(242, 182, 178, 0.72)';
  ctx.beginPath();
  ctx.ellipse(0.15, -4.7, 0.95, 3.6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Rounded head
  ctx.fillStyle = '#FFFDF9';
  ctx.beginPath();
  ctx.arc(4.8, -9.8, 4.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Tiny dark eye + crisp highlight
  ctx.fillStyle = '#4A392B';
  ctx.beginPath();
  ctx.arc(6.6, -10.5, 0.95, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.arc(6.9, -10.8, 0.32, 0, Math.PI * 2);
  ctx.fill();

  // Tiny blush pink nose
  ctx.fillStyle = 'rgba(232, 152, 152, 0.85)';
  ctx.beginPath();
  ctx.arc(9.0, -9.3, 0.65, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

/**
 * Autumn · 中秋月圆 · 月饼 · 桂香 · 玉兔跃卡
 * Canvas 1 (z-[1], behind cards): Mooncakes, glowing paper lanterns, osmanthus clusters
 * in the outer margins + drifting golden 4-petal osmanthus blossoms.
 * Canvas 2 (z-[3], above cards): 1 live hopping Jade Rabbit along the top rims of Bento cards.
 */
export const AutumnFoliageCanvas = memo(function AutumnFoliageCanvas({
  gridRef,
  layoutKey,
}: AutumnFoliageCanvasProps) {
  const bgCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const rabbitCanvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const bgCanvas = bgCanvasRef.current;
    const rabbitCanvas = rabbitCanvasRef.current;
    const gridEl = gridRef.current;
    if (!bgCanvas || !rabbitCanvas || !gridEl) return;
    const bgCtx = bgCanvas.getContext('2d');
    const rCtx = rabbitCanvas.getContext('2d');
    if (!bgCtx || !rCtx) return;

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let width = 0;
    let height = 0;
    let dpr = 1;
    let rafId = 0;
    let lastTime = performance.now();
    let elapsed = 0;

    let items: MidAutumnItem[] = [];
    let drifting: OsmanthusFloret[] = [];
    let cardRects: CardRect[] = [];
    let rabbit: LiveRabbit | null = null;

    let pointerX = -9999;
    let pointerY = -9999;
    let prevPX = -9999;
    let pointerActive = false;
    let cachedRect: DOMRect | null = null;
    let isVisible = true;
    let hasBuilt = false;
    const mooncakeSprite = createMooncakeSprite();

    const refreshRect = () => {
      cachedRect = bgCanvas.getBoundingClientRect();
    };

    const spawnRabbit = () => {
      if (cardRects.length === 0) {
        rabbit = null;
        return;
      }
      // Prefer a card near the upper-middle of the grid with decent width
      const wideIndices = cardRects
        .map((r, i) => ({ r, i }))
        .filter(({ r }) => r.right - r.left >= 110);
      const chosen =
        wideIndices.length > 0
          ? wideIndices[Math.min(wideIndices.length - 1, Math.floor(wideIndices.length * 0.2))]
          : { r: cardRects[0], i: 0 };
      const r = chosen.r;
      const startX = r.left + Math.min(48, (r.right - r.left) * 0.35);
      rabbit = {
        cardIdx: chosen.i,
        x: startX,
        y: r.top,
        dir: 1,
        state: 'idle',
        timer: 2.2,
        earTwitch: 0,
        earTimer: 2.8,
        hopStartX: startX,
        hopStartY: r.top,
        hopEndX: startX,
        hopEndY: r.top,
        hopTargetCard: chosen.i,
        hopDuration: 0.48,
        hopArc: 22,
        hopProgress: 0,
        crouchCooldown: 0,
        nextHopEndX: startX,
        nextHopEndY: r.top,
        nextHopCard: chosen.i,
        nextHopArc: 22,
        nextHopDur: 0.48,
      };
    };

    const buildScene = () => {
      const rng = createRng(20260925);
      items = [];
      drifting = [];
      elapsed = 0;

      cardRects = measureCardRects(gridEl, PAD_X, PAD_Y);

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

      const tryPlace = (px: number, py: number, kind: MidAutumnKind, size: number) => {
        if (px < 22 || px > width - 22 || py < 22 || py > height - 22) return false;
        if (isInsideAnyCard(px, py, size * 0.56 + 4)) return false;
        if (isTooClose(px, py, kind === 'mooncake' ? 48 : 40)) return false;

        items.push({
          kind,
          x: px,
          y: py,
          size,
          rot: kind === 'mooncake' ? rng() * Math.PI * 2 : 0,
          swayOffset: 0,
          swayVel: 0,
          phase: rng() * Math.PI * 2,
          alpha: 0.94,
          delay: items.length * 0.06,
          dur: 0.72 + rng() * 0.32,
          growth: reducedMotion || hasBuilt ? 1 : 0,
          glint: 0,
        });
        return true;
      };

      const sideSeq: MidAutumnKind[] = [
        'lantern',
        'mooncake',
        'osmanthus_cluster',
        'mooncake',
        'lantern',
        'osmanthus_cluster',
        'mooncake',
      ];
      let sIdx = 0;

      for (let i = 0; i < 6; i++) {
        const y = 84 + (i / 5) * Math.max(120, height - 180) + (rng() - 0.5) * 28;
        const leftX = 34 + rng() * 26;
        const rightX = width - 34 - rng() * 26;

        const kL = sideSeq[sIdx++ % sideSeq.length];
        const kR = sideSeq[sIdx++ % sideSeq.length];
        const szL = kL === 'mooncake' ? 23 + rng() * 5 : kL === 'lantern' ? 19 + rng() * 5 : 16;
        const szR = kR === 'mooncake' ? 23 + rng() * 5 : kR === 'lantern' ? 19 + rng() * 5 : 16;

        tryPlace(leftX, y, kL, szL);
        tryPlace(rightX, y + (rng() - 0.5) * 38, kR, szR);
      }

      // Top margin Mid-Autumn accents
      const topKinds: MidAutumnKind[] = ['lantern', 'mooncake', 'osmanthus_cluster', 'mooncake'];
      for (let i = 0; i < 4; i++) {
        const x = 110 + (i / 3) * Math.max(140, width - 220) + (rng() - 0.5) * 36;
        const y = 30 + rng() * 16;
        const kind = topKinds[i % topKinds.length];
        const size = kind === 'mooncake' ? 24 : kind === 'lantern' ? 20 : 16;
        tryPlace(x, y, kind, size);
      }

      // Drifting 4-petal golden osmanthus florets across the grid (6–9px, with 2-floret clusters)
      const osCount = width < 640 ? 11 : 15;
      for (let i = 0; i < osCount; i++) {
        const baseVX = 10 + rng() * 14;
        const baseVY = 9 + rng() * 13;
        drifting.push({
          x: rng() * width,
          y: rng() * height,
          vx: baseVX,
          vy: baseVY,
          baseVX,
          baseVY,
          size: 6.0 + rng() * 3.0,
          rot: rng() * Math.PI * 2,
          spin: (rng() - 0.5) * 1.9,
          phase: rng() * Math.PI * 2,
          alpha: 0.62 + rng() * 0.28,
          color: OSMANTHUS_COLORS[i % OSMANTHUS_COLORS.length],
          cluster: i % 4 === 0,
        });
      }

      if (rabbit && cardRects[rabbit.cardIdx]) {
        const cur = cardRects[rabbit.cardIdx];
        const minX = cur.left + 24;
        const maxX = Math.max(minX, cur.right - 24);
        rabbit.x = Math.max(minX, Math.min(maxX, rabbit.x));
        rabbit.y = cur.top;
      } else {
        spawnRabbit();
      }
      hasBuilt = true;
    };

    const scheduleHop = (rb: LiveRabbit, fleeFromX?: number) => {
      const cur = cardRects[rb.cardIdx];
      if (!cur) return;

      const margin = 24;
      const minX = cur.left + margin;
      const maxX = Math.max(minX, cur.right - margin);

      // Occasionally leap across a small horizontal gap to a neighboring card's top rim
      const tryNeighbor =
        fleeFromX !== undefined
          ? (fleeFromX < rb.x && maxX - rb.x < 38) || (fleeFromX > rb.x && rb.x - minX < 38)
          : Math.random() < 0.3;

      if (tryNeighbor && cardRects.length > 1) {
        const dirPref =
          fleeFromX !== undefined ? (rb.x >= fleeFromX ? 1 : -1) : Math.random() < 0.5 ? 1 : -1;
        let bestIdx = -1;
        let bestScore = Infinity;
        for (let i = 0; i < cardRects.length; i++) {
          if (i === rb.cardIdx) continue;
          const nr = cardRects[i];
          const dy = Math.abs(nr.top - cur.top);
          if (dy > 130) continue;
          const gap =
            dirPref > 0 ? nr.left - cur.right : cur.left - nr.right;
          if (gap < -12 || gap > 140) continue;
          const score = Math.abs(gap) + dy * 1.1;
          if (score < bestScore) {
            bestScore = score;
            bestIdx = i;
          }
        }
        if (bestIdx >= 0) {
          const nr = cardRects[bestIdx];
          const nMinX = nr.left + margin;
          const nMaxX = Math.max(nMinX, nr.right - margin);
          const targetX =
            dirPref > 0
              ? Math.min(nMaxX, nMinX + 8 + Math.random() * 24)
              : Math.max(nMinX, nMaxX - 8 - Math.random() * 24);
          rb.dir = targetX >= rb.x ? 1 : -1;
          rb.nextHopEndX = targetX;
          rb.nextHopEndY = nr.top;
          rb.nextHopCard = bestIdx;
          rb.nextHopArc = 22 + Math.min(10, Math.abs(nr.top - cur.top) * 0.14);
          rb.nextHopDur = 0.54;
          rb.state = 'crouch';
          rb.timer = 0.14;
          return;
        }
      }

      // Otherwise hop along the current card's top rim
      let hopDir: 1 | -1;
      if (fleeFromX !== undefined) {
        hopDir = rb.x >= fleeFromX ? 1 : -1;
        if (hopDir > 0 && maxX - rb.x < 16) hopDir = -1;
        if (hopDir < 0 && rb.x - minX < 16) hopDir = 1;
      } else {
        hopDir = Math.random() < 0.5 ? 1 : -1;
        if (hopDir > 0 && maxX - rb.x < 28) hopDir = -1;
        if (hopDir < 0 && rb.x - minX < 28) hopDir = 1;
      }

      const dist = 36 + Math.random() * 44;
      const targetX = Math.max(minX, Math.min(maxX, rb.x + hopDir * dist));
      if (Math.abs(targetX - rb.x) < 10) {
        rb.timer = 1.6;
        return;
      }
      rb.dir = targetX >= rb.x ? 1 : -1;
      rb.nextHopEndX = targetX;
      rb.nextHopEndY = cur.top;
      rb.nextHopCard = rb.cardIdx;
      rb.nextHopArc = 18 + Math.random() * 8;
      rb.nextHopDur = 0.42 + Math.random() * 0.1;
      rb.state = 'crouch';
      rb.timer = 0.14;
    };

    const stepRabbit = (dt: number) => {
      if (!rabbit || cardRects.length === 0) return;
      const rb = rabbit;
      if (rb.crouchCooldown > 0) rb.crouchCooldown = Math.max(0, rb.crouchCooldown - dt);

      if (rb.state === 'idle') {
        // Gentle ear twitch while resting
        rb.earTimer -= dt;
        if (rb.earTimer <= 0) {
          rb.earTwitch = 0.18;
          rb.earTimer = 2.4 + Math.random() * 3.2;
        }
        if (rb.earTwitch > 0) {
          rb.earTwitch = Math.max(0, rb.earTwitch - dt * 1.1);
        }

        // Playfully hop away if cursor gets close
        if (pointerActive && rb.crouchCooldown <= 0) {
          const pd = Math.hypot(pointerX - rb.x, pointerY - (rb.y - 8));
          if (pd < 90) {
            rb.crouchCooldown = 0.7;
            scheduleHop(rb, pointerX);
            return;
          }
        }

        rb.timer -= dt;
        if (rb.timer <= 0) {
          scheduleHop(rb);
        }
      } else if (rb.state === 'crouch') {
        rb.timer -= dt;
        if (rb.timer <= 0) {
          rb.state = 'hop';
          rb.hopStartX = rb.x;
          rb.hopStartY = rb.y;
          rb.hopEndX = rb.nextHopEndX;
          rb.hopEndY = rb.nextHopEndY;
          rb.hopTargetCard = rb.nextHopCard;
          rb.hopArc = rb.nextHopArc;
          rb.hopDuration = rb.nextHopDur;
          rb.hopProgress = 0;
        }
      } else if (rb.state === 'hop') {
        rb.hopProgress += dt / rb.hopDuration;
        if (rb.hopProgress >= 1) {
          rb.hopProgress = 1;
          rb.x = rb.hopEndX;
          rb.y = rb.hopEndY;
          rb.cardIdx = rb.hopTargetCard;
          rb.state = 'land';
          rb.timer = 0.16;
        } else {
          const t = rb.hopProgress;
          rb.x = rb.hopStartX + (rb.hopEndX - rb.hopStartX) * t;
          rb.y = rb.hopStartY + (rb.hopEndY - rb.hopStartY) * t;
        }
      } else if (rb.state === 'land') {
        rb.timer -= dt;
        if (rb.timer <= 0) {
          rb.state = 'idle';
          rb.timer = 1.8 + Math.random() * 2.4;
        }
      }
    };

    const stepSimulation = (dt: number) => {
      elapsed += dt;
      const moveDX = pointerActive && prevPX > -9000 ? pointerX - prevPX : 0;
      prevPX = pointerX;

      for (const it of items) {
        if (elapsed >= it.delay && it.growth < 1) {
          it.growth = easeOutCubic((elapsed - it.delay) / it.dur);
        }
        if (it.glint > 0) {
          it.glint = Math.max(0, it.glint - dt * 1.4);
        }

        if (pointerActive) {
          const d = Math.hypot(it.x - pointerX, it.y - pointerY);
          if (d < 88) {
            it.glint = Math.max(it.glint, 0.85);
            if (it.kind === 'lantern' && d < 64) {
              const pushDir = it.x >= pointerX ? 1 : -1;
              it.swayVel += (moveDX * 0.08 + pushDir * 2.1) * dt;
            }
          }
        }

        if (it.kind === 'lantern' && (Math.abs(it.swayOffset) > 0.001 || Math.abs(it.swayVel) > 0.001)) {
          const acc = -11 * it.swayOffset - 3.4 * it.swayVel;
          it.swayVel += acc * dt;
          it.swayOffset += it.swayVel * dt;
          it.swayOffset = Math.max(-0.34, Math.min(0.34, it.swayOffset));
        }
      }

      for (const f of drifting) {
        if (pointerActive) {
          const dx = f.x - pointerX;
          const dy = f.y - pointerY;
          const dist = Math.hypot(dx, dy);
          if (dist < 110 && dist > 0.5) {
            const inf = (1 - dist / 110) * 0.9;
            f.vx += ((dx / dist) * 52 + moveDX * 2.0) * inf * dt;
            f.vy += (dy / dist) * 38 * inf * dt;
          }
        }
        const damp = Math.min(1, dt * 1.8);
        f.vx += (f.baseVX - f.vx) * damp;
        f.vy += (f.baseVY - f.vy) * damp;
        f.x += (f.vx + Math.sin(elapsed * 0.95 + f.phase) * 12) * dt;
        f.y += f.vy * dt;
        f.rot += f.spin * dt;
        if (f.y > height + 16) {
          f.y = -12;
          f.x = Math.random() * width;
        }
        if (f.x > width + 18) f.x = -14;
        if (f.x < -18) f.x = width + 14;
      }

      stepRabbit(dt);
    };

    const render = () => {
      bgCtx.clearRect(0, 0, width, height);
      rCtx.clearRect(0, 0, width, height);

      for (const it of items) {
        if (it.growth <= 0.02) continue;
        bgCtx.save();
        bgCtx.translate(it.x, it.y);
        const gentleSway =
          it.kind === 'lantern' && !reducedMotion
            ? Math.sin(elapsed * 1.15 + it.phase) * 0.07 + it.swayOffset
            : 0;
        bgCtx.rotate(it.rot + gentleSway);
        const sc = 0.72 + 0.28 * it.growth;
        bgCtx.scale(sc, sc);
        bgCtx.globalAlpha = it.alpha * Math.min(1, it.growth * 1.25);

        switch (it.kind) {
          case 'mooncake': {
            const drawSize = (it.size / 44) * 64;
            bgCtx.drawImage(mooncakeSprite, -drawSize * 0.5, -drawSize * 0.5, drawSize, drawSize);
            break;
          }
          case 'lantern':
            drawLantern(bgCtx, it.size, elapsed, it.phase, it.glint);
            break;
          case 'osmanthus_cluster':
            bgCtx.save();
            bgCtx.translate(-6, -3);
            drawOsmanthusFloret(bgCtx, 6.2, '#F9D56E');
            bgCtx.restore();
            bgCtx.save();
            bgCtx.translate(6, -1);
            bgCtx.rotate(0.6);
            drawOsmanthusFloret(bgCtx, 5.4, '#FCE59B');
            bgCtx.restore();
            bgCtx.save();
            bgCtx.translate(0, 6);
            bgCtx.rotate(1.1);
            drawOsmanthusFloret(bgCtx, 4.8, '#F4BE46');
            bgCtx.restore();
            break;
        }

        if (it.glint > 0.05 && it.kind !== 'lantern') {
          bgCtx.globalAlpha = it.glint * 0.82;
          bgCtx.strokeStyle = '#FFFDF0';
          bgCtx.lineWidth = 0.9;
          const gr = 4 + it.glint * 4;
          bgCtx.beginPath();
          bgCtx.moveTo(-gr, 0);
          bgCtx.lineTo(gr, 0);
          bgCtx.moveTo(0, -gr);
          bgCtx.lineTo(0, gr);
          bgCtx.stroke();
        }
        bgCtx.restore();
      }

      for (const f of drifting) {
        const shimmer = 0.78 + 0.22 * Math.sin(elapsed * 1.9 + f.phase);
        bgCtx.save();
        bgCtx.translate(f.x, f.y);
        bgCtx.rotate(f.rot);
        bgCtx.globalAlpha = f.alpha * shimmer;
        drawOsmanthusFloret(bgCtx, f.size, f.color);
        if (f.cluster) {
          bgCtx.save();
          bgCtx.translate(f.size * 0.92, f.size * 0.36);
          bgCtx.rotate(0.65);
          drawOsmanthusFloret(bgCtx, f.size * 0.72, '#FCE59B');
          bgCtx.restore();
        }
        bgCtx.restore();
      }

      bgCtx.globalAlpha = 1;

      // Foreground live hopping Jade Rabbit sitting atop Bento cards
      if (rabbit) {
        const groundY = rabbit.y;
        const arcOffset =
          rabbit.state === 'hop'
            ? 4 * rabbit.hopArc * rabbit.hopProgress * (1 - rabbit.hopProgress)
            : 0;
        drawLiveRabbit(rCtx, rabbit, groundY, groundY - arcOffset);
      }
    };

    const resize = () => {
      const rect = bgCanvas.getBoundingClientRect();
      cachedRect = rect;
      width = Math.max(260, rect.width);
      height = Math.max(260, rect.height);
      dpr = getAdaptiveDpr(width, height);
      bgCanvas.width = Math.round(width * dpr);
      bgCanvas.height = Math.round(height * dpr);
      bgCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
      rabbitCanvas.width = Math.round(width * dpr);
      rabbitCanvas.height = Math.round(height * dpr);
      rCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
      buildScene();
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

    const onPointerMove = (e: PointerEvent) => {
      const rect = cachedRect ?? bgCanvas.getBoundingClientRect();
      cachedRect = rect;
      const nx = e.clientX - rect.left;
      const ny = e.clientY - rect.top;
      pointerX = nx;
      pointerY = ny;
      pointerActive = nx >= 0 && nx <= rect.width && ny >= 0 && ny <= rect.height;
    };

    const onPointerLeave = () => {
      pointerActive = false;
      prevPX = -9999;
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
    io?.observe(bgCanvas);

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
    };
  }, [gridRef, layoutKey]);

  return (
    <>
      <canvas
        ref={bgCanvasRef}
        aria-hidden="true"
        className="pointer-events-none select-none absolute -inset-x-20 -inset-y-16 z-[1] h-[calc(100%+8rem)] w-[calc(100%+10rem)]"
      />
      <canvas
        ref={rabbitCanvasRef}
        aria-hidden="true"
        className="pointer-events-none select-none absolute -inset-x-20 -inset-y-16 z-[3] h-[calc(100%+8rem)] w-[calc(100%+10rem)]"
      />
    </>
  );
});
