<p align="center">
  <img src="./public/avatar.svg" width="76" height="76" alt="OpenBento Logo" />
</p>

<h1 align="center">OpenBento</h1>

<p align="center">
  一个极简、克制、致敬 <strong>Bento.me</strong> 的开源个人主页与组件画布。<br />
  零数据库 · 本地拖拽编辑 · 四季与实时天气主题 · 30 款内置卡片 · 一键部署 Vercel
</p>

<p align="center">
  <strong>简体中文</strong> · <a href="./README.en.md">English</a>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/React-19-111111?style=flat-square&logo=react" alt="React 19" />
  <img src="https://img.shields.io/badge/TypeScript-5.8-111111?style=flat-square&logo=typescript" alt="TypeScript" />
  <img src="https://img.shields.io/badge/Tailwind_CSS-v4-111111?style=flat-square&logo=tailwindcss" alt="Tailwind CSS v4" />
  <img src="https://img.shields.io/badge/Widgets-30-34D399?style=flat-square" alt="30 Widgets" />
  <img src="https://img.shields.io/badge/License-MIT-111111?style=flat-square" alt="MIT License" />
</p>

<p align="center">
  <a href="https://vercel.com/new/clone?repository-url=https://github.com/KorwinTeo/OpenBento">
    <img src="https://vercel.com/button" alt="Deploy with Vercel" />
  </a>
</p>

<p align="center">
  <img src="./docs/hero-banner.svg" alt="OpenBento Preview" width="100%" />
</p>

---

## 为什么是 OpenBento？

互联网应该有一块真正属于你的角落——**没有广告、没有算法、没有月费，也不用担心平台哪天关停**。

- **致敬 Bento.me 的留白美学**：保留克制的网格比例、柔和圆角与自由留白，桌面端 4 列自由定位，移动端自动重排为舒适的 2 列布局。
- **所见即所得的本地编辑器**：在 `npm run dev` 下打开页面，直接**拖拽卡片、切换尺寸（1×1 / 2×1 / 1×2 / 2×2 / 4×1）、翻转卡片编辑内容**，修改自动写回 `src/data/page.data.json`。
- **零数据库，数据完全归你**：所有页面配置就是一个可读的 JSON 文件，放进 Git 就是版本历史，随时备份、随时迁移。
- **四季与实时天气动态主题**：内置 **4 套四季 Canvas 主题**（春桃 / 夏荷 / 秋枫 / 冬霜）与 **10 套天气主题**（晴、多云、雾、雨、雷暴、雨夹雪、冰雹、雪、大风、沙尘暴），支持自动跟随当前季节，或结合定位与地图卡片坐标实时联动天气。
- **内置组件市场 & 中英双语**：支持按分类搜索添加组件，语言默认跟随浏览器并支持一键切换 `中文 / English`。
- **生产级 SEO 与安全加固**：构建期与运行期双端注入 TDK / Open Graph / Twitter Card / JSON-LD、`robots.txt`、`sitemap.xml`、真 `404`、Gzip 压缩、SSRF 防护、媒体代理 XSS 白名单与 IP 限流。

---

## 30 款内置组件一览

| 分类 | 内置组件 |
| :--- | :--- |
| **社交媒体** | X (Twitter) · GitHub（主页/仓库 README 媒体/真实热力图）· YouTube · 哔哩哔哩 · Instagram · Threads · Facebook · Snapchat · 抖音/TikTok · Reddit · Discord · Telegram · 小红书 · 豆瓣 · 知乎 · 即刻 · 微博 |
| **影音与内容** | 书影音（电影/剧集/番剧/书籍/音乐海报墙，支持豆瓣 / Bangumi / TMDB 搜索与链接解析）· 音乐（QQ音乐 / 网易云 / Spotify / 汽水音乐 + **本地音频上传、封面提取与直链音频 URL**）· 小宇宙播客 · 媒体卡片（**图片/视频上传、自动转码与封面帧提取、外链直填 + 灯箱放大**）· 网页/App 智能卡片 |
| **联系与赞赏** | 微信 · QQ · 邮箱 · Buy Me a Coffee |
| **实用工具** | 地图定位 · 日历 · 便签文字（多字体 + 智能溢出）· 分组标题 |

