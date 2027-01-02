import { memo, useEffect, useRef, type RefObject } from 'react';
import {
  createRng,
  easeOutCubic,
  getAdaptiveDpr,
  measureCardRects,
  type MeasuredCardRect,
} from './canvasUtils';

interface SpringPeachTreeCanvasProps {
  gridRef: RefObject<HTMLDivElement | null>;
  layoutKey: string;
  enableSwallows?: boolean;
}

interface WillowLeaf {
  t: number;
  side: -1 | 1;
  len: number;
  width: number;
  tilt: number;
  color: string;
  phase: number;
}

interface WillowStrand {
  anchorX: number;
  anchorY: number;
  length: number;
  swayAmp: number;
  swaySpeed: number;
  phase: number;
  bendOffset: number;
  bendVel: number;
  stemColor: string;
  stemWidth: number;
  alpha: number;
  delay: number;
  dur: number;
  growth: number;
  leaves: WillowLeaf[];
  detachCooldown: number;
}

interface DetachedLeaf {
  x: number;
  y: number;
  vx: number;
  vy: number;
  len: number;
  width: number;
  rot: number;
  spin: number;
  alpha: number;
  color: string;
  age: number;
  maxAge: number;
}

type SwallowState = 'idle' | 'gliding' | 'landing' | 'perched' | 'departing';

interface Swallow {
  state: SwallowState;
  x: number; // viewport X
  y: number; // viewport Y
  vx: number;
  vy: number;
  facing: 1 | -1;
  wingPhase: number;
  wingMode: 'flap' | 'glide';
  wingModeTimer: number;
  tailSpread: number; // 0 streamlined -> 1 wide braking/turn spread
  scale: number;
  timer: number;
  curveAmp: number;
  curveFreq: number;
  curvePhase: number;
  baseLaneY: number;
  targetX: number; // viewport X
  targetY: number; // viewport Y
  exitX: number;
  exitY: number;
  perchCardIdx: number;
  perchRelX: number; // offset from card left edge
  perchMinRelX: number;
  perchMaxRelX: number;
  hopTimer: number;
  hopActive: boolean;
  hopStartX: number;
  hopTargetX: number;
  hopProgress: number;
  headAngle: number;
  headTarget: number;
  headTimer: number;
  tailFlick: number;
  tailFlickTimer: number;
  willLand: boolean;
  flareActive: boolean;
}

const PAD_X = 80;
const PAD_Y = 64;
const MAX_DETACHED = 14;

const WILLOW_LEAF_COLORS = ['#A6DA8C', '#85C77E', '#6EB46E', '#C4E8A4'];
const STEM_COLORS = ['#8BB980', '#74A86D', '#99C28E'];

function drawWillowLeaf(
  ctx: CanvasRenderingContext2D,
  len: number,
  width: number,
  color: string,
) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(len * 0.42, -width, len, 0);
  ctx.quadraticCurveTo(len * 0.42, width, 0, 0);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = 'rgba(244, 255, 236, 0.58)';
  ctx.lineWidth = 0.5;
  ctx.beginPath();
  ctx.moveTo(len * 0.1, 0);
  ctx.lineTo(len * 0.85, 0);
  ctx.stroke();
}

/**
 * Draw one articulated 2-segment Barn Swallow scythe wing.
 * `beat` in [-1 (downstroke), +1 (upstroke)].
 */
function drawScytheWing(
  ctx: CanvasRenderingContext2D,
  beat: number,
  isFar: boolean,
  bank: number,
) {
  const wristX = 1.6 - Math.abs(beat) * 1.1;
  const wristY = (isFar ? -5.8 : -7.6) * beat - (isFar ? 2.4 : 0.8) + bank * 2.5;
  const tipX = -11.5 - (1 - Math.abs(beat)) * 2.2;
  const tipY = (isFar ? -15.5 : -20.5) * beat - (isFar ? 4.8 : 2.2) + bank * 5;
  const trailX = -5.2;
  const trailY = -0.6 + (isFar ? -1.4 : 0);

  ctx.fillStyle = isFar ? '#263449' : '#121B2B';
  ctx.beginPath();
  // Leading edge: shoulder -> bent wrist -> needle-sharp outer primary tip
  ctx.moveTo(3.8, -0.6);
  ctx.quadraticCurveTo(3.2, wristY * 0.55, wristX, wristY);
  ctx.quadraticCurveTo(wristX - 5.2, tipY * 0.94, tipX, tipY);
  // Trailing edge: concave swept scythe curve back to body
  ctx.quadraticCurveTo(-5.8, tipY * 0.42 + wristY * 0.18, trailX, trailY);
  ctx.closePath();
  ctx.fill();

  if (!isFar) {
    // Subtle iridescent blue-black sheen along wing leading edge
    ctx.strokeStyle = 'rgba(148, 179, 214, 0.28)';
    ctx.lineWidth = 0.65;
    ctx.beginPath();
    ctx.moveTo(3.6, -0.7);
    ctx.quadraticCurveTo(3.0, wristY * 0.55, wristX, wristY);
    ctx.stroke();
  }
}

/**
 * Authentic streamlined Barn Swallow in flight.
 * Faces +X in local space; rotated along velocity vector with smooth banking.
 */
