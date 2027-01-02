import { memo, useId, type CSSProperties } from 'react';
import type { CardSize, ResolvedPageTheme } from '../../sdk';
import { hashCardVariant } from './themes';

interface CardThemeOverlayProps {
  theme: ResolvedPageTheme;
  itemId: string;
  size: CardSize;
}

/*
 * 3-piece non-stretched snow drift:
 * Left/Right shoulders are fixed-pixel SVGs tailored to the exact 24px card radius,
 * while the middle section stretches cleanly with matching thickness (y=0..8 at both ends).
 */
const SNOW_MIDDLE_PATHS: readonly string[] = [
  'M 0 1 C 18 0 38 3 60 1.5 C 86 -0.2 108 3.2 134 1.2 C 160 -0.4 184 2.5 206 1 C 212 0.8 216 0.9 220 1 L 220 11 C 212 10 202 12 192 14 C 176 17 160 11 144 13 C 128 15 114 20 96 15 C 78 10 64 16 46 13 C 30 10 14 14 0 11 Z',
  'M 0 1 C 22 2.4 44 -0.4 68 1.6 C 92 3.2 118 0.2 146 2.2 C 172 3.8 196 -0.2 220 1 L 220 11 C 208 13 194 10 178 14 C 160 18 144 12 126 11 C 108 10 92 18 74 14 C 56 10 40 16 22 13 C 12 11 5 11 0 11 Z',
  'M 0 1 C 16 0.4 36 2.6 58 0.8 C 80 -0.6 104 2.8 128 1 C 154 -0.5 178 2.6 202 1.2 C 210 0.8 216 0.9 220 1 L 220 11 C 210 12 198 15 182 12 C 166 9 150 18 132 14 C 114 10 98 14 80 12 C 62 10 46 17 30 13 C 18 10 8 11 0 11 Z',
];

const SNOW_MIDDLE_EDGES: readonly string[] = [
  'M 0 11 C 14 14 30 10 46 13 C 64 16 78 10 96 15 C 114 20 128 15 144 13 C 160 11 176 17 192 14 C 202 12 212 10 220 11',
  'M 0 11 C 5 11 12 11 22 13 C 40 16 56 10 74 14 C 92 18 108 10 126 11 C 144 12 160 18 178 14 C 194 10 208 13 220 11',
  'M 0 11 C 8 11 18 10 30 13 C 46 17 62 10 80 12 C 98 14 114 10 132 14 C 150 18 166 9 182 12 C 198 15 210 12 220 11',
];

function SnowShoulder({ flip = false, gradId }: { flip?: boolean; gradId: string }) {
  return (
    <svg
      viewBox="0 0 34 30"
      className={`absolute top-0 h-[30px] w-[34px] overflow-visible ${
        flip ? 'right-0 -scale-x-100' : 'left-0'
      }`}
    >
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="68%" stopColor="#F5F9FF" />
          <stop offset="100%" stopColor="#E4EEFC" />
        </linearGradient>
      </defs>
      {/* Crisp corner snow draping cleanly over the 24px arc */}
      <path
        d="M 1 25 C 1 11 11 1.5 26 1 L 34 1 L 34 11 C 26 11.2 19 13 13 16.5 C 8 19.5 4.2 23 2.2 26.8 C 1.4 27.6 1 26.8 1 25 Z"
        fill={`url(#${gradId})`}
      />
      {/* Crisp underside rim so snow reads cleanly against white cards */}
      <path
        d="M 2.2 26.8 C 4.2 23 8 19.5 13 16.5 C 19 13 26 11.2 34 11"
        fill="none"
        stroke="rgba(148, 179, 219, 0.55)"
        strokeWidth="1"
        strokeLinecap="round"
      />
      {/* Subtle top contour line so snow separates cleanly from the light sky canvas */}
      <path
        d="M 1 25 C 1 11 11 1.5 26 1 L 34 1"
        fill="none"
        stroke="rgba(148, 179, 219, 0.35)"
        strokeWidth="0.8"
      />
    </svg>
  );
}

function SnowOverlay({ variant }: { variant: number }) {
  const idPrefix = useId();
  const midGradId = `${idPrefix}-snow-mid`;
  const leftGradId = `${idPrefix}-snow-l`;
  const rightGradId = `${idPrefix}-snow-r`;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none select-none absolute inset-x-[-1px] -top-[4px] z-10 h-[30px]"
    >
      {/* Center snowbank bridging the two fixed shoulders seamlessly */}
      <svg
        viewBox="0 0 220 22"
        preserveAspectRatio="none"
        className="absolute top-0 right-[32px] left-[32px] block h-[22px] w-[calc(100%-64px)] overflow-visible"
      >
        <defs>
          <linearGradient id={midGradId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#FFFFFF" />
            <stop offset="68%" stopColor="#F5F9FF" />
            <stop offset="100%" stopColor="#E4EEFC" />
          </linearGradient>
        </defs>
        <path d={SNOW_MIDDLE_PATHS[variant]} fill={`url(#${midGradId})`} />
        <path
          d={SNOW_MIDDLE_EDGES[variant]}
          fill="none"
          stroke="rgba(148, 179, 219, 0.55)"
          strokeWidth="1"
          vectorEffect="non-scaling-stroke"
        />
        <path
          d={SNOW_MIDDLE_PATHS[variant].split(' L 220 11')[0]}
          fill="none"
          stroke="rgba(148, 179, 219, 0.35)"
          strokeWidth="0.8"
          vectorEffect="non-scaling-stroke"
        />
      </svg>

      {/* Fixed-ratio corner snow shoulders */}
      <SnowShoulder gradId={leftGradId} />
      <SnowShoulder flip gradId={rightGradId} />
    </div>
  );
}

interface StaticDrop {
  left: string;
  top: number;
  size: number;
  delay: string;
}

interface SlidingDrop {
  left: string;
  top: number;
  w: number;
  h: number;
  trail: number;
  duration: string;
  delay: string;
}

const CORNER_AND_TOP_DROPS: readonly StaticDrop[] = [
  { left: '4%', top: 18, size: 4, delay: '0.2s' },
  { left: '8%', top: 9, size: 3.5, delay: '1.1s' },
  { left: '15%', top: 5, size: 4.5, delay: '0.6s' },
  { left: '34%', top: 6, size: 3.5, delay: '1.7s' },
  { left: '53%', top: 5, size: 4, delay: '0.9s' },
  { left: '71%', top: 6, size: 3.5, delay: '1.4s' },
  { left: '85%', top: 5, size: 4.5, delay: '0.4s' },
  { left: '92%', top: 10, size: 3.5, delay: '1.9s' },
  { left: '96%', top: 19, size: 4, delay: '0.8s' },
];

