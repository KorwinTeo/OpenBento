import test from 'node:test';
import assert from 'node:assert/strict';
import {
  collectWithSoftDeadline,
  createConcurrencyLimiter,
  dedupeResults,
  isAllowedShelfImageHost,
  parseShelfSubjectUrl,
  type ShelfSearchResult,
} from '../server/handlers/shelf.ts';

test('parseShelfSubjectUrl parses Douban subjects and rejects /people/ profiles', () => {
  assert.deepEqual(parseShelfSubjectUrl('https://movie.douban.com/subject/1291557/'), {
    source: 'douban',
    id: '1291557',
    kindHint: 'movie',
  });
  assert.deepEqual(parseShelfSubjectUrl('https://book.douban.com/subject/35546622/'), {
    source: 'douban',
    id: '35546622',
    kindHint: 'book',
  });
  assert.deepEqual(parseShelfSubjectUrl('https://music.douban.com/subject/22792099/'), {
    source: 'douban',
    id: '22792099',
    kindHint: 'music',
  });
  assert.deepEqual(parseShelfSubjectUrl('https://m.douban.com/movie/subject/1292052/'), {
    source: 'douban',
    id: '1292052',
    kindHint: 'movie',
  });
  assert.deepEqual(parseShelfSubjectUrl('https://www.douban.com/subject/1291561/'), {
    source: 'douban',
    id: '1291561',
    kindHint: undefined,
  });

  // Douban profile URLs must stay handled by the douban widget
  assert.equal(parseShelfSubjectUrl('https://www.douban.com/people/example/'), null);
  assert.equal(parseShelfSubjectUrl('https://m.douban.com/people/123456/'), null);
});

test('parseShelfSubjectUrl parses Bangumi and TMDB URLs', () => {
  assert.deepEqual(parseShelfSubjectUrl('https://bgm.tv/subject/400602'), {
    source: 'bangumi',
    id: '400602',
  });
  assert.deepEqual(parseShelfSubjectUrl('https://bangumi.tv/subject/328609'), {
    source: 'bangumi',
    id: '328609',
  });
  assert.deepEqual(parseShelfSubjectUrl('https://chii.in/subject/253'), {
    source: 'bangumi',
    id: '253',
  });

  assert.deepEqual(parseShelfSubjectUrl('https://www.themoviedb.org/movie/550-fight-club'), {
    source: 'tmdb',
    id: '550',
    kindHint: 'movie',
  });
  assert.deepEqual(parseShelfSubjectUrl('https://themoviedb.org/tv/1396-breaking-bad'), {
    source: 'tmdb',
    id: '1396',
    kindHint: 'tv',
  });

  assert.equal(parseShelfSubjectUrl('https://example.com/movie/123'), null);
  assert.equal(parseShelfSubjectUrl('not a url'), null);
});

test('isAllowedShelfImageHost allowlists Douban, Bangumi, TMDB and rejects others', () => {
  const allowed = [
    'doubanio.com',
    'img2.doubanio.com',
    'img9.doubanio.com',
    'douban.com',
    'movie.douban.com',
    'bgm.tv',
    'lain.bgm.tv',
    'chii.in',
    'image.tmdb.org',
  ];
  for (const host of allowed) {
    assert.equal(isAllowedShelfImageHost(host), true, `Expected ${host} allowed`);
  }

  const blocked = [
    'localhost',
    '127.0.0.1',
    '192.168.1.1',
    'evil.example',
    'themoviedb.org',
    'fake-doubanio.com',
    'evil-bgm.tv',
  ];
  for (const host of blocked) {
    assert.equal(isAllowedShelfImageHost(host), false, `Expected ${host} blocked`);
  }
});

test('collectWithSoftDeadline returns fast results without waiting for slow source', async () => {
  const fast: ShelfSearchResult[] = [
    {
      id: 'douban-movie-1',
      title: 'Test Movie',
      kind: 'movie',
      cover: '',
      url: 'https://movie.douban.com/subject/1/',
      source: 'douban',
    },
  ];
  const slow = new Promise<ShelfSearchResult[]>((resolve) => {
    const t = setTimeout(() => resolve([]), 500);
    t.unref?.();
  });

  const start = Date.now();
  const groups = await collectWithSoftDeadline([Promise.resolve(fast), slow], 50, 400);
  const elapsed = Date.now() - start;

  assert.equal(groups.length, 1);
  assert.equal(groups[0][0].id, 'douban-movie-1');
  assert.ok(elapsed < 250, `Expected soft deadline return <250ms, got ${elapsed}ms`);
});

test('dedupeResults interleaves and deduplicates by id and source+title+year', () => {
  const douban: ShelfSearchResult[] = [
    {
      id: 'd-1',
      title: 'Alpha',
      kind: 'movie',
      cover: '',
      year: '2024',
      url: 'https://movie.douban.com/subject/1/',
      source: 'douban',
    },
    {
      id: 'd-2',
      title: 'Alpha',
      kind: 'movie',
      cover: '',
      year: '2024',
      url: 'https://movie.douban.com/subject/2/',
      source: 'douban',
    },
  ];
  const bangumi: ShelfSearchResult[] = [
    {
      id: 'b-1',
      title: 'Alpha',
      kind: 'anime',
      cover: '',
      year: '2024',
      url: 'https://bgm.tv/subject/1',
      source: 'bangumi',
    },
  ];

  const out = dedupeResults([douban, bangumi]);
  assert.deepEqual(
    out.map((item) => item.id),
    ['d-1', 'b-1'],
  );
});

test('createConcurrencyLimiter caps active tasks and rejects with 503 when queue is full', async () => {
  const runWithLimit = createConcurrencyLimiter(2, 1);
  let active = 0;
  let maxSeen = 0;
  const resolvers: Array<() => void> = [];

  const makeTask = () =>
    runWithLimit(
      () =>
        new Promise<void>((resolve) => {
          active += 1;
          maxSeen = Math.max(maxSeen, active);
          resolvers.push(() => {
            active -= 1;
            resolve();
          });
        }),
    );

  // 2 running + 1 queued = accepted
  const t1 = makeTask();
  const t2 = makeTask();
  const t3 = makeTask();

  // 4th exceeds maxQueue=1 -> must reject with statusCode 503
  await assert.rejects(
    () => makeTask(),
    (err: unknown) =>
      typeof err === 'object' &&
      err !== null &&
      (err as { statusCode?: number }).statusCode === 503,
  );

  assert.equal(maxSeen, 2);

  // Finish running tasks to drain queue
  resolvers.shift()?.();
  resolvers.shift()?.();
  await Promise.all([t1, t2]);
  resolvers.shift()?.();
  await t3;

  assert.equal(maxSeen, 2);
  assert.equal(active, 0);
});
