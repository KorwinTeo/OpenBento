import type { CardSize, WidgetDefinition, WidgetViewComponent } from '../sdk';
import xWidget from '../widgets/x';
import youtubeWidget from '../widgets/youtube';
import githubWidget from '../widgets/github';
import mediaWidget from '../widgets/media';
import noteWidget from '../widgets/note';
import mapWidget from '../widgets/map';
import musicWidget from '../widgets/music';
import jikeWidget from '../widgets/jike';
import instagramWidget from '../widgets/instagram';
import facebookWidget from '../widgets/facebook';
import snapchatWidget from '../widgets/snapchat';
import tiktokWidget from '../widgets/tiktok';
import threadsWidget from '../widgets/threads';
import bilibiliWidget from '../widgets/bilibili';
import weiboWidget from '../widgets/weibo';
import redditWidget from '../widgets/reddit';
import discordWidget from '../widgets/discord';
import xiaohongshuWidget from '../widgets/xiaohongshu';
import shelfWidget from '../widgets/shelf';
import doubanWidget from '../widgets/douban';
import wechatWidget from '../widgets/wechat';
import zhihuWidget from '../widgets/zhihu';
import qqWidget from '../widgets/qq';
import emailWidget from '../widgets/email';
import calendarWidget from '../widgets/calendar';
import buyMeACoffeeWidget from '../widgets/buymeacoffee';
import xiaoyuzhouWidget from '../widgets/xiaoyuzhou';
import telegramWidget from '../widgets/telegram';
import titleWidget from '../widgets/title';
import linkWidget from '../widgets/link';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyWidgetDefinition = WidgetDefinition<any>;

const registry = new Map<string, AnyWidgetDefinition>();

export function registerWidget(def: AnyWidgetDefinition) {
  registry.set(def.manifest.id, def);
}

// Active widgets — `linkWidget` stays last because it matches any http(s) URL as fallback
[
  xWidget,
  youtubeWidget,
  githubWidget,
  mediaWidget,
  noteWidget,
  mapWidget,
  musicWidget,
  jikeWidget,
  instagramWidget,
  facebookWidget,
  snapchatWidget,
  tiktokWidget,
  threadsWidget,
  bilibiliWidget,
  weiboWidget,
  redditWidget,
  discordWidget,
  xiaohongshuWidget,
  shelfWidget,
  doubanWidget,
  wechatWidget,
  zhihuWidget,
  qqWidget,
  emailWidget,
  calendarWidget,
  buyMeACoffeeWidget,
  xiaoyuzhouWidget,
  telegramWidget,
  titleWidget,
  linkWidget,
].forEach(registerWidget);

export function getWidget(id: string): AnyWidgetDefinition | undefined {
  return registry.get(id);
}

export function listWidgets(): AnyWidgetDefinition[] {
  return Array.from(registry.values());
}

export function resolveWidgetView(
  id: string,
  size: CardSize,
): { widget: AnyWidgetDefinition; View: WidgetViewComponent; resolvedSize: CardSize } | null {
  const widget = registry.get(id);
  if (!widget) return null;

  const exactView = widget.views[size];
  if (exactView) {
    return { widget, View: exactView, resolvedSize: size };
  }

  const fallbackSize = widget.manifest.defaultSize;
  const fallbackView = widget.views[fallbackSize];
  if (fallbackView) {
    return { widget, View: fallbackView, resolvedSize: fallbackSize };
  }

  const firstEntry = Object.entries(widget.views)[0] as
    | [CardSize, WidgetViewComponent]
    | undefined;
  if (!firstEntry) return null;

  return { widget, View: firstEntry[1], resolvedSize: firstEntry[0] };
}