const SLIDING_DROPS_NARROW: readonly SlidingDrop[][] = [
  [
    { left: '7%', top: 18, w: 4.5, h: 6, trail: 24, duration: '5.4s', delay: '-1.2s' },
    { left: '32%', top: 6, w: 5, h: 6.5, trail: 28, duration: '6.2s', delay: '-3.8s' },
    { left: '64%', top: 7, w: 4.5, h: 6, trail: 22, duration: '5.8s', delay: '-0.6s' },
    { left: '91%', top: 16, w: 5, h: 6.5, trail: 26, duration: '6.6s', delay: '-2.9s' },
  ],
  [
    { left: '10%', top: 14, w: 5, h: 6.5, trail: 26, duration: '6.0s', delay: '-2.4s' },
    { left: '44%', top: 6, w: 4.5, h: 6, trail: 22, duration: '5.2s', delay: '-0.4s' },
    { left: '74%', top: 8, w: 5, h: 6.5, trail: 28, duration: '6.8s', delay: '-4.2s' },
    { left: '93%', top: 19, w: 4.5, h: 6, trail: 20, duration: '5.6s', delay: '-1.7s' },
  ],
  [
    { left: '6%', top: 20, w: 4.5, h: 6, trail: 22, duration: '5.7s', delay: '-3.1s' },
    { left: '26%', top: 7, w: 5, h: 6.5, trail: 28, duration: '6.4s', delay: '-0.9s' },
    { left: '58%', top: 6, w: 4.5, h: 6, trail: 24, duration: '5.3s', delay: '-2.2s' },
    { left: '88%', top: 15, w: 5, h: 6.5, trail: 26, duration: '6.1s', delay: '-4.6s' },
  ],
];

const SLIDING_DROPS_WIDE: readonly SlidingDrop[][] = [
  [
    { left: '4%', top: 19, w: 4.5, h: 6, trail: 24, duration: '5.8s', delay: '-1.1s' },
    { left: '19%', top: 7, w: 5, h: 6.5, trail: 28, duration: '6.4s', delay: '-3.6s' },
    { left: '38%', top: 6, w: 4.5, h: 6, trail: 22, duration: '5.2s', delay: '-0.5s' },
    { left: '58%', top: 7, w: 5, h: 6.5, trail: 28, duration: '6.9s', delay: '-4.3s' },
    { left: '78%', top: 6, w: 4.5, h: 6, trail: 24, duration: '5.6s', delay: '-2.1s' },
    { left: '95%', top: 18, w: 5, h: 6.5, trail: 26, duration: '6.2s', delay: '-1.7s' },
  ],
  [
    { left: '5%', top: 16, w: 5, h: 6.5, trail: 26, duration: '6.3s', delay: '-2.8s' },
    { left: '24%', top: 6, w: 4.5, h: 6, trail: 22, duration: '5.4s', delay: '-0.7s' },
    { left: '46%', top: 8, w: 5, h: 6.5, trail: 28, duration: '6.7s', delay: '-4.1s' },
    { left: '66%', top: 6, w: 4.5, h: 6, trail: 24, duration: '5.5s', delay: '-1.9s' },
    { left: '84%', top: 9, w: 5, h: 6.5, trail: 26, duration: '6.1s', delay: '-3.2s' },
    { left: '96%', top: 20, w: 4.5, h: 6, trail: 20, duration: '5.9s', delay: '-0.3s' },
  ],
  [
    { left: '4%', top: 20, w: 4.5, h: 6, trail: 22, duration: '5.6s', delay: '-3.5s' },
    { left: '16%', top: 8, w: 5, h: 6.5, trail: 28, duration: '6.6s', delay: '-1.0s' },
    { left: '34%', top: 6, w: 4.5, h: 6, trail: 24, duration: '5.3s', delay: '-2.4s' },
    { left: '53%', top: 7, w: 5, h: 6.5, trail: 26, duration: '6.8s', delay: '-4.8s' },
    { left: '72%', top: 6, w: 4.5, h: 6, trail: 22, duration: '5.7s', delay: '-0.6s' },
    { left: '94%', top: 17, w: 5, h: 6.5, trail: 26, duration: '6.2s', delay: '-2.9s' },
  ],
];

interface SplashSpec {
  left: string;
  duration: string;
  delay: string;
}

const SPLASHES_NARROW: readonly SplashSpec[] = [
  { left: '22%', duration: '3.2s', delay: '-0.8s' },
  { left: '54%', duration: '3.9s', delay: '-2.3s' },
  { left: '80%', duration: '3.5s', delay: '-1.5s' },
];

const SPLASHES_WIDE: readonly SplashSpec[] = [
  { left: '16%', duration: '3.1s', delay: '-0.4s' },
  { left: '34%', duration: '4.1s', delay: '-2.7s' },
  { left: '52%', duration: '3.4s', delay: '-1.6s' },
  { left: '70%', duration: '3.8s', delay: '-3.0s' },
  { left: '86%', duration: '3.3s', delay: '-0.9s' },
];

const SPLASHES_STORM_NARROW: readonly SplashSpec[] = [
  { left: '16%', duration: '2.2s', delay: '-0.3s' },
  { left: '40%', duration: '2.6s', delay: '-1.5s' },
  { left: '64%', duration: '2.4s', delay: '-0.9s' },
  { left: '84%', duration: '2.8s', delay: '-2.1s' },
];

const SPLASHES_STORM_WIDE: readonly SplashSpec[] = [
  { left: '12%', duration: '2.1s', delay: '-0.4s' },
  { left: '28%', duration: '2.6s', delay: '-1.9s' },
  { left: '44%', duration: '2.3s', delay: '-1.1s' },
  { left: '60%', duration: '2.7s', delay: '-2.3s' },
  { left: '76%', duration: '2.2s', delay: '-0.7s' },
  { left: '90%', duration: '2.5s', delay: '-1.6s' },
];

