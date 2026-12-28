import type { IncomingMessage, ServerResponse } from 'node:http';
import { handleGithubRequest } from './handlers/github.ts';
import { handleYoutubeRequest } from './handlers/youtube.ts';
import { handleXTimelineRequest } from './handlers/x.ts';
import { handleGeocodeRequest } from './handlers/geocode.ts';
import { handleMusicRequest } from './handlers/music.ts';
import { handleJikeRequest } from './handlers/jike.ts';
import { handleInstagramRequest } from './handlers/instagram.ts';
import { handleFacebookRequest } from './handlers/facebook.ts';
import { handleSnapchatRequest } from './handlers/snapchat.ts';
import { handleTiktokRequest } from './handlers/tiktok.ts';
import { handleThreadsRequest } from './handlers/threads.ts';
import { handleBilibiliRequest } from './handlers/bilibili.ts';
import { handleWeiboRequest } from './handlers/weibo.ts';
import { handleRedditRequest } from './handlers/reddit.ts';
import { handleDiscordRequest } from './handlers/discord.ts';
import { handleXiaohongshuRequest } from './handlers/xiaohongshu.ts';
import { handleDoubanRequest } from './handlers/douban.ts';
import { handleShelfRequest } from './handlers/shelf.ts';
import { handleZhihuRequest } from './handlers/zhihu.ts';
import { handleBuyMeACoffeeRequest } from './handlers/buymeacoffee.ts';
import { handleXiaoyuzhouRequest } from './handlers/xiaoyuzhou.ts';
import { handleTelegramRequest } from './handlers/telegram.ts';
import { handleLinkRequest } from './handlers/link.ts';
import { handleWeatherRequest } from './handlers/weather.ts';

export type BentoRouteHandler = (
  req: IncomingMessage,
  res: ServerResponse,
) => void | Promise<void>;

export const BENTO_API_ROUTES: Array<[string, BentoRouteHandler]> = [
  ['/__bento/github', handleGithubRequest],
  ['/__bento/youtube', handleYoutubeRequest],
  ['/__bento/x-timeline', handleXTimelineRequest],
  ['/__bento/geocode', handleGeocodeRequest],
  ['/__bento/music', handleMusicRequest],
  ['/__bento/jike', handleJikeRequest],
  ['/__bento/instagram', handleInstagramRequest],
  ['/__bento/facebook', handleFacebookRequest],
  ['/__bento/snapchat', handleSnapchatRequest],
  ['/__bento/tiktok', handleTiktokRequest],
  ['/__bento/threads', handleThreadsRequest],
  ['/__bento/bilibili', handleBilibiliRequest],
  ['/__bento/weibo', handleWeiboRequest],
  ['/__bento/reddit', handleRedditRequest],
  ['/__bento/discord', handleDiscordRequest],
  ['/__bento/xiaohongshu', handleXiaohongshuRequest],
  ['/__bento/douban', handleDoubanRequest],
  ['/__bento/shelf', handleShelfRequest],
  ['/__bento/zhihu', handleZhihuRequest],
  ['/__bento/buymeacoffee', handleBuyMeACoffeeRequest],
  ['/__bento/xiaoyuzhou', handleXiaoyuzhouRequest],
  ['/__bento/telegram', handleTelegramRequest],
  ['/__bento/link', handleLinkRequest],
  ['/__bento/weather', handleWeatherRequest],
];