function drawFlyingSwallow(ctx: CanvasRenderingContext2D, sw: Swallow) {
  const speed = Math.hypot(sw.vx, sw.vy);
  const angle = Math.atan2(sw.vy, sw.vx);
  const wingBeat =
    sw.wingMode === 'glide'
      ? 0.26 + Math.sin(sw.wingPhase * 0.35) * 0.06
      : Math.sin(sw.wingPhase);
  const bank = Math.max(-0.4, Math.min(0.4, sw.vy / Math.max(90, speed)));
  const forkSpread = 2.6 + sw.tailSpread * 5.6;

  ctx.save();
  ctx.translate(sw.x, sw.y);
  ctx.rotate(angle);
  if (sw.vx < 0) {
    ctx.scale(1, -1);
  }
  ctx.scale(sw.scale, sw.scale);

  // Far scythe wing behind body
  drawScytheWing(ctx, wingBeat * 0.88, true, -bank);

  // Long deeply-forked scissor tail streamers (signature Barn Swallow feature)
  ctx.fillStyle = '#162032';
  ctx.beginPath();
  ctx.moveTo(-6.2, -0.9);
  ctx.lineTo(-22.5, -forkSpread);
  ctx.lineTo(-14.2, -0.9);
  ctx.lineTo(-12.2, 0.2);
  ctx.lineTo(-14.2, 1.3);
  ctx.lineTo(-22.5, forkSpread * 0.96);
  ctx.lineTo(-6.2, 1.5);
  ctx.closePath();
  ctx.fill();

  // Streamlined teardrop fuselage (continuous head -> back -> tail)
  ctx.fillStyle = '#162032';
  ctx.beginPath();
  ctx.moveTo(10.8, -0.1); // pointed forehead
  ctx.bezierCurveTo(8.5, -3.1, 1.5, -3.2, -7.2, -1.0);
  ctx.lineTo(-7.2, 1.4);
  ctx.bezierCurveTo(1.2, 3.3, 8.2, 2.7, 10.8, 0.5);
  ctx.closePath();
  ctx.fill();

  // Clean snow-white underparts (chest & belly)
  ctx.fillStyle = '#F8FAFC';
  ctx.beginPath();
  ctx.moveTo(6.2, 1.1);
  ctx.quadraticCurveTo(0.8, 3.15, -5.8, 1.25);
  ctx.quadraticCurveTo(0.5, 1.35, 6.2, 1.1);
  ctx.closePath();
  ctx.fill();

  // Subtle dark breast band separating throat & white belly
  ctx.fillStyle = '#1E293B';
  ctx.beginPath();
  ctx.ellipse(5.8, 0.85, 1.4, 1.35, 0.35, 0, Math.PI * 2);
  ctx.fill();

  // Warm chestnut throat & tiny forehead flash
  ctx.fillStyle = '#B85A3F';
  ctx.beginPath();
  ctx.ellipse(7.8, 0.75, 1.85, 1.1, 0.15, 0, Math.PI * 2);
  ctx.fill();

  // Fine dark pointed bill
  ctx.fillStyle = '#0B1120';
  ctx.beginPath();
  ctx.moveTo(10.2, -0.5);
  ctx.lineTo(13.2, 0.15);
  ctx.lineTo(10.2, 0.75);
  ctx.closePath();
  ctx.fill();

  // Near scythe wing in front of body
  drawScytheWing(ctx, wingBeat, false, bank);

  ctx.restore();
}

/**
 * Authentic perched Barn Swallow matching real side-profile silhouette:
 * - Short delicate legs tucked slightly forward gripping the card top rim (y = 0)
 * - Plump rounded snow-white chest & belly
 * - Continuous sleek metallic navy-indigo crown -> back -> long pointed folded wing
 * - Ultra-slender forked tail streamers extending DOWN-and-back along the same ~34° line
 * - Flush chestnut forehead & throat tucked neatly inside the head/breast contour
 */
