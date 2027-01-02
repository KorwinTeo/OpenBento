import test from 'node:test';
import assert from 'node:assert/strict';
import {
  PAGE_THEMES,
  PRIMARY_THEMES,
  SEASON_THEMES,
  WEATHER_THEMES,
  getCurrentSeasonTheme,
  hashCardVariant,
  isPageTheme,
  resolvePageTheme,
} from '../src/core/theme/themes.ts';
import { MESSAGES } from '../src/i18n/messages.ts';
import type { IncomingMessage, ServerResponse } from 'node:http';
import {
  clearWeatherCache,
  handleWeatherRequest,
  mapWmoToWeatherTheme,
  mapWttrToWeatherTheme,
} from '../server/handlers/weather.ts';

test('PAGE_THEMES has unique ids and includes default, weather auto mode, 10 weather themes, 4 seasons, and holiday themes', () => {
  const ids = PAGE_THEMES.map((t) => t.id);
  assert.equal(new Set(ids).size, ids.length, 'Theme ids must be unique');
  for (const required of [
    'default',
    'weather',
    'season',
    'sunny',
    'cloudy',
    'fog',
    'rain',
    'thunderstorm',
    'sleet',
    'hail',
    'snow',
    'windy',
    'sandstorm',
    'spring',
    'summer',
    'autumn',
    'winter',
  ]) {
    assert.ok(ids.includes(required), `Missing required theme: ${required}`);
  }
  const weatherCount = PAGE_THEMES.filter((t) => t.category === 'weather').length;
  assert.equal(weatherCount, 10, 'Expected 10 weather themes');
  assert.deepEqual(
    WEATHER_THEMES.map((t) => t.id),
    PAGE_THEMES.filter((t) => t.category === 'weather').map((t) => t.id),
  );
  assert.equal(new Set(WEATHER_THEMES.map((t) => t.id)).size, 10, 'WEATHER_THEMES must have 10 unique ids');
  assert.deepEqual(
    SEASON_THEMES.map((t) => t.id),
    ['spring', 'summer', 'autumn', 'winter'],
  );
  assert.ok(MESSAGES.zh.themeManual.trim().length > 0, 'zh themeManual must be non-empty');
  assert.ok(MESSAGES.zh.themeAuto.trim().length > 0, 'zh themeAuto must be non-empty');
  assert.ok(MESSAGES.en.themeManual.trim().length > 0, 'en themeManual must be non-empty');
  assert.ok(MESSAGES.en.themeAuto.trim().length > 0, 'en themeAuto must be non-empty');
  assert.deepEqual(
    PRIMARY_THEMES.map((t) => t.id),
    ['default', 'weather', 'season'],
  );
  assert.equal(isPageTheme('starry'), false, 'starry should be removed');
  assert.equal(isPageTheme('christmas'), false, 'christmas should be removed');
  assert.equal(isPageTheme('newyear'), false, 'newyear should be removed');
});

test('getCurrentSeasonTheme maps all 12 calendar months accurately', () => {
  assert.equal(getCurrentSeasonTheme(new Date(2026, 0, 15)), 'winter'); // Jan
  assert.equal(getCurrentSeasonTheme(new Date(2026, 1, 15)), 'winter'); // Feb
  assert.equal(getCurrentSeasonTheme(new Date(2026, 2, 15)), 'spring'); // Mar
  assert.equal(getCurrentSeasonTheme(new Date(2026, 3, 15)), 'spring'); // Apr
  assert.equal(getCurrentSeasonTheme(new Date(2026, 4, 15)), 'spring'); // May
  assert.equal(getCurrentSeasonTheme(new Date(2026, 5, 15)), 'summer'); // Jun
  assert.equal(getCurrentSeasonTheme(new Date(2026, 6, 15)), 'summer'); // Jul
  assert.equal(getCurrentSeasonTheme(new Date(2026, 7, 15)), 'summer'); // Aug
  assert.equal(getCurrentSeasonTheme(new Date(2026, 8, 15)), 'autumn'); // Sep
  assert.equal(getCurrentSeasonTheme(new Date(2026, 9, 15)), 'autumn'); // Oct
  assert.equal(getCurrentSeasonTheme(new Date(2026, 10, 15)), 'autumn'); // Nov
  assert.equal(getCurrentSeasonTheme(new Date(2026, 11, 15)), 'winter'); // Dec
});

