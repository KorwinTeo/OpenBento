import { memo, useEffect, useRef, type RefObject } from 'react';
import {
  createOffscreenCanvas,
  createRng,
  easeOutBack,
  easeOutCubic,
  getAdaptiveDpr,
  measureCardRects,
} from './canvasUtils';

interface SummerLotusPondCanvasProps {
  gridRef: RefObject<HTMLDivElement | null>;
  layoutKey: string;
}

interface CausticPatch {
  x: number;
  y: number;
  rx: number;
  ry: number;
  rot: number;
  phase: number;
  speed: number;
  driftX: number;
  driftY: number;
  alpha: number;
  tint: 'aqua' | 'sun';
}

type KoiVariety = 'kohaku' | 'sanke' | 'ogon' | 'shusui';

interface KoiSegment {
  x: number;
  y: number;
}

interface KoiSpot {
  segIdx: number;
  offset: number;
  rx: number;
  ry: number;
  rot: number;
  color: string;
}

interface KoiFish {
  variety: KoiVariety;
  headX: number;
  headY: number;
  angle: number;
  speed: number;
  cruiseSpeed: number;
  burstBoost: number;
  burstTimer: number;
  turnRate: number;
  wanderTimer: number;
  targetTurn: number;
  scale: number;
  swimPhase: number;
  finPhase: number;
  segLen: number;
  segments: KoiSegment[];
  baseColor: string;
  bellyColor: string;
  finColor: string;
  spots: KoiSpot[];
  rippleTimer: number;
  bandMinY: number;
  bandMaxY: number;
}

interface DewDrop {
  angle: number;
  dist: number;
  r: number;
  phase: number;
}

interface StemPath {
  x0: number;
  y0: number;
  cx: number;
  cy: number;
  x1: number;
  y1: number;
  width: number;
  delay: number;
  dur: number;
  progress: number;
}

interface LotusPad {
  x: number;
  y: number;
  r: number;
  tiltY: number;
  rot: number;
  phase: number;
  bobAmp: number;
  tone: number; // 0 deep viridian, 1 fresh lotus jade, 2 sunlit chartreuse-sage
  umbOffsetX: number;
  umbOffsetY: number;
  contour: Array<{ x: number; y: number }>;
  veins: Array<{
    angle: number;
    bend: number;
    len: number;
    forkAngle: number;
    forkSpread: number;
  }>;
  dewdrops: DewDrop[];
  delay: number;
  dur: number;
  progress: number;
}

type LotusPose = 'open' | 'cupped' | 'bud';

interface StamenFilament {
  angle: number;
  len: number;
  curve: number;
  pollenR: number;
}

interface LotusPetalSpec {
  offsetX: number;
  offsetY: number;
  angle: number;
  len: number;
  halfW: number;
  asym: number;
  tipRound: number;
  layer: 'back' | 'side' | 'front';
  tintShift: number;
}

interface LotusFlower {
  x: number;
  y: number;
  r: number;
  tilt: number;
  phase: number;
  pose: LotusPose;
  tone: number; // 0 deep rose, 1 soft lotus pink, 2 ivory blush
  petals: LotusPetalSpec[];
  stamens: StamenFilament[];
  delay: number;
  dur: number;
  progress: number;
}

interface WaterRipple {
  x: number;
  y: number;
  r: number;
  maxR: number;
  alpha: number;
  speed: number;
  lineWidth: number;
}

interface FloatingPetal {
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  spin: number;
  size: number;
  phase: number;
  alpha: number;
  color: string;
}

interface Dragonfly {
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  targetX: number;
  targetY: number;
  state: 'dart' | 'hover' | 'dip';
  stateTimer: number;
  wingPhase: number;
  color: string;
  accent: string;
  scale: number;
  hasDipped: boolean;
}

const PAD_X = 80;
const PAD_Y = 64;
const KOI_SEGMENTS = 11;

// Half-width profile along the 11-node koi spine (snout -> caudal peduncle)
const KOI_WIDTH_PROFILE = [0.58, 0.94, 1.0, 0.94, 0.82, 0.67, 0.51, 0.37, 0.25, 0.16, 0.09];

function normalizeAngle(a: number): number {
  let r = a;
  while (r > Math.PI) r -= Math.PI * 2;
  while (r < -Math.PI) r += Math.PI * 2;
  return r;
}

function buildLeafContour(r: number, rng: () => number): Array<{ x: number; y: number }> {
  const count = 56;
  const ph1 = rng() * Math.PI * 2;
  const ph2 = rng() * Math.PI * 2;
  const ph3 = rng() * Math.PI * 2;
  const f1 = 4 + Math.floor(rng() * 2);
  const f2 = 8 + Math.floor(rng() * 3);
  const f3 = 13 + Math.floor(rng() * 4);
  const pts: Array<{ x: number; y: number }> = [];
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2;
    const wave =
      1 +
      Math.sin(a * f1 + ph1) * 0.055 +
      Math.sin(a * f2 + ph2) * 0.036 +
      Math.cos(a * f3 + ph3) * 0.02;
    const rr = r * wave;
    pts.push({ x: Math.cos(a) * rr, y: Math.sin(a) * rr });
  }
  return pts;
}

function traceSmoothClosedPath(ctx: CanvasRenderingContext2D, pts: Array<{ x: number; y: number }>) {
  const n = pts.length;
  if (n < 3) return;
  const midStartX = (pts[n - 1].x + pts[0].x) * 0.5;
  const midStartY = (pts[n - 1].y + pts[0].y) * 0.5;
  ctx.beginPath();
  ctx.moveTo(midStartX, midStartY);
  for (let i = 0; i < n; i++) {
    const next = pts[(i + 1) % n];
    const mx = (pts[i].x + next.x) * 0.5;
    const my = (pts[i].y + next.y) * 0.5;
    ctx.quadraticCurveTo(pts[i].x, pts[i].y, mx, my);
  }
  ctx.closePath();
}

function buildLotusSpec(
  pose: LotusPose,
  rng: () => number,
): { petals: LotusPetalSpec[]; stamens: StamenFilament[] } {
  const petals: LotusPetalSpec[] = [];
  const stamens: StamenFilament[] = [];

  if (pose === 'bud') {
    // Top-down tightly wrapped plump ovoid rose bud
    const angles = [-0.55, 0.55, -0.22, 0.22];
    for (let i = 0; i < angles.length; i++) {
      petals.push({
        offsetX: 0,
        offsetY: 0.14,
        angle: angles[i] + (rng() - 0.5) * 0.08,
        len: i < 2 ? 0.88 + rng() * 0.08 : 0.98 + rng() * 0.08,
        halfW: i < 2 ? 0.34 : 0.36,
        asym: Math.sign(angles[i]) * 0.06,
        tipRound: 0.14,
        layer: i < 2 ? 'back' : 'front',
        tintShift: i < 2 ? 0.06 : -0.04,
      });
    }
    return { petals, stamens };
  }

  if (pose === 'cupped') {
    // Top-down half-open bloom: 2 tighter concentric whorls cradling a warm golden heart
    const outerCount = 6 + (rng() < 0.5 ? 1 : 0);
    const baseRot = rng() * Math.PI * 2;
    for (let i = 0; i < outerCount; i++) {
      petals.push({
        offsetX: 0,
        offsetY: 0,
        angle: baseRot + (i * Math.PI * 2) / outerCount + (rng() - 0.5) * 0.14,
        len: 0.68 + rng() * 0.14,
        halfW: 0.31 + rng() * 0.05,
        asym: (rng() - 0.5) * 0.08,
        tipRound: 0.18,
        layer: 'back',
        tintShift: 0.04,
      });
    }
    const innerCount = 5 + (rng() < 0.5 ? 1 : 0);
    for (let i = 0; i < innerCount; i++) {
      petals.push({
        offsetX: 0,
        offsetY: 0,
        angle: baseRot + Math.PI / innerCount + (i * Math.PI * 2) / innerCount + (rng() - 0.5) * 0.14,
        len: 0.5 + rng() * 0.12,
        halfW: 0.27 + rng() * 0.04,
        asym: (rng() - 0.5) * 0.07,
        tipRound: 0.2,
        layer: 'side',
        tintShift: -0.04,
      });
    }
  } else {
    // True top-down lush full bloom: 3 organically staggered concentric whorls
    const baseRot = rng() * Math.PI * 2;
    const outerCount = 7 + (rng() < 0.55 ? 1 : 0);
    for (let i = 0; i < outerCount; i++) {
      petals.push({
        offsetX: 0,
        offsetY: 0,
        angle: baseRot + (i * Math.PI * 2) / outerCount + (rng() - 0.5) * 0.16,
        len: 0.92 + rng() * 0.16,
        halfW: 0.34 + rng() * 0.06,
        asym: (rng() - 0.5) * 0.08,
        tipRound: 0.18,
        layer: 'back',
        tintShift: 0.06,
      });
    }
    const midCount = 7 + (rng() < 0.5 ? 1 : 0);
    for (let i = 0; i < midCount; i++) {
      petals.push({
        offsetX: 0,
        offsetY: 0,
        angle: baseRot + Math.PI / midCount + (i * Math.PI * 2) / midCount + (rng() - 0.5) * 0.15,
        len: 0.74 + rng() * 0.12,
        halfW: 0.31 + rng() * 0.05,
        asym: (rng() - 0.5) * 0.07,
        tipRound: 0.18,
        layer: 'side',
        tintShift: 0,
      });
    }
    const innerCount = 6 + (rng() < 0.5 ? 1 : 0);
    for (let i = 0; i < innerCount; i++) {
      petals.push({
        offsetX: 0,
        offsetY: 0,
        angle: baseRot + 0.3 + (i * Math.PI * 2) / innerCount + (rng() - 0.5) * 0.16,
        len: 0.54 + rng() * 0.1,
        halfW: 0.26 + rng() * 0.05,
        asym: (rng() - 0.5) * 0.06,
        tipRound: 0.2,
        layer: 'front',
        tintShift: -0.06,
      });
    }
  }

  // Lush fuzzy ring of 32–36 organically jittered golden filaments
  const stamenCount = pose === 'open' ? 34 : 18;
  for (let i = 0; i < stamenCount; i++) {
    stamens.push({
      angle: (i / stamenCount) * Math.PI * 2 + (rng() - 0.5) * 0.22,
      len: (pose === 'open' ? 0.31 : 0.25) + rng() * 0.1,
      curve: (rng() - 0.5) * 0.14,
      pollenR: 0.024 + rng() * 0.018,
    });
  }

  return { petals, stamens };
}