---

## 3 步快速开始

```bash
git clone https://github.com/KorwinTeo/OpenBento.git
cd OpenBento
npm install
npm run dev
```

打开 `http://localhost:5173`，底部会出现悬浮 Dock 栏：
- **粘贴链接** 或点击快捷胶囊（微信 / QQ / 邮箱 / 音乐 / 更多）添加新卡片
- 点击 **编辑** 进入自由拖拽与缩放模式，悬停卡片可翻转配置背面参数
- 点击 **主题** 切换默认、四季或实时天气动态背景
- 所有改动都会实时保存到本地 `src/data/page.data.json`

### 一键清理冗余素材 / 重置模板

部署前可一键清理 `public/uploads/` 中不再被引用的旧图片与视频，或彻底重置为空白模板：

```bash
npm run prune                           # 预览将被清理的未引用文件（不删除）
npm run prune -- --yes                  # 删除未被 page.data.json 引用的文件
npm run reset -- --yes                  # 一键重置为空白模板（重置 page.data.json、清空 public/uploads/、删除 dist/）
```

---

## 部署上线

### 方式一：Vercel 一键部署（推荐）

Vercel 文件系统是只读的，因此最省心的标准工作流是：

1. 在本地运行 `npm run dev` 完成可视化编辑与素材上传；
2. 提交并推送到你的仓库，Vercel 会根据 `vercel.json` 自动构建 `dist/`，并通过 `api/bento/[route].ts` 接管只读代理接口；
3. 在 Vercel 环境变量中配置 `SITE_URL=https://你的域名`（其余可选变量见 [`.env.example`](./.env.example)）。


### 方式二：Node.js 自托管（云服务器 / Docker）

需要 **Node.js 22+**（原生直接运行 TypeScript 服务端代码）：

```bash
npm run build
SITE_URL=https://你的域名 npm start
```

`server/prodServer.ts` 内置了 Gzip 压缩、动态 SEO 注入、`/robots.txt`、`/sitemap.xml`、真 `404`、安全响应头、IP 限流与结构化 JSON 日志。未设置 `BENTO_ADMIN_TOKEN` 时，写接口默认禁用（返回 `403`）。

---

## 架构设计

OpenBento 采用 **4 层 Widget SDK & Registry 架构**，新增一个自定义卡片只需放在 `src/widgets/<id>/` 并注册即可：

```text
src/
├── sdk/                # 设计 Token、统一图标、基础原语与组件契约
├── widgets/            # 自包含、多尺寸视图的卡片组件（views / editor / fetcher）
├── registry/           # 中央组件注册表（支持错误隔离与市场检索）
├── core/               # 画布布局、自由网格、动态主题引擎、个人资料栏、Dock、全局错误边界
├── i18n/               # 中英双语文案与组件元数据
└── data/page.data.json # 声明式页面数据
server/                 # 共享 API 路由、SEO 注入、限流器与生产服务器
api/bento/[route].ts    # Vercel Serverless 适配层（复用 server/routes.ts）
tests/                  # 零依赖 Node 单元测试（npm test）
```

## 常用脚本

| 命令 | 说明 |
| :--- | :--- |
| `npm run dev` | 启动本地开发与可视化编辑服务 |
| `npm run build` | 类型检查并构建生产包到 `dist/` |
| `npm start` | 启动加固版 Node.js 生产服务 |
| `npm test` | 运行单元测试 |
| `npm run guard` | 一键运行静态检查、单元测试与生产构建 |
| `npm run prune -- --yes` | 清理 `public/uploads/` 中未被 `page.data.json` 引用的冗余文件 |
| `npm run reset -- --yes` | 一键重置为空白模板（同时清空 `public/uploads/` 并删除 `dist/`） |

---

## 致敬 Bento.me

衷心致敬 **[Bento.me](https://bento.me)** —— 感谢它创造出互联网上最克制、最优雅、最具松弛感的个人主页体验之一。它标志性的便当盒网格、恰到好处的留白与毫无负担的自我表达，深深启发了 OpenBento 的设计语言。

*OpenBento 为独立开源项目，与 Bento.me 无官方隶属关系。*

## License

[MIT](./LICENSE) © 2026 Korwin