function RainOverlay({
  variant,
  wide,
  storm = false,
}: {
  variant: number;
  wide: boolean;
  storm?: boolean;
}) {
  const slidingDrops = wide ? SLIDING_DROPS_WIDE[variant] : SLIDING_DROPS_NARROW[variant];
  const splashes = storm
    ? wide
      ? SPLASHES_STORM_WIDE
      : SPLASHES_STORM_NARROW
    : wide
      ? SPLASHES_WIDE
      : SPLASHES_NARROW;

  return (
    <div aria-hidden="true" className="pointer-events-none select-none absolute inset-0 z-10">
      {/* Unclipped top-rim raindrop impact & splash layer */}
      <div className="pointer-events-none absolute inset-x-0 -top-[14px] h-[18px]">
        {splashes.map((sp, i) => {
          const offsetDelay = `${(parseFloat(sp.delay) - variant * 0.55).toFixed(2)}s`;
          const vars = {
            '--dur': sp.duration,
            '--delay': offsetDelay,
          } as CSSProperties;
          return (
            <div key={`sp-${i}`} className="absolute bottom-[2px]" style={{ left: sp.left }}>
              {/* Horizontal impact ripple on top border */}
              <span
                className="bento-theme-splash-ring absolute bottom-0 left-0 block h-[3px] w-[14px] rounded-full"
                style={{
                  ...vars,
                  background:
                    'radial-gradient(ellipse at center, rgba(255,255,255,0.95) 0%, rgba(147,197,253,0.65) 55%, rgba(100,116,139,0) 100%)',
                }}
              />
              {/* 3 tiny glistening splash droplets bouncing upward */}
              <span
                className="bento-theme-splash-drop absolute bottom-0 left-0 block h-[2.6px] w-[2.6px] rounded-full bg-[#DCEBFF]"
                style={
                  {
                    ...vars,
                    '--sx': '-8px',
                    '--sy': '-9px',
                    boxShadow: '0 0 2px rgba(71,85,105,0.35)',
                  } as CSSProperties
                }
              />
              <span
                className="bento-theme-splash-drop absolute bottom-0 left-0 block h-[2.2px] w-[2.2px] rounded-full bg-white"
                style={
                  {
                    ...vars,
                    '--sx': '1px',
                    '--sy': '-12px',
                    boxShadow: '0 0 2px rgba(71,85,105,0.35)',
                  } as CSSProperties
                }
              />
              <span
                className="bento-theme-splash-drop absolute bottom-0 left-0 block h-[2.5px] w-[2.5px] rounded-full bg-[#DCEBFF]"
                style={
                  {
                    ...vars,
                    '--sx': '9px',
                    '--sy': '-8px',
                    boxShadow: '0 0 2px rgba(71,85,105,0.35)',
                  } as CSSProperties
                }
              />
            </div>
          );
        })}
      </div>

      {/* Clipped inner card wet rim & sliding droplets */}
      <div className="absolute inset-0 overflow-hidden rounded-[24px]">
      {/* Full wet rim spanning top edge AND both left/right rounded corners */}
      <div
        className={`absolute inset-x-0 top-0 h-[32px] rounded-t-[24px] border-t border-x ${
          storm ? 'border-[#94A3B8]/55' : 'border-[#93C5FD]/45'
        }`}
        style={{
          background: storm
            ? 'linear-gradient(180deg, rgba(71, 85, 105, 0.24) 0%, rgba(148, 163, 184, 0.1) 46%, rgba(255, 255, 255, 0) 100%)'
            : 'linear-gradient(180deg, rgba(148, 163, 184, 0.2) 0%, rgba(191, 219, 254, 0.1) 42%, rgba(255, 255, 255, 0) 100%)',
          maskImage: 'linear-gradient(to bottom, #000 0%, #000 58%, transparent 100%)',
          WebkitMaskImage: 'linear-gradient(to bottom, #000 0%, #000 58%, transparent 100%)',
        }}
      />

      {storm && (
        <div
          className="bento-theme-lightning-rim pointer-events-none absolute inset-x-0 top-0 h-[28px] rounded-t-[24px] border-t-2 border-x"
          style={{
            borderTopColor: 'rgba(224, 231, 255, 0.95)',
            borderLeftColor: 'rgba(199, 210, 254, 0.5)',
            borderRightColor: 'rgba(199, 210, 254, 0.5)',
            boxShadow: 'inset 0 2px 10px rgba(224, 231, 255, 0.45)',
            maskImage: 'linear-gradient(to bottom, #000 0%, transparent 100%)',
            WebkitMaskImage: 'linear-gradient(to bottom, #000 0%, transparent 100%)',
          }}
        />
      )}

      {/* Clinging beads along both left/right corners and top edge */}
      {CORNER_AND_TOP_DROPS.map((d, i) => (
        <span
          key={`c-${i}`}
          className="bento-theme-rain-shimmer absolute block -translate-x-1/2 rounded-full"
          style={{
            left: d.left,
            top: `${d.top}px`,
            width: `${d.size}px`,
            height: `${d.size}px`,
            animationDelay: d.delay,
            background:
              'radial-gradient(circle at 32% 28%, rgba(255,255,255,0.92) 0%, rgba(219,234,254,0.45) 48%, rgba(71,85,105,0.28) 100%)',
            boxShadow: '0 1px 1.5px rgba(51, 65, 85, 0.22)',
          }}
        />
      ))}

      {/* Animated sliding raindrops with fading wet trails */}
      {slidingDrops.map((d, i) => (
        <div
          key={`s-${i}`}
          className="bento-theme-rain-slide absolute -translate-x-1/2"
          style={{
            left: d.left,
            top: `${d.top}px`,
            animationDuration: storm ? `${(parseFloat(d.duration) * 0.68).toFixed(2)}s` : d.duration,
            animationDelay: d.delay,
          }}
        >
          {/* Wet trail above droplet */}
          <span
            className="absolute bottom-[65%] left-1/2 block w-[1.2px] -translate-x-1/2 rounded-full"
            style={{
              height: `${d.trail}px`,
              background:
                'linear-gradient(180deg, rgba(255,255,255,0) 0%, rgba(147,197,253,0.34) 68%, rgba(100,116,139,0.28) 100%)',
            }}
          />
          {/* Translucent teardrop */}
          <span
            className="block rounded-full"
            style={{
              width: `${d.w}px`,
              height: `${d.h}px`,
              borderRadius: '50% 50% 50% 50% / 62% 62% 38% 38%',
              background:
                'radial-gradient(circle at 34% 32%, rgba(255,255,255,0.94) 0%, rgba(219,234,254,0.38) 42%, rgba(71,85,105,0.26) 100%)',
              boxShadow:
                '0 1.5px 2.5px rgba(30, 41, 59, 0.24), inset 0 -1px 1px rgba(255,255,255,0.45)',
              border: '0.5px solid rgba(255, 255, 255, 0.52)',
            }}
          />
        </div>
      ))}
      </div>
    </div>
  );
}

