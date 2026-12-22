import type { WidgetManifest } from '../../sdk';

function MapIcon({ size = 24 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      shapeRendering="geometricPrecision"
      aria-hidden="true"
    >
      <rect width="32" height="32" rx="8" fill="#7CC4FA" />
      <path d="M0 11L13 8L20 17L17 32H0V11Z" fill="#F5F4EF" />
      <path d="M21 0H32V14L25 11L21 0Z" fill="#95DF77" />
      <path d="M0 21L10 19L12 27L6 32H0V21Z" fill="#95DF77" />
      <path d="M13 8L25 11" stroke="#FFFFFF" strokeWidth="2.4" strokeLinecap="round" />
      <path d="M0 18L19 16" stroke="#FFFFFF" strokeWidth="2.4" strokeLinecap="round" />
      <path d="M11 8L9 32" stroke="#FFFFFF" strokeWidth="2.2" />
      <circle cx="15" cy="17" r="4.5" fill="#FFFFFF" />
      <circle cx="15" cy="17" r="2.8" fill="#2563EB" />
    </svg>
  );
}

export const mapManifest: WidgetManifest = {
  id: 'map',
  name: '地图',
  description: '实时矢量瓦片地图，支持搜索任意城市与地点。',
  icon: MapIcon,
  version: '1.0.0',
  author: 'korwin',
  category: 'special',
  supportedSizes: ['1x1', '2x1', '1x2', '2x2'],
  defaultSize: '2x2',
  permissions: {
    network: [
      'https://nominatim.openstreetmap.org',
      'https://*.google.com',
    ],
  },
};
