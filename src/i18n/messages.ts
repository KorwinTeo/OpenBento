export type Locale = 'zh' | 'en';

export interface Messages {
  // Action pills
  follow: string;
  subscribe: string;
  join: string;
  add: string;
  message: string;
  support: string;
  copy: string;
  copied: string;
  copyId: string;
  send: string;
  read: string;
  book: string;
  scan: string;
  open: string;
  get: string;

  // Common labels & stats
  online: string;
  members: string;
  upvotes: string;
  answers: string;
  articles: string;
  close: string;

  // Core dock & editor
  copyLink: string;
  saving: string;
  export: string;
  resetChanges: string;
  addBtn: string;
  addLinkPlaceholder: string;
  quickWeChat: string;
  quickQQ: string;
  quickEmail: string;
  quickCalendar: string;
  quickMusic: string;
  quickMore: string;
  marketplaceTitle: string;
  marketplaceSearch: string;
  marketplaceEmpty: string;
  marketplaceAdd: string;
  catAll: string;
  catSocial: string;
  catContact: string;
  catContent: string;
  catTools: string;
  addLinkTitle: string;
  addImageTitle: string;
  addTextTitle: string;
  addMapTitle: string;
  addTitleTitle: string;
  editLayout: string;
  doneEditing: string;
  desktopPreview: string;
  mobilePreview: string;
  switchLang: string;
  langToggleLabel: string;
  newSection: string;
  untitledSection: string;
  sectionTitlePlaceholder: string;
  addedWidget: (label: string) => string;
  invalidLink: string;
  linkResolveFailed: string;
  autoSaveFailed: string;
  musicDefaultTitle: string;
  musicDefaultArtist: string;

  // Themes
  themeTitle: string;
  themeDefault: string;
  themeSunny: string;
  themeCloudy: string;
  themeFog: string;
  themeSnow: string;
  themeRain: string;
  themeThunderstorm: string;
  themeSleet: string;
  themeHail: string;
  themeWindy: string;
  themeSandstorm: string;
  themeWeather: string;
  themeWeatherAuto: string;
  themeWeatherLocating: string;
  themeWeatherRefresh: string;
  themeSeason: string;
  themeSeasonCurrent: string;
  themeSpring: string;
  themeSummer: string;
  themeAutumn: string;
  themeWinter: string;
  themeManual: string;
  themeAuto: string;
  themeChanged: (name: string) => string;

  // Shared widget editor labels
  editorName: string;
  editorBio: string;
  editorBioPlaceholder: string;
  editorNetworkError: string;
  editorUploading: string;

  // Calendar
  weekdaysMon: readonly string[];
  weekdaysSun: readonly string[];
  weekdayFull: readonly string[];
  formatMonthYear: (year: number, month: number) => string;
  formatMonthShort: (month: number) => string;
  weekStartsOn: string;
  monday: string;
  sunday: string;
}

const zh: Messages = {
  follow: '关注',
  subscribe: '订阅',
  join: '加入',
  add: '添加',
  message: '发消息',
  support: '支持',
  copy: '复制',
  copied: '已复制',
  copyId: '复制 ID',
  send: '发信',
  read: '阅读',
  book: '预约',
  scan: '扫码',
  open: '打开',
  get: '获取',

  online: '在线',
  members: '成员',
  upvotes: '赞同',
  answers: '回答',
  articles: '文章',
  close: '关闭',

  copyLink: '复制链接',
  saving: '保存中...',
  export: '导出',
  resetChanges: '重置修改',
  addBtn: '添加',
  addLinkPlaceholder: '粘贴任意社交、网页或 App 链接...',
  quickWeChat: '微信',
  quickQQ: 'QQ',
  quickEmail: '邮箱',
  quickCalendar: '日历',
  quickMusic: '音乐',
  quickMore: '更多',
  marketplaceTitle: '组件市场',
  marketplaceSearch: '搜索组件或平台...',
  marketplaceEmpty: '没有找到匹配的组件',
  marketplaceAdd: '添加',
  catAll: '全部',
  catSocial: '社交平台',
  catContact: '联系方式',
  catContent: '内容展示',
  catTools: '实用工具',
  addLinkTitle: '添加链接 / 社交卡片',
  addImageTitle: '添加图片',
  addTextTitle: '添加文本',
  addMapTitle: '添加地图',
  addTitleTitle: '添加标题',
  editLayout: '编辑布局',
  doneEditing: '完成编辑',
  desktopPreview: '桌面预览',
  mobilePreview: '手机预览',
  switchLang: 'Switch to English',
  langToggleLabel: 'EN',
  newSection: '新分区',
  untitledSection: '未命名分区',
  sectionTitlePlaceholder: '输入标题...',
  addedWidget: (label) => `已添加 ${label}`,
  invalidLink: '请输入有效的链接',
  linkResolveFailed: '链接解析失败',
  autoSaveFailed: '自动保存失败',
  musicDefaultTitle: '音乐',
  musicDefaultArtist: '在背面上传音频或粘贴链接',

  themeTitle: '主题氛围',
  themeDefault: '默认',
  themeSunny: '晴天',
  themeCloudy: '多云',
  themeFog: '起雾',
  themeSnow: '飘雪',
  themeRain: '细雨',
  themeThunderstorm: '雷雨',
  themeSleet: '雨夹雪',
  themeHail: '冰雹',
  themeWindy: '大风',
  themeSandstorm: '沙尘',
  themeWeather: '天气',
  themeWeatherAuto: '实时天气',
  themeWeatherLocating: '正在获取当地天气...',
  themeWeatherRefresh: '刷新天气',
  themeSeason: '季节',
  themeSeasonCurrent: '当前季节',
  themeSpring: '春',
  themeSummer: '夏',
  themeAutumn: '秋',
  themeWinter: '冬',
  themeManual: '手动',
  themeAuto: '自动',
  themeChanged: (name) => `已切换为「${name}」主题`,

  editorName: '昵称',
  editorBio: '简介',
  editorBioPlaceholder: '一句话简介',
  editorNetworkError: '网络请求失败',
  editorUploading: '上传中...',

  weekdaysMon: ['一', '二', '三', '四', '五', '六', '日'],
  weekdaysSun: ['日', '一', '二', '三', '四', '五', '六'],
  weekdayFull: ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六'],
  formatMonthYear: (year, month) => `${year}年${month}月`,
  formatMonthShort: (month) => `${month}月`,
  weekStartsOn: '每周起始日',
  monday: '周一',
  sunday: '周日',
};

