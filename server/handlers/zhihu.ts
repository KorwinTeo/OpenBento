import type { IncomingMessage, ServerResponse } from 'node:http';

interface ZhihuWidgetData {
  url: string;
  handle?: string;
  name: string;
  headline?: string;
  followers?: number;
  voteups?: number;
  answers?: number;
  articles?: number;
}

const DESKTOP_UA =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36';

function extractUrlFromText(input: string): string | null {
  const match = input.match(/https?:\/\/[^\s"'<>()（）【】《》，。！？、]+/i);
  if (!match) return null;
  return match[0].replace(/[.,;!?】）》]+$/g, '');
}

function stripHtml(html: string): string {
  return html
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/<[^>]+>/g, '')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

export async function handleZhihuRequest(
  req: IncomingMessage,
  res: ServerResponse,
) {
  res.setHeader('Content-Type', 'application/json');
  const reqUrl = new URL(req.url || '', 'http://localhost');
  const rawInput = (reqUrl.searchParams.get('url') || '').trim();
  const extracted = extractUrlFromText(rawInput) ?? rawInput;

  if (!extracted) {
    res.statusCode = 200;
    res.end(JSON.stringify({ ok: false, error: 'Missing url' }));
    return;
  }

  let parsed: URL;
  try {
    parsed = new URL(
      /^https?:\/\//i.test(extracted) ? extracted : `https://${extracted}`,
    );
  } catch {
    res.statusCode = 200;
    res.end(JSON.stringify({ ok: false, error: 'Invalid URL' }));
    return;
  }

  const host = parsed.hostname.toLowerCase();
  if (host !== 'zhihu.com' && !host.endsWith('.zhihu.com')) {
    res.statusCode = 200;
    res.end(JSON.stringify({ ok: false, error: 'Not a Zhihu URL' }));
    return;
  }

  const parts = parsed.pathname.split('/').filter(Boolean);

  // 1) Zhuanlan column: zhuanlan.zhihu.com/{slug} (excluding /p/{id})
  if (host === 'zhuanlan.zhihu.com' && parts[0] && parts[0].toLowerCase() !== 'p') {
    const slug = decodeURIComponent(parts[0]);
    const canonicalUrl = `https://zhuanlan.zhihu.com/${encodeURIComponent(slug)}`;
    try {
      const apiRes = await fetch(
        `https://zhuanlan.zhihu.com/api/columns/${encodeURIComponent(slug)}`,
        {
          headers: { 'User-Agent': DESKTOP_UA, Accept: 'application/json' },
          signal: AbortSignal.timeout(6000),
        },
      );
      if (apiRes.ok) {
        const j = (await apiRes.json()) as {
          title?: string;
          intro?: string;
          followers?: number;
          articles_count?: number;
        };
        if (j.title) {
          const data: ZhihuWidgetData = {
            url: canonicalUrl,
            handle: slug,
            name: j.title.trim(),
            headline: j.intro ? stripHtml(j.intro) : undefined,
            followers: typeof j.followers === 'number' ? j.followers : undefined,
            articles:
              typeof j.articles_count === 'number' ? j.articles_count : undefined,
          };
          res.statusCode = 200;
          res.end(JSON.stringify({ ok: true, data }));
          return;
        }
      }
    } catch {
      // Fall through to partial fallback
    }

    res.statusCode = 200;
    res.end(
      JSON.stringify({
        ok: true,
        partial: true,
        data: {
          url: canonicalUrl,
          handle: slug,
          name: slug,
        } satisfies ZhihuWidgetData,
      }),
    );
    return;
  }

  // 2) Member profile: www.zhihu.com/people/{token} or /org/{token}
  const tokenMatch = parsed.pathname.match(/^\/(?:people|org)\/([^/?#]+)/i);
  const token = tokenMatch?.[1] ? decodeURIComponent(tokenMatch[1]) : undefined;
  const kind = parsed.pathname.toLowerCase().startsWith('/org/') ? 'org' : 'people';
  const canonicalUrl = token
    ? `https://www.zhihu.com/${kind}/${encodeURIComponent(token)}`
    : parsed.toString();

  if (token) {
    try {
      const apiRes = await fetch(
        `https://www.zhihu.com/api/v4/members/${encodeURIComponent(token)}?include=follower_count,headline,voteup_count,answer_count,articles_count,description`,
        {
          headers: {
            'User-Agent': DESKTOP_UA,
            Accept: 'application/json',
          },
          signal: AbortSignal.timeout(6000),
        },
      );
      if (apiRes.ok) {
        const j = (await apiRes.json()) as {
          name?: string;
          url_token?: string;
          headline?: string;
          description?: string;
          follower_count?: number;
          voteup_count?: number;
          answer_count?: number;
          articles_count?: number;
        };
        if (j.name) {
          const cleanHeadline = j.headline
            ? stripHtml(j.headline)
            : j.description
              ? stripHtml(j.description)
              : undefined;
          const data: ZhihuWidgetData = {
            url: canonicalUrl,
            handle: j.url_token || token,
            name: j.name.trim(),
            headline: cleanHeadline || undefined,
            followers:
              typeof j.follower_count === 'number' ? j.follower_count : undefined,
            voteups:
              typeof j.voteup_count === 'number' ? j.voteup_count : undefined,
            answers:
              typeof j.answer_count === 'number' ? j.answer_count : undefined,
            articles:
              typeof j.articles_count === 'number' ? j.articles_count : undefined,
          };
          res.statusCode = 200;
          res.end(JSON.stringify({ ok: true, data }));
          return;
        }
      }
    } catch {
      // Fall through to partial fallback
    }
  }

  res.statusCode = 200;
  res.end(
    JSON.stringify({
      ok: true,
      partial: true,
      data: {
        url: canonicalUrl,
        handle: token,
        name: token || '知乎',
      } satisfies ZhihuWidgetData,
    }),
  );
}