function createKoiSpots(variety: KoiVariety, scale: number, rng: () => number): KoiSpot[] {
  const spots: KoiSpot[] = [];
  if (variety === 'kohaku') {
    const count = 3 + Math.floor(rng() * 3);
    for (let i = 0; i < count; i++) {
      const segIdx = Math.min(9, Math.floor(1 + i * 1.55 + rng() * 0.8));
      spots.push({
        segIdx,
        offset: (rng() - 0.5) * 4.0 * scale,
        rx: (8.2 + rng() * 5.6) * scale,
        ry: (5.6 + rng() * 3.6) * scale,
        rot: (rng() - 0.5) * 0.7,
        color: rng() < 0.55 ? '#E84524' : '#D43618',
      });
    }
    return spots;
  }

  if (variety === 'sanke') {
    const redCount = 2 + Math.floor(rng() * 2);
    for (let i = 0; i < redCount; i++) {
      const segIdx = Math.min(8, Math.floor(1 + i * 2.2 + rng() * 0.9));
      spots.push({
        segIdx,
        offset: (rng() - 0.5) * 3.6 * scale,
        rx: (7.5 + rng() * 4.8) * scale,
        ry: (5.4 + rng() * 3.2) * scale,
        rot: (rng() - 0.5) * 0.65,
        color: '#E63F22',
      });
    }
    const inkCount = 3 + Math.floor(rng() * 3);
    for (let i = 0; i < inkCount; i++) {
      const segIdx = Math.min(8, Math.floor(1 + rng() * 6.8));
      spots.push({
        segIdx,
        offset: (rng() - 0.5) * 5.6 * scale,
        rx: (2.8 + rng() * 2.6) * scale,
        ry: (2.1 + rng() * 1.9) * scale,
        rot: rng() * Math.PI,
        color: '#22262B',
      });
    }
    return spots;
  }

  if (variety === 'ogon') {
    spots.push(
      {
        segIdx: 2,
        offset: 0,
        rx: 12 * scale,
        ry: 6.2 * scale,
        rot: 0,
        color: 'rgba(255, 244, 190, 0.58)',
      },
      {
        segIdx: 5,
        offset: 0,
        rx: 9.2 * scale,
        ry: 4.6 * scale,
        rot: 0,
        color: 'rgba(255, 232, 148, 0.45)',
      },
    );
    return spots;
  }

  // shusui: silver-sky dorsal with vibrant vermilion flanks
  for (let i = 0; i < 2; i++) {
    const segIdx = 2 + i * 3;
    spots.push(
      {
        segIdx,
        offset: -4.6 * scale,
        rx: (7.2 + rng() * 3.6) * scale,
        ry: (3.4 + rng() * 1.8) * scale,
        rot: 0.14,
        color: '#DC4E39',
      },
      {
        segIdx: Math.min(8, segIdx + 1),
        offset: 4.6 * scale,
        rx: (6.8 + rng() * 3.4) * scale,
        ry: (3.2 + rng() * 1.7) * scale,
        rot: -0.14,
        color: '#DC4E39',
      },
    );
  }
  return spots;
}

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
    let petalTimer = 0;

    let caustics: CausticPatch[] = [];
    let kois: KoiFish[] = [];
    let stems: StemPath[] = [];
    let pads: LotusPad[] = [];
    let flowers: LotusFlower[] = [];
    let ripples: WaterRipple[] = [];
    let floatingPetals: FloatingPetal[] = [];
    let dragonflies: Dragonfly[] = [];
    const padSprites = new Map<LotusPad, { canvas: HTMLCanvasElement; half: number }>();
    const flowerSprites = new Map<LotusFlower, { canvas: HTMLCanvasElement; half: number }>();
    let isVisible = true;

    const pickDragonflyTarget = (df: Dragonfly) => {
      if (flowers.length > 0 && Math.random() < 0.52) {
        const fl = flowers[Math.floor(Math.random() * flowers.length)];
        df.targetX = Math.max(36, Math.min(width - 36, fl.x + (Math.random() - 0.5) * 54));
        df.targetY = Math.max(36, Math.min(height - 36, fl.y + (Math.random() - 0.5) * 44));
        return;
      }
      if (pads.length > 0 && Math.random() < 0.65) {
        const pad = pads[Math.floor(Math.random() * pads.length)];
        df.targetX = Math.max(36, Math.min(width - 36, pad.x + (Math.random() - 0.5) * 64));
        df.targetY = Math.max(36, Math.min(height - 36, pad.y + (Math.random() - 0.5) * 52));
        return;
      }
      df.targetX = 56 + Math.random() * Math.max(120, width - 112);
      df.targetY = 56 + Math.random() * Math.max(120, height - 112);
    };

    const buildPondScene = () => {
      const rng = createRng(20260728);
      caustics = [];
      kois = [];
      stems = [];
      pads = [];
      flowers = [];
      ripples = [];
      floatingPetals = [];
      dragonflies = [];
      padSprites.clear();
      flowerSprites.clear();
      elapsed = 0;
      petalTimer = 0;

      const cardRects = measureCardRects(gridEl, PAD_X, PAD_Y);

      // 1. Soft sunlit water caustics shimmering across the pond
      const causticCount = Math.max(12, Math.min(36, Math.round((width * height) / 48000)));
      for (let i = 0; i < causticCount; i++) {
        caustics.push({
          x: rng() * width,
          y: rng() * height,
          rx: 70 + rng() * 130,
          ry: 40 + rng() * 82,
          rot: (rng() - 0.5) * 0.85,
          phase: rng() * Math.PI * 2,
          speed: 0.28 + rng() * 0.45,
          driftX: 16 + rng() * 26,
          driftY: 8 + rng() * 16,
          alpha: 0.06 + rng() * 0.085,
          tint: rng() < 0.64 ? 'aqua' : 'sun',
        });
      }

      // 2. Vibrant, livelier articulated koi scaled dynamically by pond area
      const koiCount = Math.max(4, Math.min(12, Math.round((width * height) / 135000)));
      const varieties: KoiVariety[] = ['kohaku', 'sanke', 'ogon', 'shusui'];
      for (let i = 0; i < koiCount; i++) {
        const variety = varieties[i % varieties.length];
        const bandH = height / koiCount;
        const bandMinY = Math.max(42, i * bandH - bandH * 0.35);
        const bandMaxY = Math.min(height - 42, (i + 1) * bandH + bandH * 0.35);
        const scale = 1.05 + rng() * 0.43;
        const segLen = 7.8 * scale;
        const angle = (rng() < 0.5 ? 0 : Math.PI) + (rng() - 0.5) * 0.8;
        const headX = 72 + rng() * Math.max(140, width - 144);
        const headY = bandMinY + rng() * Math.max(24, bandMaxY - bandMinY);
        const segments: KoiSegment[] = [];
        for (let s = 0; s < KOI_SEGMENTS; s++) {
          segments.push({
            x: headX - Math.cos(angle) * segLen * s,
            y: headY - Math.sin(angle) * segLen * s,
          });
        }

        const baseColor =
          variety === 'ogon'
            ? '#F5A623'
            : variety === 'shusui'
              ? '#D4E2EB'
              : '#FCFBF8';
        const bellyColor =
          variety === 'ogon'
            ? '#D17B14'
            : variety === 'shusui'
              ? '#98B4C6'
              : '#EAE3D8';
        const finColor =
          variety === 'ogon'
            ? 'rgba(255, 224, 140, 0.6)'
            : variety === 'shusui'
              ? 'rgba(218, 234, 244, 0.58)'
              : 'rgba(255, 248, 242, 0.66)';
        const cruiseSpeed = 36 + rng() * 20;

        kois.push({
          variety,
          headX,
          headY,
          angle,
          speed: cruiseSpeed,
          cruiseSpeed,
          burstBoost: 0,
          burstTimer: 1.0 + rng() * 2.4,
          turnRate: 0,
          wanderTimer: 0.7 + rng() * 1.9,
          targetTurn: (rng() - 0.5) * 0.9,
          scale,
          swimPhase: rng() * Math.PI * 2,
          finPhase: rng() * Math.PI * 2,
          segLen,
          segments,
          baseColor,
          bellyColor,
          finColor,
          spots: createKoiSpots(variety, scale, rng),
          rippleTimer: 0.35 + rng() * 1.1,
          bandMinY,
          bandMaxY,
        });
      }

      // 3. Strictly unclipped realistic lotus foliage & layered blooms anchored around cards
      const clampPad = (x: number, y: number, r: number) => {
        const margin = r * 1.15 + 10;
        return {
          x: Math.max(margin, Math.min(width - margin, x)),
          y: Math.max(margin, Math.min(height - margin, y)),
        };
      };

      const clampFlower = (x: number, y: number, r: number) => {
        const margin = r * 1.45 + 10;
        return {
          x: Math.max(margin, Math.min(width - margin, x)),
          y: Math.max(margin, Math.min(height - margin, y)),
        };
      };

      const canPlacePad = (x: number, y: number, r: number) => {
        const margin = r * 1.15 + 10;
        if (x < margin || x > width - margin || y < margin || y > height - margin) return false;
        for (const p of pads) {
          if (Math.hypot(p.x - x, p.y - y) < (p.r + r) * 0.62) return false;
        }
        return true;
      };

      const createVeins = () => {
        const count = 15 + Math.floor(rng() * 5);
        const veins: LotusPad['veins'] = [];
        for (let i = 0; i < count; i++) {
          veins.push({
            angle: (i / count) * Math.PI * 2 + (rng() - 0.5) * 0.08,
            bend: (rng() - 0.5) * 0.24,
            len: 0.8 + rng() * 0.14,
            forkAngle: 0.64 + rng() * 0.14,
            forkSpread: 0.09 + rng() * 0.04,
          });
        }
        return veins;
      };

      const createDewDrops = (padR: number): DewDrop[] => {
        const drops: DewDrop[] = [];
        const cnt = rng() < 0.78 ? 1 + Math.floor(rng() * 3) : 0;
        for (let i = 0; i < cnt; i++) {
          drops.push({
            angle: rng() * Math.PI * 2,
            dist: padR * (0.24 + rng() * 0.44),
            r: 2.0 + rng() * 2.4,
            phase: rng() * Math.PI * 2,
          });
        }
        return drops;
      };

      const addCluster = (
        anchorX: number,
        anchorY: number,
        dirX: number,
        dirY: number,
        orderDelay: number,
      ) => {
        const mainR = 26 + rng() * 18;
        const pos = clampPad(anchorX + dirX * (mainR * 0.56), anchorY + dirY * (mainR * 0.52), mainR);
        if (!canPlacePad(pos.x, pos.y, mainR)) return;

        // Curved underwater lotus stem emerging gently from the card edge
        stems.push({
          x0: anchorX,
          y0: anchorY,
          cx: (anchorX + pos.x) * 0.5 + (rng() - 0.5) * 18,
          cy: (anchorY + pos.y) * 0.5 + (rng() - 0.5) * 18,
          x1: pos.x,
          y1: pos.y,
          width: 2.2 + rng() * 1.1,
          delay: orderDelay,
          dur: 0.72,
          progress: reducedMotion ? 1 : 0,
        });

        pads.push({
          x: pos.x,
          y: pos.y,
          r: mainR,
          tiltY: 0.85 + rng() * 0.1,
          rot: rng() * Math.PI * 2,
          phase: rng() * Math.PI * 2,
          bobAmp: 1.5 + rng() * 1.4,
          tone: rng() < 0.34 ? 0 : rng() < 0.7 ? 1 : 2,
          umbOffsetX: (rng() - 0.5) * mainR * 0.22,
          umbOffsetY: (rng() - 0.5) * mainR * 0.18,
          contour: buildLeafContour(mainR, rng),
          veins: createVeins(),
          dewdrops: createDewDrops(mainR),
          delay: orderDelay + 0.08,
          dur: 0.95 + rng() * 0.35,
          progress: reducedMotion ? 1 : 0,
        });

        // Companion leaf tucking naturally beneath/beside the hero pad
        if (rng() < 0.82) {
          const subR = 15 + rng() * 12;
          const a = Math.atan2(dirY, dirX) + (rng() < 0.5 ? 1 : -1) * (0.95 + rng() * 0.7);
          const dist = mainR * 0.86 + subR * 0.52;
          const subPos = clampPad(pos.x + Math.cos(a) * dist, pos.y + Math.sin(a) * dist, subR);
          if (canPlacePad(subPos.x, subPos.y, subR)) {
            pads.push({
              x: subPos.x,
              y: subPos.y,
              r: subR,
              tiltY: 0.84 + rng() * 0.11,
              rot: rng() * Math.PI * 2,
              phase: rng() * Math.PI * 2,
              bobAmp: 1.3 + rng() * 1.2,
              tone: rng() < 0.3 ? 0 : rng() < 0.65 ? 1 : 2,
              umbOffsetX: (rng() - 0.5) * subR * 0.2,
              umbOffsetY: (rng() - 0.5) * subR * 0.18,
              contour: buildLeafContour(subR, rng),
              veins: createVeins(),
              dewdrops: createDewDrops(subR),
              delay: orderDelay + 0.28,
              dur: 0.88 + rng() * 0.3,
              progress: reducedMotion ? 1 : 0,
            });
          }
        }

        // ~44% of clusters sprout a painterly 3/4 watercolor lotus bloom, cupped bowl, or bud
        if (rng() < 0.44) {
          const pr = rng();
          const pose: LotusPose = pr < 0.48 ? 'open' : pr < 0.78 ? 'cupped' : 'bud';
          const fr =
            pose === 'bud'
              ? 13 + rng() * 4.5
              : pose === 'cupped'
                ? 17 + rng() * 6
                : 20 + rng() * 7.5;
          const fa = Math.atan2(dirY, dirX) + (rng() - 0.5) * 1.15;
          const fDist = mainR * (0.36 + rng() * 0.38);
          const fPos = clampFlower(pos.x + Math.cos(fa) * fDist, pos.y + Math.sin(fa) * fDist, fr);
          const spec = buildLotusSpec(pose, rng);
          flowers.push({
            x: fPos.x,
            y: fPos.y,
            r: fr,
            tilt: (rng() - 0.5) * 0.58,
            phase: rng() * Math.PI * 2,
            pose,
            tone: rng() < 0.34 ? 0 : rng() < 0.72 ? 1 : 2,
            petals: spec.petals,
            stamens: spec.stamens,
            delay: orderDelay + 0.36 + rng() * 0.2,
            dur: 0.88 + rng() * 0.3,
            progress: reducedMotion ? 1 : 0,
          });
        }
      };

      // Anchor organic lotus clusters along card corners (scales dynamically with card count)
      for (const rect of cardRects) {
        const baseDelay = Math.min(1.5, (rect.top / Math.max(1, height)) * 1.25);
        const corners = [
          { x: rect.left + 8, y: rect.top + 8, dx: -1, dy: -1 },
          { x: rect.right - 8, y: rect.top + 8, dx: 1, dy: -1 },
          { x: rect.left + 8, y: rect.bottom - 8, dx: -1, dy: 1 },
          { x: rect.right - 8, y: rect.bottom - 8, dx: 1, dy: 1 },
        ];
        const firstIdx = Math.floor(rng() * 4);
        const first = corners[firstIdx];
        addCluster(first.x, first.y, first.dx, first.dy, baseDelay);
        if (rng() < 0.62) {
          const second = corners[(firstIdx + 1 + Math.floor(rng() * 3)) % 4];
          addCluster(second.x, second.y, second.dx, second.dy, baseDelay + 0.18);
        }
      }

      // Gentle ambient side-margin clusters so tall gaps feel lush and balanced
      const marginClusters = Math.max(2, Math.round(height / 290));
      for (let i = 0; i < marginClusters; i++) {
        const onLeft = i % 2 === 0;
        const mx = onLeft ? 54 + rng() * 24 : width - 54 - rng() * 24;
        const my = PAD_Y + ((i + 0.5) / marginClusters) * Math.max(120, height - PAD_Y * 2);
        addCluster(mx, my, onLeft ? -0.15 : 0.15, (rng() - 0.5) * 0.35, 0.25 + i * 0.16);
      }

      // Initial gentle ripples for immediate pond vitality
      for (let i = 0; i < Math.min(6, Math.max(3, kois.length)); i++) {
        const src = kois[i % kois.length];
        ripples.push({
          x: src.headX,
          y: src.headY,
          r: 10 + rng() * 24,
          maxR: 54 + rng() * 30,
          alpha: 0.26,
          speed: 24 + rng() * 12,
          lineWidth: 1.15,
        });
      }

      // 1–2 graceful dragonflies ("蜻蜓点水")
      const dfCount = height > 520 ? 2 : 1;
      for (let i = 0; i < dfCount; i++) {
        const emerald = i % 2 === 0;
        const df: Dragonfly = {
          x: 80 + rng() * Math.max(120, width - 160),
          y: 80 + rng() * Math.max(120, height - 160),
          vx: 0,
          vy: 0,
          angle: rng() * Math.PI * 2,
          targetX: width * 0.5,
          targetY: height * 0.5,
          state: 'dart',
          stateTimer: 1.1 + rng() * 1.3,
          wingPhase: rng() * Math.PI * 2,
          color: emerald ? '#178273' : '#C8623A',
          accent: emerald ? '#66D6C4' : '#F4AC78',
          scale: 0.94 + rng() * 0.24,
          hasDipped: false,
        };
        pickDragonflyTarget(df);
        dragonflies.push(df);
      }
    };

    const spawnRipple = (x: number, y: number, maxR = 52, alpha = 0.28, lineWidth = 1.15) => {
      if (ripples.length > 38) ripples.shift();
      ripples.push({
        x,
        y,
        r: 4,
        maxR,
        alpha,
        speed: 26 + Math.random() * 14,
        lineWidth,
      });
    };

    const updateKoi = (koi: KoiFish, dt: number) => {
      // Burst-and-glide vitality physics
      koi.burstTimer -= dt;
      if (koi.burstTimer <= 0) {
        koi.burstBoost = 0.55 + Math.random() * 0.45;
        koi.burstTimer = 1.8 + Math.random() * 2.8;
        spawnRipple(
          koi.headX - Math.cos(koi.angle) * 14 * koi.scale,
          koi.headY - Math.sin(koi.angle) * 14 * koi.scale,
          44 + Math.random() * 22,
          0.25,
          1.1,
        );
      }
      koi.burstBoost = Math.max(0, koi.burstBoost - dt * 0.72);

      const speedFactor = 1 + koi.burstBoost;
      koi.swimPhase += dt * (5.2 + koi.speed * 0.058) * (0.9 + koi.burstBoost * 0.75);
      koi.finPhase += dt * (3.2 + koi.burstBoost * 1.4);

      koi.wanderTimer -= dt;
      if (koi.wanderTimer <= 0) {
        koi.wanderTimer = 0.9 + Math.random() * 1.9;
        koi.targetTurn = (Math.random() - 0.5) * 1.05;
      }

      // Soft boundary steering so fish cruise actively through card gaps & under cards
      const marginX = 76;
      const marginY = 64;
      let steerBias = koi.targetTurn;
      if (
        koi.headX < marginX ||
        koi.headX > width - marginX ||
        koi.headY < marginY ||
        koi.headY > height - marginY
      ) {
        const centerX = width * 0.5;
        const centerY = (koi.bandMinY + koi.bandMaxY) * 0.5;
        const desired = Math.atan2(centerY - koi.headY, centerX - koi.headX);
        const diff = normalizeAngle(desired - koi.angle);
        steerBias = Math.max(-1.8, Math.min(1.8, diff * 2.0));
      } else if (koi.headY < koi.bandMinY - 45) {
        steerBias += 0.5;
      } else if (koi.headY > koi.bandMaxY + 45) {
        steerBias -= 0.5;
      }

      koi.turnRate += (steerBias - koi.turnRate) * Math.min(1, dt * 2.6);
      koi.angle += koi.turnRate * dt;

      koi.speed = koi.cruiseSpeed * speedFactor * (0.93 + 0.14 * Math.sin(koi.swimPhase));
      koi.headX += Math.cos(koi.angle) * koi.speed * dt;
      koi.headY += Math.sin(koi.angle) * koi.speed * dt;

      // Articulated spine follow chain
      koi.segments[0].x = koi.headX;
      koi.segments[0].y = koi.headY;
      for (let i = 1; i < KOI_SEGMENTS; i++) {
        const prev = koi.segments[i - 1];
        const curr = koi.segments[i];
        const segAngle = Math.atan2(curr.y - prev.y, curr.x - prev.x);
        const tailRatio = i / (KOI_SEGMENTS - 1);
        const amp = 0.045 + tailRatio * tailRatio * (0.28 + koi.burstBoost * 0.16);
        const sway = Math.sin(koi.swimPhase - i * 0.55) * amp;
        const targetAngle = segAngle + sway * dt * 7.0;
        curr.x = prev.x + Math.cos(targetAngle) * koi.segLen;
        curr.y = prev.y + Math.sin(targetAngle) * koi.segLen;
      }

      // Periodically emit delicate concentric wake ripples
      koi.rippleTimer -= dt;
      if (koi.rippleTimer <= 0) {
        koi.rippleTimer =
          koi.burstBoost > 0.18 || Math.abs(koi.turnRate) > 0.55
            ? 0.45 + Math.random() * 0.25
            : 0.95 + Math.random() * 0.7;
        spawnRipple(
          koi.headX - Math.cos(koi.angle) * 6,
          koi.headY - Math.sin(koi.angle) * 6,
          44 + Math.random() * 24,
          0.21,
          1.0,
        );
      }
    };

    const updateDragonfly = (df: Dragonfly, dt: number) => {
      df.wingPhase += dt * (df.state === 'hover' ? 58 : 44);
      df.stateTimer -= dt;

      if (df.state === 'dart') {
        const dx = df.targetX - df.x;
        const dy = df.targetY - df.y;
        const dist = Math.hypot(dx, dy);
        if (dist < 16 || df.stateTimer <= 0) {
          df.state = 'hover';
          df.stateTimer = 0.8 + Math.random() * 0.8;
          df.hasDipped = false;
        } else {
          const desired = Math.atan2(dy, dx);
          const diff = normalizeAngle(desired - df.angle);
          df.angle += diff * Math.min(1, dt * 6.4);
          const spd = Math.min(155, 58 + dist * 0.95);
          df.vx = Math.cos(df.angle) * spd;
          df.vy = Math.sin(df.angle) * spd;
          df.x += df.vx * dt;
          df.y += df.vy * dt;
        }
      } else if (df.state === 'hover') {
        df.x += Math.sin(elapsed * 5.4 + df.wingPhase * 0.03) * 8 * dt;
        df.y += Math.cos(elapsed * 4.6) * 5 * dt;
        if (df.stateTimer <= 0) {
          if (Math.random() < 0.68) {
            df.state = 'dip';
            df.stateTimer = 0.42;
          } else {
            df.state = 'dart';
            df.stateTimer = 1.5 + Math.random() * 1.4;
            pickDragonflyTarget(df);
          }
        }
      } else {
        if (!df.hasDipped) {
          df.hasDipped = true;
          spawnRipple(df.x, df.y, 48, 0.36, 1.2);
          spawnRipple(df.x, df.y, 28, 0.3, 0.95);
        }
        if (df.stateTimer <= 0) {
          df.state = 'dart';
          df.stateTimer = 1.4 + Math.random() * 1.5;
          pickDragonflyTarget(df);
        }
      }
    };

    const drawCaustics = () => {
      for (const c of caustics) {
        const sx = c.x + Math.sin(elapsed * c.speed + c.phase) * c.driftX;
        const sy = c.y + Math.cos(elapsed * c.speed * 0.8 + c.phase) * c.driftY;
        const pulse = 0.7 + 0.3 * Math.sin(elapsed * c.speed * 1.5 + c.phase);
        ctx.save();
        ctx.translate(sx, sy);
        ctx.rotate(c.rot + Math.sin(elapsed * 0.22 + c.phase) * 0.14);
        ctx.scale(1, c.ry / c.rx);
        const grad = ctx.createRadialGradient(0, 0, 0, 0, 0, c.rx);
        if (c.tint === 'aqua') {
          grad.addColorStop(0, `rgba(116, 206, 200, ${(c.alpha * pulse).toFixed(3)})`);
          grad.addColorStop(0.55, `rgba(164, 224, 218, ${(c.alpha * pulse * 0.45).toFixed(3)})`);
          grad.addColorStop(1, 'rgba(164, 224, 218, 0)');
        } else {
          grad.addColorStop(0, `rgba(255, 251, 232, ${(c.alpha * pulse * 1.3).toFixed(3)})`);
          grad.addColorStop(0.55, `rgba(218, 244, 238, ${(c.alpha * pulse * 0.42).toFixed(3)})`);
          grad.addColorStop(1, 'rgba(218, 244, 238, 0)');
        }
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(0, 0, c.rx, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    };

    const drawRipples = () => {
      for (const r of ripples) {
        const progress = r.r / r.maxR;
        const a = r.alpha * (1 - progress);
        if (a <= 0.008) continue;
        ctx.save();
        ctx.strokeStyle = `rgba(255, 255, 255, ${(a * 1.2).toFixed(3)})`;
        ctx.lineWidth = r.lineWidth;
        ctx.beginPath();
        ctx.arc(r.x, r.y, r.r, 0, Math.PI * 2);
        ctx.stroke();

        ctx.strokeStyle = `rgba(38, 134, 124, ${(a * 0.56).toFixed(3)})`;
        ctx.lineWidth = Math.max(0.55, r.lineWidth - 0.35);
        ctx.beginPath();
        ctx.arc(r.x, r.y, r.r + 1.6, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
    };

    const drawKoi = (koi: KoiFish) => {
      const segs = koi.segments;
      const bodyW = 10.6 * koi.scale;

      const drawSpineBody = (shadow: boolean) => {
        ctx.save();
        if (shadow) {
          ctx.translate(8 * koi.scale, 11 * koi.scale);
        }

        // Flowing translucent pectoral fins with delicate fin rays
        const s1 = segs[1];
        const s2 = segs[2];
        const bodyAng = Math.atan2(s1.y - s2.y, s1.x - s2.x);
        const finFlap = Math.sin(koi.finPhase) * 0.28;
        for (const side of [-1, 1]) {
          ctx.save();
          ctx.translate(s2.x, s2.y);
          ctx.rotate(bodyAng + side * (1.18 + finFlap));
          ctx.fillStyle = shadow ? 'rgba(14, 68, 70, 0.08)' : koi.finColor;
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.quadraticCurveTo(10 * koi.scale, side * 9 * koi.scale, 17.5 * koi.scale, side * 2.5 * koi.scale);
          ctx.quadraticCurveTo(10.5 * koi.scale, -side * 4.2 * koi.scale, 0, 0);
          ctx.fill();
          if (!shadow) {
            ctx.strokeStyle = 'rgba(255, 255, 255, 0.42)';
            ctx.lineWidth = 0.55;
            for (let r = 0; r < 3; r++) {
              ctx.beginPath();
              ctx.moveTo(1.5 * koi.scale, 0);
              ctx.lineTo((11 + r * 2) * koi.scale, side * (r - 0.5) * 3.2 * koi.scale);
              ctx.stroke();
            }
          }
          ctx.restore();
        }

        // Forked translucent tail fin with delicate rays
        const tailPrev = segs[KOI_SEGMENTS - 2];
        const tailEnd = segs[KOI_SEGMENTS - 1];
        const tailAng = Math.atan2(tailEnd.y - tailPrev.y, tailEnd.x - tailPrev.x);
        ctx.save();
        ctx.translate(tailEnd.x, tailEnd.y);
        ctx.rotate(tailAng);
        ctx.fillStyle = shadow ? 'rgba(14, 68, 70, 0.08)' : koi.finColor;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.quadraticCurveTo(10 * koi.scale, -9.2 * koi.scale, 16.5 * koi.scale, -6.0 * koi.scale);
        ctx.quadraticCurveTo(10.2 * koi.scale, 0, 16.5 * koi.scale, 6.0 * koi.scale);
        ctx.quadraticCurveTo(10 * koi.scale, 9.2 * koi.scale, 0, 0);
        ctx.fill();
        if (!shadow) {
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.4)';
          ctx.lineWidth = 0.55;
          for (let r = -2; r <= 2; r++) {
            ctx.beginPath();
            ctx.moveTo(0, 0);
            ctx.lineTo(13.5 * koi.scale, r * 2.2 * koi.scale);
            ctx.stroke();
          }
        }
        ctx.restore();

        // Smooth articulated silhouette
        const leftPts: Array<{ x: number; y: number }> = [];
        const rightPts: Array<{ x: number; y: number }> = [];
        for (let i = 0; i < KOI_SEGMENTS; i++) {
          const prev = segs[Math.max(0, i - 1)];
          const next = segs[Math.min(KOI_SEGMENTS - 1, i + 1)];
          const dx = next.x - prev.x;
          const dy = next.y - prev.y;
          const len = Math.hypot(dx, dy) || 1;
          const nx = -dy / len;
          const ny = dx / len;
          const r = bodyW * KOI_WIDTH_PROFILE[i];
          leftPts.push({ x: segs[i].x + nx * r, y: segs[i].y + ny * r });
          rightPts.push({ x: segs[i].x - nx * r, y: segs[i].y - ny * r });
        }

        ctx.beginPath();
        ctx.moveTo(
          segs[0].x + Math.cos(koi.angle) * bodyW * 0.54,
          segs[0].y + Math.sin(koi.angle) * bodyW * 0.54,
        );
        for (let i = 0; i < leftPts.length; i++) ctx.lineTo(leftPts[i].x, leftPts[i].y);
        ctx.lineTo(tailEnd.x, tailEnd.y);
        for (let i = rightPts.length - 1; i >= 0; i--) ctx.lineTo(rightPts[i].x, rightPts[i].y);
        ctx.closePath();

        if (shadow) {
          ctx.fillStyle = 'rgba(14, 68, 70, 0.14)';
        } else {
          const head = segs[0];
          const grad = ctx.createLinearGradient(head.x, head.y, tailEnd.x, tailEnd.y);
          grad.addColorStop(0, koi.baseColor);
          grad.addColorStop(0.76, koi.baseColor);
          grad.addColorStop(1, koi.bellyColor);
          ctx.fillStyle = grad;
        }
        ctx.fill();

        if (!shadow) {
          // Clipped koi pattern markings
          ctx.save();
          ctx.clip();
          for (const sp of koi.spots) {
            const p = segs[sp.segIdx];
            const prev = segs[Math.max(0, sp.segIdx - 1)];
            const ang = Math.atan2(prev.y - p.y, prev.x - p.x);
            const nx = -Math.sin(ang);
            const ny = Math.cos(ang);
            ctx.save();
            ctx.translate(p.x + nx * sp.offset, p.y + ny * sp.offset);
            ctx.rotate(ang + sp.rot);
            ctx.fillStyle = sp.color;
            ctx.beginPath();
            ctx.ellipse(0, 0, sp.rx, sp.ry, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          }
          ctx.restore();

          // Luminous translucent dorsal fin & ridge highlight
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.62)';
          ctx.lineWidth = 1.7 * koi.scale;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(segs[1].x, segs[1].y);
          for (let i = 2; i < KOI_SEGMENTS - 2; i++) {
            ctx.lineTo(segs[i].x, segs[i].y);
          }
          ctx.stroke();

          // Crisp little eyes
          const h = segs[0];
          const nx = -Math.sin(koi.angle);
          const ny = Math.cos(koi.angle);
          ctx.fillStyle = 'rgba(24, 30, 36, 0.78)';
          for (const side of [-1, 1]) {
            ctx.beginPath();
            ctx.arc(
              h.x + Math.cos(koi.angle) * 2.4 * koi.scale + nx * side * 4.5 * koi.scale,
              h.y + Math.sin(koi.angle) * 2.4 * koi.scale + ny * side * 4.5 * koi.scale,
              1.15 * koi.scale,
              0,
              Math.PI * 2,
            );
            ctx.fill();
          }
        }

        ctx.restore();
      };

      drawSpineBody(true);
      drawSpineBody(false);
    };

    const drawStem = (st: StemPath) => {
      if (st.progress <= 0.01) return;
      const t = easeOutCubic(st.progress);
      ctx.save();
      ctx.strokeStyle = 'rgba(54, 108, 76, 0.42)';
      ctx.lineWidth = st.width;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(st.x0, st.y0);
      const qx = st.x0 + (st.cx - st.x0) * t;
      const qy = st.y0 + (st.cy - st.y0) * t;
      const ex = (1 - t) * (1 - t) * st.x0 + 2 * (1 - t) * t * st.cx + t * t * st.x1;
      const ey = (1 - t) * (1 - t) * st.y0 + 2 * (1 - t) * t * st.cy + t * t * st.y1;
      ctx.quadraticCurveTo(qx, qy, ex, ey);
      ctx.stroke();
      ctx.restore();
    };

    const drawLotusPadRaw = (
      pad: LotusPad,
      padCtx: CanvasRenderingContext2D,
    ) => {
      padCtx.save();
      padCtx.scale(1, pad.tiltY);

      // Soft ambient water shadow beneath floating leaf
      padCtx.save();
      padCtx.translate(4.5, 7);
      padCtx.rotate(pad.rot);
      traceSmoothClosedPath(padCtx, pad.contour);
      padCtx.fillStyle = 'rgba(16, 66, 58, 0.14)';
      padCtx.fill();
      padCtx.restore();

      // Main ruffled watercolor leaf body
      padCtx.save();
      padCtx.rotate(pad.rot);
      traceSmoothClosedPath(padCtx, pad.contour);
      const g = padCtx.createRadialGradient(
        pad.umbOffsetX - pad.r * 0.18,
        pad.umbOffsetY - pad.r * 0.18,
        pad.r * 0.06,
        0,
        0,
        pad.r * 1.08,
      );
      if (pad.tone === 0) {
        g.addColorStop(0, '#88C18E');
        g.addColorStop(0.55, '#4F8F64');
        g.addColorStop(1, '#2D5E43');
      } else if (pad.tone === 1) {
        g.addColorStop(0, '#9ED09D');
        g.addColorStop(0.55, '#62A673');
        g.addColorStop(1, '#3B7450');
      } else {
        g.addColorStop(0, '#B8DCAA');
        g.addColorStop(0.55, '#78B782');
        g.addColorStop(1, '#4C895D');
      }
      padCtx.fillStyle = g;
      padCtx.fill();

      // Subtle directional bowl shading inside the leaf
      padCtx.save();
      padCtx.clip();
      const bowlShade = padCtx.createLinearGradient(-pad.r, -pad.r, pad.r, pad.r);
      bowlShade.addColorStop(0, 'rgba(255, 252, 224, 0.18)');
      bowlShade.addColorStop(0.5, 'rgba(255, 255, 255, 0)');
      bowlShade.addColorStop(1, 'rgba(20, 52, 36, 0.2)');
      padCtx.fillStyle = bowlShade;
      padCtx.fillRect(-pad.r * 1.2, -pad.r * 1.2, pad.r * 2.4, pad.r * 2.4);

      // Curved Y-forked organic botanical veins radiating from off-center umbilicus
      const ox = pad.umbOffsetX;
      const oy = pad.umbOffsetY;
      padCtx.lineCap = 'round';
      for (const v of pad.veins) {
        const endR = pad.r * v.len;
        const ex = ox + Math.cos(v.angle) * endR;
        const ey = oy + Math.sin(v.angle) * endR;
        const mx = ox + Math.cos(v.angle + v.bend) * endR * 0.48;
        const my = oy + Math.sin(v.angle + v.bend) * endR * 0.48;

        padCtx.strokeStyle = 'rgba(226, 248, 222, 0.21)';
        padCtx.lineWidth = 0.75;
        padCtx.beginPath();
        padCtx.moveTo(ox, oy);
        padCtx.quadraticCurveTo(mx, my, ex, ey);
        padCtx.stroke();

        // Delicate Y-fork near outer third of the leaf
        const fx = ox + Math.cos(v.angle + v.bend * 0.65) * endR * v.forkAngle;
        const fy = oy + Math.sin(v.angle + v.bend * 0.65) * endR * v.forkAngle;
        for (const side of [-1, 1]) {
          const fa = v.angle + side * v.forkSpread;
          const fex = ox + Math.cos(fa) * endR * 0.94;
          const fey = oy + Math.sin(fa) * endR * 0.94;
          padCtx.strokeStyle = 'rgba(222, 246, 218, 0.12)';
          padCtx.lineWidth = 0.5;
          padCtx.beginPath();
          padCtx.moveTo(fx, fy);
          padCtx.lineTo(fex, fey);
          padCtx.stroke();
        }
      }

      // Pale chartreuse umbilical dimple ("叶脐")
      const ug = padCtx.createRadialGradient(ox, oy, 0.4, ox, oy, pad.r * 0.14);
      ug.addColorStop(0, '#E8F2C4');
      ug.addColorStop(0.55, '#9EC97E');
      ug.addColorStop(1, 'rgba(120, 178, 108, 0)');
      padCtx.fillStyle = ug;
      padCtx.beginPath();
      padCtx.arc(ox, oy, pad.r * 0.14, 0, Math.PI * 2);
      padCtx.fill();

      padCtx.restore();

      // Whisper-fine ruffled edge highlight
      traceSmoothClosedPath(padCtx, pad.contour);
      padCtx.strokeStyle = 'rgba(235, 250, 232, 0.34)';
      padCtx.lineWidth = 0.9;
      padCtx.stroke();

      // Translucent pearl dewdrops
      for (const drop of pad.dewdrops) {
        const dx = ox + Math.cos(drop.angle) * drop.dist;
        const dy = oy + Math.sin(drop.angle) * drop.dist;
        padCtx.fillStyle = 'rgba(20, 56, 40, 0.26)';
        padCtx.beginPath();
        padCtx.arc(dx + drop.r * 0.26, dy + drop.r * 0.34, drop.r * 0.95, 0, Math.PI * 2);
        padCtx.fill();
        const dg = padCtx.createRadialGradient(
          dx - drop.r * 0.32,
          dy - drop.r * 0.32,
          drop.r * 0.1,
          dx,
          dy,
          drop.r,
        );
        dg.addColorStop(0, 'rgba(255, 255, 255, 0.95)');
        dg.addColorStop(0.45, 'rgba(224, 248, 242, 0.52)');
        dg.addColorStop(1, 'rgba(42, 102, 74, 0.26)');
        padCtx.fillStyle = dg;
        padCtx.beginPath();
        padCtx.arc(dx, dy, drop.r, 0, Math.PI * 2);
        padCtx.fill();
      }

      padCtx.restore();
      padCtx.restore();
    };

    const drawLotusPad = (pad: LotusPad) => {
      if (pad.progress <= 0.01) return;
      let sprite = padSprites.get(pad);
      if (!sprite) {
        const half = Math.ceil(pad.r * 1.32) + 12;
        const off = createOffscreenCanvas(half * 2, half * 2, dpr);
        if (off.ctx) {
          off.ctx.translate(half, half);
          drawLotusPadRaw(pad, off.ctx);
        }
        sprite = { canvas: off.canvas, half };
        padSprites.set(pad, sprite);
      }

      const s = easeOutCubic(pad.progress);
      const bobX = Math.sin(elapsed * 0.62 + pad.phase) * pad.bobAmp;
      const bobY = Math.cos(elapsed * 0.5 + pad.phase * 1.1) * (pad.bobAmp * 0.68);
      const rot = Math.sin(elapsed * 0.34 + pad.phase) * 0.038;

      ctx.save();
      ctx.translate(pad.x + bobX, pad.y + bobY);
      ctx.rotate(rot);
      ctx.scale(s, s);
      ctx.drawImage(sprite.canvas, -sprite.half, -sprite.half, sprite.half * 2, sprite.half * 2);
      ctx.restore();
    };

    const drawPainterlyPetal = (
      flCtx: CanvasRenderingContext2D,
      p: LotusPetalSpec,
      r: number,
      tipHex: string,
      midHex: string,
      baseHex: string,
    ) => {
      const len = r * p.len;
      const hw = r * p.halfW;
      const skew = len * p.asym;
      const roundW = hw * p.tipRound;

      const tracePetal = () => {
        flCtx.beginPath();
        flCtx.moveTo(0, 0);
        // Broad smooth spoon/ovate watercolor lotus petal curving gently through apex
        flCtx.bezierCurveTo(
          -hw * 1.16 + skew * 0.12,
          -len * 0.3,
          -hw * 0.96 + skew * 0.62,
          -len * 0.78,
          skew - roundW,
          -len * 0.92,
        );
        // Smooth velvety rounded-tapered apex (zero sharp corner)
        flCtx.quadraticCurveTo(skew, -len * 1.03, skew + roundW, -len * 0.92);
        // Symmetrically soft return curve
        flCtx.bezierCurveTo(
          hw * 0.96 + skew * 0.62,
          -len * 0.78,
          hw * 1.16 + skew * 0.12,
          -len * 0.3,
          0,
          0,
        );
        flCtx.closePath();
      };

      flCtx.save();
      flCtx.translate(r * p.offsetX, r * p.offsetY);
      flCtx.rotate(p.angle);

      // Pass 1: Soft feathered under-shadow giving each overlapping petal 3D depth
      flCtx.save();
      flCtx.translate(0, 1.4);
      flCtx.scale(1.03, 1.02);
      tracePetal();
      flCtx.fillStyle = 'rgba(122, 36, 68, 0.14)';
      flCtx.fill();
      flCtx.restore();

      // Pass 2: Luminous silky watercolor wash (zero hard outline stroke)
      tracePetal();
      const bodyGrad = flCtx.createLinearGradient(0, len * 0.04, skew, -len);
      bodyGrad.addColorStop(0, baseHex);
      bodyGrad.addColorStop(0.45, midHex);
      bodyGrad.addColorStop(0.86, tipHex);
      bodyGrad.addColorStop(1, tipHex);
      flCtx.globalAlpha = 0.94;
      flCtx.fillStyle = bodyGrad;
      flCtx.fill();

      // Pass 3: Concentrated velvety rose-carmine tip blush + ultra-faint curved veins
      flCtx.save();
      flCtx.clip();
      const tipGlow = flCtx.createRadialGradient(skew, -len * 0.88, r * 0.03, skew, -len * 0.76, len * 0.52);
      tipGlow.addColorStop(0, tipHex);
      tipGlow.addColorStop(0.55, 'rgba(228, 108, 148, 0.2)');
      tipGlow.addColorStop(1, 'rgba(255, 255, 255, 0)');
      flCtx.globalAlpha = 0.56;
      flCtx.fillStyle = tipGlow;
      flCtx.fillRect(-hw * 1.6, -len * 1.2, hw * 3.2, len * 1.3);

      // Ultra-faint curved botanical petal veins
      flCtx.globalAlpha = 1;
      flCtx.strokeStyle = 'rgba(190, 65, 105, 0.09)';
      flCtx.lineWidth = 0.5;
      for (const vf of [-0.46, 0, 0.46]) {
        flCtx.beginPath();
        flCtx.moveTo(0, -len * 0.08);
        flCtx.quadraticCurveTo(hw * vf + skew * 0.42, -len * 0.52, skew * 0.94, -len * 0.9);
        flCtx.stroke();
      }

      // Subtle inner cupped belly highlight sheen
      const sheen = flCtx.createRadialGradient(-hw * 0.14 + skew * 0.4, -len * 0.44, r * 0.02, skew * 0.4, -len * 0.44, hw * 0.88);
      sheen.addColorStop(0, 'rgba(255, 252, 248, 0.42)');
      sheen.addColorStop(1, 'rgba(255, 252, 248, 0)');
      flCtx.globalAlpha = 0.72;
      flCtx.fillStyle = sheen;
      flCtx.fillRect(-hw * 1.4, -len * 1.1, hw * 2.8, len * 1.1);
      flCtx.restore();

      flCtx.restore();
    };

    const drawLotusFlowerRaw = (fl: LotusFlower, flCtx: CanvasRenderingContext2D) => {
      flCtx.save();
      flCtx.rotate(fl.tilt);

      // Soft ambient circular shadow on leaf/water beneath top-down bloom
      const shGrad = flCtx.createRadialGradient(2.5, 4, fl.r * 0.14, 2.5, 4, fl.r * 1.08);
      shGrad.addColorStop(0, 'rgba(18, 62, 54, 0.22)');
      shGrad.addColorStop(0.62, 'rgba(18, 62, 54, 0.08)');
      shGrad.addColorStop(1, 'rgba(18, 62, 54, 0)');
      flCtx.fillStyle = shGrad;
      flCtx.beginPath();
      flCtx.arc(2.5, 4, fl.r * 1.08, 0, Math.PI * 2);
      flCtx.fill();

      const palette =
        fl.tone === 0
          ? { backTip: '#CE4A78', midTip: '#DE6E96', frontTip: '#EA8CAC', mid: '#F9CFD9', base: '#FFFDF6' }
          : fl.tone === 1
            ? { backTip: '#DB6890', midTip: '#E88AAC', frontTip: '#F2A9C2', mid: '#FCE0E8', base: '#FFFDF8' }
            : { backTip: '#E596B0', midTip: '#EFAFC4', frontTip: '#F7C9D8', mid: '#FDF0F4', base: '#FFFFFA' };

      // 1. Outer whorl
      for (const p of fl.petals) {
        if (p.layer !== 'back') continue;
        drawPainterlyPetal(flCtx, p, fl.r, palette.backTip, palette.mid, palette.base);
      }

      // 2. Middle staggered whorl
      for (const p of fl.petals) {
        if (p.layer !== 'side') continue;
        drawPainterlyPetal(flCtx, p, fl.r, palette.midTip, palette.mid, palette.base);
      }

      // 3. Inner whorl (hugging outer rim of the golden stamen crown)
      for (const p of fl.petals) {
        if (p.layer !== 'front') continue;
        drawPainterlyPetal(flCtx, p, fl.r, palette.frontTip, palette.mid, palette.base);
      }

      if (fl.pose === 'bud') {
        // Soft pale-green sepal hint at base of top-down bud
        const calyxGrad = flCtx.createLinearGradient(0, fl.r * 0.06, 0, fl.r * 0.34);
        calyxGrad.addColorStop(0, 'rgba(138, 186, 114, 0.85)');
        calyxGrad.addColorStop(1, 'rgba(78, 128, 72, 0.72)');
        flCtx.fillStyle = calyxGrad;
        flCtx.beginPath();
        flCtx.ellipse(0, fl.r * 0.18, fl.r * 0.28, fl.r * 0.16, 0, 0, Math.PI * 2);
        flCtx.fill();
        flCtx.restore();
        return;
      }

      // 4. Lush top-down Lotus Heart: warm cushion glow + 32-36 jittered golden filaments + tender seedpod
      const glow = flCtx.createRadialGradient(0, 0, fl.r * 0.06, 0, 0, fl.r * 0.44);
      glow.addColorStop(0, 'rgba(255, 222, 112, 0.82)');
      glow.addColorStop(0.56, 'rgba(248, 200, 90, 0.32)');
      glow.addColorStop(1, 'rgba(255, 240, 200, 0)');
      flCtx.fillStyle = glow;
      flCtx.beginPath();
      flCtx.arc(0, 0, fl.r * 0.44, 0, Math.PI * 2);
      flCtx.fill();

      for (const st of fl.stamens) {
        const ex = Math.cos(st.angle) * fl.r * st.len;
        const ey = Math.sin(st.angle) * fl.r * st.len;
        const nx = -Math.sin(st.angle);
        const ny = Math.cos(st.angle);
        const cx = ex * 0.52 + nx * st.curve * fl.r;
        const cy = ey * 0.52 + ny * st.curve * fl.r;
        flCtx.strokeStyle = 'rgba(244, 198, 86, 0.74)';
        flCtx.lineWidth = 0.65;
        flCtx.lineCap = 'round';
        flCtx.beginPath();
        flCtx.moveTo(0, 0);
        flCtx.quadraticCurveTo(cx, cy, ex, ey);
        flCtx.stroke();

        flCtx.fillStyle = st.pollenR > 0.032 ? '#FFD466' : '#F2A81D';
        flCtx.beginPath();
        flCtx.arc(ex, ey, Math.max(0.65, fl.r * st.pollenR), 0, Math.PI * 2);
        flCtx.fill();
      }

      // Circular top-down tender-green lotus seedpod ("莲蓬") with soft 3D rim & seed dimples
      const podR = fl.r * (fl.pose === 'open' ? 0.21 : 0.16);
      const podGrad = flCtx.createRadialGradient(-podR * 0.25, -podR * 0.25, podR * 0.08, 0, 0, podR);
      podGrad.addColorStop(0, '#EEF5AE');
      podGrad.addColorStop(0.64, '#B9D166');
      podGrad.addColorStop(1, '#78963F');
      flCtx.fillStyle = podGrad;
      flCtx.beginPath();
      flCtx.arc(0, 0, podR, 0, Math.PI * 2);
      flCtx.fill();

      flCtx.fillStyle = 'rgba(84, 108, 42, 0.48)';
      flCtx.beginPath();
      flCtx.arc(0, 0, Math.max(0.6, podR * 0.15), 0, Math.PI * 2);
      flCtx.fill();
      const dimples = fl.pose === 'open' ? 7 : 5;
      for (let i = 0; i < dimples; i++) {
        const a = (i * Math.PI * 2) / dimples + 0.2;
        flCtx.beginPath();
        flCtx.arc(
          Math.cos(a) * podR * 0.56,
          Math.sin(a) * podR * 0.56,
          Math.max(0.55, podR * 0.135),
          0,
          Math.PI * 2,
        );
        flCtx.fill();
      }

      flCtx.restore();
    };

    const drawLotusFlower = (fl: LotusFlower) => {
      if (fl.progress <= 0.01) return;
      let sprite = flowerSprites.get(fl);
      if (!sprite) {
        const half = Math.ceil(fl.r * 1.48) + 8;
        const off = createOffscreenCanvas(half * 2, half * 2, dpr);
        if (off.ctx) {
          off.ctx.translate(half, half);
          drawLotusFlowerRaw(fl, off.ctx);
        }
        sprite = { canvas: off.canvas, half };
        flowerSprites.set(fl, sprite);
      }

      const s = fl.pose === 'bud' ? easeOutCubic(fl.progress) : easeOutBack(fl.progress);
      const swayX = Math.sin(elapsed * 0.82 + fl.phase) * 1.4;
      const swayY = Math.cos(elapsed * 0.68 + fl.phase) * 1.0;
      const rot = Math.sin(elapsed * 0.42 + fl.phase) * 0.045;

      ctx.save();
      ctx.translate(fl.x + swayX, fl.y + swayY);
      ctx.rotate(rot);
      ctx.scale(s, s);
      ctx.drawImage(sprite.canvas, -sprite.half, -sprite.half, sprite.half * 2, sprite.half * 2);
      ctx.restore();
    };

    const drawDragonfly = (df: Dragonfly) => {
      const s = df.scale;
      const flutter = Math.sin(df.wingPhase) * 0.22;

      ctx.save();
      ctx.translate(df.x, df.y);

      // Soft shadow on pond water below
      ctx.save();
      ctx.translate(9, 13);
      ctx.rotate(df.angle);
      ctx.fillStyle = 'rgba(16, 68, 62, 0.1)';
      ctx.beginPath();
      ctx.ellipse(-4 * s, 0, 12.5 * s, 2.2 * s, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      ctx.rotate(df.angle);

      // Iridescent gossamer wings
      ctx.fillStyle = 'rgba(242, 253, 253, 0.58)';
      ctx.strokeStyle = 'rgba(90, 166, 164, 0.42)';
      ctx.lineWidth = 0.65;
      for (const side of [-1, 1]) {
        ctx.save();
        ctx.translate(2 * s, 0);
        ctx.rotate(side * (1.28 + flutter));
        ctx.beginPath();
        ctx.ellipse(9.2 * s, 0, 10.2 * s, 2.3 * s, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();

        ctx.save();
        ctx.translate(-1 * s, 0);
        ctx.rotate(side * (1.55 - flutter * 0.85));
        ctx.beginPath();
        ctx.ellipse(8.2 * s, 0, 9.0 * s, 2.1 * s, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      // Slender segmented abdomen
      ctx.strokeStyle = df.color;
      ctx.lineWidth = 2.0 * s;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(-16 * s, 0);
      ctx.stroke();

      // Thorax & crisp dark eyes
      ctx.fillStyle = df.accent;
      ctx.beginPath();
      ctx.ellipse(1.5 * s, 0, 3.7 * s, 2.1 * s, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#1B3838';
      ctx.beginPath();
      ctx.arc(5.1 * s, -1.2 * s, 1.0 * s, 0, Math.PI * 2);
      ctx.arc(5.1 * s, 1.2 * s, 1.0 * s, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    };

    const render = () => {
      ctx.clearRect(0, 0, width, height);
      drawCaustics();
      drawRipples();
      for (const koi of kois) drawKoi(koi);
      for (const st of stems) drawStem(st);
      for (const pad of pads) drawLotusPad(pad);
      for (const p of floatingPetals) {
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.globalAlpha = p.alpha;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.ellipse(0, 0, p.size, p.size * 0.56, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      for (const fl of flowers) drawLotusFlower(fl);
      for (const df of dragonflies) drawDragonfly(df);
    };

    const stepSimulation = (dt: number) => {
      elapsed += dt;
      for (const st of stems) {
        if (elapsed >= st.delay && st.progress < 1) {
          st.progress = Math.min(1, st.progress + dt / st.dur);
        }
      }
      for (const pad of pads) {
        if (elapsed >= pad.delay && pad.progress < 1) {
          pad.progress = Math.min(1, pad.progress + dt / pad.dur);
        }
      }
      for (const fl of flowers) {
        if (elapsed >= fl.delay && fl.progress < 1) {
          fl.progress = Math.min(1, fl.progress + dt / fl.dur);
        }
      }
      for (const koi of kois) updateKoi(koi, dt);
      for (const df of dragonflies) updateDragonfly(df, dt);
      for (let i = ripples.length - 1; i >= 0; i--) {
        const r = ripples[i];
        r.r += r.speed * dt;
        if (r.r >= r.maxR) ripples.splice(i, 1);
      }

      // Occasional drifting lotus petal floating lazily on the pond
      if (elapsed > 2.2 && flowers.length > 0) {
        petalTimer += dt;
        if (petalTimer > 2.0 && floatingPetals.length < 8) {
          petalTimer = 0;
          const open = flowers.filter((f) => f.pose !== 'bud' && f.progress > 0.9);
          if (open.length > 0) {
            const src = open[Math.floor(Math.random() * open.length)];
            floatingPetals.push({
              x: src.x,
              y: src.y,
              vx: 7 + Math.random() * 11,
              vy: 4 + Math.random() * 8,
              rot: Math.random() * Math.PI * 2,
              spin: (Math.random() - 0.5) * 0.8,
              size: 4.2 + Math.random() * 2.8,
              phase: Math.random() * Math.PI * 2,
              alpha: 0.78,
              color: src.tone === 2 ? '#FBE0E9' : src.tone === 1 ? '#F5B5CA' : '#EC8CAE',
            });
          }
        }
      }

      for (let i = floatingPetals.length - 1; i >= 0; i--) {
        const p = floatingPetals[i];
        p.x += (p.vx + Math.sin(elapsed * 0.9 + p.phase) * 5) * dt;
        p.y += p.vy * dt;
        p.rot += p.spin * dt;
        p.alpha -= dt * 0.045;
        if (p.alpha <= 0.02 || p.x > width - 12 || p.y > height - 12) {
          floatingPetals.splice(i, 1);
        }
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
      buildPondScene();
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
      padSprites.clear();
      flowerSprites.clear();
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
