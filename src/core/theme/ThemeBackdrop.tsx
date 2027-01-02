import { useEffect, useRef } from 'react';
import type { ResolvedPageTheme } from '../../sdk';
import { getAdaptiveDpr } from './canvasUtils';

interface ThemeBackdropProps {
  theme: ResolvedPageTheme;
  scoped?: boolean;
}

interface SnowParticle {
  x: number;
  y: number;
  r: number;
  vy: number;
  vx: number;
  phase: number;
  sway: number;
  alpha: number;
  bokeh: boolean;
}

interface RainParticle {
  x: number;
  y: number;
  len: number;
  vy: number;
  vx: number;
  alpha: number;
  width: number;
}

interface SparkParticle {
  x: number;
  y: number;
  r: number;
  vy: number;
  phase: number;
  alpha: number;
  color: string;
}

interface CloudPuff {
  x: number;
  y: number;
  rx: number;
  ry: number;
  vx: number;
  alpha: number;
}

interface WindStream {
  x: number;
  y: number;
  len: number;
  vx: number;
  vy: number;
  amp: number;
  phase: number;
  alpha: number;
  width: number;
  curl: boolean;
}

interface BoltSegment {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  width: number;
}

interface LightningBolt {
  segments: BoltSegment[];
  life: number;
  maxLife: number;
}

interface HailParticle {
  x: number;
  y: number;
  r: number;
  vy: number;
  vx: number;
  angle: number;
  spin: number;
  alpha: number;
}

interface SandGrain {
  x: number;
  y: number;
  r: number;
  vx: number;
  vy: number;
  phase: number;
  alpha: number;
  color: string;
}

interface NightStar {
  x: number;
  y: number;
  r: number;
  tier: 'dust' | 'mid' | 'bright';
  phase: number;
  twSpeed: number;
  alpha: number;
  color: string;
}

interface ShootingStar {
  x: number;
  y: number;
  vx: number;
  vy: number;
  len: number;
  life: number;
  maxLife: number;
}

interface SeasonParticle {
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
  kind: 'sakura' | 'maple' | 'crystal';
}

const SAND_COLORS = ['#B45309', '#D97706', '#C29563', '#A16207'];

function rand(min: number, max: number): number {
  return min + Math.random() * (max - min);
}

function buildLightningBolt(startX: number, endY: number): BoltSegment[] {
  const segments: BoltSegment[] = [];

  const subdivide = (
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    width: number,
    depth: number,
  ) => {
    const steps = depth === 0 ? 12 : 6;
    let px = x1;
    let py = y1;
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      const jitter = depth === 0 ? 34 : 18;
      const nx = x1 + (x2 - x1) * t + (i === steps ? 0 : rand(-jitter, jitter));
      const ny = y1 + (y2 - y1) * t;
      segments.push({ x1: px, y1: py, x2: nx, y2: ny, width });

      // Fork 1–2 crisp secondary branches from main bolt
      if (depth === 0 && i >= 2 && i <= steps - 3 && Math.random() < 0.32) {
        const side = Math.random() < 0.5 ? -1 : 1;
        subdivide(
          nx,
          ny,
          nx + side * rand(48, 125),
          ny + rand(70, 165),
          width * 0.48,
          1,
        );
      }

      px = nx;
      py = ny;
    }
  };

  subdivide(startX, -8, startX + rand(-110, 110), endY, 2.8, 0);
  return segments;
}

