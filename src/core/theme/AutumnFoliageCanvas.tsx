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

interface AutumnFoliageCanvasProps {
  gridRef: RefObject<HTMLDivElement | null>;
  layoutKey: string;
}

interface AutumnBough {
  pts: SplinePt[];
  cumLen: number[];
  totalLen: number;
  depth: number;
  swayPhase: number;
  swayAmp: number;
  delay: number;
  dur: number;
  growth: number;
  originX: number;
  originY: number;
}

interface CanopyLeaf {
  boughIdx: number;
  ptIdx: number;
  offsetX: number;
  offsetY: number;
  size: number;
  rot: number;
  tone: number; // 0 deep crimson, 1 fiery vermilion, 2 sunlit amber-orange, 3 warm autumn gold
  phase: number;
  delay: number;
  dur: number;
  progress: number;
}

interface GroundLeaf {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  rot: number;
  spin: number;
  tone: number; // 0..3
  phase: number;
  state: 'settled' | 'falling' | 'swirling';
  targetY: number;
  flutterAmp: number;
  alpha: number;
  age: number;
}

const PAD_X = 80;
const PAD_Y = 64;

/**
 * Draw a botanical 5-lobed Japanese maple leaf ("五裂红枫叶") with flowing curves and 4-tone autumn wash.
 */
function drawMapleLeaf(
  ctx: CanvasRenderingContext2D,
  size: number,
  tone: number,
  shadowAlpha: number,
) {
  const traceMaple = () => {
    const lobes = [
      { ang: -Math.PI * 0.5 - 1.52, len: 0.58 },
      { ang: -Math.PI * 0.5 - 0.78, len: 0.88 },
      { ang: -Math.PI * 0.5, len: 1.06 },
      { ang: -Math.PI * 0.5 + 0.78, len: 0.88 },
      { ang: -Math.PI * 0.5 + 1.52, len: 0.58 },
    ];
    ctx.beginPath();
    ctx.moveTo(0, size * 0.18);
    for (let i = 0; i < lobes.length; i++) {
      const l = lobes[i];
      const tipX = Math.cos(l.ang) * size * l.len;
      const tipY = Math.sin(l.ang) * size * l.len;
      const spread = i === 2 ? 0.24 : 0.21;
      const c1X = Math.cos(l.ang - spread) * size * l.len * 0.56;
      const c1Y = Math.sin(l.ang - spread) * size * l.len * 0.56;
      const c2X = Math.cos(l.ang + spread) * size * l.len * 0.56;
      const c2Y = Math.sin(l.ang + spread) * size * l.len * 0.56;

      ctx.quadraticCurveTo(c1X, c1Y, tipX, tipY);
      if (i < lobes.length - 1) {
        const midAng = (l.ang + lobes[i + 1].ang) * 0.5;
        const notchR = size * 0.26;
        ctx.quadraticCurveTo(c2X, c2Y, Math.cos(midAng) * notchR, Math.sin(midAng) * notchR);
      } else {
        ctx.quadraticCurveTo(c2X, c2Y, 0, size * 0.18);
      }
    }
    ctx.closePath();
  };

  if (shadowAlpha > 0) {
    ctx.save();
    ctx.translate(1.8, 3.2);
    traceMaple();
    ctx.fillStyle = `rgba(82, 32, 16, ${shadowAlpha.toFixed(3)})`;
    ctx.fill();
    ctx.restore();
  }

  // Slender curved stem
  ctx.strokeStyle = 'rgba(116, 48, 28, 0.72)';
  ctx.lineWidth = Math.max(0.7, size * 0.06);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, size * 0.16);
  ctx.quadraticCurveTo(size * 0.06, size * 0.42, -size * 0.02, size * 0.58);
  ctx.stroke();

  const grad = ctx.createRadialGradient(0, size * 0.05, size * 0.08, 0, -size * 0.3, size * 1.1);
  if (tone === 0) {
    // Deep crimson-scarlet
    grad.addColorStop(0, '#CF4A28');
    grad.addColorStop(0.54, '#B02A22');
    grad.addColorStop(1, '#8F1E1E');
  } else if (tone === 1) {
    // Fiery vermilion-orange
    grad.addColorStop(0, '#E66026');
    grad.addColorStop(0.54, '#CE4122');
    grad.addColorStop(1, '#B63020');
  } else if (tone === 2) {
    // Sunlit amber-orange
    grad.addColorStop(0, '#F0A432');
    grad.addColorStop(0.52, '#E27B28');
    grad.addColorStop(1, '#D45822');
  } else {
    // Warm autumn gold
    grad.addColorStop(0, '#F4BE42');
    grad.addColorStop(0.55, '#E99D2F');
    grad.addColorStop(1, '#DE7E24');
  }

  traceMaple();
  ctx.fillStyle = grad;
  ctx.fill();

  // Delicate palmate veins
  ctx.save();
  ctx.clip();
  ctx.strokeStyle = 'rgba(255, 226, 176, 0.28)';
  ctx.lineWidth = Math.max(0.45, size * 0.032);
  const veinAngles = [
    -Math.PI * 0.5 - 1.52,
    -Math.PI * 0.5 - 0.78,
    -Math.PI * 0.5,
    -Math.PI * 0.5 + 0.78,
    -Math.PI * 0.5 + 1.52,
  ];
  const veinLens = [0.5, 0.78, 0.94, 0.78, 0.5];
  for (let i = 0; i < veinAngles.length; i++) {
    ctx.beginPath();
    ctx.moveTo(0, size * 0.14);
    ctx.lineTo(
      Math.cos(veinAngles[i]) * size * veinLens[i],
      Math.sin(veinAngles[i]) * size * veinLens[i],
    );
    ctx.stroke();
  }
  ctx.restore();
}

