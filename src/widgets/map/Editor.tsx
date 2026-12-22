import { useEffect, useState } from 'react';
import { Loader2, MapPin } from 'lucide-react';
import { EditorField, EditorInput, type WidgetEditorProps } from '../../sdk';
import { useI18n } from '../../i18n';
import type { MapWidgetData } from './types';

interface GeoResult {
  label: string;
  subtitle: string;
  lat: number;
  lon: number;
}

const ZOOM_LEVELS = [
  { zh: '城市', en: 'City', value: 10 },
  { zh: '城区', en: 'Area', value: 12 },
  { zh: '街道', en: 'Street', value: 14 },
] as const;

export function MapEditor({ data, onChange }: WidgetEditorProps<MapWidgetData>) {
  const { locale } = useI18n();
  const isZh = locale === 'zh';
  const [query, setQuery] = useState(data.label);
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState<GeoResult[]>([]);

  useEffect(() => {
    const clean = query.trim();
    if (!clean || clean === data.label) {
      setResults([]);
      return;
    }

    let cancelled = false;
    const timer = window.setTimeout(async () => {
      setLoading(true);
      try {
        let list: GeoResult[] = [];
        if (import.meta.env.DEV) {
          const res = await fetch(`/__bento/geocode?q=${encodeURIComponent(clean)}`);
          if (res.ok) {
            const json = (await res.json()) as { ok?: boolean; results?: GeoResult[] };
            if (json.ok && Array.isArray(json.results)) list = json.results;
          }
        } else {
          const res = await fetch(
            `https://nominatim.openstreetmap.org/search?format=json&limit=4&q=${encodeURIComponent(clean)}`,
          );
          if (res.ok) {
            const raw = (await res.json()) as Array<{
              display_name: string;
              lat: string;
              lon: string;
              name?: string;
            }>;
            list = raw.map((item) => ({
              label: item.name || item.display_name.split(',')[0].trim(),
              subtitle: item.display_name,
              lat: Number(item.lat),
              lon: Number(item.lon),
            }));
          }
        }
        if (!cancelled) setResults(list);
      } catch {
        if (!cancelled) setResults([]);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }, 400);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [query, data.label]);

  const activeZoom = data.zoom ?? 11;

  return (
    <div className="space-y-3">
      <EditorField label={isZh ? '搜索位置' : 'Search location'}>
        <div className="relative">
          <EditorInput
            type="text"
            value={query}
            placeholder={isZh ? '输入城市或地点...' : 'City or place...'}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && query.trim()) {
                e.preventDefault();
                if (results[0]) {
                  const first = results[0];
                  onChange({
                    ...data,
                    label: first.label,
                    lat: first.lat,
                    lon: first.lon,
                    url: `https://maps.apple.com/?ll=${first.lat},${first.lon}&q=${encodeURIComponent(first.label)}`,
                  });
                  setQuery(first.label);
                  setResults([]);
                } else {
                  onChange({
                    ...data,
                    label: query.trim(),
                  });
                }
              }
            }}
            className="pr-8"
          />
          {loading && (
            <Loader2 className="pointer-events-none absolute top-1/2 right-2.5 h-3.5 w-3.5 -translate-y-1/2 animate-spin text-[#8A8A8A]" />
          )}
        </div>
      </EditorField>

      {results.length > 0 && (
        <div className="space-y-1">
          {results.map((item, idx) => (
            <button
              key={`${item.lat}-${item.lon}-${idx}`}
              type="button"
              onClick={() => {
                onChange({
                  ...data,
                  label: item.label,
                  lat: item.lat,
                  lon: item.lon,
                  url: `https://maps.apple.com/?ll=${item.lat},${item.lon}&q=${encodeURIComponent(item.label)}`,
                });
                setQuery(item.label);
                setResults([]);
              }}
              className="flex w-full cursor-pointer items-start gap-1.5 rounded-[8px] px-2 py-1.5 text-left transition-colors hover:bg-black/[0.045]"
            >
              <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#3B82F6]" />
              <div className="min-w-0">
                <div className="truncate text-[12px] font-medium text-[#111111]">
                  {item.label}
                </div>
                <div className="truncate text-[10.5px] text-[#8A8A8A]">
                  {item.subtitle}
                </div>
              </div>
            </button>
          ))}
        </div>
      )}

      <EditorField label={isZh ? '缩放' : 'Zoom'}>
        <div className="grid grid-cols-3 gap-1.5">
          {ZOOM_LEVELS.map((opt) => {
            const active = Math.abs(activeZoom - opt.value) <= 1 && (
              opt.value === 10
                ? activeZoom <= 10
                : opt.value === 12
                  ? activeZoom === 11 || activeZoom === 12 || activeZoom === 13
                  : activeZoom >= 14
            );
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => onChange({ ...data, zoom: opt.value })}
                className={`cursor-pointer whitespace-nowrap rounded-[9px] px-1 py-1 text-[11px] font-medium transition-colors ${
                  active
                    ? 'bg-[#111111] text-white'
                    : 'bg-black/[0.045] text-[#525252] hover:bg-black/[0.08]'
                }`}
              >
                {isZh ? opt.zh : opt.en}
              </button>
            );
          })}
        </div>
      </EditorField>
    </div>
  );
}
