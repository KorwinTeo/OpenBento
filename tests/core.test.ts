import test from 'node:test';
import assert from 'node:assert/strict';
import { isAllowedMediaContentType, isPrivateHost } from '../server/proxyFetch.ts';
import { createRateLimiter } from '../server/rateLimit.ts';
import { extractAudioMetadata } from '../server/handlers/audioMetadata.ts';
import {
  buildRobotsTxt,
  buildSitemapXml,
  injectSeoIntoHtml,
} from '../server/seo.ts';
import { extractUrlFromText } from '../src/sdk/utils/extractUrl.ts';
import { sanitizeHref } from '../src/sdk/utils/sanitizeHref.ts';

test('isPrivateHost blocks loopback, IPv4 private, IPv6 private, and mapped addresses', () => {
  const blocked = [
    'localhost',
    'foo.local',
    '0.0.0.0',
    '127.0.0.1',
    '10.0.0.5',
    '172.16.0.1',
    '172.31.255.254',
    '192.168.1.10',
    '169.254.169.254',
    '::1',
    '[::1]',
    'fc00::1',
    'fd12:3456::1',
    'fe80::1',
    '::ffff:127.0.0.1',
  ];
  for (const host of blocked) {
    assert.equal(isPrivateHost(host), true, `Expected ${host} to be blocked`);
  }

  const allowed = ['linear.app', 'github.com', '8.8.8.8', '172.32.0.1', '192.169.1.1'];
  for (const host of allowed) {
    assert.equal(isPrivateHost(host), false, `Expected ${host} to be allowed`);
  }
});

test('sanitizeHref allows safe URLs and blocks script/data protocols', () => {
  assert.equal(sanitizeHref('https://linear.app'), 'https://linear.app');
  assert.equal(sanitizeHref('http://example.com/a'), 'http://example.com/a');
  assert.equal(sanitizeHref('mailto:test@example.com'), 'mailto:test@example.com');
  assert.equal(sanitizeHref('/about'), '/about');

  assert.equal(sanitizeHref('javascript:alert(1)'), undefined);
  assert.equal(sanitizeHref('JAVASCRIPT:alert(1)'), undefined);
  assert.equal(sanitizeHref('data:text/html,<script>alert(1)</script>'), undefined);
  assert.equal(sanitizeHref('vbscript:msgbox(1)'), undefined);
  assert.equal(sanitizeHref('//evil.example/path'), undefined);
  assert.equal(sanitizeHref(''), undefined);
});

test('extractAudioMetadata parses synthetic ID3v2.3 title, artist, and PNG cover', () => {
  const synchsafe = (n: number) =>
    Buffer.from([(n >> 21) & 0x7f, (n >> 14) & 0x7f, (n >> 7) & 0x7f, n & 0x7f]);
  const frame = (id: string, payload: Buffer) => {
    const hdr = Buffer.alloc(10);
    hdr.write(id, 0, 'ascii');
    hdr.writeUInt32BE(payload.length, 4);
    return Buffer.concat([hdr, payload]);
  };

  const tit2 = frame('TIT2', Buffer.concat([Buffer.from([3]), Buffer.from('Echoes', 'utf8')]));
  const tpe1 = frame('TPE1', Buffer.concat([Buffer.from([3]), Buffer.from('OpenBento', 'utf8')]));
  const fakePng = Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    Buffer.alloc(96, 0x42),
  ]);
  const apic = frame(
    'APIC',
    Buffer.concat([
      Buffer.from([0]),
      Buffer.from('image/png\0', 'ascii'),
      Buffer.from([3]),
      Buffer.from('\0', 'ascii'),
      fakePng,
    ]),
  );

  const body = Buffer.concat([tit2, tpe1, apic]);
  const mp3 = Buffer.concat([
    Buffer.from('ID3'),
    Buffer.from([3, 0, 0]),
    synchsafe(body.length),
    body,
  ]);

  const meta = extractAudioMetadata(mp3);
  assert.equal(meta.title, 'Echoes');
  assert.equal(meta.artist, 'OpenBento');
  assert.ok(meta.cover);
  assert.equal(meta.cover.ext, 'png');
  assert.equal(meta.cover.mime, 'image/png');
  assert.equal(meta.cover.data.length, fakePng.length);
});

