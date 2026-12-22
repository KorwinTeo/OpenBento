import { useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { MapPin } from 'lucide-react';
import { WidgetFrame, type WidgetViewProps } from '../../../sdk';
import type { MapWidgetData } from '../types';

const TILE_SIZE = 256;

const BENTO_MAP_APISTYLE = encodeURIComponent(
  [
    's.t:5|s.e:g.f|p.c:#fff7f7f5',
    's.t:5|s.e:l|p.v:off',
    's.t:3|s.e:g.f|p.c:#ffffffff',
    's.t:3|s.e:g.s|p.c:#ffefefed',
    's.t:3|s.e:l|p.v:off',
    's.t:2|p.v:off',
    's.t:40|s.e:g.f|p.v:on|p.c:#ff7ce878',
    's.t:40|s.e:l|p.v:off',
    's.t:4|p.v:off',
    's.t:6|s.e:g.f|p.c:#ffa4d4ff',
    's.t:6|s.e:l|p.v:off',
    's.t:1|s.e:l.t.f|p.c:#ff9a9a9a',
    's.t:1|s.e:l.t.s|p.c:#ffffffff',
    's.t:1|s.e:l.i|p.v:off',
    's.t:19|p.v:off',
  ].join(','),
);

function latLonToTileFraction(lat: number, lon: number, zoom: number) {
  const n = 2 ** zoom;
  const x = ((lon + 180) / 360) * n;
  const latRad = (lat * Math.PI) / 180;
  const y =
    ((1 - Math.log(Math.tan(latRad) + 1 / Math.cos(latRad)) / Math.PI) / 2) * n;
  return { x, y, n };
}

function FallbackVectorMap() {
  return (
    <svg
      viewBox="0 0 400 400"
      preserveAspectRatio="xMidYMid slice"
      className="h-full w-full"
      aria-hidden="true"
    >
      <rect width="400" height="400" fill="#D4EAF7" />
      <path
        d="M-20 40 C60 20, 140 60, 195 110 C245 155, 310 185, 335 240 C355 285, 365 340, 345 420 L-20 420 Z"
        fill="#F2F1EC"
      />
      <path
        d="M35 160 C85 130, 165 145, 200 190 C225 220, 215 275, 165 290 C110 305, 45 275, 30 220 Z"
        fill="#CFE8C2"
      />
      <path
        d="M205 245 C240 230, 285 250, 295 290 C305 330, 270 365, 230 355 C195 345, 180 280, 205 245 Z"
        fill="#D7EDD0"
      />
      <path
        d="M-10 210 C80 195, 180 180, 310 220"
        stroke="#FFFFFF"
        strokeWidth="6"
        strokeOpacity="0.9"
        fill="none"
      />
      <path
        d="M120 -10 C130 90, 155 210, 190 410"
        stroke="#FFFFFF"
        strokeWidth="5"
        strokeOpacity="0.88"
        fill="none"
      />
    </svg>
  );
}

function RealTileMap({
  lat,
  lon,
  zoom = 11,
}: {
  lat: number;
  lon: number;
  zoom?: number;
}) {
  const [tilesFailed, setTilesFailed] = useState(false);

  const safeLat = Number.isFinite(lat) ? Math.max(-85, Math.min(85, lat)) : 31.2304;
  const safeLon = Number.isFinite(lon) ? Math.max(-180, Math.min(180, lon)) : 121.4737;
  const safeZoom = Number.isFinite(zoom) ? Math.max(3, Math.min(17, Math.round(zoom))) : 11;

  useEffect(() => {
    setTilesFailed(false);
  }, [safeLat, safeLon, safeZoom]);

  const { tiles, offsetX, offsetY } = useMemo(() => {
    const frac = latLonToTileFraction(safeLat, safeLon, safeZoom);
    const centerTileX = Math.floor(frac.x);
    const centerTileY = Math.floor(frac.y);
    const subX = (frac.x - centerTileX) * TILE_SIZE;
    const subY = (frac.y - centerTileY) * TILE_SIZE;

    const list: Array<{ key: string; url: string; col: number; row: number }> = [];
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        const tx = ((centerTileX + dx) % frac.n + frac.n) % frac.n;
        const ty = centerTileY + dy;
        if (ty < 0 || ty >= frac.n) continue;
        list.push({
          key: `${safeZoom}-${tx}-${ty}`,
          url: `https://mt${(tx + ty) % 4}.google.com/vt/lyrs=m&hl=zh-CN&x=${tx}&y=${ty}&z=${safeZoom}&scale=2&apistyle=${BENTO_MAP_APISTYLE}`,
          col: dx + 1,
          row: dy + 1,
        });
      }
    }

    return {
      tiles: list,
      // Shift the 3x3 canvas so (safeLat, safeLon) sits exactly at 50%/50%
      offsetX: -(TILE_SIZE + subX),
      offsetY: -(TILE_SIZE + subY),
    };
  }, [safeLat, safeLon, safeZoom]);

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#D4EAF7]">
      {/* Pastel vector fallback underneath while tiles load or if offline */}
      <div className="absolute inset-0">
        <FallbackVectorMap />
      </div>

      {/* Seamless 3x3 Retina Bento-styled tile canvas centered on exact coordinates */}
      {!tilesFailed && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute left-1/2 top-1/2"
          style={{
            width: TILE_SIZE * 3,
            height: TILE_SIZE * 3,
            transform: `translate(${offsetX}px, ${offsetY}px)`,
          }}
        >
          {tiles.map((tile) => (
            <img
              key={tile.key}
              src={tile.url}
              alt=""
              width={TILE_SIZE}
              height={TILE_SIZE}
              loading="lazy"
              draggable={false}
              onError={() => setTilesFailed(true)}
              style={{
                position: 'absolute',
                left: tile.col * TILE_SIZE,
                top: tile.row * TILE_SIZE,
                width: TILE_SIZE,
                height: TILE_SIZE,
              }}
              className="block max-w-none select-none"
            />
          ))}
        </div>
      )}

      {/* Calm slow Bento/Apple-style breathing location pin */}
      <div className="pointer-events-none absolute left-1/2 top-1/2 flex -translate-x-1/2 -translate-y-1/2 items-center justify-center">
        <motion.span
          aria-hidden="true"
          animate={{ scale: [0.88, 1.14, 0.88], opacity: [0.55, 0.24, 0.55] }}
          transition={{ duration: 3.2, repeat: Infinity, ease: 'easeInOut' }}
          className="absolute h-16 w-16 rounded-full bg-[#4F8BFF]/22"
        />
        <span className="relative flex h-6 w-6 items-center justify-center rounded-full bg-white shadow-[0_2px_10px_rgba(37,99,235,0.28)]">
          <span className="h-3.5 w-3.5 rounded-full bg-[#4F8BFF]" />
        </span>
      </div>
    </div>
  );
}

export function MapView({ data }: WidgetViewProps<MapWidgetData>) {
  const href =
    data.url ||
    `https://maps.apple.com/?ll=${data.lat},${data.lon}&q=${encodeURIComponent(data.label)}`;

  return (
    <WidgetFrame tone="white" href={href} padding="none">
      <RealTileMap lat={data.lat} lon={data.lon} zoom={data.zoom} />
      <div className="pointer-events-none absolute inset-x-0 bottom-0 p-3.5">
        <span className="inline-flex max-w-full items-center gap-1.5 rounded-[10px] bg-white/92 px-2.5 py-1.5 text-[12px] font-medium text-[#111111] shadow-[0_2px_10px_rgba(0,0,0,0.08)] ring-1 ring-black/6 backdrop-blur-xl">
          <MapPin className="h-3.5 w-3.5 shrink-0 text-[#3B82F6]" strokeWidth={2.2} />
          <span className="truncate">{data.label || 'Shanghai'}</span>
        </span>
      </div>
    </WidgetFrame>
  );
}