export function ThemeBackdrop({ theme, scoped = false }: ThemeBackdropProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (theme === 'default') return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let width = 0;
    let height = 0;
    let dpr = 1;
    let rafId = 0;
    let lastTime = performance.now();

    const snow: SnowParticle[] = [];
    const rain: RainParticle[] = [];
    const sparks: SparkParticle[] = [];
    const clouds: CloudPuff[] = [];
    const winds: WindStream[] = [];
    const bolts: LightningBolt[] = [];
    const hailstones: HailParticle[] = [];
    const sands: SandGrain[] = [];
    const seasonParts: SeasonParticle[] = [];
    const nightStars: NightStar[] = [];
    let shootingStar: ShootingStar | null = null;
    let shootingTimer = rand(12, 18);
    const willowStrands: Array<{
      x: number;
      len: number;
      swayAmp: number;
      swaySpeed: number;
      phase: number;
      alpha: number;
      stemWidth: number;
      stemColor: string;
      leaves: Array<{ t: number; side: -1 | 1; len: number; width: number; tilt: number; color: string; phase: number }>;
    }> = [];

    let lightningTimer = 1.8;
    let lightningFlash = 0;

    // Pre-rendered 32x32 soft radial snowflake sprite (eliminates per-flake createRadialGradient)
    const snowSprite = document.createElement('canvas');
    snowSprite.width = 32;
    snowSprite.height = 32;
    const sCtx = snowSprite.getContext('2d');
    if (sCtx) {
      const sg = sCtx.createRadialGradient(16, 16, 0, 16, 16, 16);
      sg.addColorStop(0, 'rgba(255, 255, 255, 1)');
      sg.addColorStop(0.5, 'rgba(226, 239, 255, 0.65)');
      sg.addColorStop(1, 'rgba(219, 234, 254, 0)');
      sCtx.fillStyle = sg;
      sCtx.fillRect(0, 0, 32, 32);
    }

    // Cached static full-screen gradients rebuilt only on resize
    let cachedFogVeil: CanvasGradient | null = null;
    let cachedStormTop: CanvasGradient | null = null;
    let cachedSandWash: CanvasGradient | null = null;
    let cachedSpringGlow: CanvasGradient | null = null;
    let cachedAutumnGlow: CanvasGradient | null = null;
    let cachedWinterCold: CanvasGradient | null = null;
    let cachedSummerSun: CanvasGradient | null = null;
    let moonSprite: HTMLCanvasElement | null = null;
    let starGlowSprite: HTMLCanvasElement | null = null;

    const seed = () => {
      snow.length = 0;
      rain.length = 0;
      sparks.length = 0;
      clouds.length = 0;
      winds.length = 0;
      bolts.length = 0;
      hailstones.length = 0;
      sands.length = 0;
      seasonParts.length = 0;
      nightStars.length = 0;
      shootingStar = null;
      shootingTimer = rand(12, 18);
      willowStrands.length = 0;
      const area = Math.max(1, width * height);
      const scale = scoped ? 0.65 : 1;

      if (theme === 'snow' || theme === 'sleet') {
        const count = Math.round(
          Math.min(
            theme === 'snow' ? 88 : 44,
            Math.max(18, (area / (theme === 'sleet' ? 24000 : 18000)) * scale),
          ),
        );
        for (let i = 0; i < count; i++) {
          const bokeh = Math.random() < 0.24;
          snow.push({
            x: rand(0, width),
            y: rand(0, height),
            r: bokeh ? rand(4.5, 8.5) : rand(1.4, 3.6),
            vy: bokeh ? rand(18, 34) : rand(26, 62),
            vx: rand(-8, 12),
            phase: rand(0, Math.PI * 2),
            sway: rand(12, 34),
            alpha: bokeh ? rand(0.28, 0.48) : rand(0.58, 0.92),
            bokeh,
          });
        }
      }

      if (theme === 'rain' || theme === 'thunderstorm' || theme === 'sleet') {
        const storm = theme === 'thunderstorm';
        const light = theme === 'sleet';
        const count = Math.round(
          Math.min(
            storm ? 165 : light ? 64 : 110,
            Math.max(26, (area / (storm ? 8800 : light ? 21000 : 14000)) * scale),
          ),
        );
        for (let i = 0; i < count; i++) {
          const fast = Math.random() < (storm ? 0.65 : 0.45);
          rain.push({
            x: rand(0, width),
            y: rand(0, height),
            len: storm ? (fast ? rand(26, 40) : rand(15, 25)) : fast ? rand(18, 30) : rand(10, 18),
            vy: storm ? (fast ? rand(660, 880) : rand(440, 600)) : fast ? rand(460, 660) : rand(300, 440),
            vx: storm ? (fast ? -190 : -130) : fast ? -95 : -68,
            alpha: storm ? (fast ? rand(0.38, 0.56) : rand(0.2, 0.36)) : fast ? rand(0.26, 0.42) : rand(0.14, 0.28),
            width: storm ? (fast ? 1.45 : 1.0) : fast ? 1.25 : 0.9,
          });
        }
      }

      if (theme === 'hail') {
        const count = Math.round(Math.min(34, Math.max(14, (area / 34000) * scale)));
        for (let i = 0; i < count; i++) {
          hailstones.push({
            x: rand(0, width),
            y: rand(0, height),
            r: rand(4.2, 8.2),
            vy: rand(640, 920),
            vx: rand(-120, -48),
            angle: rand(0, Math.PI * 2),
            spin: rand(-3.5, 3.5),
            alpha: rand(0.78, 0.96),
          });
        }
      }

      if (theme === 'sandstorm') {
        const bankCount = 7;
        for (let i = 0; i < bankCount; i++) {
          clouds.push({
            x: rand(-width * 0.2, width * 1.1),
            y: rand(height * 0.08, height * 0.95),
            rx: rand(width * 0.28, width * 0.46),
            ry: rand(height * 0.16, height * 0.28),
            vx: rand(36, 68),
            alpha: rand(0.22, 0.36),
          });
        }
        const grainCount = Math.round(Math.min(95, Math.max(38, (area / 14000) * scale)));
        for (let i = 0; i < grainCount; i++) {
          sands.push({
            x: rand(0, width),
            y: rand(0, height),
            r: rand(1.0, 2.3),
            vx: rand(220, 420),
            vy: rand(18, 62),
            phase: rand(0, Math.PI * 2),
            alpha: rand(0.32, 0.68),
            color: SAND_COLORS[i % SAND_COLORS.length],
          });
        }
      }

      if (theme === 'sunny') {
        const count = Math.round(Math.min(40, Math.max(18, (area / 30000) * scale)));
        for (let i = 0; i < count; i++) {
          sparks.push({
            x: rand(0, width),
            y: rand(0, height),
            r: rand(1.6, 4.2),
            vy: rand(-12, -3.5),
            phase: rand(0, Math.PI * 2),
            alpha: rand(0.3, 0.68),
            color: i % 3 === 0 ? '#F59E0B' : i % 2 === 0 ? '#FDE68A' : '#FCD34D',
          });
        }
      }

      if (theme === 'cloudy' || theme === 'fog') {
        const fog = theme === 'fog';
        const count = fog ? 8 : 6;
        for (let i = 0; i < count; i++) {
          clouds.push({
            x: rand(-width * 0.2, width * 1.1),
            y: fog ? rand(height * 0.08, height * 0.95) : rand(height * 0.04, height * 0.46),
            rx: fog ? rand(width * 0.28, width * 0.48) : rand(width * 0.16, width * 0.28),
            ry: fog ? rand(height * 0.18, height * 0.3) : rand(height * 0.09, height * 0.16),
            vx: fog ? rand(10, 20) : rand(14, 28),
            alpha: fog ? rand(0.34, 0.52) : rand(0.32, 0.48),
          });
        }
      }

      if (theme === 'windy') {
        const count = Math.round(Math.min(26, Math.max(12, (area / 42000) * scale)));
        for (let i = 0; i < count; i++) {
          winds.push({
            x: rand(-width * 0.3, width),
            y: rand(0, height),
            len: rand(95, 220) * (scoped ? 0.62 : 1),
            vx: rand(260, 480),
            vy: rand(-16, 26),
            amp: rand(4, 13),
            phase: rand(0, Math.PI * 2),
            alpha: rand(0.28, 0.56),
            width: rand(1.2, 2.3),
            curl: i % 4 === 0,
          });
        }
        const speckCount = Math.round(Math.min(22, Math.max(10, (area / 48000) * scale)));
        for (let i = 0; i < speckCount; i++) {
          sparks.push({
            x: rand(0, width),
            y: rand(0, height),
            r: rand(1.4, 2.6),
            vy: rand(4, 18),
            phase: rand(0, Math.PI * 2),
            alpha: rand(0.28, 0.52),
            color: '#2DD4BF',
          });
        }
      }

      if (theme === 'spring') {
        // Full-viewport hanging willow tendrils along the top edge
        const count = Math.round(scoped ? 10 : Math.min(22, Math.max(14, Math.floor(width / 82))));
        const leafPalette = ['#A6DA8C', '#85C77E', '#6EB46E', '#C4E8A4'];
        const stemPalette = ['#8BB980', '#74A86D', '#99C28E'];
        for (let i = 0; i < count; i++) {
          const frac = count > 1 ? i / (count - 1) : 0.5;
          const x = Math.max(8, Math.min(width - 8, frac * width + rand(-28, 28)));
          const edgeBias = Math.abs(frac - 0.5) * 2;
          const near = Math.random() < 0.5;
          const len = (scoped ? rand(85, 160) : rand(130, 230) + edgeBias * 90);
          const leafCount = Math.max(5, Math.round(len / 24));
          const leaves: Array<{ t: number; side: -1 | 1; len: number; width: number; tilt: number; color: string; phase: number }> = [];
          for (let j = 0; j < leafCount; j++) {
            const t = Math.min(0.96, 0.14 + (0.82 * j) / Math.max(1, leafCount - 1) + rand(-0.04, 0.04));
            const taper = 1 - t * 0.25;
            leaves.push({
              t,
              side: j % 2 === 0 ? -1 : 1,
              len: rand(6.2, 11.2) * taper,
              width: rand(1.9, 3.1) * taper,
              tilt: rand(0.32, 0.62),
              color: leafPalette[(i + j) % leafPalette.length],
              phase: rand(0, Math.PI * 2),
            });
          }
          willowStrands.push({
            x,
            len,
            swayAmp: near ? rand(14, 24) : rand(8, 15),
            swaySpeed: rand(0.62, 1.05),
            phase: rand(0, Math.PI * 2),
            alpha: near ? rand(0.56, 0.78) : rand(0.32, 0.5),
            stemWidth: near ? 1.4 : 0.95,
            stemColor: stemPalette[i % stemPalette.length],
            leaves,
          });
        }

        // Sparse floating willow fluff / spring sunlight motes
        const moteCount = Math.round(Math.min(16, Math.max(10, (area / 68000) * scale)));
        const motePalette = ['#FFFFFF', '#E6F5DF', '#D2EECC'];
        for (let i = 0; i < moteCount; i++) {
          sparks.push({
            x: rand(0, width),
            y: rand(0, height),
            r: rand(1.5, 3.0),
            vy: rand(-6, 5),
            phase: rand(0, Math.PI * 2),
            alpha: rand(0.26, 0.58),
            color: motePalette[i % motePalette.length],
          });
        }
      }

      if (theme === 'summer') {
        // Sparse sunlit mica sand sparkles across the coastal canvas
        const count = Math.round(Math.min(24, Math.max(14, (area / 50000) * scale)));
        const micaColors = ['#FFFFFF', '#FEF3C7', '#99F6E4', '#FDE68A'];
        for (let i = 0; i < count; i++) {
          sparks.push({
            x: rand(0, width),
            y: rand(0, height * 0.88),
            r: rand(1.1, 2.3),
            vy: rand(-2, 2),
            phase: rand(0, Math.PI * 2),
            alpha: rand(0.28, 0.65),
            color: micaColors[i % micaColors.length],
          });
        }
      }

      if (theme === 'autumn') {
        // Multi-tier realistic night starfield (sparsely dimmed near moon glare)
        const moonScale = scoped ? 0.62 : 1;
        const moonX = width - 120 * moonScale;
        const moonY = 92 * moonScale;
        const moonR = 54 * moonScale;
        const glareR = moonR * 2.2;

        const starCount = Math.round(
          scoped ? 28 : Math.min(115, Math.max(85, area / 12000)),
        );
        const dustColors = ['#FFFFFF', '#E6EEFA', '#DCE6F8'];
        const midColors = ['#FFFFFF', '#F1F5FE', '#FFF8E2'];
        const brightColors = ['#FFFFFF', '#EAF2FF', '#FFF5D6'];

        let placed = 0;
        let attempts = 0;
        while (placed < starCount && attempts < starCount * 4) {
          attempts++;
          const sx = rand(0, width);
          const sy = rand(0, height * 0.86);
          const distMoon = Math.hypot(sx - moonX, sy - moonY);
          if (distMoon < moonR * 1.15) continue;
          const glareDim = distMoon < glareR ? (distMoon - moonR * 1.15) / (glareR - moonR * 1.15) : 1;
          if (glareDim < 1 && Math.random() > 0.35 + 0.65 * glareDim) continue;

          const roll = Math.random();
          if (roll < 0.75) {
            nightStars.push({
              x: sx,
              y: sy,
              r: rand(0.45, 0.75),
              tier: 'dust',
              phase: rand(0, Math.PI * 2),
              twSpeed: rand(0.7, 1.5),
              alpha: rand(0.18, 0.42) * glareDim,
              color: dustColors[placed % dustColors.length],
            });
          } else if (roll < 0.95) {
            nightStars.push({
              x: sx,
              y: sy,
              r: rand(0.8, 1.15),
              tier: 'mid',
              phase: rand(0, Math.PI * 2),
              twSpeed: rand(1.1, 2.0),
              alpha: rand(0.45, 0.72) * glareDim,
              color: midColors[placed % midColors.length],
            });
          } else {
            nightStars.push({
              x: sx,
              y: sy,
              r: rand(1.2, 1.5),
              tier: 'bright',
              phase: rand(0, Math.PI * 2),
              twSpeed: rand(1.4, 2.4),
              alpha: rand(0.78, 0.96) * glareDim,
              color: brightColors[placed % brightColors.length],
            });
          }
          placed++;
        }

        // Drifting 4-petal golden osmanthus blossoms glowing against the night sky
        const osCount = Math.round(Math.min(20, Math.max(12, (area / 62000) * scale)));
        const osColors = ['#F9D56E', '#F4BE46', '#FCE59B'];
        for (let i = 0; i < osCount; i++) {
          seasonParts.push({
            x: rand(0, width),
            y: rand(0, height),
            vx: rand(11, 24),
            vy: rand(10, 22),
            size: rand(5.8, 9.2),
            angle: rand(0, Math.PI * 2),
            spin: rand(-1.5, 1.5),
            phase: rand(0, Math.PI * 2),
            alpha: rand(0.56, 0.88),
            color: osColors[i % osColors.length],
            kind: 'maple',
          });
        }
      }

      if (theme === 'winter') {
        // Freezing-air diamond dust pinpoint crystalline glints
        const count = Math.round(Math.min(58, Math.max(24, (area / 24000) * scale)));
        for (let i = 0; i < count; i++) {
          seasonParts.push({
            x: rand(0, width),
            y: rand(0, height),
            vx: rand(-3, 5),
            vy: rand(4, 12),
            size: rand(1.2, 2.8),
            angle: 0,
            spin: 0,
            phase: rand(0, Math.PI * 2),
            alpha: rand(0.25, 0.9),
            color: i % 3 === 0 ? '#FFFFFF' : '#CBDFF2',
            kind: 'crystal',
          });
        }
      }
    };

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      width = Math.max(1, rect.width);
      height = Math.max(1, rect.height);
      dpr = getAdaptiveDpr(width, height);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      cachedFogVeil = null;
      cachedStormTop = null;
      cachedSandWash = null;
      cachedSpringGlow = null;
      cachedAutumnGlow = null;
      cachedWinterCold = null;
      cachedSummerSun = null;
      moonSprite = null;
      starGlowSprite = null;

      if (theme === 'fog') {
        cachedFogVeil = ctx.createLinearGradient(0, height * 0.55, 0, height);
        cachedFogVeil.addColorStop(0, 'rgba(226, 232, 240, 0)');
        cachedFogVeil.addColorStop(1, 'rgba(226, 232, 240, 0.42)');
      }

      if (theme === 'thunderstorm') {
        cachedStormTop = ctx.createLinearGradient(0, 0, 0, height * 0.34);
        cachedStormTop.addColorStop(0, 'rgba(30, 41, 59, 0.22)');
        cachedStormTop.addColorStop(1, 'rgba(30, 41, 59, 0)');
      }

      if (theme === 'sandstorm') {
        cachedSandWash = ctx.createLinearGradient(0, 0, width, height);
        cachedSandWash.addColorStop(0, 'rgba(217, 179, 130, 0.22)');
        cachedSandWash.addColorStop(0.5, 'rgba(214, 194, 163, 0.14)');
        cachedSandWash.addColorStop(1, 'rgba(180, 83, 9, 0.1)');
      }

      if (theme === 'spring') {
        cachedSpringGlow = ctx.createLinearGradient(0, 0, 0, height * 0.38);
        cachedSpringGlow.addColorStop(0, 'rgba(218, 242, 214, 0.36)');
        cachedSpringGlow.addColorStop(1, 'rgba(245, 250, 243, 0)');
      }

      if (theme === 'autumn') {
        cachedAutumnGlow = ctx.createLinearGradient(0, 0, 0, height);
        cachedAutumnGlow.addColorStop(0, '#0b1224');
        cachedAutumnGlow.addColorStop(0.52, '#121e38');
        cachedAutumnGlow.addColorStop(1, '#1a2948');

        // Pre-render 16x16 soft radial star-glow sprite (eliminates per-star gradient alloc)
        const sgOff = document.createElement('canvas');
        sgOff.width = 16;
        sgOff.height = 16;
        const sgCtx = sgOff.getContext('2d');
        if (sgCtx) {
          const sg = sgCtx.createRadialGradient(8, 8, 0, 8, 8, 8);
          sg.addColorStop(0, 'rgba(255, 252, 240, 0.72)');
          sg.addColorStop(0.4, 'rgba(210, 226, 255, 0.24)');
          sg.addColorStop(1, 'rgba(210, 226, 255, 0)');
          sgCtx.fillStyle = sg;
          sgCtx.fillRect(0, 0, 16, 16);
        }
        starGlowSprite = sgOff;

        // Pre-render spotless luminous pearl-ivory Full Moon sprite
        const mScale = scoped ? 0.62 : 1;
        const mR = 54 * mScale;
        const mSize = Math.ceil((mR + 4) * 2);
        const off = document.createElement('canvas');
        off.width = Math.ceil(mSize * dpr);
        off.height = Math.ceil(mSize * dpr);
        const mCtx = off.getContext('2d');
        if (mCtx) {
          mCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
          const cx = mSize * 0.5;
          const cy = mSize * 0.5;

          mCtx.save();
          mCtx.beginPath();
          mCtx.arc(cx, cy, mR, 0, Math.PI * 2);
          mCtx.clip();

          // Pure luminous pearl-ivory orb with delicate atmospheric limb falloff
          const base = mCtx.createRadialGradient(
            cx - mR * 0.18,
            cy - mR * 0.18,
            mR * 0.05,
            cx,
            cy,
            mR * 1.02,
          );
          base.addColorStop(0, '#FFFFFF');
          base.addColorStop(0.58, '#FFFBF0');
          base.addColorStop(1, '#F4E9CC');
          mCtx.fillStyle = base;
          mCtx.fillRect(0, 0, mSize, mSize);

          // Subtle luminous outer rim fade for atmospheric softness
          const rim = mCtx.createRadialGradient(cx, cy, mR * 0.82, cx, cy, mR);
          rim.addColorStop(0, 'rgba(255, 255, 255, 0)');
          rim.addColorStop(1, 'rgba(255, 252, 240, 0.34)');
          mCtx.fillStyle = rim;
          mCtx.fillRect(0, 0, mSize, mSize);

          mCtx.restore();
        }
        moonSprite = off;
      }

      if (theme === 'winter') {
        cachedWinterCold = ctx.createLinearGradient(0, 0, 0, height * 0.42);
        cachedWinterCold.addColorStop(0, 'rgba(186, 210, 236, 0.32)');
        cachedWinterCold.addColorStop(1, 'rgba(237, 242, 248, 0)');
      }

      if (theme === 'summer') {
        cachedSummerSun = ctx.createRadialGradient(
          width * 0.88,
          -height * 0.06,
          10,
          width * 0.78,
          height * 0.12,
          Math.max(width, height) * 0.68,
        );
        cachedSummerSun.addColorStop(0, 'rgba(254, 243, 199, 0.44)');
        cachedSummerSun.addColorStop(0.45, 'rgba(253, 230, 138, 0.14)');
        cachedSummerSun.addColorStop(1, 'rgba(250, 244, 232, 0)');
      }

      seed();
    };

    const draw = (dt: number, nowSec: number) => {
      ctx.clearRect(0, 0, width, height);

      if (theme === 'sunny') {
        // Warm diagonal Tyndall sunbeam shafts radiating from top-right corner
        const sunX = width * 0.98;
        const sunY = -height * 0.08;
        const pulse = 0.84 + 0.16 * Math.sin(nowSec * 0.6);

        const coreGlow = ctx.createRadialGradient(
          sunX,
          sunY,
          8,
          sunX - width * 0.08,
          height * 0.06,
          Math.max(width, height) * 0.65,
        );
        coreGlow.addColorStop(0, `rgba(253, 224, 71, ${0.42 * pulse})`);
        coreGlow.addColorStop(0.28, `rgba(254, 243, 199, ${0.24 * pulse})`);
        coreGlow.addColorStop(1, 'rgba(255, 251, 235, 0)');
        ctx.fillStyle = coreGlow;
        ctx.fillRect(0, 0, width, height);

        // 3 distinct soft diagonal light rays
        const rays = [
          { a0: 2.08, a1: 2.26, len: Math.max(width, height) * 0.95, alpha: 0.13 },
          { a0: 2.38, a1: 2.52, len: Math.max(width, height) * 0.82, alpha: 0.1 },
          { a0: 2.66, a1: 2.78, len: Math.max(width, height) * 0.72, alpha: 0.08 },
        ];
        for (const r of rays) {
          const rayGrad = ctx.createLinearGradient(
            sunX,
            sunY,
            sunX + Math.cos((r.a0 + r.a1) * 0.5) * r.len,
            sunY + Math.sin((r.a0 + r.a1) * 0.5) * r.len,
          );
          rayGrad.addColorStop(0, `rgba(253, 224, 71, ${r.alpha * pulse})`);
          rayGrad.addColorStop(0.55, `rgba(254, 243, 199, ${r.alpha * 0.45 * pulse})`);
          rayGrad.addColorStop(1, 'rgba(255, 251, 235, 0)');
          ctx.fillStyle = rayGrad;
          ctx.beginPath();
          ctx.moveTo(sunX, sunY);
          ctx.lineTo(sunX + Math.cos(r.a0) * r.len, sunY + Math.sin(r.a0) * r.len);
          ctx.lineTo(sunX + Math.cos(r.a1) * r.len, sunY + Math.sin(r.a1) * r.len);
          ctx.closePath();
          ctx.fill();
        }

        // Subtle optical lens-flare bokeh discs along the sunbeam axis
        const flares = [
          { t: 0.18, r: scoped ? 14 : 26, alpha: 0.11 },
          { t: 0.34, r: scoped ? 8 : 14, alpha: 0.09 },
          { t: 0.5, r: scoped ? 18 : 34, alpha: 0.07 },
        ];
        for (const f of flares) {
          const fx = sunX - width * 0.75 * f.t;
          const fy = height * 0.04 + height * 0.7 * f.t;
          ctx.fillStyle = `rgba(254, 240, 138, ${f.alpha * pulse})`;
          ctx.beginPath();
          ctx.arc(fx, fy, f.r, 0, Math.PI * 2);
          ctx.fill();
        }

        // Golden sunlit dust motes
        for (const s of sparks) {
          if (dt > 0) {
            s.y += s.vy * dt;
            s.x += Math.sin(nowSec * 0.55 + s.phase) * 9 * dt;
            if (s.y < -12) {
              s.y = height + 10;
              s.x = rand(0, width);
            }
          }
          const twinkle = 0.55 + 0.45 * Math.sin(nowSec * 1.8 + s.phase);
          ctx.globalAlpha = s.alpha * twinkle;
          ctx.fillStyle = s.color;
          ctx.beginPath();
          ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.globalAlpha = 1;
      }

      if (theme === 'cloudy') {
        // Broad soft overcast sky shadow drifting across the upper page
        const bandX = ((nowSec * 22) % (width + width * 0.8)) - width * 0.4;
        const band = ctx.createRadialGradient(
          bandX,
          height * 0.18,
          20,
          bandX,
          height * 0.18,
          width * 0.42,
        );
        band.addColorStop(0, 'rgba(100, 116, 139, 0.12)');
        band.addColorStop(1, 'rgba(100, 116, 139, 0)');
        ctx.fillStyle = band;
        ctx.fillRect(0, 0, width, height);

        // Sculpted multi-puff clouds drifting peacefully
        for (const c of clouds) {
          if (dt > 0) {
            c.x += c.vx * dt;
            if (c.x - c.rx > width + 80) {
              c.x = -c.rx - rand(20, 110);
              c.y = rand(height * 0.04, height * 0.46);
            }
          }
          const puffs = [
            { dx: -c.rx * 0.36, dy: c.ry * 0.12, r: c.rx * 0.46 },
            { dx: 0, dy: -c.ry * 0.08, r: c.rx * 0.56 },
            { dx: c.rx * 0.34, dy: c.ry * 0.14, r: c.rx * 0.42 },
          ];
          for (const pf of puffs) {
            ctx.save();
            ctx.translate(c.x + pf.dx, c.y + pf.dy);
            ctx.scale(1, (c.ry / c.rx) * 1.15);
            const g = ctx.createRadialGradient(0, 0, 0, 0, 0, pf.r);
            g.addColorStop(0, `rgba(255, 255, 255, ${c.alpha * 0.92})`);
            g.addColorStop(0.55, `rgba(203, 213, 225, ${c.alpha * 0.55})`);
            g.addColorStop(1, 'rgba(203, 213, 225, 0)');
            ctx.fillStyle = g;
            ctx.beginPath();
            ctx.arc(0, 0, pf.r, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          }
        }
      }

      if (theme === 'fog') {
        // Soft atmospheric mist veil across the lower third
        if (cachedFogVeil) {
          ctx.fillStyle = cachedFogVeil;
          ctx.fillRect(0, height * 0.55, width, height * 0.45);
        }

        for (const c of clouds) {
          if (dt > 0) {
            c.x += c.vx * dt;
            if (c.x - c.rx > width + 60) {
              c.x = -c.rx - rand(20, 90);
              c.y = rand(height * 0.08, height * 0.95);
            }
          }
          ctx.save();
          ctx.translate(c.x, c.y);
          ctx.scale(1, c.ry / c.rx);
          const g = ctx.createRadialGradient(0, 0, 0, 0, 0, c.rx);
          g.addColorStop(0, `rgba(226, 232, 240, ${c.alpha})`);
          g.addColorStop(0.52, `rgba(241, 245, 249, ${c.alpha * 0.6})`);
          g.addColorStop(1, 'rgba(241, 245, 249, 0)');
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(0, 0, c.rx, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      }

      if (theme === 'snow' || theme === 'sleet') {
        for (const p of snow) {
          if (dt > 0) {
            p.y += p.vy * dt;
            p.x += (p.vx + Math.sin(nowSec * 0.9 + p.phase) * p.sway) * dt;
            if (p.y > height + 16) {
              p.y = -14;
              p.x = rand(0, width);
            }
            if (p.x < -20) p.x = width + 18;
            if (p.x > width + 20) p.x = -18;
          }

          const rad = p.bokeh ? p.r : p.r * 1.45;
          ctx.globalAlpha = Math.min(1, p.alpha + 0.06);
          ctx.drawImage(snowSprite, p.x - rad, p.y - rad, rad * 2, rad * 2);
        }
        ctx.globalAlpha = 1;
      }

      if (theme === 'rain' || theme === 'thunderstorm' || theme === 'sleet') {
        const storm = theme === 'thunderstorm';

        if (storm) {
          // Brooding upper storm-cloud vignette
          if (cachedStormTop) {
            ctx.fillStyle = cachedStormTop;
            ctx.fillRect(0, 0, width, height * 0.34);
          }

          if (dt > 0) {
            lightningTimer -= dt;
            if (lightningTimer <= 0) {
              const bx = rand(width * 0.14, width * 0.88);
              const by = rand(height * 0.42, height * 0.78);
              bolts.push({
                segments: buildLightningBolt(bx, by),
                life: 0,
                maxLife: 0.46,
              });
              lightningFlash = 0.22;
              lightningTimer = rand(3.2, 5.8);
            }
            if (lightningFlash > 0) {
              lightningFlash = Math.max(0, lightningFlash - dt * 0.65);
            }
          }

          if (lightningFlash > 0.005) {
            ctx.fillStyle = `rgba(224, 231, 255, ${lightningFlash})`;
            ctx.fillRect(0, 0, width, height);
          }
        }

        // Batch rain streaks into 2 opacity buckets to cut stroke calls dramatically
        ctx.lineCap = 'round';
        const lightDrops: RainParticle[] = [];
        const heavyDrops: RainParticle[] = [];
        for (const p of rain) {
          if (dt > 0) {
            p.y += p.vy * dt;
            p.x += p.vx * dt;
            if (p.y > height + p.len) {
              p.y = -p.len - rand(0, 40);
              p.x = rand(0, width + (storm ? 160 : 80));
            }
            if (p.x < -30) p.x = width + 30;
          }
          if (p.alpha >= 0.3) heavyDrops.push(p);
          else lightDrops.push(p);
        }

        const drawRainBucket = (drops: RainParticle[], alpha: number, lineW: number) => {
          if (drops.length === 0) return;
          ctx.strokeStyle = storm
            ? `rgba(51, 65, 85, ${alpha})`
            : `rgba(100, 116, 139, ${alpha})`;
          ctx.lineWidth = lineW;
          ctx.beginPath();
          for (const p of drops) {
            ctx.moveTo(p.x, p.y);
            ctx.lineTo(p.x + p.vx * 0.045, p.y + p.len);
          }
          ctx.stroke();
        };
        drawRainBucket(lightDrops, storm ? 0.22 : 0.16, storm ? 1.0 : 0.9);
        drawRainBucket(heavyDrops, storm ? 0.4 : 0.3, storm ? 1.5 : 1.25);

        // Procedural jagged forked lightning bolts
        if (storm && bolts.length > 0) {
          ctx.lineJoin = 'round';
          for (let i = bolts.length - 1; i >= 0; i--) {
            const b = bolts[i];
            if (dt > 0) b.life += dt;
            if (b.life >= b.maxLife) {
              bolts.splice(i, 1);
              continue;
            }
            const k = b.life / b.maxLife;
            // Realistic double-flicker intensity envelope
            const flicker =
              k < 0.14
                ? 1
                : k < 0.28
                  ? 0.25
                  : k < 0.44
                    ? 0.92
                    : Math.max(0, 1 - (k - 0.44) / 0.56);

            // Outer indigo plasma glow
            for (const seg of b.segments) {
              ctx.strokeStyle = `rgba(99, 102, 241, ${0.42 * flicker})`;
              ctx.lineWidth = seg.width * 5.2;
              ctx.beginPath();
              ctx.moveTo(seg.x1, seg.y1);
              ctx.lineTo(seg.x2, seg.y2);
              ctx.stroke();
            }
            // Electric blue mid glow
            for (const seg of b.segments) {
              ctx.strokeStyle = `rgba(165, 180, 252, ${0.85 * flicker})`;
              ctx.lineWidth = seg.width * 2.1;
              ctx.beginPath();
              ctx.moveTo(seg.x1, seg.y1);
              ctx.lineTo(seg.x2, seg.y2);
              ctx.stroke();
            }
            // Crisp white hot core
            for (const seg of b.segments) {
              ctx.strokeStyle = `rgba(255, 255, 255, ${0.98 * flicker})`;
              ctx.lineWidth = seg.width * 0.9;
              ctx.beginPath();
              ctx.moveTo(seg.x1, seg.y1);
              ctx.lineTo(seg.x2, seg.y2);
              ctx.stroke();
            }
          }
        }
      }

      if (theme === 'hail') {
        for (const h of hailstones) {
          if (dt > 0) {
            h.y += h.vy * dt;
            h.x += h.vx * dt;
            h.angle += h.spin * dt;
            if (h.y > height + 24) {
              h.y = -20;
              h.x = rand(0, width + 140);
            }
            if (h.x < -24) h.x = width + 24;
          }
          // Crisp falling speed trail
          const trail = ctx.createLinearGradient(
            h.x,
            h.y,
            h.x - h.vx * 0.042,
            h.y - h.vy * 0.042,
          );
          trail.addColorStop(0, `rgba(186, 230, 253, ${h.alpha * 0.45})`);
          trail.addColorStop(1, 'rgba(186, 230, 253, 0)');
          ctx.strokeStyle = trail;
          ctx.lineWidth = h.r * 0.9;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(h.x, h.y);
          ctx.lineTo(h.x - h.vx * 0.042, h.y - h.vy * 0.042);
          ctx.stroke();

          // Large faceted crystalline ice chunk
          ctx.save();
          ctx.translate(h.x, h.y);
          ctx.rotate(h.angle);
          const pts = [
            { x: 0, y: -h.r },
            { x: h.r * 0.88, y: -h.r * 0.36 },
            { x: h.r * 0.72, y: h.r * 0.72 },
            { x: -h.r * 0.12, y: h.r * 0.95 },
            { x: -h.r * 0.92, y: h.r * 0.28 },
            { x: -h.r * 0.7, y: -h.r * 0.68 },
          ];
          ctx.beginPath();
          ctx.moveTo(pts[0].x, pts[0].y);
          for (let k = 1; k < pts.length; k++) ctx.lineTo(pts[k].x, pts[k].y);
          ctx.closePath();
          const iceGrad = ctx.createLinearGradient(-h.r, -h.r, h.r, h.r);
          iceGrad.addColorStop(0, `rgba(255, 255, 255, ${h.alpha})`);
          iceGrad.addColorStop(0.55, `rgba(224, 242, 254, ${h.alpha * 0.92})`);
          iceGrad.addColorStop(1, `rgba(125, 211, 252, ${h.alpha * 0.88})`);
          ctx.fillStyle = iceGrad;
          ctx.fill();
          ctx.strokeStyle = `rgba(56, 189, 248, ${h.alpha * 0.7})`;
          ctx.lineWidth = 0.9;
          ctx.stroke();

          // Inner bright facet highlight
          ctx.strokeStyle = `rgba(255, 255, 255, ${h.alpha})`;
          ctx.lineWidth = 0.8;
          ctx.beginPath();
          ctx.moveTo(pts[5].x * 0.6, pts[5].y * 0.6);
          ctx.lineTo(0, 0);
          ctx.lineTo(pts[1].x * 0.6, pts[1].y * 0.6);
          ctx.moveTo(0, 0);
          ctx.lineTo(pts[3].x * 0.55, pts[3].y * 0.55);
          ctx.stroke();
          ctx.restore();
        }
      }

      if (theme === 'sandstorm') {
        if (cachedSandWash) {
          ctx.fillStyle = cachedSandWash;
          ctx.fillRect(0, 0, width, height);
        }

        for (const c of clouds) {
          if (dt > 0) {
            c.x += c.vx * dt;
            if (c.x - c.rx > width + 80) {
              c.x = -c.rx - rand(20, 120);
              c.y = rand(height * 0.08, height * 0.95);
            }
          }
          ctx.save();
          ctx.translate(c.x, c.y);
          ctx.scale(1, c.ry / c.rx);
          const g = ctx.createRadialGradient(0, 0, 0, 0, 0, c.rx);
          g.addColorStop(0, `rgba(217, 179, 130, ${c.alpha})`);
          g.addColorStop(0.55, `rgba(232, 211, 180, ${c.alpha * 0.48})`);
          g.addColorStop(1, 'rgba(245, 239, 230, 0)');
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(0, 0, c.rx, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }

        for (const s of sands) {
          if (dt > 0) {
            s.x += s.vx * dt;
            s.y += (s.vy + Math.sin(nowSec * 2.2 + s.phase) * 14) * dt;
            if (s.x > width + 14) {
              s.x = -12;
              s.y = rand(0, height);
            }
            if (s.y > height + 12) s.y = -10;
          }
          ctx.globalAlpha = s.alpha;
          ctx.fillStyle = s.color;
          ctx.beginPath();
          ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.globalAlpha = 1;
      }

      if (theme === 'windy') {
        ctx.lineCap = 'round';
        for (const w of winds) {
          if (dt > 0) {
            w.x += w.vx * dt;
            w.y += w.vy * dt;
            if (w.x - w.len > width + 60) {
              w.x = -w.len - rand(20, 160);
              w.y = rand(0, height);
            }
          }
          const grad = ctx.createLinearGradient(w.x, w.y, w.x + w.len, w.y);
          grad.addColorStop(0, 'rgba(45, 212, 191, 0)');
          grad.addColorStop(0.55, `rgba(20, 184, 166, ${w.alpha})`);
          grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
          ctx.strokeStyle = grad;
          ctx.lineWidth = w.width;
          const wave = Math.sin(nowSec * 2.4 + w.phase) * w.amp;
          ctx.beginPath();
          ctx.moveTo(w.x, w.y + wave);
          ctx.quadraticCurveTo(w.x + w.len * 0.5, w.y - wave * 1.15, w.x + w.len, w.y + wave * 0.45);
          if (w.curl) {
            ctx.arc(w.x + w.len + 4, w.y + wave * 0.45 - 8, 8, Math.PI * 0.5, -Math.PI * 0.75, true);
          }
          ctx.stroke();
        }
        for (const s of sparks) {
          if (dt > 0) {
            s.x += rand(140, 220) * dt;
            s.y += s.vy * dt;
            if (s.x > width + 16) {
              s.x = -14;
              s.y = rand(0, height);
            }
          }
          ctx.globalAlpha = s.alpha;
          ctx.fillStyle = s.color;
          ctx.beginPath();
          ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.globalAlpha = 1;
      }

      if (theme === 'winter') {
        if (cachedWinterCold) {
          // Crisp Nordic glacial top sheen
          ctx.fillStyle = cachedWinterCold;
          ctx.fillRect(0, 0, width, height * 0.42);
        }

        for (const p of seasonParts) {
          if (dt > 0) {
            p.x += (p.vx + Math.sin(nowSec * 1.0 + p.phase) * 4) * dt;
            p.y += p.vy * dt;
            if (p.y > height + 18) {
              p.y = -16;
              p.x = rand(-20, width);
            }
            if (p.x > width + 22) p.x = -18;
            if (p.x < -24) p.x = width + 20;
          }

          ctx.save();
          ctx.translate(p.x, p.y);

          // Freezing-air diamond dust glint (no clipart 6-arm icon)
          const shimmer = Math.pow(0.5 + 0.5 * Math.sin(nowSec * 2.6 + p.phase), 3);
          ctx.globalAlpha = p.alpha * (0.2 + 0.8 * shimmer);
          ctx.fillStyle = p.color;
          const r = p.size;
          ctx.beginPath();
          ctx.arc(0, 0, r * 0.65, 0, Math.PI * 2);
          ctx.fill();
          if (shimmer > 0.68) {
            ctx.strokeStyle = 'rgba(255, 255, 255, 0.88)';
            ctx.lineWidth = 0.8;
            const arm = r * 2.8 * shimmer;
            ctx.beginPath();
            ctx.moveTo(-arm, 0);
            ctx.lineTo(arm, 0);
            ctx.moveTo(0, -arm);
            ctx.lineTo(0, arm);
            ctx.stroke();
          }

          ctx.restore();
        }
        ctx.globalAlpha = 1;
      }

      if (theme === 'spring') {
        if (cachedSpringGlow) {
          ctx.fillStyle = cachedSpringGlow;
          ctx.fillRect(0, 0, width, height * 0.38);
        }

        // Hanging willow tendrils swaying in a travelling breeze wave
        const segs = 12;
        for (const ws of willowStrands) {
          ctx.save();
          ctx.globalAlpha = ws.alpha;
          ctx.strokeStyle = ws.stemColor;
          ctx.lineCap = 'round';

          const ptAt = (t: number) => ({
            x: ws.x + Math.sin(nowSec * ws.swaySpeed + ws.phase + t * 2.1) * ws.swayAmp * Math.pow(t, 1.35),
            y: -8 + ws.len * t,
          });

          for (let i = 0; i < segs; i++) {
            const p0 = ptAt(i / segs);
            const p1 = ptAt((i + 1) / segs);
            ctx.lineWidth = Math.max(0.45, ws.stemWidth * (1 - (i / segs) * 0.65));
            ctx.beginPath();
            ctx.moveTo(p0.x, p0.y);
            ctx.lineTo(p1.x, p1.y);
            ctx.stroke();
          }

          for (const leaf of ws.leaves) {
            const p0 = ptAt(leaf.t);
            const p1 = ptAt(Math.min(1, leaf.t + 0.04));
            const tangentAng = Math.atan2(p1.y - p0.y, p1.x - p0.x);
            const flutter = Math.sin(nowSec * 1.85 + leaf.phase) * 0.08;
            ctx.save();
            ctx.translate(p0.x, p0.y);
            ctx.rotate(tangentAng + leaf.side * (leaf.tilt + flutter));
            ctx.fillStyle = leaf.color;
            ctx.beginPath();
            ctx.moveTo(0, 0);
            ctx.quadraticCurveTo(leaf.len * 0.42, -leaf.width, leaf.len, 0);
            ctx.quadraticCurveTo(leaf.len * 0.42, leaf.width, 0, 0);
            ctx.closePath();
            ctx.fill();
            ctx.strokeStyle = 'rgba(244, 255, 236, 0.5)';
            ctx.lineWidth = 0.45;
            ctx.beginPath();
            ctx.moveTo(leaf.len * 0.12, 0);
            ctx.lineTo(leaf.len * 0.84, 0);
            ctx.stroke();
            ctx.restore();
          }

          ctx.restore();
        }

        // Sparse floating willow fluff / sunlit motes
        for (const s of sparks) {
          if (dt > 0) {
            s.x += (10 + Math.sin(nowSec * 0.8 + s.phase) * 12) * dt;
            s.y += (s.vy + Math.cos(nowSec * 0.65 + s.phase) * 6) * dt;
            if (s.x > width + 14) s.x = -12;
            if (s.y > height + 14) s.y = -12;
            if (s.y < -14) s.y = height + 12;
          }
          const glow = 0.5 + 0.5 * Math.sin(nowSec * 1.5 + s.phase);
          ctx.globalAlpha = s.alpha * glow;
          ctx.fillStyle = s.color;
          ctx.beginPath();
          ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.globalAlpha = 1;
      }

      if (theme === 'autumn') {
        // Deep velvet midnight-indigo night sky
        if (cachedAutumnGlow) {
          ctx.fillStyle = cachedAutumnGlow;
          ctx.fillRect(0, 0, width, height);
        }

        // Multi-tier realistic night starfield
        for (const s of nightStars) {
          const tw =
            s.tier === 'dust'
              ? 0.65 + 0.35 * Math.sin(nowSec * s.twSpeed + s.phase)
              : Math.pow(0.5 + 0.5 * Math.sin(nowSec * s.twSpeed + s.phase), 1.8);
          const a = s.alpha * (s.tier === 'dust' ? tw : 0.42 + 0.58 * tw);

          if (s.tier === 'bright' && starGlowSprite) {
            const glowR = 5.2;
            ctx.globalAlpha = a;
            ctx.drawImage(starGlowSprite, s.x - glowR, s.y - glowR, glowR * 2, glowR * 2);
          }

          ctx.globalAlpha = a;
          ctx.fillStyle = s.color;
          ctx.beginPath();
          ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.globalAlpha = 1;

        // Rare delicate shooting star in the upper night sky
        if (!reducedMotion && !scoped && dt > 0) {
          if (!shootingStar) {
            shootingTimer -= dt;
            if (shootingTimer <= 0) {
              const fromLeft = Math.random() < 0.72;
              const speed = rand(380, 520);
              const angle = fromLeft ? rand(0.28, 0.46) : Math.PI - rand(0.28, 0.46);
              shootingStar = {
                x: fromLeft ? rand(width * 0.08, width * 0.48) : rand(width * 0.45, width * 0.76),
                y: rand(height * 0.06, height * 0.26),
                vx: Math.cos(angle) * speed,
                vy: Math.sin(angle) * speed,
                len: rand(78, 128),
                life: 0,
                maxLife: rand(0.68, 0.85),
              };
              shootingTimer = rand(12, 18);
            }
          } else {
            shootingStar.life += dt;
            shootingStar.x += shootingStar.vx * dt;
            shootingStar.y += shootingStar.vy * dt;
            if (shootingStar.life >= shootingStar.maxLife) {
              shootingStar = null;
            }
          }
        }
        if (shootingStar) {
          const p = shootingStar.life / shootingStar.maxLife;
          const env = p < 0.2 ? p / 0.2 : Math.pow(1 - (p - 0.2) / 0.8, 1.4);
          const mag = Math.hypot(shootingStar.vx, shootingStar.vy) || 1;
          const tx = shootingStar.x - (shootingStar.vx / mag) * shootingStar.len * (0.55 + 0.45 * env);
          const ty = shootingStar.y - (shootingStar.vy / mag) * shootingStar.len * (0.55 + 0.45 * env);
          const sg = ctx.createLinearGradient(tx, ty, shootingStar.x, shootingStar.y);
          sg.addColorStop(0, 'rgba(255, 255, 255, 0)');
          sg.addColorStop(0.65, `rgba(226, 238, 255, ${(env * 0.35).toFixed(3)})`);
          sg.addColorStop(1, `rgba(255, 253, 245, ${(env * 0.88).toFixed(3)})`);
          ctx.save();
          ctx.strokeStyle = sg;
          ctx.lineWidth = 1.4;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(tx, ty);
          ctx.lineTo(shootingStar.x, shootingStar.y);
          ctx.stroke();

          ctx.fillStyle = `rgba(255, 255, 255, ${(env * 0.92).toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(shootingStar.x, shootingStar.y, 1.35, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }

        // Luminous realistic silver-ivory Full Moon & wispy mist clouds
        const moonScale = scoped ? 0.62 : 1;
        const moonX = width - 120 * moonScale;
        const moonY = 92 * moonScale;
        const moonR = 54 * moonScale;
        const breath = reducedMotion ? 1 : 0.95 + 0.05 * Math.sin(nowSec * 0.68);

        ctx.save();
        // Wide multi-layer atmospheric moonlight corona
        const outerHalo = ctx.createRadialGradient(
          moonX,
          moonY,
          moonR * 0.85,
          moonX,
          moonY,
          moonR * 3.8 * breath,
        );
        outerHalo.addColorStop(0, 'rgba(255, 250, 232, 0.36)');
        outerHalo.addColorStop(0.32, 'rgba(196, 214, 250, 0.16)');
        outerHalo.addColorStop(0.68, 'rgba(130, 162, 224, 0.06)');
        outerHalo.addColorStop(1, 'rgba(17, 26, 46, 0)');
        ctx.fillStyle = outerHalo;
        ctx.beginPath();
        ctx.arc(moonX, moonY, moonR * 3.8 * breath, 0, Math.PI * 2);
        ctx.fill();

        // Blit pre-rendered photographic silver-ivory moon sprite
        if (moonSprite) {
          const mSize = Math.ceil((moonR + 4) * 2);
          ctx.drawImage(moonSprite, moonX - mSize * 0.5, moonY - mSize * 0.5, mSize, mSize);
        }

        // Wispy translucent silver-blue night mist clouds drifting across moon
        const drawMistWisp = (cx: number, cy: number, rx: number, ry: number, alphaVal: number) => {
          ctx.save();
          ctx.translate(cx, cy);
          ctx.scale(1, ry / rx);
          const wg = ctx.createRadialGradient(0, 0, 0, 0, 0, rx);
          wg.addColorStop(0, `rgba(206, 222, 248, ${alphaVal})`);
          wg.addColorStop(0.55, `rgba(190, 210, 242, ${(alphaVal * 0.42).toFixed(3)})`);
          wg.addColorStop(1, 'rgba(190, 210, 242, 0)');
          ctx.fillStyle = wg;
          ctx.beginPath();
          ctx.arc(0, 0, rx, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        };

        const drift1 = reducedMotion ? 0 : Math.sin(nowSec * 0.22) * 32 * moonScale;
        const drift2 = reducedMotion ? 0 : Math.cos(nowSec * 0.17 + 1.6) * 28 * moonScale;
        drawMistWisp(moonX - 28 * moonScale + drift1, moonY + 24 * moonScale, 72 * moonScale, 15 * moonScale, 0.22);
        drawMistWisp(moonX + 38 * moonScale + drift2, moonY + 40 * moonScale, 64 * moonScale, 13 * moonScale, 0.18);
        drawMistWisp(moonX + 10 * moonScale - drift1 * 0.6, moonY - 12 * moonScale, 58 * moonScale, 11 * moonScale, 0.12);
        ctx.restore();

        // Drifting 4-petal golden osmanthus florets
        for (const p of seasonParts) {
          if (dt > 0) {
            p.x += (p.vx + Math.sin(nowSec * 0.9 + p.phase) * 12) * dt;
            p.y += p.vy * dt;
            p.angle += p.spin * dt;
            if (p.y > height + 16) {
              p.y = -12;
              p.x = rand(-16, width);
            }
            if (p.x > width + 18) p.x = -14;
            if (p.x < -18) p.x = width + 14;
          }

          const shimmer = 0.78 + 0.22 * Math.sin(nowSec * 1.9 + p.phase);
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(p.angle);
          ctx.globalAlpha = p.alpha * shimmer;
          ctx.fillStyle = p.color;
          for (let k = 0; k < 4; k++) {
            ctx.save();
            ctx.rotate((k * Math.PI) / 2);
            ctx.beginPath();
            ctx.ellipse(p.size * 0.42, 0, p.size * 0.42, p.size * 0.34, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          }
          // Warm cream center + tiny dark-olive calyx dot
          ctx.fillStyle = '#FFF9E0';
          ctx.beginPath();
          ctx.arc(0, 0, Math.max(0.9, p.size * 0.2), 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = 'rgba(107, 90, 40, 0.72)';
          ctx.beginPath();
          ctx.arc(0, 0, Math.max(0.45, p.size * 0.085), 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
        ctx.globalAlpha = 1;
      }

      if (theme === 'summer') {
        // Warm sunlit coastal glow from top-right
        if (cachedSummerSun) {
          ctx.fillStyle = cachedSummerSun;
          ctx.fillRect(0, 0, width, height);
        }

        // Subtle sunlit mica sand sparkles
        for (const s of sparks) {
          const twinkle = Math.pow(0.5 + 0.5 * Math.sin(nowSec * 2.1 + s.phase), 3);
          ctx.globalAlpha = s.alpha * (0.18 + 0.82 * twinkle);
          ctx.fillStyle = s.color;
          ctx.beginPath();
          ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.globalAlpha = 1;

        // Swaying editorial Palm Trees framing the outer viewport edges
        const drawPalmTree = (
          baseX: number,
          baseY: number,
          crownX: number,
          crownY: number,
          scaleVal: number,
          frondAngles: number[],
          coconutCount: number,
          alphaVal: number,
        ) => {
          ctx.save();
          ctx.globalAlpha = alphaVal;

          // Curved segmented palm trunk
          const ctrlX = (baseX + crownX) * 0.5 + (baseX > width * 0.5 ? -26 : 26) * scaleVal;
          const ctrlY = (baseY + crownY) * 0.52;
          const segs = 14;
          for (let i = 0; i < segs; i++) {
            const t0 = i / segs;
            const t1 = (i + 1) / segs;
            const ptAt = (t: number) => ({
              x: (1 - t) * (1 - t) * baseX + 2 * (1 - t) * t * ctrlX + t * t * crownX,
              y: (1 - t) * (1 - t) * baseY + 2 * (1 - t) * t * ctrlY + t * t * crownY,
            });
            const p0 = ptAt(t0);
            const p1 = ptAt(t1);
            ctx.strokeStyle = i % 2 === 0 ? '#9D7A56' : '#8B6847';
            ctx.lineWidth = Math.max(3, (13 - t0 * 7) * scaleVal);
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(p0.x, p0.y);
            ctx.lineTo(p1.x, p1.y);
            ctx.stroke();
          }

          // Feathery arching palm fronds
          const frondColors = ['#5AA469', '#76BC7C', '#488B57'];
          for (let f = 0; f < frondAngles.length; f++) {
            const breeze = reducedMotion
              ? 0
              : Math.sin(nowSec * 0.85 + f * 1.15) * 0.055;
            const ang = frondAngles[f] + breeze;
            const len = (96 + (f % 3) * 18) * scaleVal;
            const droop = (26 + (f % 2) * 10) * scaleVal;

            const endX = crownX + Math.cos(ang) * len;
            const endY = crownY + Math.sin(ang) * len + droop;
            const midX = crownX + Math.cos(ang) * len * 0.52;
            const midY = crownY + Math.sin(ang) * len * 0.52 - 12 * scaleVal;

            // Paired delicate leaflets along the curved midrib
            const leafPairs = 11;
            const frondColor = frondColors[f % frondColors.length];
            for (let lp = 1; lp <= leafPairs; lp++) {
              const t = lp / (leafPairs + 1);
              const px = (1 - t) * (1 - t) * crownX + 2 * (1 - t) * t * midX + t * t * endX;
              const py = (1 - t) * (1 - t) * crownY + 2 * (1 - t) * t * midY + t * t * endY;
              const tx = 2 * (1 - t) * (midX - crownX) + 2 * t * (endX - midX);
              const ty = 2 * (1 - t) * (midY - crownY) + 2 * t * (endY - midY);
              const tang = Math.atan2(ty, tx);
              const taper = Math.sin(t * Math.PI);
              const leafLen = (10 + 18 * taper) * scaleVal;
              const leafWid = (2.6 + 1.4 * taper) * scaleVal;

              for (const side of [-1, 1] as const) {
                const lAng = tang + side * (0.92 - t * 0.25);
                const lx = px + Math.cos(lAng) * leafLen;
                const ly = py + Math.sin(lAng) * leafLen;
                const mx = (px + lx) * 0.5;
                const my = (py + ly) * 0.5;
                const nx = -Math.sin(lAng);
                const ny = Math.cos(lAng);

                ctx.fillStyle = frondColor;
                ctx.beginPath();
                ctx.moveTo(px, py);
                ctx.quadraticCurveTo(mx + nx * leafWid, my + ny * leafWid, lx, ly);
                ctx.quadraticCurveTo(mx - nx * leafWid, my - ny * leafWid, px, py);
                ctx.closePath();
                ctx.fill();
              }
            }

            // Tapered midrib spine
            ctx.strokeStyle = '#4B8254';
            ctx.lineWidth = Math.max(1.1, 2.2 * scaleVal);
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(crownX, crownY);
            ctx.quadraticCurveTo(midX, midY, endX, endY);
            ctx.stroke();
          }

          // Cluster of warm-brown coconuts nestled under the crown
          const coconutOffsets = [
            { dx: -7, dy: 6 },
            { dx: 6, dy: 7 },
            { dx: 0, dy: 13 },
          ];
          for (let c = 0; c < Math.min(coconutCount, coconutOffsets.length); c++) {
            const co = coconutOffsets[c];
            const cx = crownX + co.dx * scaleVal;
            const cy = crownY + co.dy * scaleVal;
            const r = 6.8 * scaleVal;
            ctx.fillStyle = '#7C4D32';
            ctx.beginPath();
            ctx.arc(cx, cy, r, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = 'rgba(255, 232, 204, 0.24)';
            ctx.beginPath();
            ctx.arc(cx - r * 0.28, cy - r * 0.28, r * 0.34, 0, Math.PI * 2);
            ctx.fill();
          }

          ctx.restore();
        };

        const palmScale = scoped ? 0.56 : 1;
        // Primary right-edge swaying palm tree
        drawPalmTree(
          width + 18 * palmScale,
          Math.min(height + 24, height * 0.62),
          width - 42 * palmScale,
          height * 0.2,
          palmScale,
          [-2.78, -2.25, -1.72, -1.18, 2.75, 3.25],
          3,
          0.74,
        );

        // Secondary softer left-edge palm peeking in on wider desktop viewports
        if (!scoped && width >= 768) {
          drawPalmTree(
            -22,
            height * 0.44,
            28,
            height * 0.14,
            0.78,
            [-0.85, -0.32, 0.18, 0.72, -1.45],
            2,
            0.52,
          );
        }
      }
    };

    const tick = (now: number) => {
      if (!document.hidden) {
        const dt = Math.min(0.05, Math.max(0, (now - lastTime) / 1000));
        draw(dt, now / 1000);
      }
      lastTime = now;
      rafId = window.requestAnimationFrame(tick);
    };

    const onVisibilityChange = () => {
      if (!document.hidden) {
        lastTime = performance.now();
      }
    };

    resize();
    if (reducedMotion && theme === 'thunderstorm') {
      bolts.push({
        segments: buildLightningBolt(width * 0.68, height * 0.56),
        life: 0.05,
        maxLife: 0.46,
      });
    }
    draw(0, performance.now() / 1000);

    const ro =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(() => {
            resize();
            draw(0, performance.now() / 1000);
          })
        : null;
    ro?.observe(canvas);

    if (!reducedMotion) {
      document.addEventListener('visibilitychange', onVisibilityChange);
      rafId = window.requestAnimationFrame(tick);
    }

    return () => {
      window.cancelAnimationFrame(rafId);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      ro?.disconnect();
    };
  }, [theme, scoped]);

  if (theme === 'default') return null;

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={
        scoped
          ? `pointer-events-none absolute inset-0 h-full w-full rounded-[40px] ${
              theme === 'autumn' ? 'z-0' : 'z-20'
            }`
          : `pointer-events-none fixed inset-0 h-full w-full ${
              theme === 'autumn' ? 'z-0' : 'z-30'
            }`
      }
    />
  );
}
