# Changelog

## v1.5.9 — 2027-01-02

- Upgrade `@nocoo/basalt` to `^3.10.5` and align mobile Safari shell, safe-area metadata (`viewport-fit=cover`, light/dark `theme-color` `#f2f2f2` / `#131313`, L0 `html` background, root `min-height: 100%`), and Basalt `Toaster` safe-area mobile offset.
- Adopt CSS-first `hidden md:flex` desktop rail with persistent `<SidebarDrawer>`, `<AppHeaderMenuButton className="md:hidden" />`, direct-child `<ContentIsland>` (`inset` list view and `edge-to-edge` mobile reader with a single compact sticky `<AppHeader>`), natural mobile document scrolling below `768px`, and desktop `>= 768px` split-pane parity.
- Fix mobile Settings tab label visibility under Basalt 3.10.5 (`wrapInlineControlLabels`), harden Activity/Settings dialogs for safe-area and landscape viewports (`320x568`, `390x844`, `734x343`), harden custom CSS grids with `minmax(0, 1fr)`, and include recent dependency updates (`cf` `1.4.0`, `vite` `8.4.6`, `ai` `7.1.23`, `@tanstack/react-query` `5.109.0`, `ws` `^8.23.4`).

## v1.5.8 — 2026-12-29

- Harden `/api/live` per `system1-live` (B2): replace business-table `settings` query with `SELECT 1 AS ok`, add explicit `!env.DB` check and shared 2,000 ms `withDeadline` timeout, return HTTP `503` `status: "down"` with `checks: { db }` and `console.error`, and set `Content-Type: application/json; charset=utf-8`, `Cache-Control: no-store`, `X-Robots-Tag: noindex`, `X-Content-Type-Options: nosniff`.
- Add unit tests covering `/api/live` headers, missing binding, timeout, and error redaction, and tighten CD smoke verification.
- Include recent Basalt UI migration and dependency updates (`@nocoo/basalt` `^3.10.0`, `cf` `1.2.0`, `nocoo/base-ci` `v2026.29`).

## v1.5.7 — 2026-12-20

- Upgrade `@nocoo/basalt` to `^3.7.0`.
- Adopt structured auto-collapsing `<SidebarItem>` in `src/web/App.tsx` (removing manual `SidebarIconItem` and `Tooltip` wrappers).

## v1.5.6 — 2026-12-19

- Migrate toolchain and tests to Bun 1.5 (`bun check`, `bun lint`, `bun fmt`, `bun test` via `bunfig.toml` and `tests/unit/preload.ts`), removing Biome, Vitest, Husky, and standalone TypeScript dependencies.
- Move Git hooks from `.husky/` to `.githooks/` (`pre-commit` with staged format/lint/gitleaks plus snapshot typecheck and coverage; `pre-push` running `scripts/hooks.ts push`).
- Bump `base-ci` pin to `v2026.28` and update `pipeline.yml` / `quality-slots.yml` to Bun `1.5.0`.


## v1.5.5 — 2026-12-19

- Bump `base-ci` pin to `v2026.27` and Node.js to `26.15.1` (CVE-2026-143945).


## v1.5.4 — 2026-11-20

- Upgrade `@nocoo/basalt` to `^3.5.1` and remove direct `lucide-react` dependency (rewrite icon imports to `@nocoo/basalt/icons`).
- Switch `src/web/styles.css` to `@import "@nocoo/basalt/styles"; @import "tailwindcss";` and remove manual Basalt `@source` scan.
- Remove `pt-1` override on `<SidebarNav>` in `src/web/App.tsx` to preserve Basalt's collapsed rail top spacing.
- Update light-mode `--basalt-control` assertion in `tests/browser/ai.spec.ts` to match Basalt `3.5.1` (`rgb(252, 252, 252)`).


## v1.5.0 — 2026-10-24

- Rebuild the sidebar on the Basalt template: shared header inset, collapsible groups, 38px rows, nav-inset search and library-centred collapsed rail replace the local wrapper padding, partition labels and caller offsets.
- Share one control height across the composite category row so fields and actions align.
- Scope Escape to the search dialog inside the mobile drawer.
- Upgrade `@nocoo/basalt` to 3.2.1, Biome to 2.6.2, Wrangler to 4.152.0 with `@cloudflare/vite-plugin` 1.65.0, Vite to 8.3.5, React Query to 5.104.5, the AI SDK to 7.0.152, jose to 6.2.13, lucide-react to 1.61.0 and `@types/bun` to 1.4.4.
- Override `undici` to the patched lines so the dependency scan stops reporting the published advisories.
## v1.4.2 — 2026-10-01

- Update React, React Query, Lucide, Node types, Vitest, jsdom and Cloudflare tooling; resolve all 48 dependency issues against the current architecture and remove redundant Worker types.
- Deduplicate the AI SDK graph and remove unused Next.js patch sections and placeholder assets. Keep only active runtime and development dependencies.
- Remove retired feed scheduling fields, backoff calculations and persistent logs. Queue ownership and bounded retries remain; feed work is triggered by reader actions only.
- Remove obsolete diagnostic report compatibility and discard cached reports without body-coverage data. Preserve subscriptions, articles and reading state.
- Match the release workflow's Wrangler pin to the locked 4.145.0 runtime.
- Wait for settings dialog entry before automated mobile keyboard navigation, preserving all accessibility assertions.

