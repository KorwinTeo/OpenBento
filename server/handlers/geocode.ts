import type { IncomingMessage, ServerResponse } from 'node:http';
import { fetchTextWithProxy } from '../proxyFetch.ts';

export async function handleGeocodeRequest(req: IncomingMessage, res: ServerResponse) {
  res.setHeader('Content-Type', 'application/json');
  const reqUrl = new URL(req.url || '', 'http://localhost');
  const query = (reqUrl.searchParams.get('q') || '').trim();
  if (!query) {
    res.statusCode = 200;
    res.end(JSON.stringify({ ok: true, results: [] }));
    return;
  }

  try {
    const geoRes = await fetchTextWithProxy(
      `https://nominatim.openstreetmap.org/search?format=json&limit=4&q=${encodeURIComponent(query)}`,
      {
        'User-Agent': 'OpenBento/1.0',
        'Accept-Language': 'zh-CN,zh;q=0.9,en;q=0.8',
      },
      6000,
    );
    if (!geoRes.ok) {
      res.statusCode = 200;
      res.end(JSON.stringify({ ok: false, results: [] }));
      return;
    }
    const raw = JSON.parse(geoRes.text) as Array<{
      display_name: string;
      lat: string;
      lon: string;
      name?: string;
    }>;
    const results = raw.map((item) => {
      const shortName = item.name || item.display_name.split(',')[0].trim();
      return {
        label: shortName,
        subtitle: item.display_name,
        lat: Number(item.lat),
        lon: Number(item.lon),
      };
    });
    res.statusCode = 200;
    res.end(JSON.stringify({ ok: true, results }));
  } catch {
    res.statusCode = 200;
    res.end(JSON.stringify({ ok: false, results: [] }));
  }
}
