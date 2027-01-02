import { useId } from 'react';
import type { PageTheme } from '../../sdk';

const TILE_CLASS =
  'block h-8 w-8 shrink-0 overflow-hidden rounded-[9px] shadow-[0_1px_3px_rgba(0,0,0,0.08)] ring-1 ring-black/8';

const STATUS_CLASS =
  'block h-5 w-5 shrink-0 overflow-hidden rounded-[6px] shadow-[0_1px_2px_rgba(0,0,0,0.08)] ring-1 ring-black/8';

function MiniSnowflake({
  cx,
  cy,
  r = 4.2,
  color = '#2563EB',
  strokeWidth = 1.4,
}: {
  cx: number;
  cy: number;
  r?: number;
  color?: string;
  strokeWidth?: number;
}) {
  const dx = r * 0.866;
  const dy = r * 0.5;
  return (
    <g
      transform={`translate(${cx} ${cy})`}
      stroke={color}
      strokeWidth={strokeWidth}
      strokeLinecap="round"
    >
      <line x1="0" y1={-r} x2="0" y2={r} />
      <line x1={-dx} y1={-dy} x2={dx} y2={dy} />
      <line x1={-dx} y1={dy} x2={dx} y2={-dy} />
    </g>
  );
}

function MiniUmbrella({
  cx,
  cy,
  r = 6,
  color = '#E67663',
}: {
  cx: number;
  cy: number;
  r?: number;
  color?: string;
}) {
  return (
    <g transform={`translate(${cx} ${cy})`}>
      <circle cx="0" cy="0" r={r} fill="#FFFDF7" stroke="rgba(148,120,88,0.28)" strokeWidth="0.6" />
      <path d={`M 0 0 L ${r} 0 A ${r} ${r} 0 0 1 0 ${r} Z`} fill={color} />
      <path d={`M 0 0 L ${-r} 0 A ${r} ${r} 0 0 1 0 ${-r} Z`} fill={color} />
      <circle cx="0" cy="0" r={Math.max(0.9, r * 0.2)} fill="#9D6E49" />
    </g>
  );
}

function MiniOsmanthus({ cx, cy, r = 2.6 }: { cx: number; cy: number; r?: number }) {
  return (
    <g transform={`translate(${cx} ${cy})`}>
      <ellipse cx="0" cy={-r * 0.56} rx={r * 0.42} ry={r * 0.54} fill="#F9D56E" />
      <ellipse cx="0" cy={r * 0.56} rx={r * 0.42} ry={r * 0.54} fill="#F4BE46" />
      <ellipse cx={-r * 0.56} cy="0" rx={r * 0.54} ry={r * 0.42} fill="#FCE59B" />
      <ellipse cx={r * 0.56} cy="0" rx={r * 0.54} ry={r * 0.42} fill="#F9D56E" />
      <circle cx="0" cy="0" r={Math.max(0.45, r * 0.22)} fill="#FFF9E0" />
    </g>
  );
}

