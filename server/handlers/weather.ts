import type { IncomingMessage, ServerResponse } from 'node:http';
import type { WeatherVisualTheme } from '../../src/sdk/types.ts';
import { fetchTextWithProxy } from '../proxyFetch.ts';

export interface WeatherApiResponse {
  ok: boolean;
  theme: WeatherVisualTheme;
  tempC?: number;
  windKmh?: number;
  city?: string;
  source: 'open-meteo' | 'wttr' | 'fallback';
}

const CACHE_TTL_MS = 15 * 60 * 1000;
const MAX_CACHE_ENTRIES = 200;
const weatherCache = new Map<string, { expiresAt: number; payload: WeatherApiResponse }>();

const WINDY_THRESHOLD_KMH = 35;

export function mapWmoToWeatherTheme(
  code: number,
  windSpeedKmh = 0,
): WeatherVisualTheme {
  if (code === 96 || code === 99) return 'hail';
  if (code === 95) return 'thunderstorm';
  if (code === 66 || code === 67 || code === 56 || code === 57) return 'sleet';
  if ((code >= 51 && code <= 65) || (code >= 80 && code <= 82)) return 'rain';
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return 'snow';
  if (code === 45 || code === 48) return 'fog';
  if (windSpeedKmh >= WINDY_THRESHOLD_KMH) return 'windy';
  if (code === 0) return 'sunny';
  return 'cloudy';
}

export function mapWttrToWeatherTheme(
  code: number,
  windSpeedKmh = 0,
  desc = '',
): WeatherVisualTheme {
  const lower = desc.toLowerCase();
  if (/sand|dust|haze|smoke/.test(lower)) return 'sandstorm';
  if (/hail|ice pellet/.test(lower)) return 'hail';
  if (/sleet|freezing rain|freezing drizzle/.test(lower)) return 'sleet';

  if (code === 395 || code === 392) return 'hail';
  if (code === 200 || code === 386 || code === 389) return 'thunderstorm';
  if (code === 182 || code === 185 || code === 281 || code === 284 || code === 311 || code === 314 || code === 317 || code === 320 || code === 350 || code === 362 || code === 365 || code === 374 || code === 377) {
    return 'sleet';
  }
  if ((code >= 179 && code <= 179) || (code >= 227 && code <= 230) || (code >= 323 && code <= 338) || code === 368 || code === 371) {
    return 'snow';
  }
  if (code === 176 || (code >= 263 && code <= 266) || (code >= 293 && code <= 308) || (code >= 353 && code <= 359)) {
    return 'rain';
  }
  if (code === 143 || code === 248 || code === 260) return 'fog';
  if (windSpeedKmh >= WINDY_THRESHOLD_KMH) return 'windy';
  if (code === 113) return 'sunny';
  return 'cloudy';
}

function getHeaderString(req: IncomingMessage, key: string): string {
  const raw = req.headers[key];
  if (Array.isArray(raw)) return raw[0]?.trim() || '';
  return typeof raw === 'string' ? raw.trim() : '';
}

function parseFiniteCoord(raw: string | null | undefined, min: number, max: number): number | null {
  if (!raw) return null;
  const num = Number(raw);
  if (!Number.isFinite(num) || num < min || num > max) return null;
  return num;
}

function decodeHeaderCity(raw: string): string {
  if (!raw) return '';
  try {
    return decodeURIComponent(raw).trim();
  } catch {
    return raw.trim();
  }
}

function cacheSet(key: string, payload: WeatherApiResponse) {
  if (weatherCache.size >= MAX_CACHE_ENTRIES) {
    const oldest = weatherCache.keys().next().value;
    if (oldest !== undefined) weatherCache.delete(oldest);
  }
  weatherCache.set(key, { expiresAt: Date.now() + CACHE_TTL_MS, payload });
}

const CITY_QUERY_PATTERN = /^[\p{L}\p{N}\s,.-]+$/u;

export function clearWeatherCache() {
  weatherCache.clear();
}

