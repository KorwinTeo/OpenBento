import type { IncomingMessage, ServerResponse } from 'node:http';
import http from 'node:http';
import https from 'node:https';
import tls from 'node:tls';
import {
  decodeHtmlEntities,
  detectSystemProxy,
  fetchTextWithProxy,
} from '../proxyFetch.ts';

type TiktokPlatform = 'tiktok' | 'douyin';

interface TiktokWidgetData {
  platform: TiktokPlatform;
  url: string;
  handle: string;
  name: string;
  bio?: string;
  avatar?: string;
  followers?: number;
  likes?: number;
}

const BOT_UA = 'facebookexternalhit/1.1';
const MOBILE_UA =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1';

function extractUrlFromText(input: string): string | null {
  const match = input.match(/https?:\/\/[^\s"'<>()（）【】《》，。！？、]+/i);
  if (!match) return null;
  return match[0].replace(/[.,;!?】）》]+$/g, '');
}

function parseCompactCount(raw?: string): number | undefined {
  if (!raw) return undefined;
  const cleaned = raw.replace(/,/g, '').trim();
  const m = cleaned.match(/^([\d.]+)\s*([kmbw万亿])?$/i);
  if (!m) return undefined;
  const base = Number(m[1]);
  if (!Number.isFinite(base)) return undefined;
  const unit = (m[2] || '').toLowerCase();
  if (unit === 'b') return Math.round(base * 1_000_000_000);
  if (unit === '亿') return Math.round(base * 100_000_000);
  if (unit === 'm') return Math.round(base * 1_000_000);
  if (unit === 'w' || unit === '万') return Math.round(base * 10_000);
  if (unit === 'k') return Math.round(base * 1_000);
  return Math.round(base);
}

function extractMeta(html: string, key: string): string | undefined {
  const escaped = key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const p1 = new RegExp(
    `<meta[^>]+(?:property|name)=["']${escaped}["'][^>]+content=["']([^"']+)["']`,
    'i',
  );
  const p2 = new RegExp(
    `<meta[^>]+content=["']([^"']+)["'][^>]+(?:property|name)=["']${escaped}["']`,
    'i',
  );
  const raw = html.match(p1)?.[1] ?? html.match(p2)?.[1];
  return raw ? decodeHtmlEntities(raw.trim()) : undefined;
}

function resolveProxyRedirect(rawUrl: string, maxHops = 4): Promise<string> {
  const step = (current: string): Promise<string | null> =>
    new Promise((resolve) => {
      try {
        const target = new URL(current);
        const proxyUrl = detectSystemProxy();
        if (!proxyUrl || target.protocol !== 'https:') {
          fetch(current, {
            method: 'GET',
            redirect: 'manual',
            headers: { 'User-Agent': BOT_UA },
            signal: AbortSignal.timeout(5000),
          })
            .then((r) => {
              const loc = r.headers.get('location');
              r.body?.cancel().catch(() => {});
              resolve(loc ? new URL(loc, current).toString() : null);
            })
            .catch(() => resolve(null));
          return;
        }
        const proxy = new URL(proxyUrl);
        const c = http.request({
          host: proxy.hostname,
          port: Number(proxy.port) || 80,
          method: 'CONNECT',
          path: `${target.hostname}:${target.port || 443}`,
          timeout: 5000,
        });
        c.on('timeout', () => {
          c.destroy();
          resolve(null);
        });
        c.on('error', () => resolve(null));
        c.on('connect', (res, socket) => {
          if (res.statusCode !== 200) {
            socket.destroy();
            resolve(null);
            return;
          }
          const tlsSock = tls.connect({ socket, servername: target.hostname });
          const req = https.request(
            {
              hostname: target.hostname,
              path: target.pathname + target.search,
              method: 'GET',
              headers: { Host: target.hostname, 'User-Agent': BOT_UA },
              createConnection: () => tlsSock,
              timeout: 5000,
            },
            (resp) => {
              resp.resume();
              if (
                resp.statusCode &&
                resp.statusCode >= 300 &&
                resp.statusCode < 400 &&
                resp.headers.location
              ) {
                resolve(new URL(resp.headers.location, current).toString());
              } else {
                resolve(null);
              }
            },
          );
          req.on('timeout', () => {
            req.destroy();
            resolve(null);
          });
          req.on('error', () => resolve(null));
          req.end();
        });
        c.end();
      } catch {
        resolve(null);
      }
    });

  return (async () => {
    let curr = rawUrl;
    for (let i = 0; i < maxHops; i++) {
      const next = await step(curr);
      if (!next || next === curr) break;
      curr = next;
    }
    return curr;
  })();
}

async function resolveDirectRedirect(rawUrl: string, maxHops = 5): Promise<string> {
  let curr = rawUrl;
  for (let i = 0; i < maxHops; i++) {
    try {
      const res = await fetch(curr, {
        method: 'GET',
        redirect: 'manual',
        headers: { 'User-Agent': MOBILE_UA },
        signal: AbortSignal.timeout(5000),
      });
      const loc = res.headers.get('location');
      res.body?.cancel().catch(() => {});
      if (!loc || res.status < 300 || res.status >= 400) break;
      const next = new URL(loc, curr).toString();
      if (next === curr) break;
      curr = next;
    } catch {
      break;
    }
  }
  return curr;
}

async function resolveTikTok(parsed: URL): Promise<TiktokWidgetData> {
  let targetUrl = parsed.toString();
  const host = parsed.hostname.toLowerCase();
  if (host === 'vm.tiktok.com' || host === 'vt.tiktok.com') {
    targetUrl = await resolveProxyRedirect(targetUrl);
  }
  const finalParsed = new URL(targetUrl);

  // Video URL -> oEmbed
  if (finalParsed.pathname.includes('/video/')) {
    try {
      const oembedRes = await fetchTextWithProxy(
        `https://www.tiktok.com/oembed?url=${encodeURIComponent(finalParsed.toString())}`,
        { 'User-Agent': BOT_UA },
        6000,
      );
      if (oembedRes.ok) {
        const json = JSON.parse(oembedRes.text) as {
          title?: string;
          author_name?: string;
          author_unique_id?: string;
          author_url?: string;
          thumbnail_url?: string;
        };
        const handle =
          json.author_unique_id ||
          json.author_url?.match(/@([^/?#]+)/)?.[1] ||
          'tiktok';
        return {
          platform: 'tiktok',
          url: json.author_url || finalParsed.toString(),
          handle,
          name: json.author_name || handle,
          bio: json.title?.trim() || undefined,
          avatar: json.thumbnail_url || undefined,
        };
      }
    } catch {
      // Fall through to profile/meta parsing
    }
  }

  const handleMatch = finalParsed.pathname.match(/@([^/?#]+)/);
  const handle = handleMatch?.[1] || 'tiktok';
  const canonicalUrl = `https://www.tiktok.com/@${handle}`;

  try {
    const res = await fetchTextWithProxy(
      canonicalUrl,
      { 'User-Agent': BOT_UA, 'Accept-Language': 'en-US,en;q=0.9' },
      7000,
    );
    if (res.ok) {
      const html = res.text;
      const ogTitle =
        extractMeta(html, 'og:title') ??
        html.match(/<title[^>]*>([^<]+)<\/title>/i)?.[1] ??
        '';
      const name = ogTitle.replace(/\s+on\s+TikTok.*$/i, '').trim() || handle;
      const ogDesc = extractMeta(html, 'og:description') ?? '';
      const followers = parseCompactCount(
        ogDesc.match(/([\d.,]+[KMB]?)\s*Followers/i)?.[1],
      );
      const likes = parseCompactCount(
        ogDesc.match(/([\d.,]+[KMB]?)\s*Likes/i)?.[1],
      );
      const bioPart = ogDesc.includes(' - ')
        ? ogDesc.split(' - ').slice(1).join(' - ').trim()
        : undefined;
      const avatar = extractMeta(html, 'og:image');

      return {
        platform: 'tiktok',
        url: canonicalUrl,
        handle,
        name,
        bio: bioPart || undefined,
        avatar: avatar || undefined,
        followers,
        likes,
      };
    }
  } catch {
    // Fallback below
  }

  return {
    platform: 'tiktok',
    url: canonicalUrl,
    handle,
    name: handle,
  };
}

async function resolveDouyin(parsed: URL): Promise<TiktokWidgetData> {
  let targetUrl = parsed.toString();
  const host = parsed.hostname.toLowerCase();
  if (host === 'v.douyin.com' || host.endsWith('iesdouyin.com')) {
    targetUrl = await resolveDirectRedirect(targetUrl);
  }

  // Extract `sec_uid` for Douyin user profile links (`/user/{secUid}`, `/share/user/{secUid}`, `?sec_uid=...`)
  let finalParsed: URL | null = null;
  try {
    finalParsed = new URL(targetUrl);
  } catch {
    finalParsed = null;
  }
  const secUid =
    finalParsed?.pathname.match(/\/(?:share\/)?user\/([^/?#]+)/)?.[1] ??
    finalParsed?.searchParams.get('sec_uid') ??
    null;

  if (secUid) {
    try {
      const apiRes = await fetch(
        `https://www.iesdouyin.com/web/api/v2/user/info/?sec_uid=${encodeURIComponent(secUid)}`,
        {
          headers: { 'User-Agent': MOBILE_UA },
          signal: AbortSignal.timeout(7000),
        },
      );
      if (apiRes.ok) {
        const json = (await apiRes.json()) as {
          status_code?: number;
          user_info?: {
            nickname?: string;
            unique_id?: string;
            short_id?: string;
            signature?: string;
            follower_count?: number;
            mplatform_followers_count?: number;
            total_favorited?: number | string;
            avatar_larger?: { url_list?: string[] };
            avatar_medium?: { url_list?: string[] };
            avatar_thumb?: { url_list?: string[] };
          };
        };
        const u = json.user_info;
        if (u?.nickname) {
          const totalFav = Number(u.total_favorited);
          const shortHandle = u.short_id && u.short_id !== '0' ? u.short_id : '';
          return {
            platform: 'douyin',
            url: `https://www.douyin.com/user/${secUid}`,
            handle: u.unique_id || shortHandle,
            name: u.nickname,
            bio: u.signature?.trim() || undefined,
            avatar:
              u.avatar_larger?.url_list?.[0] ||
              u.avatar_medium?.url_list?.[0] ||
              u.avatar_thumb?.url_list?.[0] ||
              undefined,
            followers: u.mplatform_followers_count || u.follower_count || undefined,
            likes: Number.isFinite(totalFav) && totalFav > 0 ? totalFav : undefined,
          };
        }
      }
    } catch {
      // Fall through to HTML parsing
    }
  }

  let name = '抖音创作者';
  let handle = '';
  let bio: string | undefined;
  let avatar: string | undefined;
  let followers: number | undefined;
  let likes: number | undefined;

  try {
    const res = await fetch(targetUrl, {
      headers: { 'User-Agent': MOBILE_UA, 'Accept-Language': 'zh-CN,zh;q=0.9' },
      redirect: 'follow',
      signal: AbortSignal.timeout(7000),
    });
    if (res.ok) {
      const html = await res.text();

      // Prefer structured `window._ROUTER_DATA` for Douyin video/user share pages
      const routerMatch = html.match(
        /window\._ROUTER_DATA\s*=\s*(\{[\s\S]*?\})\s*;?\s*<\/script>/,
      );
      if (routerMatch) {
        try {
          const routerJson = JSON.parse(routerMatch[1]) as {
            loaderData?: Record<
              string,
              {
                videoInfoRes?: {
                  item_list?: Array<{
                    desc?: string;
                    author?: {
                      nickname?: string;
                      unique_id?: string;
                      short_id?: string;
                      signature?: string;
                      avatar_larger?: { url_list?: string[] };
                      avatar_thumb?: { url_list?: string[] };
                    };
                    video?: {
                      cover?: { url_list?: string[] };
                    };
                    statistics?: {
                      digg_count?: number;
                    };
                  }>;
                };
                userInfoRes?: {
                  user_info?: {
                    nickname?: string;
                    unique_id?: string;
                    short_id?: string;
                    signature?: string;
                    follower_count?: number;
                    mplatform_followers_count?: number;
                    total_favorited?: number | string;
                    avatar_larger?: { url_list?: string[] };
                    avatar_medium?: { url_list?: string[] };
                  };
                };
              }
            >;
          };
          const loaders = Object.values(routerJson.loaderData ?? {});
          const videoItem = loaders.find((l) => l?.videoInfoRes?.item_list?.length)
            ?.videoInfoRes?.item_list?.[0];
          if (videoItem) {
            return {
              platform: 'douyin',
              url: targetUrl,
              handle:
                videoItem.author?.unique_id ||
                videoItem.author?.short_id ||
                '',
              name: videoItem.author?.nickname || '抖音创作者',
              bio: videoItem.desc?.trim() || videoItem.author?.signature?.trim() || undefined,
              avatar:
                videoItem.video?.cover?.url_list?.[0] ||
                videoItem.author?.avatar_larger?.url_list?.[0] ||
                videoItem.author?.avatar_thumb?.url_list?.[0] ||
                undefined,
              likes:
                typeof videoItem.statistics?.digg_count === 'number'
                  ? videoItem.statistics.digg_count
                  : undefined,
            };
          }
          const userInfo = loaders.find((l) => l?.userInfoRes?.user_info)
            ?.userInfoRes?.user_info;
          if (userInfo?.nickname) {
            const totalFav = Number(userInfo.total_favorited);
            return {
              platform: 'douyin',
              url: targetUrl,
              handle: userInfo.unique_id || userInfo.short_id || '',
              name: userInfo.nickname,
              bio: userInfo.signature?.trim() || undefined,
              avatar:
                userInfo.avatar_larger?.url_list?.[0] ||
                userInfo.avatar_medium?.url_list?.[0] ||
                undefined,
              followers:
                userInfo.follower_count ||
                userInfo.mplatform_followers_count ||
                undefined,
              likes: Number.isFinite(totalFav) && totalFav > 0 ? totalFav : undefined,
            };
          }
        } catch {
          // Fall through to OG / regex parsing
        }
      }

      const ogTitle =
        extractMeta(html, 'og:title') ??
        html.match(/<title[^>]*>([^<]+)<\/title>/i)?.[1] ??
        '';
      const cleanedTitle = decodeHtmlEntities(ogTitle)
        .replace(/\s*[-–|]\s*抖音.*$/i, '')
        .replace(/的主页.*$/, '')
        .trim();
      if (cleanedTitle && cleanedTitle !== '抖音') name = cleanedTitle;

      const ogDesc = extractMeta(html, 'og:description') ?? '';
      if (ogDesc) {
        followers = parseCompactCount(
          ogDesc.match(/([\d.,]+[wW万亿KkMm]?)\s*粉丝/)?.[1],
        );
        likes = parseCompactCount(
          ogDesc.match(/([\d.,]+[wW万亿KkMm]?)\s*(?:获赞|点赞)/)?.[1],
        );
        bio = ogDesc.length <= 120 ? ogDesc : undefined;
      }

      const ogImg = extractMeta(html, 'og:image');
      if (ogImg && !ogImg.includes('favicon')) avatar = ogImg;

      const nickMatch = html.match(/"nickname"\s*:\s*"([^"]{1,50})"/);
      if (nickMatch?.[1] && name === '抖音创作者') name = nickMatch[1];

      const uidMatch = html.match(/"unique_id"\s*:\s*"([^"]{1,40})"/);
      if (uidMatch?.[1]) handle = uidMatch[1];

      const sigMatch = html.match(/"signature"\s*:\s*"([^"]{1,120})"/);
      if (sigMatch?.[1]) bio = sigMatch[1];

      const fanMatch = html.match(/"(?:follower_count|mplatform_followers_count)"\s*:\s*(\d+)/);
      if (fanMatch?.[1] && !followers) followers = Number(fanMatch[1]);

      const likeMatch = html.match(/"total_favorited"\s*:\s*(\d+)/);
      if (likeMatch?.[1] && !likes) likes = Number(likeMatch[1]);
    }
  } catch {
    // Graceful fallback
  }

  return {
    platform: 'douyin',
    url: targetUrl,
    handle,
    name,
    bio,
    avatar,
    followers,
    likes,
  };
}

function detectPlatform(url: URL): TiktokPlatform | null {
  const host = url.hostname.replace(/^www\./i, '').toLowerCase();
  if (
    host === 'tiktok.com' ||
    host === 'vm.tiktok.com' ||
    host === 'vt.tiktok.com' ||
    host === 'm.tiktok.com'
  ) {
    return 'tiktok';
  }
  if (
    host === 'douyin.com' ||
    host === 'v.douyin.com' ||
    host.endsWith('iesdouyin.com')
  ) {
    return 'douyin';
  }
  return null;
}

export async function handleTiktokRequest(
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
    const platform = detectPlatform(parsed);
    if (!platform) {
      res.statusCode = 200;
      res.end(JSON.stringify({ ok: false, error: 'Unsupported platform' }));
      return;
    }

    const data =
      platform === 'tiktok'
        ? await resolveTikTok(parsed)
        : await resolveDouyin(parsed);

    res.statusCode = 200;
    res.end(JSON.stringify({ ok: true, data }));
  } catch {
    res.statusCode = 200;
    res.end(JSON.stringify({ ok: false, error: 'Request failed' }));
  }
}