function renderThemeSvg(theme: PageTheme, className: string, gradId: string) {
  const fillGrad = `url(#${gradId})`;

  switch (theme) {
    case 'default':
      return (
        <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
          <rect width="32" height="32" fill="#FFFFFF" />
          <rect x="6" y="6" width="9" height="9" rx="2.6" fill="#18181B" />
          <rect x="17" y="6" width="9" height="14" rx="2.6" fill="#E4E4E7" />
          <rect x="6" y="17" width="9" height="9" rx="2.6" fill="#D4D4D8" />
          <rect x="17" y="22" width="9" height="4" rx="2" fill="#F4F4F5" />
        </svg>
      );

    case 'weather':
      return (
        <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
          <defs>
            <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#60A5FA" />
              <stop offset="58%" stopColor="#BAE6FD" />
              <stop offset="100%" stopColor="#E0F2FE" />
            </linearGradient>
          </defs>
          <rect width="32" height="32" fill={fillGrad} />
          <circle cx="20.5" cy="12" r="5.8" fill="#FBBF24" />
          <circle cx="20.5" cy="12" r="4.1" fill="#F59E0B" opacity="0.55" />
          <path
            d="M8.5 23.5h13.8a4.2 4.2 0 0 0 .4-8.38 5.8 5.8 0 0 0-11.2-1.45A4.6 4.6 0 0 0 8.5 23.5Z"
            fill="#FFFFFF"
          />
          <path
            d="M9.6 22.1h12.2a2.8 2.8 0 0 1 0 1.4H8.5c-2.2 0-3.7-1.3-4.1-2.6a4.4 4.4 0 0 0 5.2 1.2Z"
            fill="#DBEAFE"
            opacity="0.7"
          />
        </svg>
      );

    case 'season':
      return (
        <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
          {/* Top-left: Spring tender willow */}
          <rect x="0" y="0" width="16" height="16" fill="#ECFDF3" />
          <path
            d="M4.5 11.8c1.2-3.4 4.2-6 7.4-6.4-.8 3.6-3.4 6.2-7.4 6.4Z"
            fill="#5EA368"
          />
          <path d="M5.4 11l5.2-4.4" stroke="#E6F8E8" strokeWidth="0.9" strokeLinecap="round" />

          {/* Top-right: Summer coastal beach umbrella */}
          <rect x="16" y="0" width="16" height="16" fill="#FEF3C7" />
          <rect x="16" y="0" width="16" height="6.5" fill="#BAE6FD" />
          <MiniUmbrella cx={24} cy={8.6} r={4.6} />

          {/* Bottom-left: Autumn midnight full moon */}
          <rect x="0" y="16" width="16" height="16" fill="#1E293B" />
          <circle cx="8" cy="24" r="4.2" fill="#FFFBF0" />
          <circle cx="3.8" cy="19.6" r="0.8" fill="#F9D56E" />
          <circle cx="12.6" cy="20.4" r="0.65" fill="#E2E8F0" />

          {/* Bottom-right: Winter frost snowflake */}
          <rect x="16" y="16" width="16" height="16" fill="#DBEAFE" />
          <MiniSnowflake cx={24} cy={24} r={4.2} color="#2563EB" strokeWidth={1.5} />

          <line x1="16" y1="0" x2="16" y2="32" stroke="#FFFFFF" strokeWidth="1" />
          <line x1="0" y1="16" x2="32" y2="16" stroke="#FFFFFF" strokeWidth="1" />
        </svg>
      );

    case 'sunny':
      return (
        <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
          <defs>
            <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#7DD3FC" />
              <stop offset="62%" stopColor="#FEF3C7" />
              <stop offset="100%" stopColor="#FDE68A" />
            </linearGradient>
          </defs>
          <rect width="32" height="32" fill={fillGrad} />
          <g stroke="#F59E0B" strokeWidth="2.2" strokeLinecap="round">
            <line x1="16" y1="4.5" x2="16" y2="7.2" />
            <line x1="16" y1="24.8" x2="16" y2="27.5" />
            <line x1="4.5" y1="16" x2="7.2" y2="16" />
            <line x1="24.8" y1="16" x2="27.5" y2="16" />
            <line x1="7.9" y1="7.9" x2="9.8" y2="9.8" />
            <line x1="22.2" y1="22.2" x2="24.1" y2="24.1" />
            <line x1="24.1" y1="7.9" x2="22.2" y2="9.8" />
            <line x1="9.8" y1="22.2" x2="7.9" y2="24.1" />
          </g>
          <circle cx="16" cy="16" r="6.4" fill="#FBBF24" />
          <circle cx="16" cy="16" r="4.2" fill="#F59E0B" opacity="0.45" />
        </svg>
      );

    case 'cloudy':
      return (
        <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
          <defs>
            <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#94A3B8" />
              <stop offset="100%" stopColor="#E2E8F0" />
            </linearGradient>
          </defs>
          <rect width="32" height="32" fill={fillGrad} />
          <path
            d="M12.5 16.5h11a3.2 3.2 0 0 0 .3-6.38 4.4 4.4 0 0 0-8.5-1.1A3.4 3.4 0 0 0 12.5 16.5Z"
            fill="#F1F5F9"
            opacity="0.9"
          />
          <path
            d="M8 24.5h13.5a4 4 0 0 0 .4-7.98 5.4 5.4 0 0 0-10.4-1.35A4.2 4.2 0 0 0 8 24.5Z"
            fill="#FFFFFF"
          />
        </svg>
      );

    case 'fog':
      return (
        <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
          <defs>
            <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#CBD5E1" />
              <stop offset="100%" stopColor="#F1F5F9" />
            </linearGradient>
          </defs>
          <rect width="32" height="32" fill={fillGrad} />
          <path
            d="M9 17.5h13a3.6 3.6 0 0 0 .35-7.18 4.9 4.9 0 0 0-9.45-1.2A3.8 3.8 0 0 0 9 17.5Z"
            fill="#FFFFFF"
          />
          <rect x="6" y="20.5" width="20" height="2.6" rx="1.3" fill="#94A3B8" opacity="0.7" />
          <rect x="9" y="25" width="14" height="2.6" rx="1.3" fill="#64748B" opacity="0.55" />
        </svg>
      );

    case 'rain':
      return (
        <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
          <defs>
            <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#64748B" />
              <stop offset="100%" stopColor="#CBD5E1" />
            </linearGradient>
          </defs>
          <rect width="32" height="32" fill={fillGrad} />
          <path
            d="M8.5 19h14a3.9 3.9 0 0 0 .35-7.78 5.2 5.2 0 0 0-10-1.3A4.1 4.1 0 0 0 8.5 19Z"
            fill="#FFFFFF"
          />
          <g stroke="#2563EB" strokeWidth="2.4" strokeLinecap="round">
            <line x1="11.2" y1="22.5" x2="9.6" y2="26.8" />
            <line x1="16.8" y1="22.5" x2="15.2" y2="26.8" />
            <line x1="22.4" y1="22.5" x2="20.8" y2="26.8" />
          </g>
        </svg>
      );

    case 'thunderstorm':
      return (
        <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
          <defs>
            <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#334155" />
              <stop offset="100%" stopColor="#4338CA" />
            </linearGradient>
          </defs>
          <rect width="32" height="32" fill={fillGrad} />
          <path
            d="M8.5 18h14a3.8 3.8 0 0 0 .35-7.58 5.1 5.1 0 0 0-9.85-1.25A4 4 0 0 0 8.5 18Z"
            fill="#E2E8F0"
          />
          <path
            d="M17.8 16.5h-4.6l-2.2 6h3.5l-1.3 5.5 6.8-7.4h-3.6l1.4-4.1Z"
            fill="#FACC15"
            strokeLinejoin="round"
          />
        </svg>
      );

    case 'sleet':
      return (
        <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
          <defs>
            <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#38BDF8" />
              <stop offset="100%" stopColor="#E0F2FE" />
            </linearGradient>
          </defs>
          <rect width="32" height="32" fill={fillGrad} />
          <path
            d="M8.5 18.5h14a3.8 3.8 0 0 0 .35-7.58 5.1 5.1 0 0 0-9.85-1.25A4 4 0 0 0 8.5 18.5Z"
            fill="#FFFFFF"
          />
          <line x1="11.5" y1="22" x2="9.8" y2="26.5" stroke="#0284C7" strokeWidth="2.4" strokeLinecap="round" />
          <circle cx="17" cy="24.5" r="2.2" fill="#FFFFFF" />
          <line x1="22.8" y1="22" x2="21.1" y2="26.5" stroke="#0284C7" strokeWidth="2.4" strokeLinecap="round" />
        </svg>
      );

    case 'hail':
      return (
        <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
          <defs>
            <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#475569" />
              <stop offset="100%" stopColor="#BAE6FD" />
            </linearGradient>
          </defs>
          <rect width="32" height="32" fill={fillGrad} />
          <path
            d="M8.5 18.5h14a3.8 3.8 0 0 0 .35-7.58 5.1 5.1 0 0 0-9.85-1.25A4 4 0 0 0 8.5 18.5Z"
            fill="#FFFFFF"
          />
          <circle cx="10.5" cy="23.5" r="2.1" fill="#FFFFFF" stroke="#0284C7" strokeWidth="0.9" />
          <circle cx="16.2" cy="26" r="2.3" fill="#E0F2FE" stroke="#0284C7" strokeWidth="0.9" />
          <circle cx="21.8" cy="23.2" r="2.1" fill="#FFFFFF" stroke="#0284C7" strokeWidth="0.9" />
        </svg>
      );

    case 'snow':
      return (
        <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
          <defs>
            <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#93C5FD" />
              <stop offset="100%" stopColor="#EFF6FF" />
            </linearGradient>
          </defs>
          <rect width="32" height="32" fill={fillGrad} />
          <MiniSnowflake cx={16} cy={15.5} r={6.8} color="#2563EB" strokeWidth={2.2} />
          <circle cx="8" cy="9" r="1.8" fill="#FFFFFF" />
          <circle cx="24.5" cy="24" r="2" fill="#FFFFFF" />
          <circle cx="9" cy="25" r="1.5" fill="#FFFFFF" opacity="0.9" />
        </svg>
      );

    case 'windy':
      return (
        <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
          <defs>
            <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#5EEAD4" />
              <stop offset="100%" stopColor="#CCFBF1" />
            </linearGradient>
          </defs>
          <rect width="32" height="32" fill={fillGrad} />
          <g fill="none" stroke="#0F766E" strokeWidth="2.5" strokeLinecap="round">
            <path d="M5.5 13h14a3 3 0 1 0-3-3" />
            <path d="M7.5 18.5h17a2.8 2.8 0 1 1-2.8 2.8" />
            <path d="M5.5 23.5h8.5" />
          </g>
        </svg>
      );

    case 'sandstorm':
      return (
        <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
          <defs>
            <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#FCD34D" />
              <stop offset="100%" stopColor="#D6B17C" />
            </linearGradient>
          </defs>
          <rect width="32" height="32" fill={fillGrad} />
          <g fill="none" stroke="#92400E" strokeWidth="2.4" strokeLinecap="round">
            <path d="M5 12.5c4.5-2.5 8.5 2.5 13 0s5.5-1.5 9 0" />
            <path d="M5 19c4.5-2.5 8.5 2.5 13 0s5.5-1.5 9 0" opacity="0.85" />
          </g>
          <circle cx="9" cy="24.8" r="1.7" fill="#78350F" opacity="0.7" />
          <circle cx="16" cy="25.5" r="2" fill="#92400E" opacity="0.75" />
          <circle cx="23" cy="24.5" r="1.6" fill="#78350F" opacity="0.65" />
        </svg>
      );

    case 'spring':
      return (
        <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
          <defs>
            <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#ECFDF3" />
              <stop offset="100%" stopColor="#D1FAE5" />
            </linearGradient>
          </defs>
          <rect width="32" height="32" fill={fillGrad} />
          {/* Drooping willow branch */}
          <path
            d="M21 2.5 C 16.5 9 13.5 16.5 11.5 27.5"
            fill="none"
            stroke="#5EA368"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
          {/* Tender willow leaves */}
          <path d="M18.6 7.4 Q 12 6.8 9.2 11 Q 15 11.4 18.6 7.4 Z" fill="#85C77E" />
          <path d="M17.2 11.2 Q 23 11 25.2 15.6 Q 19.6 15.4 17.2 11.2 Z" fill="#5EA368" />
          <path d="M14.8 15.8 Q 9.2 16 7.2 20.6 Q 12.6 20.2 14.8 15.8 Z" fill="#85C77E" />
          <path d="M13.6 20 Q 19 20.2 21 24.4 Q 15.8 24 13.6 20 Z" fill="#6EB46E" />
        </svg>
      );

    case 'summer':
      return (
        <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
          <defs>
            <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#BAE6FD" />
              <stop offset="52%" stopColor="#E0F2FE" />
              <stop offset="100%" stopColor="#FEF3C7" />
            </linearGradient>
          </defs>
          <rect width="32" height="32" fill={fillGrad} />
          <MiniUmbrella cx={16} cy={16.5} r={8.6} />
        </svg>
      );

    case 'autumn':
      return (
        <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
          <defs>
            <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#0F172A" />
              <stop offset="100%" stopColor="#1E293B" />
            </linearGradient>
          </defs>
          <rect width="32" height="32" fill={fillGrad} />
          {/* Soft moonlight halo */}
          <circle cx="17.5" cy="14" r="10.5" fill="rgba(255, 250, 232, 0.14)" />
          {/* Spotless pearl-ivory full moon */}
          <circle cx="17.5" cy="14" r="6.8" fill="#FFFBF0" />
          {/* Delicate twinkling stars */}
          <circle cx="7.5" cy="9" r="1" fill="#E2E8F0" opacity="0.85" />
          <circle cx="10.5" cy="6" r="0.65" fill="#FFFFFF" opacity="0.7" />
          <circle cx="26.5" cy="9.5" r="0.75" fill="#FFF8E2" opacity="0.8" />
          {/* Golden osmanthus florets */}
          <MiniOsmanthus cx={9.5} cy={23.5} r={3.1} />
          <MiniOsmanthus cx={15.2} cy={25.8} r={2.3} />
        </svg>
      );

    case 'winter':
      return (
        <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
          <defs>
            <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#DBEAFE" />
              <stop offset="100%" stopColor="#BFDBFE" />
            </linearGradient>
          </defs>
          <rect width="32" height="32" fill={fillGrad} />
          <MiniSnowflake cx={16} cy={16} r={7.6} color="#2563EB" strokeWidth={2.4} />
          <circle cx="16" cy="16" r="2.2" fill="#FFFFFF" />
        </svg>
      );
  }
}

export function ThemeTileIcon({ theme }: { theme: PageTheme }) {
  const gradId = useId();
  return renderThemeSvg(theme, TILE_CLASS, gradId);
}

export function ThemeStatusIcon({ theme }: { theme: PageTheme }) {
  const gradId = useId();
  return renderThemeSvg(theme, STATUS_CLASS, gradId);
}