export async function handleWeatherRequest(
  req: IncomingMessage,
  res: ServerResponse,
  fetcher: typeof fetchTextWithProxy = fetchTextWithProxy,
) {
  res.setHeader('Content-Type', 'application/json');

  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.statusCode = 405;
    res.end(JSON.stringify({ ok: false, error: 'Method Not Allowed' }));
    return;
  }

  const reqUrl = new URL(req.url || '/', 'http://localhost');
  const queryLat = parseFiniteCoord(reqUrl.searchParams.get('lat'), -90, 90);
  const queryLon = parseFiniteCoord(reqUrl.searchParams.get('lon'), -180, 180);
  const lat =
    queryLat ??
    parseFiniteCoord(getHeaderString(req, 'x-vercel-ip-latitude'), -90, 90) ??
    parseFiniteCoord(getHeaderString(req, 'cf-iplatitude'), -90, 90);
  const lon =
    queryLon ??
    parseFiniteCoord(getHeaderString(req, 'x-vercel-ip-longitude'), -180, 180) ??
    parseFiniteCoord(getHeaderString(req, 'cf-iplongitude'), -180, 180);
  const rawCity = (reqUrl.searchParams.get('city') || '').trim().slice(0, 64);
  const queryCity = rawCity && CITY_QUERY_PATTERN.test(rawCity) ? rawCity : '';
  const headerCity =
    decodeHeaderCity(getHeaderString(req, 'x-vercel-ip-city')) ||
    decodeHeaderCity(getHeaderString(req, 'cf-ipcity'));
  const cityHint = queryCity || headerCity;

  const hasExplicitQuery =
    (queryLat !== null && queryLon !== null) || Boolean(queryCity);
  res.setHeader(
    'Cache-Control',
    hasExplicitQuery ? 'public, max-age=300' : 'private, max-age=300',
  );

  // Never share auto-IP weather results across different users via a global key
  const cacheKey =
    lat !== null && lon !== null
      ? `ll:${lat.toFixed(2)},${lon.toFixed(2)}`
      : cityHint
        ? `c:${cityHint.toLowerCase()}`
        : null;

  if (cacheKey !== null) {
    const cached = weatherCache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      res.statusCode = 200;
      res.end(JSON.stringify(cached.payload));
      return;
    }
  }

  // Primary: Open-Meteo (fast, free, no API key required)
  if (lat !== null && lon !== null) {
    try {
      const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat.toFixed(4)}&longitude=${lon.toFixed(4)}&current=weather_code,wind_speed_10m,temperature_2m&timezone=auto`;
      const omRes = await fetcher(url, { 'User-Agent': 'OpenBento/1.0' }, 5000);
      if (omRes.ok) {
        const json = JSON.parse(omRes.text) as {
          current?: {
            weather_code?: number;
            wind_speed_10m?: number;
            temperature_2m?: number;
          };
        };
        const code = Number(json.current?.weather_code);
        if (Number.isFinite(code)) {
          const windKmh = Number(json.current?.wind_speed_10m ?? 0);
          const tempC = Number(json.current?.temperature_2m);
          const payload: WeatherApiResponse = {
            ok: true,
            theme: mapWmoToWeatherTheme(code, Number.isFinite(windKmh) ? windKmh : 0),
            tempC: Number.isFinite(tempC) ? Math.round(tempC) : undefined,
            windKmh: Number.isFinite(windKmh) ? Math.round(windKmh) : undefined,
            city: cityHint || undefined,
            source: 'open-meteo',
          };
          if (cacheKey !== null) cacheSet(cacheKey, payload);
          res.statusCode = 200;
          res.end(JSON.stringify(payload));
          return;
        }
      }
    } catch {
      // Fall through to wttr.in fallback
    }
  }

  // Fallback: wttr.in (supports city names, coords, or auto-IP)
  try {
    const target =
      lat !== null && lon !== null
        ? `${lat.toFixed(3)},${lon.toFixed(3)}`
        : cityHint || '';
    const pathPart = target ? `/${encodeURIComponent(target)}` : '';
    const wttrRes = await fetcher(
      `https://wttr.in${pathPart}?format=j1`,
      { 'User-Agent': 'OpenBento/1.0' },
      5500,
    );
    if (wttrRes.ok && wttrRes.text.trim().startsWith('{')) {
      const json = JSON.parse(wttrRes.text) as {
        current_condition?: Array<{
          weatherCode?: string;
          temp_C?: string;
          windspeedKmph?: string;
          weatherDesc?: Array<{ value?: string }>;
        }>;
        nearest_area?: Array<{
          areaName?: Array<{ value?: string }>;
        }>;
      };
      const cur = json.current_condition?.[0];
      if (cur) {
        const code = Number(cur.weatherCode ?? 116);
        const windKmh = Number(cur.windspeedKmph ?? 0);
        const tempC = Number(cur.temp_C);
        const desc = cur.weatherDesc?.[0]?.value ?? '';
        const areaName = json.nearest_area?.[0]?.areaName?.[0]?.value?.trim();
        const payload: WeatherApiResponse = {
          ok: true,
          theme: mapWttrToWeatherTheme(
            Number.isFinite(code) ? code : 116,
            Number.isFinite(windKmh) ? windKmh : 0,
            desc,
          ),
          tempC: Number.isFinite(tempC) ? Math.round(tempC) : undefined,
          windKmh: Number.isFinite(windKmh) ? Math.round(windKmh) : undefined,
          city: cityHint || areaName || undefined,
          source: 'wttr',
        };
        if (cacheKey !== null) cacheSet(cacheKey, payload);
        res.statusCode = 200;
        res.end(JSON.stringify(payload));
        return;
      }
    }
  } catch {
    // Fall through to safe default
  }

  const fallbackPayload: WeatherApiResponse = {
    ok: false,
    theme: 'cloudy',
    city: cityHint || undefined,
    source: 'fallback',
  };
  res.statusCode = 200;
  res.end(JSON.stringify(fallbackPayload));
}