function SunnyOverlay({ variant }: { variant: number }) {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none select-none absolute inset-0 z-10 overflow-hidden rounded-[24px]"
    >
      {/* Subtle warm golden sunlit top rim & top-right warmth */}
      <div
        className="bento-theme-sun-sheen absolute inset-x-0 top-0 h-[56px] rounded-t-[24px] border-t border-x"
        style={{
          animationDelay: `${(variant * 0.9).toFixed(1)}s`,
          borderTopColor: 'rgba(245, 158, 11, 0.58)',
          borderLeftColor: 'rgba(251, 191, 36, 0.24)',
          borderRightColor: 'rgba(251, 191, 36, 0.42)',
          background:
            'radial-gradient(ellipse 75% 110% at 88% -15%, rgba(253, 224, 71, 0.34) 0%, rgba(254, 243, 199, 0.16) 44%, rgba(255, 255, 255, 0) 100%)',
          maskImage: 'linear-gradient(to bottom, #000 0%, #000 50%, transparent 100%)',
          WebkitMaskImage: 'linear-gradient(to bottom, #000 0%, #000 50%, transparent 100%)',
        }}
      />
    </div>
  );
}

function CloudyOverlay({ variant }: { variant: number }) {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none select-none absolute inset-0 z-10 overflow-hidden rounded-[24px]"
    >
      {/* Cool overcast top rim */}
      <div
        className="absolute inset-x-0 top-0 h-[34px] rounded-t-[24px] border-t border-x"
        style={{
          borderTopColor: 'rgba(100, 116, 139, 0.45)',
          borderLeftColor: 'rgba(148, 163, 184, 0.34)',
          borderRightColor: 'rgba(148, 163, 184, 0.34)',
          background:
            'linear-gradient(180deg, rgba(203, 213, 225, 0.46) 0%, rgba(226, 232, 240, 0.16) 52%, rgba(255, 255, 255, 0) 100%)',
        }}
      />
      {/* Passing translucent cloud shadow drifting gently across the top */}
      <div
        className="bento-theme-cloud-shadow absolute -inset-x-[25%] top-0 h-[44px]"
        style={{
          animationDelay: `${(-variant * 3.1).toFixed(1)}s`,
          background:
            'radial-gradient(ellipse 46% 90% at 38% 0%, rgba(100, 116, 139, 0.24) 0%, rgba(148, 163, 184, 0.1) 58%, rgba(255, 255, 255, 0) 100%)',
        }}
      />
    </div>
  );
}

function FogOverlay({ variant }: { variant: number }) {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none select-none absolute inset-0 z-10 overflow-hidden rounded-[24px] transition-opacity duration-500 group-hover/card:opacity-15"
    >
      {/* Seamless soft mist veil fading smoothly with zero horizontal cutoff */}
      <div
        className="absolute inset-0 rounded-[24px]"
        style={{
          background:
            'linear-gradient(180deg, rgba(226, 232, 240, 0.62) 0%, rgba(241, 245, 249, 0.34) 24%, rgba(248, 250, 252, 0.08) 46%, rgba(255, 255, 255, 0) 68%)',
        }}
      />
      <div
        className="bento-theme-fog-drift absolute -inset-x-[20%] top-0 h-[72px]"
        style={{
          animationDelay: `${(-variant * 2.4).toFixed(1)}s`,
          background:
            'radial-gradient(ellipse 52% 85% at 30% 0%, rgba(255, 255, 255, 0.72) 0%, rgba(226, 232, 240, 0.22) 58%, rgba(255, 255, 255, 0) 100%), radial-gradient(ellipse 46% 80% at 72% 0%, rgba(203, 213, 225, 0.44) 0%, rgba(241, 245, 249, 0.12) 60%, rgba(255, 255, 255, 0) 100%)',
        }}
      />
    </div>
  );
}

function WindyOverlay({ variant: _variant, wide: _wide }: { variant: number; wide: boolean }) {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none select-none absolute inset-x-0 top-0 z-10 h-[34px] overflow-hidden rounded-t-[24px]"
    >
      <div
        className="h-[26px] w-full rounded-t-[24px] border-t border-x"
        style={{
          borderTopColor: 'rgba(45, 212, 191, 0.5)',
          borderLeftColor: 'rgba(153, 246, 228, 0.28)',
          borderRightColor: 'rgba(153, 246, 228, 0.28)',
          maskImage: 'linear-gradient(to bottom, #000 0%, transparent 100%)',
          WebkitMaskImage: 'linear-gradient(to bottom, #000 0%, transparent 100%)',
        }}
      />
    </div>
  );
}

function SleetOverlay({ variant, wide }: { variant: number; wide: boolean }) {
  const meltDrops = wide
    ? [
        { left: '18%', duration: '5.4s', delay: '-1.2s' },
        { left: '46%', duration: '6.2s', delay: '-3.5s' },
        { left: '74%', duration: '5.8s', delay: '-2.1s' },
      ]
    : [
        { left: '28%', duration: '5.6s', delay: '-1.6s' },
        { left: '72%', duration: '6.3s', delay: '-3.8s' },
      ];

  return (
    <div aria-hidden="true" className="pointer-events-none select-none absolute inset-0 z-10">
      {/* Thinner translucent slushy snow cap hugging exact 24px corners */}
      <div className="opacity-75">
        <SnowOverlay variant={variant} />
      </div>

      {/* Clipped meltwater droplets sliding down from the slushy edge */}
      <div className="absolute inset-0 overflow-hidden rounded-[24px]">
        {meltDrops.map((d, i) => (
          <div
            key={`sl-${i}`}
            className="bento-theme-rain-slide absolute -translate-x-1/2"
            style={{
              left: d.left,
              top: '8px',
              animationDuration: d.duration,
              animationDelay: `${(parseFloat(d.delay) - variant * 0.45).toFixed(2)}s`,
            }}
          >
            <span
              className="absolute bottom-[65%] left-1/2 block w-[1.2px] -translate-x-1/2 rounded-full"
              style={{
                height: '20px',
                background:
                  'linear-gradient(180deg, rgba(255,255,255,0) 0%, rgba(125,211,252,0.4) 70%, rgba(100,116,139,0.28) 100%)',
              }}
            />
            <span
              className="block h-[6px] w-[4.5px]"
              style={{
                borderRadius: '50% 50% 50% 50% / 62% 62% 38% 38%',
                background:
                  'radial-gradient(circle at 34% 30%, rgba(255,255,255,0.95) 0%, rgba(186,230,253,0.5) 45%, rgba(71,85,105,0.28) 100%)',
                boxShadow: '0 1px 2px rgba(30, 41, 59, 0.22)',
              }}
            />
          </div>
        ))}
      </div>
    </div>
  );
}

interface HailImpactSpec {
  left: string;
  duration: string;
  delay: string;
}

const HAIL_IMPACTS_NARROW: readonly HailImpactSpec[] = [
  { left: '30%', duration: '3.9s', delay: '-0.8s' },
  { left: '72%', duration: '4.5s', delay: '-2.9s' },
];

const HAIL_IMPACTS_WIDE: readonly HailImpactSpec[] = [
  { left: '22%', duration: '3.8s', delay: '-0.5s' },
  { left: '54%', duration: '4.6s', delay: '-2.7s' },
  { left: '80%', duration: '4.1s', delay: '-1.4s' },
];

