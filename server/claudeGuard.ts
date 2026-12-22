export const ANTHROPIC_BOT_USER_AGENTS = [
  'ClaudeBot',
  'Claude-SearchBot',
  'Claude-User',
  'Claude-Web',
  'anthropic-ai',
] as const;

const ANTHROPIC_UA_RE = new RegExp(
  `(${ANTHROPIC_BOT_USER_AGENTS.map((ua) => ua.replace(/-/g, '\\-')).join('|')})`,
  'i',
);

export const ANTHROPIC_ROBOTS_LINES: readonly string[] = ANTHROPIC_BOT_USER_AGENTS.flatMap(
  (ua) => [`User-agent: ${ua}`, 'Disallow: /', ''],
);

export function isAnthropicBotUserAgent(
  userAgent?: string | string[] | null,
): boolean {
  if (!userAgent) return false;
  const value = Array.isArray(userAgent) ? userAgent.join(' ') : userAgent;
  return ANTHROPIC_UA_RE.test(value);
}