test('isPageTheme and resolvePageTheme handle valid and invalid values', () => {
  for (const meta of PAGE_THEMES) {
    assert.equal(isPageTheme(meta.id), true);
    assert.equal(resolvePageTheme(meta.id), meta.id);
  }
  for (const invalid of ['', 'monsoon', 'starry', 'dark', null, undefined, 42, {}]) {
    assert.equal(isPageTheme(invalid), false);
    assert.equal(resolvePageTheme(invalid), 'default');
  }
});

test('mapWmoToWeatherTheme maps WMO weather codes and wind speed', () => {
  assert.equal(mapWmoToWeatherTheme(0, 5), 'sunny');
  assert.equal(mapWmoToWeatherTheme(0, 42), 'windy');
  assert.equal(mapWmoToWeatherTheme(2, 10), 'cloudy');
  assert.equal(mapWmoToWeatherTheme(45, 5), 'fog');
  assert.equal(mapWmoToWeatherTheme(61, 10), 'rain');
  assert.equal(mapWmoToWeatherTheme(66, 10), 'sleet');
  assert.equal(mapWmoToWeatherTheme(73, 10), 'snow');
  assert.equal(mapWmoToWeatherTheme(95, 25), 'thunderstorm');
  assert.equal(mapWmoToWeatherTheme(96, 30), 'hail');
});

test('mapWttrToWeatherTheme maps wttr.in codes, wind speed, and descriptions', () => {
  assert.equal(mapWttrToWeatherTheme(113, 5, 'Sunny'), 'sunny');
  assert.equal(mapWttrToWeatherTheme(113, 40, 'Clear'), 'windy');
  assert.equal(mapWttrToWeatherTheme(119, 10, 'Cloudy'), 'cloudy');
  assert.equal(mapWttrToWeatherTheme(248, 5, 'Fog'), 'fog');
  assert.equal(mapWttrToWeatherTheme(296, 12, 'Light rain'), 'rain');
  assert.equal(mapWttrToWeatherTheme(317, 10, 'Light sleet'), 'sleet');
  assert.equal(mapWttrToWeatherTheme(332, 10, 'Moderate snow'), 'snow');
  assert.equal(mapWttrToWeatherTheme(389, 25, 'Thunderstorm'), 'thunderstorm');
  assert.equal(mapWttrToWeatherTheme(395, 25, 'Hail'), 'hail');
  assert.equal(mapWttrToWeatherTheme(143, 28, 'Dust / Sandstorm'), 'sandstorm');
});

test('hashCardVariant is deterministic and bounded within [0, variants)', () => {
  const first = hashCardVariant('calendar-mxzi80ra', 3);
  const second = hashCardVariant('calendar-mxzi80ra', 3);
  assert.equal(first, second);
  assert.ok(Number.isInteger(first) && first >= 0 && first < 3);

  assert.equal(hashCardVariant('any-id', 1), 0);
  assert.equal(hashCardVariant('any-id', 0), 0);

  const seen = new Set<number>();
  for (let i = 0; i < 40; i++) {
    const v = hashCardVariant(`card-${i}`, 3);
    assert.ok(v >= 0 && v < 3);
    seen.add(v);
  }
  assert.equal(seen.size, 3, 'Hash should distribute across all variants');
});

function createMockReqRes(url: string, method = 'GET', headers: Record<string, string> = {}) {
  const req = { url, method, headers } as unknown as IncomingMessage;
  const resHeaders = new Map<string, string>();
  let body = '';
  const res = {
    statusCode: 0,
    setHeader(name: string, value: string) {
      resHeaders.set(name.toLowerCase(), value);
    },
    end(chunk?: string) {
      if (chunk) body += chunk;
    },
  } as unknown as ServerResponse;
  return {
    req,
    res,
    getStatus: () => res.statusCode,
    getHeader: (name: string) => resHeaders.get(name.toLowerCase()),
    getJson: () => JSON.parse(body) as Record<string, unknown>,
  };
}