export function getHailPrimaryImpact(
  itemId: string,
  size: CardSize,
): { duration: string; delay: string } {
  const wide = size === '2x1' || size === '2x2' || size === '4x1';
  const variant = hashCardVariant(itemId, 3);
  const first = (wide ? HAIL_IMPACTS_WIDE : HAIL_IMPACTS_NARROW)[0];
  return {
    duration: first.duration,
    delay: `${(parseFloat(first.delay) - variant * 0.6).toFixed(2)}s`,
  };
}

// 8 radically distinct glass-fracture archetypes (concentric web, diagonal slash, wide branching, starburst, crescent, Y-split, zigzag, corner web)
const HAIL_CRACK_PATHS: readonly string[] = [
  // 0: Concentric spiderweb
  'M 29 1 L 12 10 M 29 1 L 46 11 M 29 1 L 24 28 M 29 1 L 38 26 M 20 6 Q 29 10 38 6 M 15 9 Q 26 19 42 12 M 26 16 Q 32 19 35 15',
  // 1: Deep jagged diagonal slash
  'M 29 1 L 22 7 L 26 14 L 16 22 L 19 30 L 9 35 M 22 7 L 12 6 M 26 14 L 37 18 L 46 15 M 16 22 L 6 21',
  // 2: Wide delicate hairline spread
  'M 29 1 L 17 5 L 6 3 M 29 1 L 42 5 L 54 3 M 17 5 L 14 14 L 5 18 M 42 5 L 45 13 L 52 19 M 29 1 L 29 11 L 23 19',
  // 3: Compact starburst with sharp rays
  'M 29 1 L 29 19 M 29 1 L 18 14 M 29 1 L 40 13 M 29 1 L 12 7 M 29 1 L 46 6 M 29 1 L 23 24 M 29 1 L 35 23 M 22 8 L 29 11 L 36 8',
  // 4: Curved crescent chip
  'M 29 1 C 18 4 12 12 17 20 C 23 27 38 25 43 16 C 46 9 39 3 29 1 M 17 20 L 8 27 M 43 16 L 52 22 M 29 24 L 30 34',
  // 5: Sharp forked Y-split
  'M 29 1 L 28 11 L 15 24 L 7 33 M 28 11 L 41 25 L 49 32 M 28 11 L 30 19 M 21 18 L 11 16 M 35 18 L 46 17',
  // 6: Vertical lightning zigzag
  'M 29 1 L 24 8 L 34 14 L 25 22 L 32 30 L 28 36 M 24 8 L 14 12 M 34 14 L 44 13 M 25 22 L 15 27',
  // 7: Asymmetric sweeping fracture
  'M 29 1 L 35 6 L 45 10 L 53 18 M 35 6 L 31 15 L 38 25 L 34 34 M 31 15 L 18 19 L 9 14 M 45 10 L 47 22',
];

function IceChunk({ size }: { size: number }) {
  return (
    <svg viewBox="0 0 12 12" style={{ width: size, height: size }} className="block drop-shadow-[0_1px_2px_rgba(15,23,42,0.28)]">
      <polygon
        points="6,1 10.5,3.8 9.6,9.4 5.4,11 1.4,7.8 2.2,2.8"
        fill="#FFFFFF"
        stroke="#38BDF8"
        strokeWidth="0.9"
      />
      <path d="M 2.5 3.2 L 6 6 L 10 4 M 6 6 L 5.6 10.2" stroke="#BAE6FD" strokeWidth="0.8" fill="none" />
    </svg>
  );
}

