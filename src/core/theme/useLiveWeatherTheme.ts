import { useCallback, useEffect, useRef, useState } from 'react';
import type { WeatherVisualTheme } from '../../sdk';

export interface LiveWeatherFallbackLocation {
  lat: number;
  lon: number;
  label?: string;
}

export interface LiveWeatherState {
  resolvedTheme: WeatherVisualTheme | null;
  tempC?: number;
  city?: string;
  source?: 'open-meteo' | 'wttr' | 'fallback';
  isLoading: boolean;
  refresh: () => void;
}

interface CachedWeather {
  expiresAt: number;
  resolvedTheme: WeatherVisualTheme;
  tempC?: number;
  city?: string;
  source?: 'open-meteo' | 'wttr' | 'fallback';
}

const STORAGE_KEY = 'openbento:live-weather:v1';
const CACHE_TTL_MS = 15 * 60 * 1000;

function readCache(): CachedWeather | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CachedWeather;
    if (!parsed || typeof parsed.expiresAt !== 'number' || parsed.expiresAt < Date.now()) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function writeCache(data: Omit<CachedWeather, 'expiresAt'>) {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ ...data, expiresAt: Date.now() + CACHE_TTL_MS }),
    );
  } catch {
    // ignore storage errors
  }
}

function getBrowserCoords(): Promise<{ lat: number; lon: number } | null> {
  if (typeof navigator === 'undefined' || !navigator.geolocation) {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    let settled = false;
    const timer = window.setTimeout(() => {
      if (!settled) {
        settled = true;
        resolve(null);
      }
    }, 3800);

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        if (settled) return;
        settled = true;
        window.clearTimeout(timer);
        resolve({ lat: pos.coords.latitude, lon: pos.coords.longitude });
      },
      () => {
        if (settled) return;
        settled = true;
        window.clearTimeout(timer);
        resolve(null);
      },
      { enableHighAccuracy: false, timeout: 3500, maximumAge: 600_000 },
    );
  });
}

export function useLiveWeatherTheme(
  enabled: boolean,
  fallback?: LiveWeatherFallbackLocation,
): LiveWeatherState {
  const [state, setState] = useState<Omit<LiveWeatherState, 'refresh'>>(() => {
    const cached = readCache();
    if (cached) {
      return {
        resolvedTheme: cached.resolvedTheme,
        tempC: cached.tempC,
        city: cached.city,
        source: cached.source,
        isLoading: false,
      };
    }
    return { resolvedTheme: null, isLoading: false };
  });

  const fallbackRef = useRef(fallback);
  fallbackRef.current = fallback;
  const requestSeqRef = useRef(0);
  const abortRef = useRef<AbortController | null>(null);

  const fetchWeather = useCallback(async (force = false) => {
    const seq = ++requestSeqRef.current;
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    if (!force) {
      const cached = readCache();
      if (cached) {
        setState({
          resolvedTheme: cached.resolvedTheme,
          tempC: cached.tempC,
          city: cached.city,
          source: cached.source,
          isLoading: false,
        });
        return;
      }
    }

    setState((prev) => ({ ...prev, isLoading: true }));

    const params = new URLSearchParams();
    const browserCoords = await getBrowserCoords();
    if (seq !== requestSeqRef.current || controller.signal.aborted) return;

    if (browserCoords) {
      params.set('lat', String(browserCoords.lat));
      params.set('lon', String(browserCoords.lon));
    } else if (fallbackRef.current) {
      params.set('lat', String(fallbackRef.current.lat));
      params.set('lon', String(fallbackRef.current.lon));
      if (fallbackRef.current.label) {
        params.set('city', fallbackRef.current.label);
      }
    }

    try {
      const qs = params.toString();
      const res = await fetch(`/__bento/weather${qs ? `?${qs}` : ''}`, {
        signal: controller.signal,
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = (await res.json()) as {
        ok?: boolean;
        theme?: WeatherVisualTheme;
        tempC?: number;
        city?: string;
        source?: 'open-meteo' | 'wttr' | 'fallback';
      };
      if (seq !== requestSeqRef.current) return;
      if (json.theme) {
        const next = {
          resolvedTheme: json.theme,
          tempC: json.tempC,
          city: json.city,
          source: json.source,
        };
        if (json.ok) {
          writeCache(next);
        }
        setState({ ...next, isLoading: false });
        return;
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return;
      // Keep previous or fall back gracefully
    }

    if (seq !== requestSeqRef.current) return;
    setState((prev) => ({
      ...prev,
      resolvedTheme: prev.resolvedTheme ?? 'cloudy',
      isLoading: false,
    }));
  }, []);

  useEffect(() => {
    if (!enabled) {
      requestSeqRef.current += 1;
      abortRef.current?.abort();
      return;
    }
    void fetchWeather(false);
    return () => {
      requestSeqRef.current += 1;
      abortRef.current?.abort();
    };
  }, [enabled, fetchWeather]);

  const refresh = useCallback(() => {
    void fetchWeather(true);
  }, [fetchWeather]);

  return {
    ...state,
    refresh,
  };
}
