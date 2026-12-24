import test from 'node:test';
import assert from 'node:assert/strict';
import {
  detectMediaKindFromUrl,
  isExternalMediaUrl,
  normalizeMediaUrl,
} from '../src/widgets/media/mediaUrl.ts';
import { isDirectAudioUrl } from '../src/widgets/music/fetchMusicData.ts';

test('normalizeMediaUrl accepts http(s) URLs and root-relative paths', () => {
  assert.equal(
    normalizeMediaUrl('  https://cdn.3aux.com/demo.mp4?v=1  '),
    'https://cdn.3aux.com/demo.mp4?v=1',
  );
  assert.equal(
    normalizeMediaUrl('http://example.com/photo.webp'),
    'http://example.com/photo.webp',
  );
  assert.equal(normalizeMediaUrl('/uploads/cover.webp'), '/uploads/cover.webp');
});

test('normalizeMediaUrl rejects empty, protocol-relative, and unsafe schemes', () => {
  assert.equal(normalizeMediaUrl(''), null);
  assert.equal(normalizeMediaUrl('   '), null);
  assert.equal(normalizeMediaUrl('//cdn.example.com/a.png'), null);
  assert.equal(normalizeMediaUrl('javascript:alert(1)'), null);
  assert.equal(normalizeMediaUrl('data:image/png;base64,abc'), null);
  assert.equal(normalizeMediaUrl('blob:https://www.3aux.com/123'), null);
  assert.equal(normalizeMediaUrl('not-a-url'), null);
});

test('detectMediaKindFromUrl handles query strings, uppercase, and extensionless URLs', () => {
  assert.equal(detectMediaKindFromUrl('https://cdn.3aux.com/clip.mp4'), 'video');
  assert.equal(detectMediaKindFromUrl('https://cdn.3aux.com/clip.MP4?token=abc#t=2'), 'video');
  assert.equal(detectMediaKindFromUrl('https://cdn.3aux.com/stream.m3u8?exp=123'), 'video');
  assert.equal(detectMediaKindFromUrl('https://cdn.3aux.com/clip.webm'), 'video');
  assert.equal(detectMediaKindFromUrl('https://cdn.3aux.com/photo.webp?w=800'), 'image');
  assert.equal(detectMediaKindFromUrl('https://cdn.3aux.com/media/12345'), 'image');
});

test('isExternalMediaUrl identifies http(s) URLs only', () => {
  assert.equal(isExternalMediaUrl('https://cdn.3aux.com/a.webp'), true);
  assert.equal(isExternalMediaUrl('HTTP://example.com/a.mp4'), true);
  assert.equal(isExternalMediaUrl('/uploads/a.webp'), false);
  assert.equal(isExternalMediaUrl('data:image/png;base64,abc'), false);
  assert.equal(isExternalMediaUrl(undefined), false);
});

test('isDirectAudioUrl accepts audio URLs and paths and rejects unsafe or non-audio URLs', () => {
  assert.equal(isDirectAudioUrl('https://cdn.400750.xyz/audio/song.mp3'), true);
  assert.equal(isDirectAudioUrl('https://cdn.400750.xyz/audio/track.M4A?v=1#t=10'), true);
  assert.equal(isDirectAudioUrl('https://cdn.400750.xyz/audio/lossless.flac'), true);
  assert.equal(isDirectAudioUrl('https://cdn.400750.xyz/audio/voice.ogg'), true);
  assert.equal(isDirectAudioUrl('/uploads/demo.opus'), true);
  assert.equal(isDirectAudioUrl('//cdn.400750.xyz/audio/song.mp3'), false);
  assert.equal(isDirectAudioUrl('javascript:alert(1)'), false);
  assert.equal(isDirectAudioUrl('https://cdn.400750.xyz/image/photo.webp'), false);
  assert.equal(isDirectAudioUrl('https://music.163.com/#/song?id=12345'), false);
});