export const AutumnFoliageCanvas = memo(function AutumnFoliageCanvas({
  gridRef,
  layoutKey,
}: AutumnFoliageCanvasProps) {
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
    let spawnTimer = 0;

    let boughs: AutumnBough[] = [];
    let canopyLeaves: CanopyLeaf[] = [];
    let groundLeaves: GroundLeaf[] = [];
    let settledAnchors: Array<{ x: number; y: number }> = [];
    let settledCap = 36;

    // Track pointer position & velocity for interactive breeze scattering
    let pointerX = -9999;
    let pointerY = -9999;
    let prevPointerX = -9999;
    let prevPointerY = -9999;
    let pointerActive = false;
    let cachedRect: DOMRect | null = null;
    let isVisible = true;

    // Pre-render 4 crisp 2x Japanese maple leaf sprites (eliminates per-leaf clip & gradient allocations)
    const SPRITE_HALF = 44;
    const SPRITE_SCALE = 2;
    const mapleSprites: HTMLCanvasElement[] = [0, 1, 2, 3].map((tone) => {
      const off = createOffscreenCanvas(SPRITE_HALF * 2, SPRITE_HALF * 2, SPRITE_SCALE);
      if (off.ctx) {
        off.ctx.translate(SPRITE_HALF, SPRITE_HALF);
        drawMapleLeaf(off.ctx, 28, tone, 0.12);
      }
      return off.canvas;
    });

    const drawMapleSprite = (size: number, tone: number) => {
      const sprite = mapleSprites[tone] ?? mapleSprites[0];
      const drawR = (size / 28) * SPRITE_HALF;
      ctx.drawImage(sprite, -drawR, -drawR, drawR * 2, drawR * 2);
    };

    const refreshRect = () => {
      cachedRect = canvas.getBoundingClientRect();
    };

    const clampLeafPos = (x: number, y: number, size: number) => {
      const m = size * 1.35 + 10;
      return {
        x: Math.max(m, Math.min(width - m, x)),
        y: Math.max(m, Math.min(height - m, y)),
      };
    };

    const pickMapleTone = (rng: () => number) => {
      const r = rng();
      if (r < 0.28) return 0; // deep crimson-scarlet
      if (r < 0.56) return 1; // fiery vermilion-orange
      if (r < 0.82) return 2; // sunlit amber-orange
      return 3; // warm autumn gold
    };

    const buildScene = () => {
      const rng = createRng(20261024);
      boughs = [];
      canopyLeaves = [];
      groundLeaves = [];
      settledAnchors = [];
      elapsed = 0;
      spawnTimer = 0;

      const cardRects = measureCardRects(gridEl, PAD_X, PAD_Y);

      const innerW = Math.max(240, width - PAD_X * 2);
      const innerH = Math.max(260, height - PAD_Y * 2);

      // Every branch base is tucked strictly behind a card so zero blunt stumps float in open margins.
      const addBough = (
        anchors: Array<{ x: number; y: number }>,
        startW: number,
        endW: number,
        depth: number,
        delay: number,
        dur: number,
        gnarl: number,
      ): number => {
        const sampled = sampleGnarledSpline(
          anchors,
          startW,
          endW,
          gnarl,
          rng,
          depth === 0 ? 15 : 11,
        );
        const idx = boughs.length;
        boughs.push({
          ...sampled,
          depth,
          swayPhase: rng() * Math.PI * 2,
          swayAmp: depth === 0 ? 0.015 : 0.024,
          delay,
          dur,
          growth: reducedMotion ? 1 : 0,
          originX: anchors[0].x,
          originY: anchors[0].y,
        });

        // Lush overlapping maple leaf clusters along branch nodes and tips
        const n = sampled.pts.length;
        for (let i = Math.floor(n * 0.24); i < n; i++) {
          const u = i / Math.max(1, n - 1);
          const isTip = i === n - 1;
          const chance = depth === 0 ? 0.42 : 0.62;
          if (!isTip && rng() > chance) continue;
          const cluster = isTip ? 3 + Math.floor(rng() * 3) : 2 + Math.floor(rng() * 3);
          for (let c = 0; c < cluster; c++) {
            const size = 10.5 + rng() * 8.2;
            canopyLeaves.push({
              boughIdx: idx,
              ptIdx: i,
              offsetX: (rng() - 0.5) * (isTip ? 24 : 20),
              offsetY: (rng() - 0.5) * (isTip ? 20 : 16),
              size,
              rot: rng() * Math.PI * 2,
              tone: pickMapleTone(rng),
              phase: rng() * Math.PI * 2,
              delay: delay + dur * Math.min(1, u) + 0.06 + c * 0.06,
              dur: 0.62 + rng() * 0.26,
              progress: reducedMotion ? 1 : 0,
            });
          }
        }
        return idx;
      };

      // 1. Sweeping maple boughs anchored inside the card grid, weaving behind cards & tapering to leafy tips
      const bandCount = Math.max(2, Math.round(innerH / 260));
      for (let i = 0; i < bandCount; i++) {
        const fromLeft = i % 2 === 0;
        const dir = fromLeft ? 1 : -1;
        const baseY = PAD_Y + ((i + 0.38) / bandCount) * innerH;

        // Start tucked inside the outer card column rather than floating in empty side margins
        const anchorCard = cardRects.reduce(
          (best, rect) => {
            const bestDist = Math.abs((best.top + best.bottom) * 0.5 - baseY) + (fromLeft ? best.left : width - best.right) * 0.6;
            const curDist = Math.abs((rect.top + rect.bottom) * 0.5 - baseY) + (fromLeft ? rect.left : width - rect.right) * 0.6;
            return curDist < bestDist ? rect : best;
          },
          cardRects[0] ?? {
            left: PAD_X + 24,
            right: width - PAD_X - 24,
            top: baseY - 40,
            bottom: baseY + 40,
          },
        );

        const startX = fromLeft ? anchorCard.left + 26 : anchorCard.right - 26;
        const startY = Math.max(
          anchorCard.top + 20,
          Math.min(anchorCard.bottom - 20, baseY),
        );
        const reachX = Math.min(innerW * 0.52, 220 + rng() * 145);
        const endPos = clampLeafPos(
          startX + dir * reachX,
          startY + (rng() - 0.5) * 86,
          18,
        );
        const anchors = [
          { x: startX, y: startY },
          {
            x: startX + dir * (reachX * 0.45),
            y: Math.max(36, Math.min(height - 36, startY + (rng() - 0.5) * 52)),
          },
          { x: endPos.x, y: endPos.y },
        ];

        const bIdx = addBough(anchors, 10.5, 1.35, 0, i * 0.25, 1.4, 6.5);
        const parent = boughs[bIdx];
        if (parent.pts.length > 6) {
          const sp = parent.pts[Math.floor(parent.pts.length * (0.48 + rng() * 0.22))];
          const subEnd = clampLeafPos(
            sp.x + dir * (44 + rng() * 52),
            sp.y + (rng() < 0.5 ? -1 : 1) * (36 + rng() * 44),
            16,
          );
          addBough(
            [
              { x: sp.x, y: sp.y },
              {
                x: (sp.x + subEnd.x) * 0.5 + (rng() - 0.5) * 20,
                y: (sp.y + subEnd.y) * 0.5,
              },
              { x: subEnd.x, y: subEnd.y },
            ],
            Math.max(3.0, sp.w * 0.6),
            0.95,
            1,
            i * 0.25 + 0.52,
            0.92,
            3.8,
          );
        }
      }

      // 2. Per-card maple twigs whose bases sit 16px INSIDE each card bounding box
      for (let i = 0; i < cardRects.length; i++) {
        const rect = cardRects[i];
        const twigCount = rng() < 0.5 ? 2 : 1;
        for (let t = 0; t < twigCount; t++) {
          const onRight = t === 0 ? rng() < 0.5 : !((i & 1) === 0);
          const onTop = rng() < 0.55;
          const sx = onRight ? rect.right - 16 : rect.left + 16;
          const sy = onTop ? rect.top + 16 : rect.bottom - 16;
          const dirX = onRight ? 1 : -1;
          const dirY = onTop ? -1 : 1;
          const endPos = clampLeafPos(
            sx + dirX * (32 + rng() * 34),
            sy + dirY * (24 + rng() * 28),
            16,
          );
          addBough(
            [
              { x: sx, y: sy },
              {
                x: (sx + endPos.x) * 0.5 + dirX * 7,
                y: (sy + endPos.y) * 0.5 + dirY * 3,
              },
              { x: endPos.x, y: endPos.y },
            ],
            3.6,
            0.9,
            1,
            0.4 + Math.min(1.4, (rect.top / Math.max(1, height)) * 1.25) + t * 0.16,
            0.84,
            3.0,
          );
        }
      }

      // 3. Collect natural resting anchors around card edges, corners, and gutters
      for (const rect of cardRects) {
        settledAnchors.push(
          { x: rect.left - 8 + rng() * 14, y: rect.top - 10 + rng() * 12 },
          { x: rect.right + 8 - rng() * 14, y: rect.top - 10 + rng() * 12 },
          { x: rect.left - 10 + rng() * 20, y: rect.bottom + 8 + rng() * 14 },
          { x: rect.right + 10 - rng() * 20, y: rect.bottom + 8 + rng() * 14 },
          { x: (rect.left + rect.right) * 0.5 + (rng() - 0.5) * 40, y: rect.bottom + 12 + rng() * 10 },
        );
      }
      const sideCount = Math.max(8, Math.round(height / 110));
      for (let i = 0; i < sideCount; i++) {
        const left = i % 2 === 0;
        settledAnchors.push({
          x: left ? 28 + rng() * 44 : width - 28 - rng() * 44,
          y: PAD_Y + rng() * Math.max(120, height - PAD_Y * 2),
        });
      }

      // Seed initial settled maple leaves naturally around cards
      settledCap = Math.max(26, Math.min(84, cardRects.length * 4 + 14));
      const initSettled = Math.min(settledCap, Math.max(18, Math.round(settledCap * 0.72)));
      for (let i = 0; i < initSettled; i++) {
        const a = settledAnchors[i % settledAnchors.length];
        const size = 11 + rng() * 6.8;
        const pos = clampLeafPos(a.x + (rng() - 0.5) * 28, a.y + (rng() - 0.5) * 20, size);
        groundLeaves.push({
          x: pos.x,
          y: pos.y,
          vx: 0,
          vy: 0,
          size,
          rot: rng() * Math.PI * 2,
          spin: 0,
          tone: pickMapleTone(rng),
          phase: rng() * Math.PI * 2,
          state: 'settled',
          targetY: pos.y,
          flutterAmp: 12 + rng() * 16,
          alpha: 0.9,
          age: rng() * 12,
        });
      }
    };

    const spawnFallingLeaf = () => {
      if (boughs.length === 0) return;
      const src = boughs[Math.floor(Math.random() * boughs.length)];
      if (src.growth < 0.65 || src.pts.length < 2) return;
      const pt = src.pts[Math.floor(src.pts.length * (0.4 + Math.random() * 0.58))];
      const size = 11.2 + Math.random() * 6.4;
      const anchor =
        settledAnchors.length > 0
          ? settledAnchors[Math.floor(Math.random() * settledAnchors.length)]
          : { x: pt.x + (Math.random() - 0.5) * 140, y: pt.y + 120 + Math.random() * 200 };
      const targetPos = clampLeafPos(
        anchor.x + (Math.random() - 0.5) * 28,
        anchor.y + (Math.random() - 0.5) * 18,
        size,
      );

      groundLeaves.push({
        x: pt.x,
        y: pt.y,
        vx: (Math.random() - 0.4) * 18,
        vy: 18 + Math.random() * 18,
        size,
        rot: Math.random() * Math.PI * 2,
        spin: (Math.random() - 0.5) * 2.2,
        tone: pickMapleTone(Math.random),
        phase: Math.random() * Math.PI * 2,
        state: 'falling',
        targetY: Math.max(pt.y + 40, targetPos.y),
        flutterAmp: 14 + Math.random() * 16,
        alpha: 0.92,
        age: 0,
      });

      const settled = groundLeaves.filter((l) => l.state === 'settled');
      if (settled.length > settledCap) {
        const oldest = settled.reduce((a, b) => (a.age > b.age ? a : b));
        const idx = groundLeaves.indexOf(oldest);
        if (idx >= 0) groundLeaves.splice(idx, 1);
      }
    };

    const drawBough = (b: AutumnBough) => {
      if (b.growth <= 0.01 || b.pts.length < 2) return;
      const sway = reducedMotion ? 0 : Math.sin(elapsed * 0.65 + b.swayPhase) * b.swayAmp;
      const targetLen = b.growth * b.totalLen;
      let lastIdx = 1;
      for (let i = 1; i < b.pts.length; i++) {
        lastIdx = i;
        if (b.cumLen[i] >= targetLen) break;
      }

      ctx.save();
      ctx.translate(b.originX, b.originY);
      ctx.rotate(sway);
      ctx.translate(-b.originX, -b.originY);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      // Soft cast shadow on warm autumn parchment
      ctx.save();
      ctx.translate(2.5, 4.5);
      for (let i = 1; i <= lastIdx; i++) {
        const p0 = b.pts[i - 1];
        const p1 = b.pts[i];
        ctx.strokeStyle = 'rgba(84, 48, 22, 0.1)';
        ctx.lineWidth = (p0.w + p1.w) * 0.52;
        ctx.beginPath();
        ctx.moveTo(p0.x, p0.y);
        ctx.lineTo(p1.x, p1.y);
        ctx.stroke();
      }
      ctx.restore();

      // Chestnut-umber bark core
      for (let i = 1; i <= lastIdx; i++) {
        const p0 = b.pts[i - 1];
        const p1 = b.pts[i];
        ctx.strokeStyle = b.depth === 0 ? '#4A3120' : '#5E402B';
        ctx.lineWidth = (p0.w + p1.w) * 0.5;
        ctx.beginPath();
        ctx.moveTo(p0.x, p0.y);
        ctx.lineTo(p1.x, p1.y);
        ctx.stroke();
      }

      // Sunlit bronze upper ridge
      if (b.depth === 0) {
        for (let i = 1; i <= lastIdx; i++) {
          const p0 = b.pts[i - 1];
          const p1 = b.pts[i];
          const w = (p0.w + p1.w) * 0.5;
          if (w < 3) continue;
          const dx = p1.x - p0.x;
          const dy = p1.y - p0.y;
          const len = Math.hypot(dx, dy) || 1;
          const nx = -dy / len;
          const ny = dx / len;
          ctx.strokeStyle = 'rgba(176, 122, 74, 0.36)';
          ctx.lineWidth = w * 0.28;
          ctx.beginPath();
          ctx.moveTo(p0.x - nx * w * 0.2, p0.y - ny * w * 0.2);
          ctx.lineTo(p1.x - nx * w * 0.2, p1.y - ny * w * 0.2);
          ctx.stroke();
        }
      }

      ctx.restore();
    };

    const render = () => {
      ctx.clearRect(0, 0, width, height);

      // 1. Settled fallen maple leaves resting along card gutters & edges
      for (const l of groundLeaves) {
        if (l.state !== 'settled') continue;
        ctx.save();
        ctx.translate(l.x, l.y);
        ctx.rotate(l.rot);
        ctx.globalAlpha = l.alpha;
        drawMapleSprite(l.size, l.tone);
        ctx.restore();
      }

      // 2. Swaying maple boughs & lush attached canopy leaves
      for (const b of boughs) drawBough(b);
      for (const cl of canopyLeaves) {
        if (cl.progress <= 0.01) continue;
        const b = boughs[cl.boughIdx];
        const pt = b.pts[Math.min(b.pts.length - 1, cl.ptIdx)];
        const sway = reducedMotion ? 0 : Math.sin(elapsed * 0.65 + b.swayPhase) * b.swayAmp;
        const leafFlutter = reducedMotion ? 0 : Math.sin(elapsed * 1.45 + cl.phase) * 0.09;
        const s = easeOutBack(cl.progress);

        ctx.save();
        ctx.translate(b.originX, b.originY);
        ctx.rotate(sway);
        ctx.translate(-b.originX, -b.originY);
        ctx.translate(pt.x + cl.offsetX, pt.y + cl.offsetY);
        ctx.rotate(cl.rot + leafFlutter);
        ctx.scale(s, s);
        drawMapleSprite(cl.size, cl.tone);
        ctx.restore();
      }

      // 3. Airborne falling & mouse-scattered swirling maple leaves
      for (const l of groundLeaves) {
        if (l.state === 'settled') continue;
        const flutterScale = 0.52 + 0.48 * Math.abs(Math.cos(elapsed * 2.4 + l.phase));
        ctx.save();
        ctx.translate(l.x, l.y);
        ctx.rotate(l.rot);
        ctx.scale(1, flutterScale);
        ctx.globalAlpha = l.alpha;
        drawMapleSprite(l.size, l.tone);
        ctx.restore();
      }
    };

    const stepSimulation = (dt: number) => {
      elapsed += dt;
      for (const b of boughs) {
        if (elapsed >= b.delay && b.growth < 1) {
          b.growth = easeOutCubic((elapsed - b.delay) / b.dur);
        }
      }
      for (const cl of canopyLeaves) {
        if (elapsed >= cl.delay && cl.progress < 1) {
          cl.progress = Math.min(1, cl.progress + dt / cl.dur);
        }
      }

      if (elapsed > 1.8) {
        spawnTimer += dt;
        if (spawnTimer > 1.45) {
          spawnTimer = 0;
          spawnFallingLeaf();
        }
      }

      const pvX = pointerActive ? Math.max(-220, Math.min(220, (pointerX - prevPointerX) * 60)) : 0;
      const pvY = pointerActive ? Math.max(-220, Math.min(220, (pointerY - prevPointerY) * 60)) : 0;
      const pSpeed = Math.hypot(pvX, pvY);
      prevPointerX = pointerX;
      prevPointerY = pointerY;

      for (const l of groundLeaves) {
        l.age += dt;
        if (l.state === 'settled') {
          if (pointerActive) {
            const dx = l.x - pointerX;
            const dy = l.y - pointerY;
            const dist = Math.hypot(dx, dy);
            if (dist < 78) {
              const push = (1 - dist / 78) * (75 + Math.min(110, pSpeed * 0.65));
              const ang = dist > 2 ? Math.atan2(dy, dx) : Math.random() * Math.PI * 2;
              l.state = 'swirling';
              l.vx = Math.cos(ang) * push + pvX * 0.28 + (Math.random() - 0.5) * 24;
              l.vy = Math.sin(ang) * push * 0.65 - 28 - Math.random() * 24;
              l.spin = (Math.random() - 0.5) * 5.2;
              l.targetY = Math.min(height - l.size * 1.4 - 10, l.y + 38 + Math.random() * 58);
            }
          }
          continue;
        }

        if (l.state === 'falling') {
          l.x += (l.vx + Math.sin(elapsed * 1.5 + l.phase) * l.flutterAmp) * dt;
          l.y += l.vy * dt;
          l.rot += l.spin * dt;
          if (l.y >= l.targetY) {
            const clamped = clampLeafPos(l.x, l.y, l.size);
            l.x = clamped.x;
            l.y = clamped.y;
            l.vx = 0;
            l.vy = 0;
            l.state = 'settled';
            l.age = 0;
          }
        } else {
          l.vx *= Math.pow(0.24, dt);
          l.vy += 68 * dt;
          l.vy = Math.min(44, l.vy);
          l.x += (l.vx + Math.sin(elapsed * 2.2 + l.phase) * 14) * dt;
          l.y += l.vy * dt;
          l.rot += l.spin * dt;
          l.spin *= Math.pow(0.45, dt);

          const m = l.size * 1.35 + 10;
          if (l.x < m) {
            l.x = m;
            l.vx = Math.abs(l.vx) * 0.4;
          } else if (l.x > width - m) {
            l.x = width - m;
            l.vx = -Math.abs(l.vx) * 0.4;
          }
          if (l.vy > 8 && (l.y >= l.targetY || l.y >= height - m)) {
            const clamped = clampLeafPos(l.x, l.y, l.size);
            l.x = clamped.x;
            l.y = clamped.y;
            l.vx = 0;
            l.vy = 0;
            l.state = 'settled';
            l.age = 0;
          }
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
      const rect = cachedRect ?? canvas.getBoundingClientRect();
      cachedRect = rect;
      const nx = e.clientX - rect.left;
      const ny = e.clientY - rect.top;
      if (!pointerActive) {
        prevPointerX = nx;
        prevPointerY = ny;
      }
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