const MONTHS_SHORT = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
];

const en: Messages = {
  follow: 'Follow',
  subscribe: 'Subscribe',
  join: 'Join',
  add: 'Add',
  message: 'Message',
  support: 'Support',
  copy: 'Copy',
  copied: 'Copied',
  copyId: 'Copy ID',
  send: 'Send',
  read: 'Read',
  book: 'Book',
  scan: 'Scan',
  open: 'Open',
  get: 'Get',

  online: 'online',
  members: 'members',
  upvotes: 'Upvotes',
  answers: 'Answers',
  articles: 'Articles',
  close: 'Close',

  copyLink: 'Copy Link',
  saving: 'Saving...',
  export: 'Export',
  resetChanges: 'Reset changes',
  addBtn: 'Add',
  addLinkPlaceholder: 'Paste any social, web, or app link...',
  quickWeChat: 'WeChat',
  quickQQ: 'QQ',
  quickEmail: 'Email',
  quickCalendar: 'Calendar',
  quickMusic: 'Music',
  quickMore: 'More',
  marketplaceTitle: 'Widget Store',
  marketplaceSearch: 'Search widgets or platforms...',
  marketplaceEmpty: 'No matching widgets found',
  marketplaceAdd: 'Add',
  catAll: 'All',
  catSocial: 'Social',
  catContact: 'Contact',
  catContent: 'Content',
  catTools: 'Utilities',
  addLinkTitle: 'Add link / social card',
  addImageTitle: 'Add image',
  addTextTitle: 'Add text',
  addMapTitle: 'Add map',
  addTitleTitle: 'Add title',
  editLayout: 'Edit layout',
  doneEditing: 'Done editing',
  desktopPreview: 'Desktop preview',
  mobilePreview: 'Mobile preview',
  switchLang: '切换到中文',
  langToggleLabel: '中',
  newSection: 'New Section',
  untitledSection: 'Untitled section',
  sectionTitlePlaceholder: 'Section title',
  addedWidget: (label) => `Added ${label}`,
  invalidLink: 'Please enter a valid URL',
  linkResolveFailed: 'Failed to resolve link',
  autoSaveFailed: 'Auto-save failed',
  musicDefaultTitle: 'Music',
  musicDefaultArtist: 'Upload audio or paste a link on the back',

  themeTitle: 'Theme',
  themeDefault: 'Default',
  themeSunny: 'Sunny',
  themeCloudy: 'Cloudy',
  themeFog: 'Fog',
  themeSnow: 'Snow',
  themeRain: 'Rain',
  themeThunderstorm: 'Storm',
  themeSleet: 'Sleet',
  themeHail: 'Hail',
  themeWindy: 'Windy',
  themeSandstorm: 'Sand',
  themeWeather: 'Weather',
  themeWeatherAuto: 'Weather',
  themeWeatherLocating: 'Detecting local weather...',
  themeWeatherRefresh: 'Refresh weather',
  themeSeason: 'Season',
  themeSeasonCurrent: 'Current Season',
  themeSpring: 'Spring',
  themeSummer: 'Summer',
  themeAutumn: 'Autumn',
  themeWinter: 'Winter',
  themeManual: 'Manual',
  themeAuto: 'Auto',
  themeChanged: (name) => `Theme set to ${name}`,

  editorName: 'Name',
  editorBio: 'Bio',
  editorBioPlaceholder: 'Short bio',
  editorNetworkError: 'Network request failed',
  editorUploading: 'Uploading...',

  weekdaysMon: ['M', 'T', 'W', 'T', 'F', 'S', 'S'],
  weekdaysSun: ['S', 'M', 'T', 'W', 'T', 'F', 'S'],
  weekdayFull: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
  formatMonthYear: (year, month) => `${MONTHS_SHORT[month - 1]} ${year}`,
  formatMonthShort: (month) => MONTHS_SHORT[month - 1],
  weekStartsOn: 'Week starts on',
  monday: 'Monday',
  sunday: 'Sunday',
};

export const MESSAGES: Record<Locale, Messages> = { zh, en };