test('extractAudioMetadata parses synthetic FLAC VORBIS_COMMENT and PICTURE', () => {
  const blockHeader = (type: number, isLast: boolean, len: number) =>
    Buffer.from([
      (isLast ? 0x80 : 0) | (type & 0x7f),
      (len >> 16) & 0xff,
      (len >> 8) & 0xff,
      len & 0xff,
    ]);

  const vendor = Buffer.from('test', 'utf8');
  const comments = ['TITLE=Starlight', 'ARTIST=Nova'].map((s) => Buffer.from(s, 'utf8'));
  const vParts: Buffer[] = [];
  const vLen = Buffer.alloc(4);
  vLen.writeUInt32LE(vendor.length, 0);
  vParts.push(vLen, vendor);
  const cCount = Buffer.alloc(4);
  cCount.writeUInt32LE(comments.length, 0);
  vParts.push(cCount);
  for (const c of comments) {
    const l = Buffer.alloc(4);
    l.writeUInt32LE(c.length, 0);
    vParts.push(l, c);
  }
  const vorbisBlock = Buffer.concat(vParts);

  const fakeJpg = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(96, 0x11)]);
  const mime = Buffer.from('image/jpeg', 'ascii');
  const picHeader = Buffer.alloc(4 + 4 + mime.length + 4 + 16 + 4);
  let p = 0;
  picHeader.writeUInt32BE(3, p);
  p += 4;
  picHeader.writeUInt32BE(mime.length, p);
  p += 4;
  mime.copy(picHeader, p);
  p += mime.length;
  picHeader.writeUInt32BE(0, p);
  p += 4 + 16;
  picHeader.writeUInt32BE(fakeJpg.length, p);
  const picBlock = Buffer.concat([picHeader, fakeJpg]);

  const flac = Buffer.concat([
    Buffer.from('fLaC', 'ascii'),
    blockHeader(4, false, vorbisBlock.length),
    vorbisBlock,
    blockHeader(6, true, picBlock.length),
    picBlock,
  ]);

  const meta = extractAudioMetadata(flac);
  assert.equal(meta.title, 'Starlight');
  assert.equal(meta.artist, 'Nova');
  assert.ok(meta.cover);
  assert.equal(meta.cover.ext, 'jpg');
  assert.equal(meta.cover.mime, 'image/jpeg');
  assert.equal(meta.cover.data.length, fakeJpg.length);
});

test('injectSeoIntoHtml injects real TDK, OG, canonical, JSON-LD, noscript and is idempotent', () => {
  const baseHtml = `<!doctype html>
<html lang="zh-CN">
  <head>
    <title>Old</title>
    <meta name="description" content="Old desc" />
  </head>
  <body>
    <div id="root"></div>
  </body>
</html>`;

  const config = {
    profile: {
      name: 'OpenBento</script><script>alert(1)</script>',
      avatar: '/uploads/avatar.jpg',
      bio: ['DaVinci Colorist', 'Base in Beijing'],
    },
    sections: [
      {
        items: [
          {
            widget: 'github',
            data: { profileUrl: 'https://github.com/openbento', name: 'OpenBento GitHub' },
          },
          {
            widget: 'link',
            data: { url: 'https://example.com', title: 'Example Site' },
          },
          {
            widget: 'x',
            data: { profileUrl: 'javascript:alert(1)', name: 'Bad Link' },
          },
        ],
      },
    ],
  };

  const once = injectSeoIntoHtml(baseHtml, config, 'https://openbento.example/');
  const twice = injectSeoIntoHtml(once, config, 'https://openbento.example/');
  assert.equal(twice, once, 'injectSeoIntoHtml should be idempotent');

  assert.ok(once.includes('<link rel="canonical" href="https://openbento.example/" />'));
  assert.ok(once.includes('property="og:type" content="profile"'));
  assert.ok(once.includes('property="og:image" content="https://openbento.example/uploads/avatar.jpg"'));
  assert.ok(once.includes('name="twitter:card" content="summary_large_image"'));
  assert.ok(!once.includes('</script><script>alert(1)</script>'));
  assert.ok(once.includes('<noscript><main><h1>'));
  assert.ok(once.includes('https://github.com/openbento'));
  assert.ok(once.includes('https://example.com'));
  assert.ok(!once.includes('javascript:alert(1)'));

  const jsonLdMatch = once.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
  assert.ok(jsonLdMatch, 'Expected JSON-LD script block');
  const jsonLd = JSON.parse(jsonLdMatch[1]);
  assert.equal(jsonLd['@type'], 'ProfilePage');
  assert.equal(jsonLd.mainEntity['@type'], 'Person');
  assert.deepEqual(jsonLd.mainEntity.sameAs, ['https://github.com/openbento']);
  assert.equal(jsonLd.mainEntity.image, 'https://openbento.example/uploads/avatar.jpg');
});

