import type { Locale } from './messages';

interface WidgetMetaEntry {
  name: string;
  description: string;
}

const WIDGET_META: Record<string, Record<Locale, WidgetMetaEntry>> = {
  x: {
    zh: { name: 'X', description: '黑白极简 X 主页卡片，展示关注者数与最新推文。' },
    en: { name: 'X', description: 'Minimal monochrome X card with followers and latest post.' },
  },
  youtube: {
    zh: { name: 'YouTube', description: 'YouTube 频道卡片，展示订阅数与最新视频封面。' },
    en: { name: 'YouTube', description: 'Channel card with subscriber count and latest videos.' },
  },
  github: {
    zh: { name: 'GitHub', description: '支持个人主页热力图与仓库 Star、简介及 README 媒体展示。' },
    en: { name: 'GitHub', description: 'Profile heatmap or repo card with stars and README media.' },
  },
  media: {
    zh: { name: '图片 / 视频', description: '满幅图片或自动播放循环视频，支持灯箱放大预览。' },
    en: { name: 'Media', description: 'Full-bleed image or looping video with lightbox preview.' },
  },
  note: {
    zh: { name: '文本', description: '简洁的引用风格文字卡片，支持无衬线、衬线与等宽字体。' },
    en: { name: 'Note', description: 'Editorial quote card with sans, serif, and mono fonts.' },
  },
  map: {
    zh: { name: '地图', description: '实时矢量地图，支持搜索任意城市与地点并调整缩放。' },
    en: { name: 'Map', description: 'Live vector tile map with location search and zoom.' },
  },
  music: {
    zh: { name: '音乐', description: '支持上传本地音频或解析网易云、QQ、汽水、Spotify 在线播放。' },
    en: { name: 'Music', description: 'Upload local audio or stream from Spotify, NetEase, QQ & Qishui.' },
  },
  jike: {
    zh: { name: '即刻', description: '展示即刻个人主页、粉丝数与最新动态。' },
    en: { name: 'Jike', description: 'Jike profile card with followers and latest posts.' },
  },
  instagram: {
    zh: { name: 'Instagram', description: '展示 Instagram 个人主页、粉丝数与最新照片网格。' },
    en: { name: 'Instagram', description: 'Instagram profile with followers and recent photo grid.' },
  },
  facebook: {
    zh: { name: 'Facebook', description: '展示 Facebook 主页、粉丝数与简介。' },
    en: { name: 'Facebook', description: 'Facebook page card with followers and bio.' },
  },
  snapchat: {
    zh: { name: 'Snapchat', description: '展示 Snapchat 主页、Snapcode 与订阅数。' },
    en: { name: 'Snapchat', description: 'Snapchat profile card with Snapcode and subscribers.' },
  },
  tiktok: {
    zh: { name: 'TikTok / 抖音', description: '展示 TikTok 或抖音主页、粉丝数、获赞数与简介。' },
    en: { name: 'TikTok / Douyin', description: 'Profile card with followers, likes, and bio.' },
  },
  threads: {
    zh: { name: 'Threads', description: '展示 Threads 个人主页、粉丝数、串文数与简介。' },
    en: { name: 'Threads', description: 'Threads profile with followers, threads count, and bio.' },
  },
  bilibili: {
    zh: { name: '哔哩哔哩', description: '展示 B 站 UP 主主页、粉丝数与最新视频。' },
    en: { name: 'Bilibili', description: 'Bilibili creator card with followers and latest videos.' },
  },
  weibo: {
    zh: { name: '微博', description: '展示微博个人主页、粉丝数、简介与最新动态。' },
    en: { name: 'Weibo', description: 'Weibo profile card with followers, bio, and updates.' },
  },
  reddit: {
    zh: { name: 'Reddit', description: '展示 Reddit 用户主页、社区成员数与帖子动态。' },
    en: { name: 'Reddit', description: 'Reddit user or community card with members and posts.' },
  },
  discord: {
    zh: { name: 'Discord', description: '展示 Discord 服务器邀请卡片、在线人数、成员数与简介。' },
    en: { name: 'Discord', description: 'Server invite card with online count, members, and bio.' },
  },
  xiaohongshu: {
    zh: { name: '小红书', description: '展示小红书个人主页、小红书号、粉丝数与简介。' },
    en: { name: 'Xiaohongshu', description: 'RedNote profile card with handle, followers, and bio.' },
  },
  shelf: {
    zh: { name: '书影音', description: '书影音海报墙，支持搜索豆瓣、Bangumi、TMDB 或粘贴链接记录影视、番剧、书籍与音乐。' },
    en: { name: 'Shelf', description: 'Poster wall for movies, TV, anime, books & music with Douban, Bangumi & TMDB search.' },
  },
  douban: {
    zh: { name: '豆瓣', description: '展示豆瓣个人主页、简介与最近看过的书影音封面。' },
    en: { name: 'Douban', description: 'Douban profile with bio and recent book/movie covers.' },
  },
  wechat: {
    zh: { name: '微信', description: '展示微信号、一键复制与微信二维码卡片。' },
    en: { name: 'WeChat', description: 'WeChat ID copy button and QR code lightbox card.' },
  },
  zhihu: {
    zh: { name: '知乎', description: '展示知乎个人主页、关注者、赞同数与回答文章数据。' },
    en: { name: 'Zhihu', description: 'Zhihu profile with followers, upvotes, answers & articles.' },
  },
  qq: {
    zh: { name: 'QQ', description: '展示 QQ 号、一键复制与 QQ 二维码卡片。' },
    en: { name: 'QQ', description: 'QQ ID copy button and QR code lightbox card.' },
  },
  email: {
    zh: { name: '邮箱', description: '展示电子邮箱地址、一键复制与快速发信卡片。' },
    en: { name: 'Email', description: 'Email card with one-click copy and mailto action.' },
  },
  calendar: {
    zh: { name: '日历', description: '实时展示当前日期与月历视图，支持绑定预约日程链接。' },
    en: { name: 'Calendar', description: 'Live date and month view with optional booking link.' },
  },
  buymeacoffee: {
    zh: { name: 'Buy Me a Coffee', description: '展示创作者打赏卡片、咖啡杯动效与支持档位。' },
    en: { name: 'Buy Me a Coffee', description: 'Creator tip card with animated coffee cup and tiers.' },
  },
  xiaoyuzhou: {
    zh: { name: '小宇宙', description: '展示小宇宙播客主页、单集列表并支持在线播放。' },
    en: { name: 'Xiaoyuzhou', description: 'Podcast card with episodes and inline audio playback.' },
  },
  telegram: {
    zh: { name: 'Telegram', description: '展示 Telegram 频道、群组或个人卡片，支持最新消息与订阅数。' },
    en: { name: 'Telegram', description: 'Channel, group, or profile card with latest messages.' },
  },
  title: {
    zh: { name: '标题', description: '可拖拽的通栏分栏标题，点击直接编辑。' },
    en: { name: 'Title', description: 'Draggable full-width section heading edited inline.' },
  },
  link: {
    zh: { name: '网页 / App', description: '展示任意网页或 App Store / Google Play 卡片，自动提取高清 Logo 与封面。' },
    en: { name: 'Web / App', description: 'Web or app store card with auto-fetched HD logo & cover.' },
  },
};

export function getLocalizedWidgetMeta(
  id: string,
  locale: Locale,
  fallback: WidgetMetaEntry,
): WidgetMetaEntry {
  return WIDGET_META[id]?.[locale] ?? fallback;
}

export function matchesWidgetQuery(
  id: string,
  rawQuery: string,
  fallback: WidgetMetaEntry,
): boolean {
  const q = rawQuery.trim().toLowerCase();
  if (!q) return true;
  if (id.toLowerCase().includes(q)) return true;
  const entry = WIDGET_META[id];
  const candidates = [
    fallback.name,
    fallback.description,
    entry?.zh.name,
    entry?.zh.description,
    entry?.en.name,
    entry?.en.description,
  ];
  return candidates.some((text) => text && text.toLowerCase().includes(q));
}