Operational note: the explicit patch release request is honored, but migrations
`0007` and `0008` are not backward compatible. Pause traffic and queue delivery
before applying them; never deploy the previous Worker against the new schema.
The retired `refresh_minutes` API input is rejected. No authentication changes.

## v1.4.1 — 2026-09-20

- 修复全站输入控件的表面层级：浅色输入框和选择器使用纯白填充，深色沿用 Basalt 语义色；修复 AI 设置误用边框色作为输入背景。
- 统一订阅分类、分类颜色、阅读偏好、清理期限、活动筛选及 AI 配置中的 Basalt Select，保留键盘导航、焦点返回与表单保存行为。
- Settings 桌面采用最大 1000 px 的 4:3 布局；分类控件统一高度并对齐，保存与删除均使用带可访问名称的 Lucide 图标按钮，兼容 320 px 窄屏。
- 补充深浅主题、响应式布局、键盘选择、AI 预设／自定义模型与 SDK 保存回读的浏览器回归。

发布验证：191 项单元测试、109 项真实 HTTP 检查、56 项桌面／手机浏览器测试；覆盖率四项均超过 95%，类型检查、Biome、Gitleaks 与 OSV 通过。本次无数据库迁移或 API 变更。

## v1.4.0 — 2026-09-20

- 新增订阅级自动获取全文与全文自动翻译：打开文章后先提取再翻译，复用缓存，失败可手动重试；统一新增／编辑订阅的开关与说明排版。
- 新内容自动载入列表上方，保留阅读正文、选区和滚动锚点；右下角 Lucide toast 提示新文章，自动翻译静默进行。
- 重做右上角活动中心，集中显示抓取、翻译、摘要、全文提取与诊断，支持分类、状态、订阅和搜索筛选；日志改为 Durable Object 内存缓存，最多 500 条。
- J/K 导航使用平滑滚动，将选中行中心定位在列表高度约 38.2%，兼容首尾边界与减少动态效果设置。
- 优化侧栏焦点边框、缩进与图标尺寸，整理 Settings、列表头部和阅读布局；空订阅、错误、搜索无结果分别提供刷新、诊断等操作。
- 完善 AI 缓存、文章切换和错误重试流程，清理旧模拟结果；源诊断更准确地区分仅含标题、摘要和完整正文的订阅。
- 移除 Cron，订阅抓取统一由读者操作触发；更新 Basalt 与测试工具链，扩充本地隔离 HTTP、浏览器和无障碍验证。

发布验证：191 项单元测试、109 项真实 HTTP 检查、52 项桌面／手机浏览器测试；覆盖率四项均超过 95%，类型检查、Biome、Gitleaks 与 OSV 通过。生产部署按顺序执行迁移 0003–0006 与 Worker 更新。

## v1.3.1 — 2026-09-12

- 修复生产侧栏无法显示 lizheng.blog 公开姓名和头像。查询改用 Cloudflare Worker 支持的手动跳转，并拒绝 3xx。

## v1.3.0 — 2026-09-12

- 阅读列表用快照隔离后台抓取和翻译；状态就地更新，新内容需点击载入，并恢复仍可见文章的位置。
- 订阅、分类、文章和筛选改由 URL 表达；刷新与前进／后退恢复范围、选中文章和滚动位置。
- 清洗后的 HTML 转为 Markdown 排版；设置中可管理订阅和分类，支持拖动排序、跨分类移动和换源。
- 单个订阅可检查源健康、五项评分、雷达图和候选地址；抓取任务用令牌和版本隔离，避免旧任务覆盖新状态。

## v1.2.1 — 2026-09-12

- 搜索移到 Basalt 侧栏品牌下方，支持图标入口、`/` 快捷键与回车搜索；手机提交后自动展示结果列表。
- “你的阅读空间”导航项左右各留 12px，与订阅分类对齐；收起侧栏时显示带提示的图标，保留头像。
- 文章列表头部压缩为两行，标题与已读操作在第一行，更新／搜索状态与文章数在第二行。

## v1.2.0 — 2026-09-12

- 将 v0.2.2 Next.js / Supabase 实现与旧文档分别归档到 `archieve/`、`docs/archieve/`。
- 使用 Vite、React、TypeScript 7.0.2、Biome 和 Basalt 2.1.7 重写阅读界面。
- 侧栏版本与健康接口统一读取根 package.json；左下角使用 Basalt 头像并接入 lizheng.blog 公开资料服务。
- Activity 移到顶栏右侧按钮组前，单行显示最新抓取状态，点击打开订阅加载详情。
- 统一迁移到 Cloudflare Worker + Hono + D1；使用 Queues 和 Cron 更新订阅。
- 使用 Cloudflare Access 验证签名、issuer、audience；采用单用户共享阅读数据。
- 接入 next-ai 公共设置组件与服务端配置，支持摘要和翻译，AI 密钥使用 AES-GCM 加密。
- 导入 1,384 个精选博客、7 个分类和 45 个订阅；保留旧分类关系及 RSSHub 路由。
- 建立本地 Wrangler SQLite 测试隔离、95% 四项覆盖率门槛、HTTP／浏览器测试及安全门。
- 本地域名 `geekhub.dev.hexly.ai`，端口 7005；L2 17005、L3 27005，无远程测试资源。
