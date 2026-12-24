# OpenBento Engineering Guardrails

每次开发完新功能、修复 Bug 或重构后，请先按本清单自检，并运行 `npm run guard`（静态检查 + 单元测试 + 生产构建）。

## 1. 架构与分层
- 保持 `src/core/ → src/sdk/ ← src/widgets/` 单向依赖；`src/core/` 不得直接 import `src/widgets/` 下的非图标逻辑文件（共享工具放在 `src/sdk/utils/` 并从 `src/sdk/index.ts` 导出）。
- 所有支持上传图片/图标/封面/二维码/音频的编辑器，统一提供「外链 URL + 上传」双模式，优先复用 `EditorAssetInput`。

## 2. 媒体与性能（适配家庭宽带 / FRP / Armbian）
- 禁止在 `public/uploads/` 放置大体积未压缩资源（单图 ≤ 1.5 MB，单视频 ≤ 10 MB）；大媒体优先托管到 Cloudflare R2 等外部对象存储，并配置 CDN 边缘缓存规则。
- `MediaSlot` 等视频组件禁止在 `<video>` 上硬编码 `autoPlay`，必须通过 `IntersectionObserver` 懒播放。
- 轮播/多图卡片按需加载（按图片 URL 记录已加载集合，而非数字索引）。
- 避免在 `useLayoutEffect` 中对非编辑态只读 DOM 同步读取 `scrollHeight` / `clientHeight`（改用 `useEffect` + `ResizeObserver`）。

## 3. UI 交互与无障碍
- 图片错误回退状态禁止使用粘性布尔值 `setFailed(true)`，必须记录 `failedSrc === src`（并给 `<img>` 加 `key={src}`），确保替换 URL 后能立即重新渲染。
- 受控 URL 输入框必须允许用户逐字输入和修改（维护本地 `draft` 状态，清空或合法时同步外层，失焦时提示校验错误），禁止直接吞掉不完整的中间输入。
- 白底卡片内的辅助文字必须保证 ≥ 4.5:1 对比度（避免使用 `#A3A3A3`、`#8A8A8A`、`#FF3B30` 作为正文/标签颜色）。
- 可点击的纯图标/纯图片按钮必须提供 `aria-label`；带可见文本的按钮 `aria-label` 需包含可见文本；保持 `h1 → h2 → h3` 标题顺序。

## 4. 服务端缓存与安全
- 服务端缓存（内存/磁盘）必须同时具备：**条数上限 + 字节上限 + TTL 过期 + 原子写入（`tmp` + `rename`）+ 并发队列上限（超限返回 503）**。
- 缓存 key 应对代理 URL 做归一化（如仅取 `origin + pathname`），防止恶意 query 参数穿透缓存打满 `/tmp` 或内存。
- URL 校验统一使用 `normalizeMediaUrl` / `sanitizeHref` 白名单，禁止仅用 `javascript:` 黑名单正则。
- 反向代理真实 IP（`X-Real-IP` / `X-Forwarded-For`）仅在明确配置 `TRUST_PROXY=1` 时信任，且取可信跳（最右侧）而非首段。
- 新增服务端核心逻辑（缓存、限流、并发队列、解析器）必须配套单元测试。