function HailOverlay({ itemId, variant, wide }: { itemId: string; variant: number; wide: boolean }) {
  const impacts = wide ? HAIL_IMPACTS_WIDE : HAIL_IMPACTS_NARROW;

  return (
    <div aria-hidden="true" className="pointer-events-none select-none absolute inset-0 z-10">
      {/* Clipped inner card icy rim & synchronized unique spiderweb impact cracks */}
      <div className="absolute inset-0 overflow-hidden rounded-[24px]">
        <div
          className="absolute inset-x-0 top-0 h-[28px] rounded-t-[24px] border-t border-x"
          style={{
            borderTopColor: 'rgba(125, 211, 252, 0.85)',
            borderLeftColor: 'rgba(148, 163, 184, 0.35)',
            borderRightColor: 'rgba(148, 163, 184, 0.35)',
            background:
              'linear-gradient(180deg, rgba(224, 242, 254, 0.34) 0%, rgba(255, 255, 255, 0) 100%)',
            maskImage: 'linear-gradient(to bottom, #000 0%, transparent 100%)',
            WebkitMaskImage: 'linear-gradient(to bottom, #000 0%, transparent 100%)',
          }}
        />

        {impacts.map((imp, i) => {
          const offsetDelay = `${(parseFloat(imp.delay) - variant * 0.6).toFixed(2)}s`;
          const seed = hashCardVariant(`${itemId}-crack-${i}`, 64);
          const crackPath = HAIL_CRACK_PATHS[seed % HAIL_CRACK_PATHS.length];
          const mirror = (seed & 8) !== 0 ? -1 : 1;
          const crackScale = (0.85 + ((seed >> 4) % 4) * 0.14).toFixed(2);
          return (
            <svg
              key={`ck-${i}`}
              viewBox="0 0 58 38"
              className="bento-theme-hail-crack absolute top-0 h-[38px] w-[58px] overflow-visible"
              style={
                {
                  left: imp.left,
                  '--dur': imp.duration,
                  '--delay': offsetDelay,
                } as CSSProperties
              }
            >
              <g transform={`translate(29 0) scale(${mirror * Number(crackScale)} ${crackScale}) translate(-29 0)`}>
                {/* Soft icy impact crater flash */}
                <circle cx="29" cy="1" r="5.5" fill="rgba(224, 242, 254, 0.62)" />
                {/* Dark refraction pass so cracks read crisply on white cards */}
                <path
                  d={crackPath}
                  fill="none"
                  stroke="rgba(51, 65, 85, 0.56)"
                  strokeWidth="1.25"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                {/* Bright icy-white fracture core so cracks read crisply on dark photos */}
                <path
                  d={crackPath}
                  fill="none"
                  stroke="rgba(255, 255, 255, 0.92)"
                  strokeWidth="0.65"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </g>
            </svg>
          );
        })}
      </div>

      {/* Unclipped large faceted ice chunks rebounding off the cracked top rim */}
      <div className="pointer-events-none absolute inset-x-0 -top-[26px] h-[30px]">
        {impacts.map((imp, i) => {
          const offsetDelay = `${(parseFloat(imp.delay) - variant * 0.6).toFixed(2)}s`;
          const vars = {
            '--dur': imp.duration,
            '--delay': offsetDelay,
          } as CSSProperties;
          return (
            <div key={`h-${i}`} className="absolute bottom-[2px]" style={{ left: imp.left }}>
              <span
                className="bento-theme-splash-ring absolute bottom-0 left-0 block h-[4px] w-[18px] rounded-full"
                style={{
                  ...vars,
                  background:
                    'radial-gradient(ellipse at center, rgba(255,255,255,0.98) 0%, rgba(125,211,252,0.8) 55%, rgba(100,116,139,0) 100%)',
                }}
              />
              <span
                className="bento-theme-hail-bounce absolute bottom-0 left-0"
                style={{ ...vars, '--sx': '-15px', '--sy': '-21px' } as CSSProperties}
              >
                <IceChunk size={6.5} />
              </span>
              <span
                className="bento-theme-hail-bounce absolute bottom-0 left-0"
                style={{ ...vars, '--sx': '2px', '--sy': '-26px' } as CSSProperties}
              >
                <IceChunk size={7.2} />
              </span>
              <span
                className="bento-theme-hail-bounce absolute bottom-0 left-0"
                style={{ ...vars, '--sx': '16px', '--sy': '-19px' } as CSSProperties}
              >
                <IceChunk size={5.8} />
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function SandstormOverlay({ variant, wide }: { variant: number; wide: boolean }) {
  const specks = wide
    ? [
        { left: '12%', top: 4, s: 2.2 },
        { left: '26%', top: 6, s: 1.8 },
        { left: '42%', top: 3, s: 2.0 },
        { left: '58%', top: 7, s: 2.3 },
        { left: '72%', top: 4, s: 1.8 },
        { left: '86%', top: 5, s: 2.1 },
      ]
    : [
        { left: '18%', top: 4, s: 2.0 },
        { left: '48%', top: 6, s: 2.2 },
        { left: '78%', top: 4, s: 1.8 },
      ];

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none select-none absolute inset-0 z-10 overflow-hidden rounded-[24px]"
    >
      {/* Seamless warm sand-haze top veil (zero hard horizontal edge) */}
      <div
        className="absolute inset-0 rounded-[24px]"
        style={{
          background:
            'linear-gradient(180deg, rgba(217, 179, 130, 0.42) 0%, rgba(232, 211, 180, 0.2) 22%, rgba(245, 239, 230, 0.05) 44%, rgba(255, 255, 255, 0) 64%)',
        }}
      />
      {/* Warm ochre curved top rim */}
      <div
        className="absolute inset-x-0 top-0 h-[28px] rounded-t-[24px] border-t border-x"
        style={{
          borderTopColor: 'rgba(180, 83, 9, 0.36)',
          borderLeftColor: 'rgba(217, 119, 6, 0.2)',
          borderRightColor: 'rgba(217, 119, 6, 0.2)',
          maskImage: 'linear-gradient(to bottom, #000 0%, transparent 100%)',
          WebkitMaskImage: 'linear-gradient(to bottom, #000 0%, transparent 100%)',
        }}
      />
      {/* Subtle drifting sand haze */}
      <div
        className="bento-theme-fog-drift absolute -inset-x-[20%] top-0 h-[56px]"
        style={{
          animationDelay: `${(-variant * 2.1).toFixed(1)}s`,
          background:
            'radial-gradient(ellipse 48% 85% at 32% 0%, rgba(217, 119, 6, 0.16) 0%, rgba(214, 194, 163, 0.1) 58%, rgba(255, 255, 255, 0) 100%)',
        }}
      />
      {/* Tiny settled sand specks along the upper rim */}
      {specks.map((sp, i) => (
        <span
          key={i}
          className="absolute block rounded-full bg-[#B45309]/45"
          style={{
            left: sp.left,
            top: `${sp.top + (variant + i) % 2}px`,
            width: `${sp.s}px`,
            height: `${sp.s}px`,
          }}
        />
      ))}
    </div>
  );
}

function WillowLeafSvg({
  size,
  rot,
  style,
}: {
  size: number;
  rot: number;
  style: React.CSSProperties;
}) {
  const gradId = useId();
  return (
    <svg
      viewBox="-2 -6 22 12"
      width={size}
      height={size * 0.54}
      className="pointer-events-none absolute overflow-visible drop-shadow-[0_1.5px_2px_rgba(84,138,88,0.24)]"
      style={{
        ...style,
        transform: `rotate(${rot}deg)`,
      }}
    >
      <defs>
        <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#D4F0B5" stopOpacity="0.96" />
          <stop offset="56%" stopColor="#82C97D" stopOpacity="0.94" />
          <stop offset="100%" stopColor="#5A9E62" stopOpacity="0.92" />
        </linearGradient>
      </defs>
      <path
        d="M 0 0 Q 8.2 -4.8 18 0 Q 8.2 4.8 0 0 Z"
        fill={`url(#${gradId})`}
        stroke="rgba(90, 158, 98, 0.28)"
        strokeWidth="0.55"
      />
      <path
        d="M 2 0 L 15.5 0"
        stroke="rgba(244, 255, 236, 0.65)"
        strokeWidth="0.6"
        strokeLinecap="round"
      />
    </svg>
  );
}

function SpringOverlay({ variant }: { variant: number }) {
  const layouts: Array<
    Array<{ size: number; rot: number; style: React.CSSProperties }>
  > = [
    [
      { size: 17, rot: 22, style: { top: '-1px', left: '14px' } },
      { size: 13, rot: -16, style: { top: '4px', right: '18px' } },
      { size: 11, rot: 54, style: { top: '9px', left: '6px' } },
    ],
    [
      { size: 16, rot: 148, style: { top: '-1px', right: '14px' } },
      { size: 13, rot: 28, style: { top: '3px', left: '22px' } },
    ],
    [
      { size: 18, rot: 18, style: { top: '-2px', left: '12px' } },
      { size: 12, rot: 46, style: { top: '5px', left: '34px' } },
      { size: 13, rot: 136, style: { top: '6px', right: '12px' } },
    ],
  ];
  const leaves = layouts[variant % layouts.length];

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none select-none absolute inset-0 z-10 overflow-hidden rounded-[24px]"
    >
      {/* Soft tender-green top glass highlight */}
      <div
        className="absolute inset-x-0 top-0 h-[24px] rounded-t-[24px] border-t"
        style={{
          borderTopColor: 'rgba(104, 174, 112, 0.44)',
          boxShadow: 'inset 0 1px 0 rgba(255, 255, 255, 0.88)',
          maskImage: 'linear-gradient(to bottom, #000 0%, transparent 100%)',
          WebkitMaskImage: 'linear-gradient(to bottom, #000 0%, transparent 100%)',
        }}
      />
      {leaves.map((l, idx) => (
        <WillowLeafSvg key={idx} size={l.size} rot={l.rot} style={l.style} />
      ))}
    </div>
  );
}

function MiniWatermelonSvg({ style }: { style: React.CSSProperties }) {
  return (
    <svg
      viewBox="-10 -6 20 16"
      width={17}
      height={14}
      className="pointer-events-none absolute drop-shadow-[0_1px_1.5px_rgba(138,108,72,0.24)]"
      style={style}
    >
      <path d="M -8 -1 A 8 8 0 0 0 8 -1 Z" fill="#48A868" />
      <path d="M -6.7 -1 A 6.7 6.7 0 0 0 6.7 -1 Z" fill="#ECF7E4" />
      <path d="M -5.8 -1 A 5.8 5.8 0 0 0 5.8 -1 Z" fill="#F06464" />
      <circle cx="-2.4" cy="1.8" r="0.65" fill="#262626" />
      <circle cx="0" cy="2.6" r="0.65" fill="#262626" />
      <circle cx="2.4" cy="1.8" r="0.65" fill="#262626" />
    </svg>
  );
}

function MiniUmbrellaSvg({
  style,
  color = '#E67663',
}: {
  style: React.CSSProperties;
  color?: string;
}) {
  return (
    <svg
      viewBox="-10 -10 20 20"
      width={17}
      height={17}
      className="pointer-events-none absolute drop-shadow-[0_1.5px_2px_rgba(138,108,72,0.25)]"
      style={style}
    >
      <circle cx="0" cy="0" r="8" fill="#FFFDF7" stroke="rgba(148,120,88,0.25)" strokeWidth="0.6" />
      <path d="M 0 0 L 8 0 A 8 8 0 0 1 0 8 Z" fill={color} />
      <path d="M 0 0 L -8 0 A 8 8 0 0 1 0 -8 Z" fill={color} />
      <circle cx="0" cy="0" r="1.4" fill="#9D6E49" />
    </svg>
  );
}

function MiniCoconutSvg({ style }: { style: React.CSSProperties }) {
  return (
    <svg
      viewBox="-10 -12 20 22"
      width={16}
      height={17}
      className="pointer-events-none absolute drop-shadow-[0_1px_1.5px_rgba(138,108,72,0.24)]"
      style={style}
    >
      <g transform="rotate(18)">
        <rect x="0.2" y="-10" width="2.2" height="7" rx="0.6" fill="#FFFDF7" />
        <rect x="0.2" y="-8.5" width="2.2" height="1.4" fill="#E67663" />
        <rect x="0.2" y="-5.6" width="2.2" height="1.4" fill="#E67663" />
      </g>
      <circle cx="0" cy="1.5" r="6.6" fill="#6EB16F" stroke="rgba(76,139,82,0.35)" strokeWidth="0.6" />
      <ellipse cx="-2.1" cy="-0.7" rx="1.6" ry="0.8" fill="rgba(255,255,255,0.28)" transform="rotate(-30 -2.1 -0.7)" />
    </svg>
  );
}

function SummerOverlay({ variant }: { variant: number }) {
  const mode = variant % 3;
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none select-none absolute inset-0 z-10 overflow-hidden rounded-[24px]"
    >
      {/* Soft turquoise-sunlight top glass highlight */}
      <div
        className="absolute inset-x-0 top-0 h-[24px] rounded-t-[24px] border-t"
        style={{
          borderTopColor: 'rgba(56, 178, 172, 0.42)',
          boxShadow: 'inset 0 1px 0 rgba(255, 255, 255, 0.88)',
          maskImage: 'linear-gradient(to bottom, #000 0%, transparent 100%)',
          WebkitMaskImage: 'linear-gradient(to bottom, #000 0%, transparent 100%)',
        }}
      />
      {mode === 0 && (
        <MiniWatermelonSvg style={{ top: '2px', right: '14px', transform: 'rotate(16deg)' }} />
      )}
      {mode === 1 && (
        <MiniUmbrellaSvg
          color="#E67663"
          style={{ top: '1px', left: '12px', transform: 'rotate(-14deg)' }}
        />
      )}
      {mode === 2 && (
        <MiniCoconutSvg style={{ top: '1px', right: '14px', transform: 'rotate(-10deg)' }} />
      )}
    </div>
  );
}

function MiniOsmanthusSvg({
  size = 10,
  rot = 0,
  style,
}: {
  size?: number;
  rot?: number;
  style: React.CSSProperties;
}) {
  return (
    <svg
      viewBox="-6 -6 12 12"
      width={size}
      height={size}
      className="pointer-events-none absolute drop-shadow-[0_1px_1.5px_rgba(180,120,32,0.28)]"
      style={{ ...style, transform: `rotate(${rot}deg)` }}
    >
      <ellipse cx="0" cy="-2.6" rx="1.6" ry="2.4" fill="#F5C451" />
      <ellipse cx="0" cy="2.6" rx="1.6" ry="2.4" fill="#F5C451" />
      <ellipse cx="-2.6" cy="0" rx="2.4" ry="1.6" fill="#F9D978" />
      <ellipse cx="2.6" cy="0" rx="2.4" ry="1.6" fill="#F9D978" />
      <circle cx="0" cy="0" r="1.2" fill="#FFF8DB" />
    </svg>
  );
}

function MiniMooncakeSvg({ style }: { style: React.CSSProperties }) {
  return (
    <svg
      viewBox="-10 -10 20 20"
      width={17}
      height={17}
      className="pointer-events-none absolute drop-shadow-[0_1.5px_2px_rgba(138,86,32,0.26)]"
      style={style}
    >
      <circle cx="0" cy="0" r="7.6" fill="#D99443" stroke="#B87228" strokeWidth="0.6" />
      <circle cx="0" cy="0" r="5.1" fill="#EBB56A" stroke="rgba(138,76,22,0.42)" strokeWidth="0.6" />
      <path
        d="M -2.8 0 H 2.8 M 0 -2.8 V 2.8"
        stroke="rgba(156,88,28,0.48)"
        strokeWidth="0.65"
        strokeLinecap="round"
      />
    </svg>
  );
}

function MiniFullMoonSvg({ style }: { style: React.CSSProperties }) {
  return (
    <svg
      viewBox="-10 -10 22 20"
      width={18}
      height={17}
      className="pointer-events-none absolute drop-shadow-[0_1px_2.5px_rgba(202,138,52,0.28)]"
      style={style}
    >
      <circle cx="0" cy="-0.8" r="6.4" fill="#FCE59B" stroke="rgba(255,253,240,0.85)" strokeWidth="0.6" />
      <ellipse cx="3.8" cy="3.8" rx="6.2" ry="2.2" fill="rgba(255,252,244,0.82)" />
      <ellipse cx="1.8" cy="2.6" rx="3.4" ry="1.8" fill="rgba(255,252,244,0.78)" />
    </svg>
  );
}

function MiniLanternSvg({ style }: { style: React.CSSProperties }) {
  return (
    <svg
      viewBox="-9 -10 18 22"
      width={15}
      height={18}
      className="pointer-events-none absolute drop-shadow-[0_1.5px_2.5px_rgba(218,128,48,0.3)]"
      style={style}
    >
      <line x1="0" y1="-9" x2="0" y2="-5.5" stroke="#9E622B" strokeWidth="0.8" />
      <rect x="-2.4" y="-6.2" width="4.8" height="1.6" rx="0.4" fill="#9E622B" />
      <ellipse cx="0" cy="0" rx="6" ry="5.4" fill="#F4B86A" stroke="#D97848" strokeWidth="0.55" />
      <ellipse cx="0" cy="0" rx="2.6" ry="5.4" fill="none" stroke="rgba(168,86,40,0.3)" strokeWidth="0.5" />
      <rect x="-2" y="4.9" width="4" height="1.5" rx="0.4" fill="#9E622B" />
      <line x1="0" y1="6.4" x2="0" y2="10.2" stroke="#C97B2E" strokeWidth="1" strokeLinecap="round" />
    </svg>
  );
}

function AutumnOverlay({ variant }: { variant: number }) {
  const mode = variant % 3;
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none select-none absolute inset-0 z-10 overflow-hidden rounded-[24px]"
    >
      {/* Soft warm-amber top glass highlight */}
      <div
        className="absolute inset-x-0 top-0 h-[24px] rounded-t-[24px] border-t"
        style={{
          borderTopColor: 'rgba(202, 138, 52, 0.46)',
          boxShadow: 'inset 0 1px 0 rgba(255, 250, 238, 0.88)',
          maskImage: 'linear-gradient(to bottom, #000 0%, transparent 100%)',
          WebkitMaskImage: 'linear-gradient(to bottom, #000 0%, transparent 100%)',
        }}
      />
      {mode === 0 && (
        <MiniMooncakeSvg style={{ top: '2px', right: '14px', transform: 'rotate(12deg)' }} />
      )}
      {mode === 1 && (
        <MiniFullMoonSvg style={{ top: '1px', left: '13px' }} />
      )}
      {mode === 2 && (
        <>
          <MiniLanternSvg style={{ top: '0px', right: '14px' }} />
          <MiniOsmanthusSvg size={8} rot={22} style={{ top: '7px', right: '32px' }} />
        </>
      )}
    </div>
  );
}

function WinterFrostCorner({ flip = false }: { flip?: boolean }) {
  const gradId = useId();
  return (
    <svg
      viewBox="0 0 54 44"
      className={`pointer-events-none absolute top-0 h-[44px] w-[54px] ${
        flip ? 'right-0 -scale-x-100' : 'left-0'
      }`}
    >
      <defs>
        <radialGradient id={gradId} cx="0%" cy="0%" r="100%">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.82" />
          <stop offset="46%" stopColor="#DCE8F5" stopOpacity="0.38" />
          <stop offset="100%" stopColor="#DCE8F5" stopOpacity="0" />
        </radialGradient>
      </defs>
      {/* Translucent frosted windowpane corner wash */}
      <path d="M 0 0 H 54 V 44 H 0 Z" fill={`url(#${gradId})`} />
      {/* Whisper-fine etched crystalline fern lines */}
      <g stroke="rgba(255, 255, 255, 0.85)" strokeWidth="0.7" strokeLinecap="round" fill="none">
        <path d="M 2 22 C 6 12 12 6 24 2.5" />
        <path d="M 8 15 L 15 16 M 11 11 L 17 13.5 M 16 7 L 21 10.5" />
        <path d="M 14 26 L 20 20 M 22 14 L 30 9 M 30 6 L 38 4" />
      </g>
      <g stroke="rgba(96, 130, 168, 0.3)" strokeWidth="0.55" strokeLinecap="round" fill="none">
        <path d="M 3 23 C 7 13 13 7 25 3.5" />
        <path d="M 9 16 L 16 17 M 12 12 L 18 14.5 M 17 8 L 22 11.5" />
      </g>
    </svg>
  );
}

function WinterOverlay() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none select-none absolute inset-0 z-10 overflow-hidden rounded-[24px]"
    >
      {/* Crisp chilled specular glass rim */}
      <div
        className="absolute inset-x-0 top-0 h-[32px] rounded-t-[24px] border-t border-x"
        style={{
          borderTopColor: 'rgba(148, 179, 212, 0.65)',
          borderLeftColor: 'rgba(148, 179, 212, 0.36)',
          borderRightColor: 'rgba(148, 179, 212, 0.36)',
          boxShadow: 'inset 0 1px 0 rgba(255, 255, 255, 0.85)',
          maskImage: 'linear-gradient(to bottom, #000 0%, transparent 100%)',
          WebkitMaskImage: 'linear-gradient(to bottom, #000 0%, transparent 100%)',
        }}
      />
      <WinterFrostCorner />
      <WinterFrostCorner flip />
    </div>
  );
}

