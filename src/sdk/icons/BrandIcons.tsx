import type { ReactNode } from 'react';

export type BrandIconName =
  | 'github'
  | 'x'
  | 'youtube'
  | 'substack'
  | 'snap'
  | 'note'
  | 'globe';

export const BRAND_ICON_NAMES: readonly BrandIconName[] = [
  'github',
  'x',
  'youtube',
  'substack',
  'snap',
  'note',
  'globe',
];

interface IconSpec {
  bg: string;
  content: ReactNode;
}

const BRAND_SPECS: Record<BrandIconName, IconSpec> = {
  github: {
    bg: '#111111',
    content: (
      <path
        fill="#FFFFFF"
        fillRule="evenodd"
        clipRule="evenodd"
        d="M12 2.2C6.58 2.2 2.2 6.58 2.2 12c0 4.33 2.81 8 6.71 9.3.49.09.67-.21.67-.47 0-.23-.01-.85-.01-1.67-2.73.59-3.3-1.32-3.3-1.32-.45-1.13-1.09-1.43-1.09-1.43-.89-.61.07-.6.07-.6.98.07 1.5 1.01 1.5 1.01.87 1.5 2.29 1.06 2.85.81.09-.63.34-1.06.62-1.31-2.18-.25-4.47-1.09-4.47-4.85 0-1.07.38-1.95 1.01-2.63-.1-.25-.44-1.25.1-2.6 0 0 .82-.26 2.69 1.01a9.4 9.4 0 0 1 4.9 0c1.87-1.27 2.69-1.01 2.69-1.01.54 1.35.2 2.35.1 2.6.63.68 1.01 1.56 1.01 2.63 0 3.77-2.3 4.6-4.48 4.84.35.3.66.9.66 1.81 0 1.31-.01 2.37-.01 2.69 0 .26.18.57.68.47A9.8 9.8 0 0 0 21.8 12c0-5.42-4.38-9.8-9.8-9.8Z"
      />
    ),
  },
  x: {
    bg: '#111111',
    content: (
      <path
        fill="#FFFFFF"
        d="M16.95 4.8h2.36l-5.15 5.89 6.06 8.01h-4.74l-3.71-4.86-4.25 4.86H5.16l5.51-6.3L4.85 4.8h4.86l3.36 4.44 3.88-4.44Zm-.83 12.49h1.31L8.99 6.13H7.59l8.53 11.16Z"
      />
    ),
  },
  youtube: {
    bg: '#FF0000',
    content: (
      <path
        fill="#FFFFFF"
        d="M19.4 8.05a2.1 2.1 0 0 0-1.48-1.49C16.62 6.2 12 6.2 12 6.2s-4.62 0-5.92.36A2.1 2.1 0 0 0 4.6 8.05C4.25 9.36 4.25 12 4.25 12s0 2.64.35 3.95a2.1 2.1 0 0 0 1.48 1.49c1.3.36 5.92.36 5.92.36s4.62 0 5.92-.36a2.1 2.1 0 0 0 1.48-1.49c.35-1.31.35-3.95.35-3.95s0-2.64-.35-3.95ZM10.45 14.5v-5l4.2 2.5-4.2 2.5Z"
      />
    ),
  },
  substack: {
    bg: '#FF6719',
    content: (
      <g fill="#FFFFFF">
        <rect x="6" y="5.5" width="12" height="1.9" rx="0.4" />
        <rect x="6" y="8.8" width="12" height="1.9" rx="0.4" />
        <path d="M6 12.2h12v6.6l-6-3.35-6 3.35v-6.6Z" />
      </g>
    ),
  },
  snap: {
    bg: '#4F46E5',
    content: (
      <g fill="none" stroke="#FFFFFF" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
        <rect x="6" y="6.8" width="12" height="10.4" rx="2.4" />
        <path d="m9.2 13.2 2-2.2 1.8 1.9 2.2-2.5" />
      </g>
    ),
  },
  note: {
    bg: '#55ACEE',
    content: (
      <path
        fill="#FFFFFF"
        d="M9.6 17.5C6.6 17.5 4.6 15.3 4.6 11.8c0-5 3.6-9.2 8.8-11.3l1.2 2C11.5 4.2 10 6.5 9.7 8.8c.5-.2 1.1-.4 1.8-.4 2.4 0 4.2 1.9 4.2 4.4 0 2.7-2.4 4.7-6.1 4.7Z"
      />
    ),
  },
  globe: {
    bg: '#F4F4F5',
    content: (
      <g fill="none" stroke="#18181B" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="12" cy="12" r="6.8" />
        <ellipse cx="12" cy="12" rx="3.1" ry="6.8" />
        <path d="M5.4 12h13.2" />
      </g>
    ),
  },
};

export function BrandIconSvg({
  name,
  size = 40,
}: {
  name: BrandIconName;
  size?: number;
}) {
  const spec = BRAND_SPECS[name] ?? BRAND_SPECS.globe;
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className="block shrink-0"
    >
      <rect width="24" height="24" rx="6" fill={spec.bg} />
      {spec.content}
    </svg>
  );
}
