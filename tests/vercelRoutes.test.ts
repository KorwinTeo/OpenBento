import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import type { IncomingMessage, ServerResponse } from 'node:http';
import handler from '../api/bento/[route].ts';

async function request(url: string, method = 'GET') {
  let body = '';
  const req = { url, method, headers: {} } as IncomingMessage;
  const res = {
    statusCode: 200,
    setHeader() {},
    end(value: string) { body = value; },
  } as unknown as ServerResponse;
  await handler(req, res);
  return { status: res.statusCode, body: JSON.parse(body) };
}

test('Vercel rewrites the public proxy path to the dynamic function', () => {
  const config = JSON.parse(fs.readFileSync(new URL('../vercel.json', import.meta.url), 'utf8'));
  const rewrite = config.rewrites.find((rule: { source: string }) => rule.source === '/__bento/:route');
  assert.equal(rewrite?.destination, '/api/bento/:route');
});

for (const prefix of ['/__bento', '/api/bento']) {
  test(prefix + ' dispatches existing routes and keeps the query string', async () => {
    // Exercise real handlers without calling an external service.
    const geo = await request(prefix + '/geocode');
    assert.deepEqual(geo, { status: 200, body: { ok: true, results: [] } });
    const video = await request(prefix + '/youtube?url=https%3A%2F%2Fexample.org');
    assert.equal(video.status, 400);
    assert.equal(video.body.error, 'Invalid YouTube URL');
    assert.equal((await request(prefix + '/weather', 'POST')).status, 405);
  });

  test(prefix + ' rejects writes and unknown routes', async () => {
    assert.equal((await request(prefix + '/save', 'POST')).status, 403);
    assert.equal((await request(prefix + '/upload', 'POST')).status, 403);
    assert.equal((await request(prefix + '/missing')).status, 404);
  });
}
