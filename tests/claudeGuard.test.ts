import test from 'node:test';
import assert from 'node:assert/strict';
import { isAnthropicBotUserAgent } from '../server/claudeGuard.ts';
import { buildRobotsTxt } from '../server/seo.ts';
import {
  parseClaudeBotCidrs,
  renderNginxBlockConf,
} from '../scripts/sync-claude-ips.mjs';

test('isAnthropicBotUserAgent matches Claude / Anthropic crawlers and allows normal UAs', () => {
  const blocked = [
    'Mozilla/5.0 compatible; ClaudeBot/1.0; +claudebot@anthropic.com',
    'Claude-SearchBot/1.0',
    'Claude-User/1.0',
    'Claude-Web/1.0',
    'anthropic-ai',
  ];
  for (const ua of blocked) {
    assert.equal(isAnthropicBotUserAgent(ua), true, `Expected blocked: ${ua}`);
  }

  const allowed = [
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36',
    'Googlebot/2.1 (+http://www.google.com/bot.html)',
    '',
    undefined,
  ];
  for (const ua of allowed) {
    assert.equal(isAnthropicBotUserAgent(ua), false, `Expected allowed: ${ua}`);
  }
});

test('buildRobotsTxt explicitly disallows Anthropic bots', () => {
  const robots = buildRobotsTxt('https://openbento.example/');
  for (const agent of ['ClaudeBot', 'Claude-SearchBot', 'Claude-User', 'Claude-Web', 'anthropic-ai']) {
    assert.ok(robots.includes(`User-agent: ${agent}\nDisallow: /`));
  }
  assert.ok(robots.includes('User-agent: *\nAllow: /'));
});

test('parseClaudeBotCidrs extracts unique valid CIDRs across formats', () => {
  const fromPrefixes = parseClaudeBotCidrs({
    prefixes: [
      { ipv4Prefix: '160.79.104.0/21' },
      { ipv6Prefix: '2607:6bc0::/48' },
      { ipv4Prefix: '160.79.104.0/21' },
      { ipv4Prefix: 'not-a-cidr' },
    ],
  });
  assert.deepEqual(fromPrefixes, ['160.79.104.0/21', '2607:6bc0::/48']);

  const fromSplit = parseClaudeBotCidrs({
    ipv4: ['1.2.3.0/24'],
    ipv6: ['2001:db8::/32'],
  });
  assert.deepEqual(fromSplit, ['1.2.3.0/24', '2001:db8::/32']);
});

test('renderNginxBlockConf includes UA block, headers, and deny CIDR directives', () => {
  const conf = renderNginxBlockConf(['160.79.104.0/21'], '2026-12-23T00:00:00.000Z');
  assert.ok(conf.includes('return 403;'));
  assert.ok(conf.includes('TDM-Reservation "1"'));
  assert.ok(conf.includes('deny 160.79.104.0/21;'));
});
