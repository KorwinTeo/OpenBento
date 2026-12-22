import type { IncomingMessage, ServerResponse } from 'node:http';
import { decodeHtmlEntities, fetchTextWithProxy } from '../proxyFetch.ts';

type MusicPlatform = 'spotify' | 'netease' | 'qq' | 'qishui';
type MusicKind = 'track' | 'playlist' | 'album';

interface MusicTrack {
  id: string;
  title: string;
  artist: string;
  cover?: string;
  audioUrl?: string;
  fallbackAudioUrl?: string;
  duration?: number;
}

interface MusicWidgetData {
  platform: MusicPlatform;
  kind: MusicKind;
  url: string;
  title: string;
  artist: string;
  cover?: string;
  audioUrl?: string;
  fallbackAudioUrl?: string;
  tracks?: MusicTrack[];
}

const MAX_TRACKS = 100;

const DESKTOP_UA =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36';

const MOBILE_UA =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1';

function extractUrlFromText(input: string): string | null {
  const match = input.match(/https?:\/\/[^\s"'<>()（）【】《》，。！？、]+/i);
  if (!match) return null;
  return match[0].replace(/[.,;!?】）》]+$/g, '');
}

function toHttps(url?: string | null): string | undefined {
  if (!url) return undefined;
  const trimmed = url.trim();
  if (!trimmed) return undefined;
  if (trimmed.startsWith('//')) return `https:${trimmed}`;
  return trimmed.replace(/^http:\/\//i, 'https://');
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

function extractTitleTag(html: string): string | undefined {
  const raw = html.match(/<title[^>]*>([^<]+)<\/title>/i)?.[1];
  return raw ? decodeHtmlEntities(raw.trim()) : undefined;
}

/**
 * Use direct Node fetch for Chinese domestic music domains so overseas system
 * proxies do not trigger geo-blocks on NetEase / QQ / Qishui. Falls back to
 * proxy fetch if the direct connection throws.
 */
async function fetchDomesticText(
  targetUrl: string,
  headers: Record<string, string> = {},
  timeoutMs = 7000,
): Promise<{ ok: boolean; status: number; text: string; url: string }> {
  try {
    const res = await fetch(targetUrl, {
      headers: { 'User-Agent': DESKTOP_UA, ...headers },
      redirect: 'follow',
      signal: AbortSignal.timeout(timeoutMs),
    });
    return {
      ok: res.ok,
      status: res.status,
      text: await res.text(),
      url: res.url || targetUrl,
    };
  } catch {
    const proxied = await fetchTextWithProxy(
      targetUrl,
      { 'User-Agent': DESKTOP_UA, ...headers },
      timeoutMs,
    );
    return { ...proxied, url: targetUrl };
  }
}

async function resolveRedirectDirect(
  rawUrl: string,
  ua = DESKTOP_UA,
  maxHops = 5,
): Promise<string> {
  let current = rawUrl;
  for (let i = 0; i < maxHops; i++) {
    try {
      const res = await fetch(current, {
        method: 'GET',
        redirect: 'manual',
        headers: { 'User-Agent': ua },
        signal: AbortSignal.timeout(5000),
      });
      const loc = res.headers.get('location');
      res.body?.cancel().catch(() => {});
      if (!loc || res.status < 300 || res.status >= 400) break;
      const next = new URL(loc, current).toString();
      if (next === current) break;
      current = next;
    } catch {
      break;
    }
  }
  return current;
}

function needsRedirectResolution(url: URL): boolean {
  const host = url.hostname.toLowerCase();
  if (
    host === '163cn.tv' ||
    host === 'spotify.link' ||
    host === 'c6.y.qq.com' ||
    host.endsWith('iesdouyin.com')
  ) {
    return true;
  }
  if (host.endsWith('qishui.douyin.com') && url.pathname.startsWith('/s/')) {
    return true;
  }
  return false;
}

function normalizeMatchText(s: string): string {
  return s
    .toLowerCase()
    .replace(/\([^)]*\)|（[^）]*）|\[[^\]]*\]|【[^】]*】/g, '')
    .replace(/[\s\-_—·.,，。!?！？'"“”‘’:：/\\]+/g, '')
    .trim();
}

function scoreItunesCandidate(
  wantTitle: string,
  wantArtist: string,
  gotTitle?: string,
  gotArtist?: string,
): number {
  const wt = normalizeMatchText(wantTitle);
  const gt = normalizeMatchText(gotTitle || '');
  if (!wt || !gt) return 0;

  let titleScore = 0;
  if (gt === wt) titleScore = 4;
  else if (gt.includes(wt) || wt.includes(gt)) titleScore = 2.5;
  else return 0;

  const wa = normalizeMatchText(wantArtist);
  const ga = normalizeMatchText(gotArtist || '');
  let artistScore = 0;
  if (wa && ga) {
    if (ga === wa || ga.includes(wa) || wa.includes(ga)) {
      artistScore = 3;
    } else {
      const parts = wantArtist
        .split(/[/,&、]|feat\.?/i)
        .map((p) => normalizeMatchText(p))
        .filter(Boolean);
      if (parts.some((p) => ga.includes(p) || p.includes(ga))) {
        artistScore = 2;
      }
    }
  }

  return titleScore + artistScore;
}

async function searchItunesPreview(
  titleOrQuery: string,
  artist = '',
): Promise<string | undefined> {
  const cleanTitle = titleOrQuery.trim();
  const cleanArtist = artist.trim();
  const query = `${cleanTitle} ${cleanArtist}`.trim();
  if (!query) return undefined;

  const hasCjk = /[\u4e00-\u9fff\u3040-\u30ff\uac00-\ud7af]/.test(query);
  const countries = hasCjk ? ['CN', 'TW', 'US'] : ['US', 'CN'];

  let bestUrl: string | undefined;
  let bestScore = 0;

  for (const country of countries) {
    try {
      const res = await fetchTextWithProxy(
        `https://itunes.apple.com/search?term=${encodeURIComponent(query)}&media=music&entity=song&country=${country}&limit=5`,
        { 'User-Agent': DESKTOP_UA },
        6000,
      );
      if (!res.ok) continue;
      const json = JSON.parse(res.text) as {
        results?: Array<{
          trackName?: string;
          artistName?: string;
          previewUrl?: string;
        }>;
      };
      for (const item of json.results ?? []) {
        if (!item.previewUrl) continue;
        const score = scoreItunesCandidate(
          cleanTitle,
          cleanArtist,
          item.trackName,
          item.artistName,
        );
        if (score > bestScore) {
          bestScore = score;
          bestUrl = toHttps(item.previewUrl);
        }
      }
      if (bestScore >= 5) return bestUrl;
    } catch {
      // Try next storefront
    }
  }

  const minScore = cleanArtist ? 4.5 : 2.5;
  return bestScore >= minScore ? bestUrl : undefined;
}

/**
 * Resolve full-length NetEase outer MP3 URL directly. Returns undefined when
 * NetEase redirects to `/404` (VIP / copyright-restricted song).
 */
async function resolveNeteaseFullAudio(songId: string): Promise<string | undefined> {
  if (!/^\d+$/.test(songId)) return undefined;
  try {
    const res = await fetch(
      `https://music.163.com/song/media/outer/url?id=${songId}.mp3`,
      {
        redirect: 'manual',
        headers: {
          'User-Agent': DESKTOP_UA,
          Referer: 'https://music.163.com/',
        },
        signal: AbortSignal.timeout(5000),
      },
    );
    const loc = res.headers.get('location');
    res.body?.cancel().catch(() => {});
    if (loc && !loc.includes('/404') && !loc.endsWith('/404')) {
      return toHttps(loc);
    }
    return undefined;
  } catch {
    return undefined;
  }
}

/**
 * Resolve full-length QQ Music streaming URL via `vkey.GetVkeyServer.CgiGetVkey`.
 * Returns undefined when `purl` is empty (VIP / copyright-restricted song).
 */
async function resolveQqFullAudio(songmid: string): Promise<string | undefined> {
  if (!songmid || !/^[A-Za-z0-9]+$/.test(songmid)) return undefined;
  try {
    const payload = JSON.stringify({
      req_0: {
        module: 'vkey.GetVkeyServer',
        method: 'CgiGetVkey',
        param: {
          guid: '10000',
          songmid: [songmid],
          songtype: [0],
          uin: '0',
          loginflag: 1,
          platform: '20',
        },
      },
    });
    const res = await fetchDomesticText(
      `https://u.y.qq.com/cgi-bin/musicu.fcg?format=json&data=${encodeURIComponent(payload)}`,
      { Referer: 'https://y.qq.com/' },
      6000,
    );
    if (!res.ok) return undefined;
    const json = JSON.parse(res.text) as {
      req_0?: {
        data?: {
          sip?: string[];
          midurlinfo?: Array<{ purl?: string }>;
        };
      };
    };
    const purl = json.req_0?.data?.midurlinfo?.[0]?.purl;
    if (!purl) return undefined;
    const host = json.req_0?.data?.sip?.[0] || 'https://ws.stream.qqmusic.qq.com/';
    return toHttps(host.replace(/\/$/, '') + '/' + purl.replace(/^\//, ''));
  } catch {
    return undefined;
  }
}

async function resolveSpotify(parsed: URL): Promise<MusicWidgetData | null> {
  const path = parsed.pathname.replace(/^\/intl-[a-z-]+\//i, '/');
  const match = path.match(/^\/(track|playlist|album)\/([A-Za-z0-9]+)/);
  if (!match) return null;

  const rawType = match[1];
  const id = match[2];
  const kind: MusicKind =
    rawType === 'track' ? 'track' : rawType === 'album' ? 'album' : 'playlist';
  const canonicalUrl = `https://open.spotify.com/${rawType}/${id}`;

  let title = '';
  let artist = 'Spotify';
  let cover: string | undefined;
  let audioUrl: string | undefined;
  const tracks: MusicTrack[] = [];

  try {
    const embedRes = await fetchTextWithProxy(
      `https://open.spotify.com/embed/${rawType}/${id}`,
      { 'User-Agent': DESKTOP_UA, Accept: 'text/html' },
      7000,
    );
    if (embedRes.ok) {
      const nextDataMatch = embedRes.text.match(
        /<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/,
      );
      if (nextDataMatch) {
        const nextData = JSON.parse(nextDataMatch[1]) as {
          props?: {
            pageProps?: {
              state?: {
                data?: {
                  entity?: {
                    name?: string;
                    title?: string;
                    subtitle?: string;
                    artists?: Array<{ name?: string }>;
                    coverArt?: { sources?: Array<{ url?: string }> };
                    visualIdentity?: { image?: Array<{ url?: string }> };
                    audioPreview?: { url?: string };
                    trackList?: Array<{
                      uri?: string;
                      uid?: string;
                      title?: string;
                      subtitle?: string;
                      duration?: number;
                      audioPreview?: { url?: string };
                    }>;
                  };
                };
              };
            };
          };
        };
        const entity = nextData.props?.pageProps?.state?.data?.entity;
        if (entity) {
          title = entity.name || entity.title || '';
          artist =
            entity.subtitle ||
            entity.artists
              ?.map((a) => a.name)
              .filter(Boolean)
              .join(', ') ||
            'Spotify';
          cover = toHttps(
            entity.coverArt?.sources?.[0]?.url ??
              entity.visualIdentity?.image?.[0]?.url,
          );
          audioUrl = toHttps(entity.audioPreview?.url);

          if (Array.isArray(entity.trackList)) {
            for (const item of entity.trackList.slice(0, MAX_TRACKS)) {
              const tTitle = item.title?.trim();
              if (!tTitle) continue;
              const tId = item.uid || item.uri?.split(':').pop() || tTitle;
              const tArtist = item.subtitle?.trim() || artist;
              tracks.push({
                id: tId,
                title: tTitle,
                artist: tArtist,
                cover,
                audioUrl: toHttps(item.audioPreview?.url),
                duration: item.duration ? Math.round(item.duration / 1000) : undefined,
              });
            }
          }
        }
      }
    }
  } catch {
    // Fall back to oEmbed below
  }

  if (!title || !cover) {
    try {
      const oembedRes = await fetchTextWithProxy(
        `https://open.spotify.com/oembed?url=${encodeURIComponent(canonicalUrl)}`,
        { 'User-Agent': DESKTOP_UA },
        6000,
      );
      if (oembedRes.ok) {
        const json = JSON.parse(oembedRes.text) as {
          title?: string;
          thumbnail_url?: string;
        };
        if (!title && json.title) title = json.title;
        if (!cover && json.thumbnail_url) cover = toHttps(json.thumbnail_url);
      }
    } catch {
      // Ignore oEmbed failure
    }
  }

  if (!title) return null;

  if (!audioUrl && kind === 'track') {
    audioUrl = await searchItunesPreview(title, artist);
  } else if (!audioUrl && tracks.length > 0) {
    audioUrl = tracks[0].audioUrl;
    if (!audioUrl) {
      const preview = await searchItunesPreview(
        tracks[0].title,
        tracks[0].artist,
      );
      if (preview) {
        audioUrl = preview;
        tracks[0].fallbackAudioUrl = preview;
      }
    }
  }

  return {
    platform: 'spotify',
    kind,
    url: canonicalUrl,
    title,
    artist,
    cover,
    audioUrl,
    tracks: tracks.length > 0 ? tracks : undefined,
  };
}

function parseNeteaseTarget(parsed: URL): { kind: MusicKind; id: string } | null {
  const hash = parsed.hash.replace(/^#\/?/, '');
  const hashPath = hash.split('?')[0] ?? '';
  const hashParams = new URLSearchParams(hash.split('?')[1] ?? '');

  const path = parsed.pathname;
  const queryId = parsed.searchParams.get('id') ?? hashParams.get('id');

  const isAlbum =
    path.includes('album') || hashPath.includes('album');
  const isPlaylist =
    path.includes('playlist') || hashPath.includes('playlist');
  const isSong =
    path.includes('song') || hashPath.includes('song');

  const pathIdMatch = path.match(/\/(?:song|playlist|album)\/(\d+)/);
  const id = queryId ?? pathIdMatch?.[1];
  if (!id || !/^\d+$/.test(id)) return null;

  if (isAlbum) return { kind: 'album', id };
  if (isPlaylist) return { kind: 'playlist', id };
  if (isSong) return { kind: 'track', id };
  return null;
}

async function resolveNetease(parsed: URL): Promise<MusicWidgetData | null> {
  const target = parseNeteaseTarget(parsed);
  if (!target) return null;

  const headers = {
    'User-Agent': DESKTOP_UA,
    Referer: 'https://music.163.com/',
  };

  if (target.kind === 'track') {
    const res = await fetchDomesticText(
      `https://music.163.com/api/song/detail/?id=${target.id}&ids=[${target.id}]`,
      headers,
      7000,
    );
    if (!res.ok) return null;
    const json = JSON.parse(res.text) as {
      songs?: Array<{
        id: number;
        name: string;
        duration?: number;
        artists?: Array<{ name: string }>;
        album?: { picUrl?: string };
      }>;
    };
    const song = json.songs?.[0];
    if (!song) return null;

    const artist =
      song.artists
        ?.map((a) => a.name)
        .filter(Boolean)
        .join(' / ') || '网易云音乐';
    const cover = toHttps(song.album?.picUrl);
    const [fullAudio, previewAudio] = await Promise.all([
      resolveNeteaseFullAudio(String(song.id)),
      searchItunesPreview(song.name, artist),
    ]);

    return {
      platform: 'netease',
      kind: 'track',
      url: `https://music.163.com/#/song?id=${song.id}`,
      title: song.name,
      artist,
      cover,
      audioUrl: fullAudio ?? previewAudio,
      fallbackAudioUrl: fullAudio ? previewAudio : undefined,
      tracks: [
        {
          id: String(song.id),
          title: song.name,
          artist,
          cover,
          audioUrl: fullAudio ?? previewAudio,
          fallbackAudioUrl: fullAudio ? previewAudio : undefined,
          duration: song.duration ? Math.round(song.duration / 1000) : undefined,
        },
      ],
    };
  }

  if (target.kind === 'album') {
    const res = await fetchDomesticText(
      `https://music.163.com/api/v1/album/${target.id}`,
      { 'User-Agent': MOBILE_UA, Referer: 'https://music.163.com/' },
      7000,
    );
    if (!res.ok) return null;
    const json = JSON.parse(res.text) as {
      album?: {
        name?: string;
        picUrl?: string;
        artist?: { name?: string };
        artists?: Array<{ name?: string }>;
      };
      songs?: Array<{
        id: number;
        name: string;
        dt?: number;
        ar?: Array<{ name?: string }>;
        al?: { picUrl?: string };
      }>;
    };
    if (!json.album?.name) return null;

    const albumArtist =
      json.album.artist?.name ||
      json.album.artists
        ?.map((a) => a.name)
        .filter(Boolean)
        .join(' / ') ||
      '网易云音乐';
    const cover = toHttps(json.album.picUrl);
    const tracks: MusicTrack[] = (json.songs ?? []).slice(0, MAX_TRACKS).map((t) => ({
      id: String(t.id),
      title: t.name,
      artist:
        t.ar
          ?.map((a) => a.name)
          .filter(Boolean)
          .join(' / ') || albumArtist,
      cover: toHttps(t.al?.picUrl) ?? cover,
      duration: t.dt ? Math.round(t.dt / 1000) : undefined,
    }));

    return {
      platform: 'netease',
      kind: 'album',
      url: `https://music.163.com/#/album?id=${target.id}`,
      title: json.album.name,
      artist: albumArtist,
      cover,
      tracks: tracks.length > 0 ? tracks : undefined,
    };
  }

  const res = await fetchDomesticText(
    `https://music.163.com/api/v6/playlist/detail?id=${target.id}`,
    headers,
    7000,
  );
  if (!res.ok) return null;
  const json = JSON.parse(res.text) as {
    playlist?: {
      name?: string;
      coverImgUrl?: string;
      creator?: { nickname?: string };
      trackIds?: Array<{ id: number }>;
      tracks?: Array<{
        id: number;
        name: string;
        dt?: number;
        ar?: Array<{ name?: string }>;
        al?: { picUrl?: string };
      }>;
    };
  };

  if (json.playlist?.name) {
    const p = json.playlist;
    const allIds = (p.trackIds ?? [])
      .map((item) => item.id)
      .filter((id) => Number.isFinite(id))
      .slice(0, MAX_TRACKS);

    let tracks: MusicTrack[] = [];

    if (allIds.length > (p.tracks?.length ?? 0)) {
      const chunks: number[][] = [];
      for (let i = 0; i < allIds.length; i += 50) {
        chunks.push(allIds.slice(i, i + 50));
      }
      const fetchedDetails = await Promise.all(
        chunks.map(async (chunk) => {
          const idsParam = JSON.stringify(chunk);
          const detailRes = await fetchDomesticText(
            `https://music.163.com/api/song/detail/?ids=${encodeURIComponent(idsParam)}`,
            headers,
            7000,
          ).catch(() => null);
          if (!detailRes?.ok) return [];
          const detailJson = JSON.parse(detailRes.text) as {
            songs?: Array<{
              id: number;
              name: string;
              duration?: number;
              artists?: Array<{ name?: string }>;
              album?: { picUrl?: string };
            }>;
          };
          return detailJson.songs ?? [];
        }),
      );
      const songMap = new Map<
        number,
        {
          id: number;
          name: string;
          duration?: number;
          artists?: Array<{ name?: string }>;
          album?: { picUrl?: string };
        }
      >();
      for (const batch of fetchedDetails) {
        for (const s of batch) {
          songMap.set(s.id, s);
        }
      }
      tracks = allIds
        .map((id) => songMap.get(id))
        .filter((s): s is NonNullable<typeof s> => Boolean(s))
        .map((t) => ({
          id: String(t.id),
          title: t.name,
          artist:
            t.artists
              ?.map((a) => a.name)
              .filter(Boolean)
              .join(' / ') || '网易云音乐',
          cover: toHttps(t.album?.picUrl),
          duration: t.duration ? Math.round(t.duration / 1000) : undefined,
        }));
    }

    if (tracks.length === 0) {
      tracks = (p.tracks ?? []).slice(0, MAX_TRACKS).map((t) => ({
        id: String(t.id),
        title: t.name,
        artist:
          t.ar
            ?.map((a) => a.name)
            .filter(Boolean)
            .join(' / ') || '网易云音乐',
        cover: toHttps(t.al?.picUrl),
        duration: t.dt ? Math.round(t.dt / 1000) : undefined,
      }));
    }

    return {
      platform: 'netease',
      kind: 'playlist',
      url: `https://music.163.com/#/playlist?id=${target.id}`,
      title: p.name ?? '网易云歌单',
      artist: p.creator?.nickname || '网易云音乐',
      cover: toHttps(p.coverImgUrl),
      tracks: tracks.length > 0 ? tracks : undefined,
    };
  }

  return null;
}

function parseQqTarget(parsed: URL): { kind: MusicKind; id: string } | null {
  const path = parsed.pathname;

  const albumMatch = path.match(/\/albumDetail\/([A-Za-z0-9]+)/);
  if (albumMatch) return { kind: 'album', id: albumMatch[1] };
  const albummid = parsed.searchParams.get('albummid');
  if (albummid) return { kind: 'album', id: albummid };

  const playlistMatch =
    path.match(/\/playlist\/(\d+)/) ??
    path.match(/\/playsquare\/(\d+)/) ??
    parsed.searchParams.get('id')?.match(/^(\d+)$/);
  if (
    playlistMatch &&
    (path.includes('playlist') ||
      path.includes('playsquare') ||
      parsed.searchParams.has('disstid'))
  ) {
    return {
      kind: 'playlist',
      id: parsed.searchParams.get('disstid') ?? playlistMatch[1],
    };
  }
  const disstid = parsed.searchParams.get('disstid');
  if (disstid && /^\d+$/.test(disstid)) {
    return { kind: 'playlist', id: disstid };
  }

  const songMatch = path.match(/\/songDetail\/([A-Za-z0-9]+)/);
  if (songMatch) return { kind: 'track', id: songMatch[1] };

  const songmid = parsed.searchParams.get('songmid');
  if (songmid) return { kind: 'track', id: songmid };

  return null;
}

async function resolveQqMusic(parsed: URL): Promise<MusicWidgetData | null> {
  const target = parseQqTarget(parsed);
  const rawUrl = parsed.toString();
  const headers = {
    'User-Agent': DESKTOP_UA,
    Referer: 'https://y.qq.com/',
  };

  if (target?.kind === 'album') {
    try {
      const isNumericId = /^\d+$/.test(target.id);
      const idParam = isNumericId
        ? `albumid=${encodeURIComponent(target.id)}`
        : `albummid=${encodeURIComponent(target.id)}`;
      const apiUrl = `https://c.y.qq.com/v8/fcg-bin/fcg_v8_album_info_cp.fcg?${idParam}&format=json`;
      const res = await fetchDomesticText(apiUrl, headers, 7000);
      if (res.ok) {
        const json = JSON.parse(res.text) as {
          data?: {
            name?: string;
            singername?: string;
            mid?: string;
            list?: Array<{
              songmid?: string;
              songname?: string;
              albummid?: string;
              interval?: number;
              singer?: Array<{ name?: string }>;
            }>;
          };
        };
        const album = json.data;
        if (album?.name) {
          const resolvedMid = album.mid || (!isNumericId ? target.id : '');
          const cover = resolvedMid
            ? `https://y.gtimg.cn/music/photo_new/T002R300x300M000${resolvedMid}.jpg`
            : undefined;
          const tracks: MusicTrack[] = (album.list ?? [])
            .slice(0, MAX_TRACKS)
            .filter((s) => s.songname)
            .map((s) => ({
              id: s.songmid || s.songname || '',
              title: s.songname || '',
              artist:
                s.singer
                  ?.map((sg) => sg.name)
                  .filter(Boolean)
                  .join(' / ') ||
                album.singername ||
                'QQ音乐',
              cover: s.albummid
                ? `https://y.gtimg.cn/music/photo_new/T002R300x300M000${s.albummid}.jpg`
                : cover,
              duration: s.interval,
            }));
          return {
            platform: 'qq',
            kind: 'album',
            url: `https://y.qq.com/n/ryqq/albumDetail/${target.id}`,
            title: album.name,
            artist: album.singername || 'QQ音乐',
            cover,
            tracks: tracks.length > 0 ? tracks : undefined,
          };
        }
      }
    } catch {
      // Fall through to HTML parsing
    }
  }

  if (target?.kind === 'playlist') {
    try {
      const apiUrl = `https://c.y.qq.com/qzone/fcg-bin/fcg_ucc_getcdinfo_byids_cp.fcg?type=1&json=1&utf8=1&onlysong=0&disstid=${target.id}&format=json`;
      const res = await fetchDomesticText(apiUrl, headers, 7000);
      if (res.ok) {
        const json = JSON.parse(res.text) as {
          cdlist?: Array<{
            dissname?: string;
            nickname?: string;
            logo?: string;
            songlist?: Array<{
              songmid?: string;
              songname?: string;
              albummid?: string;
              interval?: number;
              singer?: Array<{ name?: string }>;
            }>;
          }>;
        };
        const cd = json.cdlist?.[0];
        if (cd?.dissname) {
          const tracks: MusicTrack[] = (cd.songlist ?? [])
            .slice(0, MAX_TRACKS)
            .filter((s) => s.songname)
            .map((s) => ({
              id: s.songmid || s.songname || '',
              title: s.songname || '',
              artist:
                s.singer
                  ?.map((sg) => sg.name)
                  .filter(Boolean)
                  .join(' / ') || 'QQ音乐',
              cover: s.albummid
                ? `https://y.gtimg.cn/music/photo_new/T002R300x300M000${s.albummid}.jpg`
                : toHttps(cd.logo),
              duration: s.interval,
            }));

          return {
            platform: 'qq',
            kind: 'playlist',
            url: `https://y.qq.com/n/ryqq/playlist/${target.id}`,
            title: cd.dissname,
            artist: cd.nickname || 'QQ音乐',
            cover: toHttps(cd.logo),
            tracks: tracks.length > 0 ? tracks : undefined,
          };
        }
      }
    } catch {
      // Fall through to HTML parsing
    }
  }

  // Track or fallback HTML parsing
  const pageUrl =
    target?.kind === 'track'
      ? `https://y.qq.com/n/ryqq/songDetail/${target.id}`
      : target?.kind === 'album'
        ? `https://y.qq.com/n/ryqq/albumDetail/${target.id}`
        : rawUrl;
  const pageRes = await fetchDomesticText(pageUrl, headers, 7000).catch(
    () => null,
  );
  if (!pageRes?.ok) return null;

  const html = pageRes.text;
  let title = '';
  let artist = 'QQ音乐';
  let cover: string | undefined;

  const initialDataMatch = html.match(
    /window\.__INITIAL_DATA__\s*=\s*(\{[\s\S]*?\})\s*;?\s*<\/script>/,
  );
  if (initialDataMatch) {
    try {
      const sanitized = initialDataMatch[1].replace(/\bundefined\b/g, 'null');
      const init = JSON.parse(sanitized) as {
        detail?: {
          title?: string;
          singer?: Array<{ name?: string }>;
          picurl?: string;
        };
      };
      if (init.detail?.title) {
        title = init.detail.title;
        artist =
          init.detail.singer
            ?.map((s) => s.name)
            .filter(Boolean)
            .join(' / ') || 'QQ音乐';
        cover = toHttps(init.detail.picurl);
      }
    } catch {
      // Ignore malformed __INITIAL_DATA__
    }
  }

  if (!title) {
    const ogTitle =
      extractMeta(html, 'og:title') ?? extractTitleTag(html) ?? '';
    const cleaned = ogTitle.replace(/\s*[-–|]\s*QQ音乐.*$/i, '').trim();
    const parts = cleaned.split(/\s*-\s*/);
    title = parts[0]?.trim() || cleaned;
    if (parts.length > 1) {
      artist = parts.slice(1).join(' / ').trim() || 'QQ音乐';
    }
  }
  if (!cover) {
    cover = toHttps(extractMeta(html, 'og:image'));
  }

  if (!title) return null;

  const [fullAudio, previewAudio] = await Promise.all([
    target?.kind === 'track' ? resolveQqFullAudio(target.id) : Promise.resolve(undefined),
    searchItunesPreview(title, artist),
  ]);

  return {
    platform: 'qq',
    kind: target?.kind ?? 'track',
    url: pageUrl,
    title,
    artist,
    cover,
    audioUrl: fullAudio ?? previewAudio,
    fallbackAudioUrl: fullAudio ? previewAudio : undefined,
    tracks:
      target?.kind === 'track'
        ? [
            {
              id: target.id,
              title,
              artist,
              cover,
              audioUrl: fullAudio ?? previewAudio,
              fallbackAudioUrl: fullAudio ? previewAudio : undefined,
            },
          ]
        : undefined,
  };
}

function buildQishuiImageUrl(node: unknown): string | undefined {
  if (!node) return undefined;
  if (typeof node === 'string' && /^https?:\/\//i.test(node)) {
    if (node.includes('favicon')) return undefined;
    return toHttps(node);
  }
  if (typeof node === 'object') {
    const obj = node as {
      urls?: string[];
      uri?: string;
      url?: string;
      template_prefix?: string;
    };
    const base = obj.urls?.[0];
    if (base && obj.uri) {
      const cleanBase = base.replace(/\/$/, '');
      const cleanUri = obj.uri.replace(/^\//, '');
      // ByteDance Luna image CDN prefix requires appending `{uri}~c5_720x720.jpeg`
      if (cleanBase.endsWith('/img') || !cleanBase.includes(cleanUri)) {
        return toHttps(`${cleanBase}/${cleanUri}~c5_720x720.jpeg`);
      }
      return toHttps(cleanBase);
    }
    if (base && !base.includes('favicon')) {
      return toHttps(base);
    }
    if (
      typeof obj.url === 'string' &&
      /^https?:\/\//i.test(obj.url) &&
      !obj.url.includes('favicon')
    ) {
      return toHttps(obj.url);
    }
  }
  return undefined;
}

function extractBalancedJson(source: string, startIndex: number): string | null {
  let depth = 0;
  let inString = false;
  let escaped = false;
  for (let i = startIndex; i < source.length; i++) {
    const ch = source[i];
    if (inString) {
      if (escaped) escaped = false;
      else if (ch === '\\') escaped = true;
      else if (ch === '"') inString = false;
      continue;
    }
    if (ch === '"') inString = true;
    else if (ch === '{') depth++;
    else if (ch === '}') {
      depth--;
      if (depth === 0) return source.slice(startIndex, i + 1);
    }
  }
  return null;
}

function findNestedObject(
  root: unknown,
  predicate: (obj: Record<string, unknown>) => boolean,
  depth = 0,
): Record<string, unknown> | null {
  if (!root || typeof root !== 'object' || depth > 8) return null;
  if (Array.isArray(root)) {
    for (const item of root) {
      const found = findNestedObject(item, predicate, depth + 1);
      if (found) return found;
    }
    return null;
  }
  const obj = root as Record<string, unknown>;
  if (predicate(obj)) return obj;
  for (const val of Object.values(obj)) {
    const found = findNestedObject(val, predicate, depth + 1);
    if (found) return found;
  }
  return null;
}

async function resolveQishui(parsed: URL): Promise<MusicWidgetData | null> {
  const rawUrl = parsed.toString();
  const isAlbum =
    parsed.pathname.includes('album') || parsed.searchParams.has('album_id');
  const isPlaylist =
    parsed.pathname.includes('playlist') ||
    parsed.searchParams.has('playlist_id');
  let kind: MusicKind = isAlbum ? 'album' : isPlaylist ? 'playlist' : 'track';

  const pageRes = await fetchDomesticText(
    rawUrl,
    { 'User-Agent': MOBILE_UA, Accept: 'text/html' },
    8000,
  ).catch(() => null);
  if (!pageRes?.ok) return null;

  const finalUrl = pageRes.url || rawUrl;
  const html = pageRes.text;
  let title = '';
  let artist = '汽水音乐';
  let cover: string | undefined;
  let audioUrl: string | undefined;
  const tracks: MusicTrack[] = [];

  // Safely parse `_ROUTER_DATA` JSON block
  const marker = html.indexOf('_ROUTER_DATA');
  if (marker !== -1) {
    const braceIdx = html.indexOf('{', marker);
    if (braceIdx !== -1) {
      const jsonText = extractBalancedJson(html, braceIdx);
      if (jsonText) {
        try {
          const routerData = JSON.parse(jsonText) as Record<string, unknown>;

          // Check playlist / album track array
          const listHolder = findNestedObject(
            routerData,
            (o) =>
              (Array.isArray(o.track_list) && o.track_list.length > 0) ||
              (Array.isArray(o.tracks) && o.tracks.length > 0) ||
              (Array.isArray(o.songs) && o.songs.length > 0),
          );
          if (listHolder) {
            const rawList = (listHolder.track_list ??
              listHolder.tracks ??
              listHolder.songs) as Array<Record<string, unknown>>;
            if (Array.isArray(rawList) && rawList.length > 1) {
              if (kind === 'track') kind = isAlbum ? 'album' : 'playlist';
              for (const item of rawList.slice(0, MAX_TRACKS)) {
                const trackObj =
                  (item.track as Record<string, unknown> | undefined) ?? item;
                const tTitle =
                  (typeof trackObj.name === 'string' && trackObj.name) ||
                  (typeof trackObj.title === 'string' && trackObj.title) ||
                  '';
                if (!tTitle) continue;
                const artistsArr = trackObj.artists as
                  | Array<{ name?: string }>
                  | undefined;
                const tArtist =
                  artistsArr
                    ?.map((a) => a.name)
                    .filter(Boolean)
                    .join(' / ') ||
                  (typeof trackObj.author === 'string' ? trackObj.author : '') ||
                  '汽水音乐';
                const tCover =
                  buildQishuiImageUrl(
                    (trackObj.album as Record<string, unknown> | undefined)
                      ?.url_cover ??
                      trackObj.url_cover ??
                      trackObj.cover,
                  ) ?? undefined;
                const tAudio =
                  typeof trackObj.play_url === 'string'
                    ? toHttps(trackObj.play_url)
                    : typeof trackObj.preview_url === 'string'
                      ? toHttps(trackObj.preview_url)
                      : undefined;
                const durationMs =
                  typeof trackObj.duration === 'number' ? trackObj.duration : 0;
                tracks.push({
                  id: String(trackObj.id ?? tTitle),
                  title: tTitle,
                  artist: tArtist,
                  cover: tCover,
                  audioUrl: tAudio,
                  duration:
                    durationMs > 1000
                      ? Math.round(durationMs / 1000)
                      : durationMs > 0
                        ? Math.round(durationMs)
                        : undefined,
                });
              }
            }
          }

          // Check single track / album / playlist metadata object
          const metaObj = findNestedObject(
            routerData,
            (o) =>
              typeof o.name === 'string' &&
              Boolean(o.url_cover || o.cover || o.cover_url || o.artists),
          );
          if (metaObj) {
            if (!title && typeof metaObj.name === 'string') {
              title = metaObj.name;
            }
            const artistsArr = metaObj.artists as
              | Array<{ name?: string }>
              | undefined;
            if (artistsArr?.length) {
              artist =
                artistsArr
                  .map((a) => a.name)
                  .filter(Boolean)
                  .join(' / ') || artist;
            } else if (typeof metaObj.author === 'string' && metaObj.author) {
              artist = metaObj.author;
            }
            const objCover = buildQishuiImageUrl(
              metaObj.url_cover ??
                (metaObj.album as Record<string, unknown> | undefined)
                  ?.url_cover ??
                metaObj.cover ??
                metaObj.cover_url,
            );
            if (!cover && objCover) cover = objCover;
          }

          // Fallback: search anywhere inside `_ROUTER_DATA` for a `url_cover` node
          if (!cover) {
            const coverHolder = findNestedObject(routerData, (o) =>
              Boolean(o.url_cover),
            );
            if (coverHolder) {
              cover = buildQishuiImageUrl(coverHolder.url_cover);
            }
          }

          // Check direct audio URL inside `audioWithLyricsOption` or track info
          const audioNode = findNestedObject(
            routerData,
            (o) =>
              typeof o.play_url === 'string' ||
              typeof o.preview_url === 'string' ||
              typeof o.main_url === 'string' ||
              (typeof o.url === 'string' && /\.(mp3|m4a|aac)(\?|$)/i.test(o.url)),
          );
          if (audioNode) {
            const candidate =
              audioNode.url ??
              audioNode.play_url ??
              audioNode.preview_url ??
              audioNode.main_url;
            if (typeof candidate === 'string' && /^https?:\/\//i.test(candidate)) {
              audioUrl = toHttps(candidate);
            }
          }
        } catch {
          // Fall through to OG metadata extraction
        }
      }
    }
  }

  if (!title) {
    const ogTitle =
      extractMeta(html, 'og:title') ??
      extractMeta(html, 'twitter:title') ??
      extractTitleTag(html) ??
      '';
    const cleaned = ogTitle
      .replace(/\s*[-–|]\s*汽水音乐.*$/i, '')
      .replace(/^分享(?:单曲|歌单|专辑)[：:]?\s*/i, '')
      .replace(/[《》]/g, '')
      .trim();
    const parts = cleaned.split(/\s*-\s*/);
    title = parts[0]?.trim() || cleaned;
    if (parts.length > 1 && artist === '汽水音乐') {
      artist = parts.slice(1).join(' / ').trim() || '汽水音乐';
    }
  }
  if (!cover) {
    const ogImg =
      extractMeta(html, 'og:image') ?? extractMeta(html, 'twitter:image');
    if (ogImg && !ogImg.includes('favicon')) {
      cover = toHttps(ogImg);
    }
  }
  if (artist === '汽水音乐') {
    const desc = extractMeta(html, 'og:description');
    if (desc && desc.length <= 48) {
      artist = desc.replace(/来自汽水音乐.*$/, '').trim() || artist;
    }
  }

  if (!title) return null;

  const fallbackAudioUrl = await searchItunesPreview(title, artist);
  if (!audioUrl) audioUrl = fallbackAudioUrl;

  return {
    platform: 'qishui',
    kind,
    url: finalUrl,
    title,
    artist,
    cover,
    audioUrl,
    fallbackAudioUrl: audioUrl === fallbackAudioUrl ? undefined : fallbackAudioUrl,
    tracks: tracks.length > 0 ? tracks : undefined,
  };
}

function detectPlatform(url: URL): MusicPlatform | null {
  const host = url.hostname.toLowerCase();
  if (host === 'open.spotify.com' || host === 'spotify.link') return 'spotify';
  if (
    host === 'music.163.com' ||
    host === 'y.music.163.com' ||
    host === '163cn.tv'
  ) {
    return 'netease';
  }
  if (host === 'y.qq.com' || host === 'i.y.qq.com' || host === 'c6.y.qq.com') {
    return 'qq';
  }
  if (
    host.endsWith('qishui.douyin.com') ||
    host.endsWith('music.douyin.com') ||
    host.endsWith('iesdouyin.com')
  ) {
    return 'qishui';
  }
  return null;
}

export async function handleMusicRequest(
  req: IncomingMessage,
  res: ServerResponse,
) {
  res.setHeader('Content-Type', 'application/json');
  const reqUrl = new URL(req.url || '', 'http://localhost');

  // On-demand full-song or preview resolution for a single track
  if (reqUrl.searchParams.get('play') === '1') {
    const platform = (reqUrl.searchParams.get('platform') || '').trim();
    const id = (reqUrl.searchParams.get('id') || '').trim();
    const q = (reqUrl.searchParams.get('q') || '').trim();

    let audioUrl: string | undefined;
    let isPreview = false;

    if (platform === 'netease' && id) {
      audioUrl = await resolveNeteaseFullAudio(id);
    } else if (platform === 'qq' && id) {
      audioUrl = await resolveQqFullAudio(id);
    }

    if (!audioUrl && q) {
      audioUrl = await searchItunesPreview(q);
      isPreview = Boolean(audioUrl);
    }

    res.statusCode = 200;
    res.end(
      JSON.stringify({
        ok: Boolean(audioUrl),
        audioUrl: audioUrl ?? null,
        isPreview,
      }),
    );
    return;
  }

  // Legacy preview-only endpoint
  if (reqUrl.searchParams.get('preview') === '1') {
    const q = (reqUrl.searchParams.get('q') || '').trim();
    const audioUrl = q ? await searchItunesPreview(q) : undefined;
    res.statusCode = 200;
    res.end(JSON.stringify({ ok: Boolean(audioUrl), audioUrl: audioUrl ?? null }));
    return;
  }

  const rawInput = (reqUrl.searchParams.get('url') || '').trim();
  const extracted = extractUrlFromText(rawInput) ?? rawInput;
  if (!extracted) {
    res.statusCode = 200;
    res.end(JSON.stringify({ ok: false, error: 'Missing url' }));
    return;
  }

  try {
    let parsed = new URL(
      /^https?:\/\//i.test(extracted) ? extracted : `https://${extracted}`,
    );
    if (needsRedirectResolution(parsed)) {
      const host = parsed.hostname.toLowerCase();
      const ua =
        host.endsWith('qishui.douyin.com') || host.endsWith('iesdouyin.com')
          ? MOBILE_UA
          : DESKTOP_UA;
      const resolvedUrl = await resolveRedirectDirect(parsed.toString(), ua);
      parsed = new URL(resolvedUrl);
    }

    const platform = detectPlatform(parsed);
    if (!platform) {
      res.statusCode = 200;
      res.end(JSON.stringify({ ok: false, error: 'Unsupported platform' }));
      return;
    }

    let data: MusicWidgetData | null = null;
    if (platform === 'spotify') data = await resolveSpotify(parsed);
    else if (platform === 'netease') data = await resolveNetease(parsed);
    else if (platform === 'qq') data = await resolveQqMusic(parsed);
    else if (platform === 'qishui') data = await resolveQishui(parsed);

    res.statusCode = 200;
    if (!data) {
      res.end(JSON.stringify({ ok: false, error: 'Failed to resolve music link' }));
      return;
    }
    res.end(JSON.stringify({ ok: true, data }));
  } catch {
    res.statusCode = 200;
    res.end(JSON.stringify({ ok: false, error: 'Request failed' }));
  }
}
