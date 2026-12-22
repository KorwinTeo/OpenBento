import type { IncomingMessage, ServerResponse } from 'node:http';

interface WeiboPost {
  id: string;
  text: string;
  image?: string;
  likes?: number;
  comments?: number;
  url?: string;
}

interface WeiboWidgetData {
  url: string;
  uid?: string;
  handle?: string;
  name: string;
  bio?: string;
  followers?: number;
  posts?: WeiboPost[];
}

const MOBILE_UA =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1';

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
    .trim();
}

export async function handleWeiboRequest(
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

  try {
    const parsed = new URL(
      /^https?:\/\//i.test(extracted) ? extracted : `https://${extracted}`,
    );
    const path = parsed.pathname;

    const uidMatch =
      path.match(/^\/u\/(\d+)/) ?? path.match(/^\/profile\/(\d+)/);
    const uid = uidMatch?.[1];
    const seg = path.split('/').filter(Boolean)[0];
    const handle = uid
      ? undefined
      : seg && !['n', 'p', 'u', 'profile'].includes(seg.toLowerCase())
        ? seg
        : path.match(/^\/n\/([^/?#]+)/)?.[1]
          ? decodeURIComponent(path.match(/^\/n\/([^/?#]+)/)![1])
          : undefined;

    const canonicalUrl = uid
      ? `https://weibo.com/u/${uid}`
      : parsed.toString();

    if (uid) {
      try {
        const apiRes = await fetch(
          `https://m.weibo.cn/api/container/getIndex?type=uid&value=${uid}`,
          {
            headers: {
              'User-Agent': MOBILE_UA,
              Referer: `https://m.weibo.cn/u/${uid}`,
              'X-Requested-With': 'XMLHttpRequest',
            },
            signal: AbortSignal.timeout(6000),
          },
        );
        if (apiRes.ok) {
          const text = await apiRes.text();
          if (text.trim().startsWith('{')) {
            const json = JSON.parse(text) as {
              ok?: number;
              data?: {
                userInfo?: {
                  screen_name?: string;
                  description?: string;
                  followers_count?: number;
                };
                tabsInfo?: {
                  tabs?: Array<{ tab_type?: string; containerid?: string }>;
                };
              };
            };
            const u = json.data?.userInfo;
            if (u?.screen_name) {
              let posts: WeiboPost[] = [];
              const tabId = json.data?.tabsInfo?.tabs?.find(
                (t) => t.tab_type === 'weibo',
              )?.containerid;
              if (tabId) {
                const postRes = await fetch(
                  `https://m.weibo.cn/api/container/getIndex?type=uid&value=${uid}&containerid=${encodeURIComponent(tabId)}`,
                  {
                    headers: {
                      'User-Agent': MOBILE_UA,
                      Referer: `https://m.weibo.cn/u/${uid}`,
                      'X-Requested-With': 'XMLHttpRequest',
                    },
                    signal: AbortSignal.timeout(6000),
                  },
                ).catch(() => null);
                if (postRes?.ok) {
                  const pt = await postRes.text();
                  if (pt.trim().startsWith('{')) {
                    const pj = JSON.parse(pt) as {
                      data?: {
                        cards?: Array<{
                          card_type?: number;
                          scheme?: string;
                          mblog?: {
                            id?: string;
                            text?: string;
                            bmiddle_pic?: string;
                            thumbnail_pic?: string;
                            attitudes_count?: number;
                            comments_count?: number;
                          };
                        }>;
                      };
                    };
                    posts = (pj.data?.cards ?? [])
                      .filter((c) => c.card_type === 9 && c.mblog?.id)
                      .slice(0, 4)
                      .map((c) => ({
                        id: c.mblog!.id!,
                        text: stripHtml(c.mblog!.text || ''),
                        image: (
                          c.mblog!.bmiddle_pic ||
                          c.mblog!.thumbnail_pic ||
                          undefined
                        )?.replace(/^http:\/\//i, 'https://'),
                        likes: c.mblog!.attitudes_count,
                        comments: c.mblog!.comments_count,
                        url:
                          c.scheme ||
                          `https://m.weibo.cn/detail/${c.mblog!.id}`,
                      }));
                  }
                }
              }

              const data: WeiboWidgetData = {
                url: canonicalUrl,
                uid,
                name: u.screen_name,
                bio: u.description?.trim() || undefined,
                followers:
                  typeof u.followers_count === 'number'
                    ? u.followers_count
                    : undefined,
                posts: posts.length > 0 ? posts : undefined,
              };
              res.statusCode = 200;
              res.end(JSON.stringify({ ok: true, data }));
              return;
            }
          }
        }
      } catch {
        // Respect Weibo anti-scraping (e.g., 432 / Visitor System) and return partial fallback
      }
    }

    res.statusCode = 200;
    res.end(
      JSON.stringify({
        ok: true,
        partial: true,
        data: {
          url: canonicalUrl,
          uid,
          handle,
          name: handle || '微博',
        } satisfies WeiboWidgetData,
      }),
    );
  } catch {
    res.statusCode = 200;
    res.end(JSON.stringify({ ok: false, error: 'Request failed' }));
  }
}
