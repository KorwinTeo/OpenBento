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
const SPRING_PETAL_COLORS = ['#F4A9B8', '#F9CFD8', '#EE9FB1', '#FFF0F3'];
const AUTUMN_COLORS = ['#B45309', '#9A3412', '#C27834', '#A16207', '#7F4F24'];
const SUMMER_COLORS = ['#FEF3C7', '#E7F3D8', '#D9EED9', '#FDE68A'];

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
    let cachedAutumnGlow: CanvasGradient | null = null;
    let cachedWinterCold: CanvasGradient | null = null;
    let cachedSummerSun: CanvasGradient | null = null;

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
        // Light ambient drifting petals complementing the living peach tree
        const count = Math.round(Math.min(20, Math.max(8, (area / 56000) * scale)));
        for (let i = 0; i < count; i++) {
          seasonParts.push({
            x: rand(0, width),
            y: rand(0, height),
            vx: rand(14, 34),
            vy: rand(18, 40),
            size: rand(5.5, 10.5),
            angle: rand(0, Math.PI * 2),
            spin: rand(-1.5, 1.5),
            phase: rand(0, Math.PI * 2),
            alpha: rand(0.58, 0.9),
            color: SPRING_PETAL_COLORS[i % SPRING_PETAL_COLORS.length],
            kind: 'sakura',
          });
        }
      }

      if (theme === 'summer') {
        // Sparse sunlit dust specks drifting slowly over the lotus pond
        const count = Math.round(Math.min(22, Math.max(10, (area / 52000) * scale)));
        for (let i = 0; i < count; i++) {
          sparks.push({
            x: rand(0, width),
            y: rand(0, height),
            r: rand(1.4, 3.0),
            vy: rand(-7, -2),
            phase: rand(0, Math.PI * 2),
            alpha: rand(0.24, 0.56),
            color: SUMMER_COLORS[i % SUMMER_COLORS.length],
          });
        }
      }

      if (theme === 'autumn') {
        // Painterly muted autumn leaves (curved willow/birch silhouettes)
        const count = Math.round(Math.min(24, Math.max(10, (area / 48000) * scale)));
        for (let i = 0; i < count; i++) {
          seasonParts.push({
            x: rand(0, width),
            y: rand(0, height),
            vx: rand(10, 26),
            vy: rand(16, 32),
            size: rand(7.5, 13.5),
            angle: rand(0, Math.PI * 2),
            spin: rand(-1.0, 1.0),
            phase: rand(0, Math.PI * 2),
            alpha: rand(0.45, 0.78),
            color: AUTUMN_COLORS[i % AUTUMN_COLORS.length],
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

      cachedFogVeil = ctx.createLinearGradient(0, height * 0.55, 0, height);
      cachedFogVeil.addColorStop(0, 'rgba(226, 232, 240, 0)');
      cachedFogVeil.addColorStop(1, 'rgba(226, 232, 240, 0.42)');

      cachedStormTop = ctx.createLinearGradient(0, 0, 0, height * 0.34);
      cachedStormTop.addColorStop(0, 'rgba(30, 41, 59, 0.22)');
      cachedStormTop.addColorStop(1, 'rgba(30, 41, 59, 0)');

      cachedSandWash = ctx.createLinearGradient(0, 0, width, height);
      cachedSandWash.addColorStop(0, 'rgba(217, 179, 130, 0.22)');
      cachedSandWash.addColorStop(0.5, 'rgba(214, 194, 163, 0.14)');
      cachedSandWash.addColorStop(1, 'rgba(180, 83, 9, 0.1)');

      cachedAutumnGlow = ctx.createRadialGradient(
        -width * 0.04,
        -height * 0.04,
        10,
        width * 0.16,
        height * 0.16,
        Math.max(width, height) * 0.72,
      );
      cachedAutumnGlow.addColorStop(0, 'rgba(232, 168, 92, 0.28)');
      cachedAutumnGlow.addColorStop(0.45, 'rgba(242, 206, 152, 0.12)');
      cachedAutumnGlow.addColorStop(1, 'rgba(247, 241, 232, 0)');

      cachedWinterCold = ctx.createLinearGradient(0, 0, 0, height * 0.42);
      cachedWinterCold.addColorStop(0, 'rgba(186, 210, 236, 0.32)');
      cachedWinterCold.addColorStop(1, 'rgba(237, 242, 248, 0)');

      cachedSummerSun = ctx.createRadialGradient(
        width * 0.85,
        -height * 0.08,
        10,
        width * 0.78,
        height * 0.06,
        Math.max(width, height) * 0.65,
      );
      cachedSummerSun.addColorStop(0, 'rgba(254, 249, 210, 0.28)');
      cachedSummerSun.addColorStop(0.45, 'rgba(204, 240, 234, 0.14)');
      cachedSummerSun.addColorStop(1, 'rgba(238, 247, 245, 0)');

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

      if (theme === 'spring' || theme === 'autumn' || theme === 'winter') {
        if (theme === 'autumn' && cachedAutumnGlow) {
          // 4:30 PM Kodak-Gold low-angle warm sunlight wash from top-left
          ctx.fillStyle = cachedAutumnGlow;
          ctx.fillRect(0, 0, width, height);
        }

        if (theme === 'winter' && cachedWinterCold) {
          // Crisp Nordic glacial top sheen
          ctx.fillStyle = cachedWinterCold;
          ctx.fillRect(0, 0, width, height * 0.42);
        }

        for (const p of seasonParts) {
          if (dt > 0) {
            p.x += (p.vx + Math.sin(nowSec * 1.0 + p.phase) * (p.kind === 'crystal' ? 4 : 16)) * dt;
            p.y += p.vy * dt;
            p.angle += p.spin * dt;
            if (p.y > height + 18) {
              p.y = -16;
              p.x = rand(-20, width);
            }
            if (p.x > width + 22) p.x = -18;
            if (p.x < -24) p.x = width + 20;
          }

          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(p.angle);

          if (p.kind === 'sakura') {
            // Soft notched cherry-blossom petal matching piled card petals
            const flutter = 0.45 + 0.55 * Math.abs(Math.cos(nowSec * 1.6 + p.phase));
            ctx.scale(1, flutter);
            ctx.globalAlpha = p.alpha;
            ctx.fillStyle = p.color;
            ctx.beginPath();
            ctx.moveTo(-p.size * 0.72, 0);
            ctx.bezierCurveTo(-p.size * 0.55, -p.size * 0.48, p.size * 0.15, -p.size * 0.58, p.size * 0.62, -p.size * 0.34);
            ctx.quadraticCurveTo(p.size * 0.78, -p.size * 0.18, p.size * 0.6, 0);
            ctx.quadraticCurveTo(p.size * 0.78, p.size * 0.18, p.size * 0.62, p.size * 0.34);
            ctx.bezierCurveTo(p.size * 0.15, p.size * 0.58, -p.size * 0.55, p.size * 0.48, -p.size * 0.72, 0);
            ctx.fill();
          } else if (p.kind === 'maple') {
            // Painterly slender organic autumn leaf silhouette with central vein
            const flutter = 0.42 + 0.58 * Math.abs(Math.cos(nowSec * 1.35 + p.phase));
            ctx.scale(1, flutter);
            ctx.globalAlpha = p.alpha;
            ctx.fillStyle = p.color;
            ctx.beginPath();
            ctx.moveTo(-p.size * 0.75, 0);
            ctx.quadraticCurveTo(0, -p.size * 0.42, p.size * 0.78, 0);
            ctx.quadraticCurveTo(0, p.size * 0.42, -p.size * 0.75, 0);
            ctx.fill();
            ctx.strokeStyle = 'rgba(255, 245, 225, 0.35)';
            ctx.lineWidth = 0.7;
            ctx.beginPath();
            ctx.moveTo(-p.size * 0.65, 0);
            ctx.lineTo(p.size * 0.65, 0);
            ctx.stroke();
          } else {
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
          }

          ctx.restore();
        }
        ctx.globalAlpha = 1;
      }

      if (theme === 'summer') {
        // Subtle sunlit aqua-gold pond air wash along the top edge
        if (cachedSummerSun) {
          ctx.fillStyle = cachedSummerSun;
          ctx.fillRect(0, 0, width, height);
        }

        // Sparse drifting warm sunlit motes over the lotus pond
        for (const s of sparks) {
          if (dt > 0) {
            s.y += s.vy * dt;
            s.x += Math.sin(nowSec * 0.8 + s.phase) * 10 * dt;
            if (s.y < -12) {
              s.y = height + 10;
              s.x = rand(0, width);
            }
          }
          const glow = 0.42 + 0.58 * Math.sin(nowSec * 1.9 + s.phase);
          ctx.globalAlpha = s.alpha * glow * 0.8;
          ctx.fillStyle = s.color;
          ctx.beginPath();
          ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.globalAlpha = 1;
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
          ? 'pointer-events-none absolute inset-0 z-20 h-full w-full rounded-[40px]'
          : 'pointer-events-none fixed inset-0 z-30 h-full w-full'
      }
    />
  );
}