function drawPerchedSwallow(ctx: CanvasRenderingContext2D, sw: Swallow) {
  const hopLift = sw.hopActive ? Math.sin(sw.hopProgress * Math.PI) * 9 : 0;

  ctx.save();
  ctx.translate(sw.x, sw.y - hopLift);

  // Soft contact shadow directly under feet on card top edge
  const shadowScale = Math.max(0.42, 1 - hopLift / 18);
  ctx.save();
  ctx.translate(0, hopLift + 0.5);
  ctx.fillStyle = `rgba(15, 23, 42, ${(0.18 * shadowScale).toFixed(3)})`;
  ctx.beginPath();
  ctx.ellipse(0.5, 0, 7.2 * shadowScale, 1.6 * shadowScale, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.scale(sw.facing * sw.scale, sw.scale);

  // Short delicate legs & tiny toes gripping y = 0 directly
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 0.9;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-0.4, -2.8);
  ctx.lineTo(0.8, -0.3);
  ctx.moveTo(-0.1, -0.2);
  ctx.lineTo(2.1, -0.1);
  ctx.moveTo(1.1, -2.6);
  ctx.lineTo(2.1, -0.3);
  ctx.stroke();

  // Ultra-slender forked tail streamers extending DOWN-and-back along the body line
  ctx.save();
  ctx.translate(-5.8, -4.1);
  ctx.rotate(sw.tailFlick);
  ctx.fillStyle = '#131B2E';
  // Outer/lower streamer dipping cleanly below card top rim
  ctx.beginPath();
  ctx.moveTo(1.0, -0.7);
  ctx.lineTo(-16.8, 10.6);
  ctx.lineTo(-6.2, 2.3);
  ctx.lineTo(-1.0, 0.9);
  ctx.closePath();
  ctx.fill();
  // Second slender streamer tucked right alongside
  ctx.beginPath();
  ctx.moveTo(1.2, -0.3);
  ctx.lineTo(-14.6, 9.6);
  ctx.lineTo(-5.8, 3.0);
  ctx.lineTo(-0.6, 1.0);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Subtle underside pale vent curving into the base of the tail
  ctx.fillStyle = '#E2E8F0';
  ctx.beginPath();
  ctx.moveTo(-2.2, -2.4);
  ctx.quadraticCurveTo(-5.4, -2.2, -7.8, -1.6);
  ctx.lineTo(-4.8, -4.5);
  ctx.closePath();
  ctx.fill();

  // Plump rounded snow-white chest & belly (signature bright front curve)
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.moveTo(3.4, -10.8);
  ctx.bezierCurveTo(6.2, -7.6, 5.2, -3.1, 0.6, -2.3);
  ctx.bezierCurveTo(-2.6, -2.0, -4.8, -3.2, -5.6, -4.8);
  ctx.lineTo(1.2, -10.6);
  ctx.closePath();
  ctx.fill();

  // Soft cool underside shading on lower belly
  ctx.fillStyle = 'rgba(148, 163, 184, 0.22)';
  ctx.beginPath();
  ctx.moveTo(3.8, -5.2);
  ctx.bezierCurveTo(2.4, -2.6, -1.8, -1.8, -5.2, -4.2);
  ctx.quadraticCurveTo(-1.2, -3.0, 3.8, -5.2);
  ctx.closePath();
  ctx.fill();

  // Continuous sleek metallic navy-indigo back & shoulder silhouette
  ctx.fillStyle = '#1D2944';
  ctx.beginPath();
  ctx.moveTo(1.2, -12.6); // nape
  ctx.bezierCurveTo(-1.8, -11.4, -5.8, -8.2, -9.8, -3.6); // smooth diagonal back
  ctx.lineTo(-5.0, -3.6);
  ctx.bezierCurveTo(-2.2, -5.6, 1.2, -8.4, 3.2, -10.6);
  ctx.closePath();
  ctx.fill();

  // Long pointed folded wing extending cleanly past the rump along the same ~34° line
  ctx.fillStyle = '#131B2E';
  ctx.beginPath();
  ctx.moveTo(1.6, -10.8); // shoulder
  ctx.quadraticCurveTo(-5.2, -7.2, -14.8, 1.2); // needle-sharp folded primary tip
  ctx.quadraticCurveTo(-7.6, -2.0, -4.0, -4.2);
  ctx.quadraticCurveTo(-0.4, -6.6, 2.8, -9.8);
  ctx.closePath();
  ctx.fill();

  // Secondary feather sheen & subtle wingbar highlight
  ctx.strokeStyle = 'rgba(91, 122, 178, 0.42)';
  ctx.lineWidth = 0.7;
  ctx.beginPath();
  ctx.moveTo(0.8, -10.6);
  ctx.quadraticCurveTo(-4.8, -7.4, -10.2, -2.6);
  ctx.stroke();

  // Crisp dark navy breast band separating throat & white chest
  ctx.fillStyle = '#131B2E';
  ctx.beginPath();
  ctx.moveTo(3.4, -11.0);
  ctx.quadraticCurveTo(4.2, -9.8, 2.8, -8.9);
  ctx.quadraticCurveTo(1.8, -9.9, 2.0, -11.2);
  ctx.closePath();
  ctx.fill();

  // Sleek continuous head (clamped gentle tilt so it stays fused to the neck)
  ctx.save();
  ctx.translate(2.5, -12.6);
  ctx.rotate(sw.headAngle);

  // Crown & cheek (metallic navy)
  ctx.fillStyle = '#1D2944';
  ctx.beginPath();
  ctx.moveTo(-2.2, 0.2);
  ctx.bezierCurveTo(-2.0, -2.9, 1.4, -3.5, 3.6, -1.6);
  ctx.lineTo(3.4, 1.1);
  ctx.quadraticCurveTo(1.0, 2.6, -1.8, 1.4);
  ctx.closePath();
  ctx.fill();

  // Subtle cobalt crown highlight
  ctx.strokeStyle = 'rgba(91, 122, 178, 0.38)';
  ctx.lineWidth = 0.65;
  ctx.beginPath();
  ctx.arc(0.8, -0.3, 2.4, -Math.PI * 0.85, -Math.PI * 0.18);
  ctx.stroke();

  // Flush chestnut throat tucked neatly inside face contour (no protruding blob)
  ctx.fillStyle = '#B5492A';
  ctx.beginPath();
  ctx.moveTo(0.6, 0.2);
  ctx.lineTo(3.5, 0.0);
  ctx.quadraticCurveTo(3.3, 2.2, 1.0, 2.2);
  ctx.quadraticCurveTo(0.2, 1.4, 0.6, 0.2);
  ctx.closePath();
  ctx.fill();

  // Flush chestnut forehead patch right above the bill
  ctx.fillStyle = '#B5492A';
  ctx.beginPath();
  ctx.ellipse(2.9, -1.25, 1.15, 0.68, 0.35, 0, Math.PI * 2);
  ctx.fill();

  // Dark eye & crisp tiny white catchlight
  ctx.fillStyle = '#090D16';
  ctx.beginPath();
  ctx.arc(1.9, -0.65, 0.82, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.arc(2.15, -0.9, 0.28, 0, Math.PI * 2);
  ctx.fill();

  // Short delicate pointed bill
  ctx.fillStyle = '#0F172A';
  ctx.beginPath();
  ctx.moveTo(3.4, -0.9);
  ctx.lineTo(6.1, -0.35);
  ctx.lineTo(3.4, 0.15);
  ctx.closePath();
  ctx.fill();

  ctx.restore();
  ctx.restore();
}

/**
 * Spring · 柳树发芽 · 柳枝飘扬 + 春燕穿梭
 * - Canvas 1 (z-[1]): All willow strands strictly anchored at anchorY = 0 (no floating segments).
 * - Canvas 2 (fixed inset-0 z-[25]): Full-viewport agile Barn Swallows that enter/exit strictly
 *   beyond the real window edges, brush willow strands in flight, swoop upward to land on card
 *   top edges, take snappy hops/head-turns, and dart away when startled by the cursor.
 */
export const SpringPeachTreeCanvas = memo(function SpringPeachTreeCanvas({
  gridRef,
  layoutKey,
  enableSwallows = true,
}: SpringPeachTreeCanvasProps) {
  const willowCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const swallowCanvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const willowCanvas = willowCanvasRef.current;
    const swallowCanvas = enableSwallows ? swallowCanvasRef.current : null;
    const gridEl = gridRef.current;
    if (!willowCanvas || !gridEl) return;
    if (enableSwallows && !swallowCanvas) return;
    const wCtx = willowCanvas.getContext('2d');
    const sCtx = swallowCanvas ? swallowCanvas.getContext('2d') : null;
    if (!wCtx) return;
    if (enableSwallows && !sCtx) return;

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let wWidth = 0;
    let wHeight = 0;
    let vpWidth = window.innerWidth;
    let vpHeight = window.innerHeight;
    let wDpr = 1;
    let vpDpr = 1;
    let rafId = 0;
    let lastTime = performance.now();
    let elapsed = 0;

    let cardRects: MeasuredCardRect[] = []; // local to willowCanvas
    let strands: WillowStrand[] = [];
    let detached: DetachedLeaf[] = [];
    let swallows: Swallow[] = [];

    let pointerClientX = -9999;
    let pointerClientY = -9999;
    let prevPointerClientX = -9999;
    let pointerActive = false;
    let cachedWillowRect: DOMRect | null = null;
    let isVisible = true;
    let hasBuilt = false;

    const refreshWillowRect = () => {
      cachedWillowRect = willowCanvas.getBoundingClientRect();
    };

    const getCardViewportRect = (ci: number) => {
      const r = cardRects[ci];
      const wRect = cachedWillowRect;
      if (!r || !wRect) return null;
      return {
        left: wRect.left + r.left,
        right: wRect.left + r.right,
        top: wRect.top + r.top,
        bottom: wRect.top + r.bottom,
      };
    };

    const buildStrand = (
      anchorX: number,
      length: number,
      depth: 'near' | 'far',
      delay: number,
      rng: () => number,
    ): WillowStrand => {
      const leafCount = Math.max(5, Math.round(length / 22));
      const leaves: WillowLeaf[] = [];
      for (let i = 0; i < leafCount; i++) {
        const t = 0.1 + (0.86 * i) / Math.max(1, leafCount - 1) + (rng() - 0.5) * 0.03;
        const clampedT = Math.max(0.08, Math.min(0.97, t));
        const taper = 1 - clampedT * 0.28;
        leaves.push({
          t: clampedT,
          side: i % 2 === 0 ? -1 : 1,
          len: (7.5 + rng() * 5.2) * taper,
          width: (2.2 + rng() * 1.1) * taper,
          tilt: 0.34 + rng() * 0.32,
          color: WILLOW_LEAF_COLORS[Math.floor(rng() * WILLOW_LEAF_COLORS.length)],
          phase: rng() * Math.PI * 2,
        });
      }

      return {
        anchorX,
        anchorY: 0,
        length,
        swayAmp: (depth === 'near' ? 14 : 9) + rng() * 10,
        swaySpeed: 0.72 + rng() * 0.42,
        phase: rng() * Math.PI * 2,
        bendOffset: 0,
        bendVel: 0,
        stemColor: STEM_COLORS[Math.floor(rng() * STEM_COLORS.length)],
        stemWidth: depth === 'near' ? 1.35 : 0.95,
        alpha: depth === 'near' ? 0.68 + rng() * 0.18 : 0.36 + rng() * 0.18,
        delay,
        dur: 0.95 + rng() * 0.45,
        growth: reducedMotion || hasBuilt ? 1 : 0,
        leaves,
        detachCooldown: 0,
      };
    };

    const createIdleSwallow = (initialDelay: number, scale: number): Swallow => ({
      state: 'idle',
      x: -140,
      y: 120,
      vx: 0,
      vy: 0,
      facing: 1,
      wingPhase: 0,
      wingMode: 'flap',
      wingModeTimer: 0.6,
      tailSpread: 0,
      scale,
      timer: initialDelay,
      curveAmp: 46,
      curveFreq: 1.6,
      curvePhase: 0,
      baseLaneY: 140,
      targetX: 0,
      targetY: 0,
      exitX: 0,
      exitY: 0,
      perchCardIdx: -1,
      perchRelX: 0,
      perchMinRelX: 28,
      perchMaxRelX: 120,
      hopTimer: 0,
      hopActive: false,
      hopStartX: 0,
      hopTargetX: 0,
      hopProgress: 0,
      headAngle: 0,
      headTarget: 0,
      headTimer: 1.2,
      tailFlick: 0,
      tailFlickTimer: 2.0,
      willLand: true,
      flareActive: false,
    });

    const buildWillows = () => {
      const rng = createRng(20260321);
      strands = [];
      detached = [];
      elapsed = 0;

      cardRects = measureCardRects(gridEl, PAD_X, PAD_Y);

      const totalTop = wWidth < 640 ? 9 : 15;
      for (let i = 0; i < totalTop; i++) {
        const frac = totalTop > 1 ? i / (totalTop - 1) : 0.5;
        const x = 18 + frac * (wWidth - 36) + (rng() - 0.5) * 20;
        const edgeBias = Math.pow(Math.abs(frac - 0.5) * 2, 1.45);
        const baseLen = 85 + rng() * 70;
        const sideExtra = edgeBias * (175 + rng() * 90);
        const len = Math.min(wHeight * 0.72, baseLen + sideExtra);
        const depth = edgeBias > 0.45 || rng() < 0.5 ? 'near' : 'far';
        strands.push(buildStrand(x, len, depth, i * 0.055, rng));
      }

      if (enableSwallows && swallows.length === 0) {
        swallows = [
          createIdleSwallow(1.6, 1.02),
          createIdleSwallow(6.2, 0.88),
        ];
      }
      hasBuilt = true;
    };

    const sampleStrandPoint = (s: WillowStrand, t: number, growFactor: number) => {
      const effT = t * growFactor;
      const sway =
        Math.sin(elapsed * s.swaySpeed + s.phase + effT * 2.1) * s.swayAmp * Math.pow(effT, 1.35);
      const brush = s.bendOffset * Math.pow(effT, 1.45);
      return {
        x: s.anchorX + sway + brush,
        y: s.anchorY + s.length * effT,
      };
    };

    const brushStrandsFromViewport = (
      vxClient: number,
      vyClient: number,
      velX: number,
      dt: number,
      radius: number,
      strength: number,
    ) => {
      const wRect = cachedWillowRect;
      if (!wRect) return;
      const lx = vxClient - wRect.left;
      const ly = vyClient - wRect.top;
      if (lx < -radius || lx > wWidth + radius || ly < -radius || ly > wHeight + radius) return;

      for (const s of strands) {
        if (s.growth <= 0.3) continue;
        const t = Math.min(0.88, Math.max(0.18, ly / Math.max(1, s.length)));
        const pt = sampleStrandPoint(s, t, s.growth);
        const dist = Math.hypot(pt.x - lx, pt.y - ly);
        if (dist < radius) {
          const influence = 1 - dist / radius;
          const pushDir = pt.x >= lx ? 1 : -1;
          s.bendVel += (velX * strength + pushDir * 115) * influence * dt;
        }
      }
    };

    const launchSwallow = (sw: Swallow, idx: number) => {
      refreshWillowRect();
      const fromLeft = Math.random() < 0.5;
      sw.x = fromLeft ? -90 : vpWidth + 90;
      sw.baseLaneY = 72 + Math.random() * Math.min(220, vpHeight * 0.34);
      sw.y = sw.baseLaneY;
      sw.facing = fromLeft ? 1 : -1;
      sw.vx = sw.facing * (210 + Math.random() * 65);
      sw.vy = (Math.random() - 0.5) * 35;
      sw.exitX = fromLeft ? vpWidth + 130 : -130;
      sw.exitY = 56 + Math.random() * Math.min(180, vpHeight * 0.28);
      sw.curveAmp = 34 + Math.random() * 38;
      sw.curveFreq = 1.45 + Math.random() * 0.7;
      sw.curvePhase = Math.random() * Math.PI * 2;
      sw.wingMode = 'flap';
      sw.wingModeTimer = 0.55 + Math.random() * 0.35;
      sw.tailSpread = 0.1;
      sw.flareActive = false;
      sw.hopActive = false;
      sw.perchCardIdx = -1;

      const occupied = new Set(
        swallows
          .filter((o, oi) => oi !== idx && o.perchCardIdx >= 0)
          .map((o) => o.perchCardIdx),
      );

      // Pick a card visibly on screen for an agile swoop-up landing
      sw.willLand = Math.random() < 0.65;
      if (sw.willLand && cardRects.length > 0 && cachedWillowRect) {
        const candidates = cardRects
          .map((_, ci) => ({ ci, vr: getCardViewportRect(ci) }))
          .filter(
            (item): item is { ci: number; vr: NonNullable<typeof item.vr> } =>
              item.vr !== null &&
              !occupied.has(item.ci) &&
              item.vr.right - item.vr.left >= 120 &&
              item.vr.left >= 30 &&
              item.vr.right <= vpWidth - 30 &&
              item.vr.top >= 96 &&
              item.vr.top <= vpHeight - 110,
          );
        if (candidates.length > 0) {
          const pick = candidates[Math.floor(Math.random() * candidates.length)];
          const cw = pick.vr.right - pick.vr.left;
          sw.perchCardIdx = pick.ci;
          sw.perchMinRelX = 28;
          sw.perchMaxRelX = cw - 28;
          sw.perchRelX = sw.perchMinRelX + Math.random() * (sw.perchMaxRelX - sw.perchMinRelX);
          sw.targetX = pick.vr.left + sw.perchRelX;
          sw.targetY = pick.vr.top;
        } else {
          sw.willLand = false;
        }
      } else {
        sw.willLand = false;
      }

      sw.state = 'gliding';
      sw.timer = 0;
    };

    const startDeparture = (sw: Swallow, startled: boolean) => {
      const dir: 1 | -1 = startled
        ? (sw.x >= pointerClientX ? 1 : -1)
        : (Math.random() < 0.5 ? 1 : -1);
      sw.facing = dir;
      sw.vx = dir * (startled ? 235 : 155);
      sw.vy = startled ? -135 : -82;
      sw.exitX = dir > 0 ? vpWidth + 140 : -140;
      sw.exitY = Math.max(48, sw.y - (120 + Math.random() * 140));
      sw.wingMode = 'flap';
      sw.wingModeTimer = 0.7;
      sw.tailSpread = startled ? 0.85 : 0.45;
      sw.state = 'departing';
      sw.perchCardIdx = -1;
      sw.hopActive = false;
    };

    const advanceWingCadence = (sw: Swallow, dt: number, forceFlap = false) => {
      if (forceFlap) {
        sw.wingMode = 'flap';
        sw.wingPhase += dt * 16.5;
        return;
      }
      sw.wingModeTimer -= dt;
      if (sw.wingModeTimer <= 0) {
        if (sw.wingMode === 'flap') {
          sw.wingMode = 'glide';
          sw.wingModeTimer = 0.42 + Math.random() * 0.48;
        } else {
          sw.wingMode = 'flap';
          sw.wingModeTimer = 0.48 + Math.random() * 0.36;
        }
      }
      sw.wingPhase += dt * (sw.wingMode === 'flap' ? 14.5 : 4.2);
    };

    const stepSwallows = (dt: number) => {
      for (let i = 0; i < swallows.length; i++) {
        const sw = swallows[i];

        if (sw.state === 'idle') {
          sw.timer -= dt;
          if (sw.timer <= 0) launchSwallow(sw, i);
          continue;
        }

        if (sw.state === 'gliding' || sw.state === 'landing') {
          // Keep landing target locked to card position even during scroll
          if (sw.willLand && sw.perchCardIdx >= 0) {
            const vr = getCardViewportRect(sw.perchCardIdx);
            if (!vr || vr.top < 60 || vr.top > vpHeight - 60) {
              sw.willLand = false;
              sw.perchCardIdx = -1;
            } else {
              sw.targetX = vr.left + sw.perchRelX;
              sw.targetY = vr.top;
            }
          }

          const destX = sw.willLand ? sw.targetX : sw.exitX;
          const destY = sw.willLand ? sw.targetY : sw.exitY;
          const dx = destX - sw.x;
          const dy = destY - sw.y;
          const dist = Math.hypot(dx, dy);

          if (sw.willLand && dist < 175) {
            sw.state = 'landing';
          }

          if (sw.state === 'landing') {
            // Classic agile swallow swoop-up braking flare right before landing
            const flare = dist < 72;
            sw.flareActive = flare;
            advanceWingCadence(sw, dt, flare);
            sw.tailSpread += ((flare ? 0.92 : 0.35) - sw.tailSpread) * Math.min(1, dt * 8);

            const aimY = flare ? sw.targetY : sw.targetY + 26;
            const ady = aimY - sw.y;
            const adist = Math.max(1, Math.hypot(dx, ady));
            const speed = Math.max(68, Math.min(195, dist * 1.55));
            const steer = Math.min(1, dt * 5.6);
            sw.vx += ((dx / adist) * speed - sw.vx) * steer;
            sw.vy += ((ady / adist) * speed - sw.vy) * steer;
          } else {
            // Fast agile flap-and-glide S-curve flight across the entire viewport
            advanceWingCadence(sw, dt, false);
            sw.tailSpread += ((Math.abs(sw.vy) > 45 ? 0.45 : 0.08) - sw.tailSpread) * Math.min(1, dt * 5);

            const speed = 225;
            const desiredY =
              sw.willLand
                ? destY + Math.sin(elapsed * sw.curveFreq + sw.curvePhase) * 32
                : sw.baseLaneY + Math.sin(elapsed * sw.curveFreq + sw.curvePhase) * sw.curveAmp;
            const ady = desiredY - sw.y;
            const adist = Math.max(1, Math.hypot(dx, ady));
            const steer = Math.min(1, dt * 3.1);
            sw.vx += ((dx / adist) * speed - sw.vx) * steer;
            sw.vy += ((ady / adist) * speed - sw.vy) * steer;
          }

          sw.x += sw.vx * dt;
          sw.y += sw.vy * dt;
          sw.facing = sw.vx >= 0 ? 1 : -1;

          // Gently brush hanging willow tendrils when flying through them
          brushStrandsFromViewport(sw.x, sw.y, sw.vx * 0.14, dt, 58, 0.85);

          if (sw.willLand && dist < 11) {
            sw.x = sw.targetX;
            sw.y = sw.targetY;
            sw.vx = 0;
            sw.vy = 0;
            sw.state = 'perched';
            sw.timer = 4.0 + Math.random() * 2.8;
            sw.hopTimer = 1.1 + Math.random() * 1.4;
            sw.hopActive = false;
            sw.headAngle = 0;
            sw.headTarget = 0;
            sw.headTimer = 0.65;
            sw.tailFlick = 0;
            sw.tailFlickTimer = 1.5 + Math.random() * 1.5;
          } else if (!sw.willLand && (sw.x < -120 || sw.x > vpWidth + 120)) {
            sw.state = 'idle';
            sw.timer = 3.0 + Math.random() * 4.2;
          }
          continue;
        }

        if (sw.state === 'perched') {
          const vr = getCardViewportRect(sw.perchCardIdx);
          if (!vr || vr.top < 24 || vr.top > vpHeight - 24) {
            startDeparture(sw, false);
            continue;
          }

          sw.timer -= dt;
          sw.hopTimer -= dt;
          sw.headTimer -= dt;
          sw.tailFlickTimer -= dt;

          // Keep perched swallow locked vertically to card top edge
          sw.y = vr.top;

          // Snappy bird-like head turns with crisp still pauses (clamped to stay fused to neck)
          if (sw.headTimer <= 0) {
            sw.headTarget = (Math.random() - 0.5) * 0.32;
            sw.headTimer = 0.6 + Math.random() * 1.3;
          }
          sw.headAngle += (sw.headTarget - sw.headAngle) * Math.min(1, dt * 16);

          // Subtle downward tail flick
          if (sw.tailFlickTimer <= 0) {
            sw.tailFlick = (Math.random() < 0.5 ? -1 : 1) * 0.05;
            sw.tailFlickTimer = 1.8 + Math.random() * 2.0;
          }
          sw.tailFlick *= Math.pow(0.06, dt);

          // Nimble sideways hops along the card top edge
          if (sw.hopActive) {
            sw.hopProgress += dt * 3.8;
            if (sw.hopProgress >= 1) {
              sw.perchRelX = sw.hopTargetX;
              sw.hopActive = false;
              sw.hopTimer = 1.2 + Math.random() * 1.6;
            } else {
              sw.perchRelX = sw.hopStartX + (sw.hopTargetX - sw.hopStartX) * sw.hopProgress;
            }
          } else if (sw.hopTimer <= 0 && sw.timer > 0.9) {
            const delta = (Math.random() < 0.5 ? -1 : 1) * (16 + Math.random() * 18);
            const nextRelX = Math.max(sw.perchMinRelX, Math.min(sw.perchMaxRelX, sw.perchRelX + delta));
            if (Math.abs(nextRelX - sw.perchRelX) > 6) {
              sw.hopActive = true;
              sw.hopStartX = sw.perchRelX;
              sw.hopTargetX = nextRelX;
              sw.hopProgress = 0;
              sw.facing = nextRelX >= sw.perchRelX ? 1 : -1;
            } else {
              sw.hopTimer = 1.1;
            }
          }

          sw.x = vr.left + sw.perchRelX;

          // Instant agile startle take-off if cursor comes close
          const startled =
            pointerActive && Math.hypot(sw.x - pointerClientX, sw.y - pointerClientY) < 95;
          if (sw.timer <= 0 || startled) {
            startDeparture(sw, startled);
          }
          continue;
        }

        if (sw.state === 'departing') {
          advanceWingCadence(sw, dt, false);
          sw.tailSpread += (0.28 - sw.tailSpread) * Math.min(1, dt * 4);
          const dx = sw.exitX - sw.x;
          const dy = sw.exitY - sw.y;
          const dist = Math.hypot(dx, dy);
          const speed = 250;
          sw.vx += ((dx / Math.max(1, dist)) * speed - sw.vx) * Math.min(1, dt * 3.6);
          sw.vy += ((dy / Math.max(1, dist)) * speed - sw.vy) * Math.min(1, dt * 3.6);
          sw.x += sw.vx * dt;
          sw.y += sw.vy * dt;
          sw.facing = sw.vx >= 0 ? 1 : -1;

          brushStrandsFromViewport(sw.x, sw.y, sw.vx * 0.16, dt, 62, 0.95);

          // Strictly wait until completely past the real browser window edges
          if (sw.x < -120 || sw.x > vpWidth + 120 || sw.y < -120) {
            sw.state = 'idle';
            sw.timer = 3.5 + Math.random() * 4.5;
          }
        }
      }
    };

    const stepSimulation = (dt: number) => {
      elapsed += dt;
      const moveDX =
        pointerActive && prevPointerClientX > -9000
          ? pointerClientX - prevPointerClientX
          : 0;
      prevPointerClientX = pointerClientX;

      const wRect = cachedWillowRect;
      const lpX = wRect ? pointerClientX - wRect.left : -9999;
      const lpY = wRect ? pointerClientY - wRect.top : -9999;
      const overWillow =
        pointerActive && lpX >= 0 && lpX <= wWidth && lpY >= 0 && lpY <= wHeight;

      for (const s of strands) {
        if (elapsed >= s.delay && s.growth < 1) {
          s.growth = easeOutCubic((elapsed - s.delay) / s.dur);
        }
        if (s.detachCooldown > 0) {
          s.detachCooldown = Math.max(0, s.detachCooldown - dt);
        }

        if (overWillow && s.growth > 0.3) {
          const midPt = sampleStrandPoint(s, 0.58, s.growth);
          const dist = Math.hypot(midPt.x - lpX, midPt.y - lpY);
          const reach = 105;
          if (dist < reach) {
            const influence = 1 - dist / reach;
            const pushDir = midPt.x >= lpX ? 1 : -1;
            const impulse = (moveDX * 18 + pushDir * 140) * influence;
            s.bendVel += impulse * dt;

            if (
              Math.abs(moveDX) > 6 &&
              s.detachCooldown <= 0 &&
              detached.length < MAX_DETACHED &&
              Math.random() < 0.35
            ) {
              const leaf = s.leaves[Math.floor(Math.random() * s.leaves.length)];
              const lp = sampleStrandPoint(s, leaf.t, s.growth);
              detached.push({
                x: lp.x,
                y: lp.y,
                vx: moveDX * 2.2 + pushDir * 24,
                vy: 16 + Math.random() * 16,
                len: leaf.len * 0.95,
                width: leaf.width * 0.95,
                rot: Math.random() * Math.PI * 2,
                spin: (Math.random() - 0.5) * 3.8,
                alpha: 0.78,
                color: leaf.color,
                age: 0,
                maxAge: 2.6 + Math.random() * 1.4,
              });
              s.detachCooldown = 0.85;
            }
          }
        }

        const stiffness = 14.0;
        const damping = 3.8;
        const acc = -stiffness * s.bendOffset - damping * s.bendVel;
        s.bendVel += acc * dt;
        s.bendOffset += s.bendVel * dt;
        s.bendOffset = Math.max(-72, Math.min(72, s.bendOffset));
      }

      if (!reducedMotion && enableSwallows) {
        stepSwallows(dt);
      }

      for (let i = detached.length - 1; i >= 0; i--) {
        const dl = detached[i];
        dl.age += dt;
        if (dl.age >= dl.maxAge) {
          detached.splice(i, 1);
          continue;
        }
        dl.x += (dl.vx + Math.sin(elapsed * 2.1 + i) * 14) * dt;
        dl.y += dl.vy * dt;
        dl.vy += 8 * dt;
        dl.vx *= Math.pow(0.55, dt);
        dl.rot += dl.spin * dt;
      }
    };

    const render = () => {
      // Canvas 1 (z-[1]): Willow tendrils + detached leaves
      wCtx.clearRect(0, 0, wWidth, wHeight);

      for (const s of strands) {
        if (s.growth <= 0.02) continue;

        const segs = 12;
        const pts: Array<{ x: number; y: number }> = [];
        for (let i = 0; i <= segs; i++) {
          pts.push(sampleStrandPoint(s, i / segs, s.growth));
        }

        wCtx.save();
        wCtx.globalAlpha = s.alpha;
        wCtx.strokeStyle = s.stemColor;
        wCtx.lineCap = 'round';

        for (let i = 0; i < segs; i++) {
          const frac = i / segs;
          wCtx.lineWidth = Math.max(0.45, s.stemWidth * (1 - frac * 0.62));
          wCtx.beginPath();
          wCtx.moveTo(pts[i].x, pts[i].y);
          wCtx.lineTo(pts[i + 1].x, pts[i + 1].y);
          wCtx.stroke();
        }

        for (const leaf of s.leaves) {
          if (leaf.t > s.growth) continue;
          const pos = sampleStrandPoint(s, leaf.t, 1);
          const next = sampleStrandPoint(s, Math.min(1, leaf.t + 0.04), 1);
          const tangentAng = Math.atan2(next.y - pos.y, next.x - pos.x);
          const flutter = reducedMotion
            ? 0
            : Math.sin(elapsed * 1.9 + leaf.phase) * 0.09;
          const leafScale = Math.min(1, (s.growth - leaf.t) / 0.16);
          if (leafScale <= 0.05) continue;

          wCtx.save();
          wCtx.translate(pos.x, pos.y);
          wCtx.rotate(tangentAng + leaf.side * (leaf.tilt + flutter));
          drawWillowLeaf(wCtx, leaf.len * leafScale, leaf.width * leafScale, leaf.color);
          wCtx.restore();
        }

        wCtx.restore();
      }

      for (const dl of detached) {
        const fade = Math.max(0, 1 - dl.age / dl.maxAge);
        wCtx.save();
        wCtx.translate(dl.x, dl.y);
        wCtx.rotate(dl.rot);
        wCtx.globalAlpha = dl.alpha * fade;
        drawWillowLeaf(wCtx, dl.len, dl.width, dl.color);
        wCtx.restore();
      }
      wCtx.globalAlpha = 1;

      // Canvas 2 (fixed inset-0 z-[25]): Full-viewport Barn Swallows
      if (enableSwallows && sCtx) {
        sCtx.clearRect(0, 0, vpWidth, vpHeight);
        if (!reducedMotion) {
          for (const sw of swallows) {
            if (sw.state === 'idle') continue;
            if (sw.state === 'perched') {
              drawPerchedSwallow(sCtx, sw);
            } else {
              drawFlyingSwallow(sCtx, sw);
            }
          }
        }
      }
    };

    const resizeWillow = () => {
      const rect = willowCanvas.getBoundingClientRect();
      cachedWillowRect = rect;
      wWidth = Math.max(260, rect.width);
      wHeight = Math.max(260, rect.height);
      wDpr = getAdaptiveDpr(wWidth, wHeight);
      willowCanvas.width = Math.round(wWidth * wDpr);
      willowCanvas.height = Math.round(wHeight * wDpr);
      wCtx.setTransform(wDpr, 0, 0, wDpr, 0, 0);
      buildWillows();
      render();
    };

    const resizeViewport = () => {
      if (!enableSwallows || !swallowCanvas || !sCtx) return;
      vpWidth = Math.max(1, window.innerWidth);
      vpHeight = Math.max(1, window.innerHeight);
      vpDpr = getAdaptiveDpr(vpWidth, vpHeight);
      swallowCanvas.width = Math.round(vpWidth * vpDpr);
      swallowCanvas.height = Math.round(vpHeight * vpDpr);
      sCtx.setTransform(vpDpr, 0, 0, vpDpr, 0, 0);
      refreshWillowRect();
    };

    const tick = (now: number) => {
      if (!document.hidden) {
        const dt = Math.min(0.045, Math.max(0, (now - lastTime) / 1000));
        if (isVisible || swallows.some((sw) => sw.state !== 'idle')) {
          stepSimulation(dt);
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
      pointerClientX = e.clientX;
      pointerClientY = e.clientY;
      pointerActive = true;
    };

    const onPointerLeave = () => {
      pointerActive = false;
      prevPointerClientX = -9999;
    };

    if (enableSwallows) {
      resizeViewport();
    }
    const initRaf = window.requestAnimationFrame(() => resizeWillow());
    let resizeTimer = 0;
    const ro =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(() => {
            window.clearTimeout(resizeTimer);
            resizeTimer = window.setTimeout(resizeWillow, 160);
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
    io?.observe(willowCanvas);

    if (!reducedMotion) {
      document.addEventListener('visibilitychange', onVis);
      window.addEventListener('pointermove', onPointerMove, { passive: true });
      window.addEventListener('pointerleave', onPointerLeave);
      window.addEventListener('scroll', refreshWillowRect, { passive: true });
      if (enableSwallows) {
        window.addEventListener('resize', resizeViewport, { passive: true });
      }
      rafId = window.requestAnimationFrame(tick);
    }

    return () => {
      window.cancelAnimationFrame(initRaf);
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(resizeTimer);
      document.removeEventListener('visibilitychange', onVis);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerleave', onPointerLeave);
      window.removeEventListener('scroll', refreshWillowRect);
      if (enableSwallows) {
        window.removeEventListener('resize', resizeViewport);
      }
      ro?.disconnect();
      io?.disconnect();
    };
  }, [gridRef, layoutKey, enableSwallows]);

  return (
    <>
      <canvas
        ref={willowCanvasRef}
        aria-hidden="true"
        className="pointer-events-none select-none absolute -inset-x-20 -inset-y-16 z-[1] h-[calc(100%+8rem)] w-[calc(100%+10rem)]"
      />
      {enableSwallows && (
        <canvas
          ref={swallowCanvasRef}
          aria-hidden="true"
          className="pointer-events-none select-none fixed inset-0 z-[25] h-full w-full"
        />
      )}
    </>
  );
});