test('buildRobotsTxt and buildSitemapXml produce valid outputs', () => {
  const robots = buildRobotsTxt('https://openbento.example/');
  assert.ok(robots.includes('User-agent: *'));
  assert.ok(robots.includes('Disallow: /__bento/'));
  assert.ok(robots.includes('Sitemap: https://openbento.example/sitemap.xml'));

  const sitemap = buildSitemapXml('https://openbento.example/', '2026-12-22');
  assert.ok(sitemap.includes('<loc>https://openbento.example/</loc>'));
  assert.ok(sitemap.includes('<lastmod>2026-12-22</lastmod>'));
});

test('isAllowedMediaContentType enforces image/video allowlist and blocks XSS types', () => {
  assert.equal(isAllowedMediaContentType('image/png; charset=binary').ok, true);
  assert.equal(isAllowedMediaContentType('image/svg+xml').ok, true);
  assert.equal(isAllowedMediaContentType('video/mp4', false).ok, false);
  assert.equal(isAllowedMediaContentType('video/mp4', true).ok, true);

  assert.equal(isAllowedMediaContentType('text/html; charset=utf-8').ok, false);
  assert.equal(isAllowedMediaContentType('application/javascript').ok, false);
  assert.equal(isAllowedMediaContentType('application/xhtml+xml').ok, false);
  assert.equal(isAllowedMediaContentType('text/xml').ok, false);
});

test('createRateLimiter enforces max requests per window and resets after expiry', () => {
  const limiter = createRateLimiter({ windowMs: 10_000, max: 2 });
  assert.equal(limiter.check('1.2.3.4', 1000).allowed, true);
  assert.equal(limiter.check('1.2.3.4', 2000).allowed, true);
  const blocked = limiter.check('1.2.3.4', 3000);
  assert.equal(blocked.allowed, false);
  assert.ok(blocked.retryAfterSec >= 1);

  // Different IP is unaffected
  assert.equal(limiter.check('5.6.7.8', 3000).allowed, true);

  // After window expires, resets
  assert.equal(limiter.check('1.2.3.4', 12_000).allowed, true);
});

test('extractUrlFromText pulls clean http(s) URLs from share copy', () => {
  assert.equal(
    extractUrlFromText('7.61 复制打开抖音，看看【北京初雪】https://v.douyin.com/iABC123/，真好看！'),
    'https://v.douyin.com/iABC123/',
  );
  assert.equal(
    extractUrlFromText('分享一首歌给你：https://music.163.com/song?id=123456).'),
    'https://music.163.com/song?id=123456',
  );
  assert.equal(
    extractUrlFromText('「小红书」https://xhslink.com/abc123 快来看看吧'),
    'https://xhslink.com/abc123',
  );
  assert.equal(extractUrlFromText('没有链接的纯文本'), null);
  assert.equal(extractUrlFromText('javascript:alert(1)'), null);
});