export const CardThemeOverlay = memo(function CardThemeOverlay({
  theme,
  itemId,
  size,
}: CardThemeOverlayProps) {
  if (theme === 'default') return null;

  const variant = hashCardVariant(itemId, 3);
  const wide = size === '2x1' || size === '2x2' || size === '4x1';

  switch (theme) {
    case 'sunny':
      return <SunnyOverlay variant={variant} />;
    case 'cloudy':
      return <CloudyOverlay variant={variant} />;
    case 'fog':
      return <FogOverlay variant={variant} />;
    case 'snow':
      return <SnowOverlay variant={variant} />;
    case 'sleet':
      return <SleetOverlay variant={variant} wide={wide} />;
    case 'hail':
      return <HailOverlay itemId={itemId} variant={variant} wide={wide} />;
    case 'rain':
      return <RainOverlay variant={variant} wide={wide} />;
    case 'thunderstorm':
      return <RainOverlay variant={variant} wide={wide} storm />;
    case 'windy':
      return <WindyOverlay variant={variant} wide={wide} />;
    case 'sandstorm':
      return <SandstormOverlay variant={variant} wide={wide} />;
    case 'spring':
      return <SpringOverlay variant={variant} />;
    case 'summer':
      return <SummerOverlay variant={variant} />;
    case 'autumn':
      return <AutumnOverlay variant={variant} />;
    case 'winter':
      return <WinterOverlay />;
    default:
      return null;
  }
});