test('handleWeatherRequest rejects non-GET/HEAD methods with 405', async () => {
  const ctx = createMockReqRes('/__bento/weather', 'POST');
  await handleWeatherRequest(ctx.req, ctx.res);
  assert.equal(ctx.getStatus(), 405);
  assert.equal(ctx.getJson().ok, false);
});

test('handleWeatherRequest caches explicit coord queries with public Cache-Control', async () => {
  clearWeatherCache();
  let calls = 0;
  const mockFetcher = async () => {
    calls += 1;
    return {
      ok: true,
      status: 200,
      text: JSON.stringify({
        current: { weather_code: 0, wind_speed_10m: 8, temperature_2m: 22.4 },
      }),
    };
  };

  const first = createMockReqRes('/__bento/weather?lat=39.9&lon=116.4');
  await handleWeatherRequest(first.req, first.res, mockFetcher);
  assert.equal(first.getStatus(), 200);
  assert.equal(first.getHeader('cache-control'), 'public, max-age=300');
  assert.deepEqual(first.getJson(), {
    ok: true,
    theme: 'sunny',
    tempC: 22,
    windKmh: 8,
    source: 'open-meteo',
  });

  const second = createMockReqRes('/__bento/weather?lat=39.9&lon=116.4');
  await handleWeatherRequest(second.req, second.res, mockFetcher);
  assert.equal(calls, 1, 'Second request for same coords should hit in-memory cache');
  assert.equal(second.getJson().theme, 'sunny');
});

test('handleWeatherRequest falls back to wttr.in when Open-Meteo fails', async () => {
  clearWeatherCache();
  const mockFetcher = async (url: string) => {
    if (url.includes('open-meteo.com')) {
      throw new Error('timeout');
    }
    return {
      ok: true,
      status: 200,
      text: JSON.stringify({
        current_condition: [
          {
            weatherCode: '389',
            temp_C: '26',
            windspeedKmph: '18',
            weatherDesc: [{ value: 'Thunderstorm' }],
          },
        ],
        nearest_area: [{ areaName: [{ value: 'Shanghai' }] }],
      }),
    };
  };

  const ctx = createMockReqRes('/__bento/weather?lat=31.2&lon=121.5');
  await handleWeatherRequest(ctx.req, ctx.res, mockFetcher);
  assert.equal(ctx.getStatus(), 200);
  assert.deepEqual(ctx.getJson(), {
    ok: true,
    theme: 'thunderstorm',
    tempC: 26,
    windKmh: 18,
    city: 'Shanghai',
    source: 'wttr',
  });
});

test('handleWeatherRequest marks auto-IP queries private and avoids shared cache', async () => {
  clearWeatherCache();
  let calls = 0;
  const mockFetcher = async () => {
    calls += 1;
    return {
      ok: true,
      status: 200,
      text: JSON.stringify({
        current_condition: [
          {
            weatherCode: calls === 1 ? '113' : '296',
            temp_C: '20',
            windspeedKmph: '5',
            weatherDesc: [{ value: calls === 1 ? 'Sunny' : 'Light rain' }],
          },
        ],
      }),
    };
  };

  const first = createMockReqRes('/__bento/weather');
  await handleWeatherRequest(first.req, first.res, mockFetcher);
  assert.equal(first.getHeader('cache-control'), 'private, max-age=300');
  assert.equal(first.getJson().theme, 'sunny');

  const second = createMockReqRes('/__bento/weather');
  await handleWeatherRequest(second.req, second.res, mockFetcher);
  assert.equal(calls, 2, 'Auto-IP requests must not share global cache');
  assert.equal(second.getJson().theme, 'rain');
});

test('handleWeatherRequest returns safe fallback when both upstreams fail', async () => {
  clearWeatherCache();
  const mockFetcher = async () => ({ ok: false, status: 502, text: '' });
  const ctx = createMockReqRes('/__bento/weather?lat=35.6&lon=139.7&city=Tokyo<script>');
  await handleWeatherRequest(ctx.req, ctx.res, mockFetcher);
  assert.equal(ctx.getStatus(), 200);
  assert.deepEqual(ctx.getJson(), {
    ok: false,
    theme: 'cloudy',
    source: 'fallback',
  });
});
