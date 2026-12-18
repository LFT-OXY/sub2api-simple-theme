# 性能基线与约定

这份文档记录两件事：**当前构建体积**，以及**写代码时必须守住的性能约定**。
滚动卡顿、首屏掉帧几乎都来自违反下面约定的改动。

## 一、构建体积基线

> 记录时间：2026-12（dev 分支）。复现方式：`bun run build` 后执行 `bun run size:report`。

| chunk | 原始 | gzip | 说明 |
| --- | ---: | ---: | --- |
| `AccountsView-*.js` | ~864 KB | ~181 KB | 上游管理端账户页；**路由懒加载** |
| `vendor-xlsx-*.js` | ~488 KB | ~160 KB | 报表导出库；只在导出时加载 |
| `SettingsView-*.js` | ~443 KB | ~89 KB | 上游管理端设置页；懒加载 |
| `axisBand-*.js`（ECharts 共享核心） | ~366 KB | ~127 KB | ECharts 由 Rollup 按图表类型拆分，图表异步组件首次加载时才下载 |
| `vendor-chart-*.js` | ~176 KB | ~61 KB | 上游管理端 chart.js；懒加载 |
| `vendor-vue-*.js` | ~113 KB | ~44 KB | vue / vue-router / pinia / @vue/* |
| `index-*.js`（用户端入口） | ~68 KB | ~23 KB | kernel + App + 路由表；axios 等 API 模块已按需动态加载 |
| `index-*.css`（入口样式） | ~2 KB | ~0.8 KB | 仅 NavigationProgress 等入口样式 |
| `simple-theme-compat-*.css`（主题样式） | ~111 KB | ~19 KB | 经路由动态 chunk 的 CSS 预载注入，不阻塞入口 HTML |
| `style-admin-*.css`（管理端/安装向导样式） | ~214 KB | ~29 KB | 只在 `requiresAdmin` 路由或 `/setup` 按需加载 |
| 语言包（zh / en） | core + packs | 按路由 | 由 `i18n/routePacks.ts` 与构建期预载脚本按当前路由只预载所需 pack；管理端语言包仍按路由懒加载 |

`vite.config.ts` 的 `manualChunks` 仅显式分组 `app-shell-core`（UserShell / UserTopNav / UserTabBar）、`theme-ui-core`（BrandMark / Icon / 基础文案与主题样式）、`vendor-vue`（精确匹配包名，避免 `@floating-ui/vue` 被误并入形成循环）、`vendor-i18n`、`vendor-ui`、`vendor-chart`、`vendor-xlsx`、`vendor-stripe`、`vendor-dompurify`；ECharts 与 reka-ui 等交回 Rollup 按路由自动拆分，减少单页无效下载。`chunkSizeWarningLimit` 仍为 900。

### 首屏关键路径

- **入口拆包**：`ConsoleShell`、`AnnouncementPopup`（marked + DOMPurify）、`AdminComplianceDialog`、主题切换动画库均为异步组件/动态 import，公共页与登录页不下载控制台代码；认证 / Passkey / 支付 / 订阅 / 合规等 API 模块按需动态 import，入口不再包含 axios 运行时。
- **外壳拆分**：`ConsoleShell` 拆出异步 `ConsoleRail`（桌面）与 `ConsoleDrawer`（移动端首次打开抽屉才加载），`ThemeToggle` / `LocaleSwitcher` / `ConsoleBalance` / `UserAccountCard` / `UserContextMenu` / `TourHost` 均按需加载；主题样式随 `theme-ui-core` 分片经路由 CSS 预载注入，入口只保留 `index.css`。
- **首帧后渲染**：`App.vue` 用 rAF 门控路由内容（`contentReady`），匿名首页/登录等路由 chunk 不进入 FCP 关键图；控制台页的图表、底部区块、安全卡等用异步组件 + IntersectionObserver，登录态首次 `/auth/me` 刷新与路由预取推迟到首屏绘制之后。
- **页面内按需拆分**：`BatchImageGuideView` 的 4 个弹窗、预览缓存与引导文案（`GuideDialog`）、`KeyFormDialog`、日期范围面板 `UserDateRangePickerPanel`、`TotpLoginModal`、`SubscriptionPlanCard`、`MonitorDetailDialog` 等均按需加载；`misc` 文案按域拆分为 `miscPlaza` / `miscStatus` / `miscChannels` 等独立模块。
- **模型广场**：`ModelPlazaView` 的 `PlazaCatalog` 为异步组件；价目表 `PlazaModelPricingTable` 模块在首帧后预加载，加载完成后一次性挂载全部分组并在同一帧渲染出完整高度，避免逐个分组插入或异步组件补渲染造成的 CLS。
- **路由预载**：构建期在 `index.html` 内联按当前路径预载对应页面 chunk 及其静态依赖闭包；登录态下才追加预载 `ConsoleShell` 闭包。非匹配路径不预载。
- **按需样式**：用户端 Tailwind 只扫描用户端文件；管理端/安装向导的样式由 `tailwind.admin.config.js` + `src/style-admin.css` 单独生成，进入管理端或 `/setup` 时动态加载。两个配置都同时扫描 `src/utils/**` 与 `src/composables/**`，保证 `platformColors`、`useChannelMonitorFormat`、`errorBadges`、`billingMode`、`latencyHealth` 等运行时字符串颜色类不被裁剪。
- **字体**：桌面端在挂载前加载 Inter / Space Grotesk / JetBrains Mono 拉丁子集（避免字体交换重置 LCP）；移动端首帧用系统回退字体，`load` 后空闲时以 `display: optional` 加载，不与首屏抢带宽。
- **首屏主数据预取**：`index.html` 解析阶段即提前请求公开配置、登录态公告与部分路由首屏主接口（`window.__API_PREFETCH__`），路由 chunk 加载后复用同一 Promise，组件挂载后的首次请求直接消费结果；预取失败或自定义 API 前缀时自动回退正常接口。
- **接口前移**：模型广场、可用渠道、批量图片、充值/订阅等页面的数据请求在路由 chunk 加载阶段发起，早于组件挂载，减少数据型 LCP 的串行等待。
- **图表延后**：`UsageView` / `DashboardView` 的 ECharts 图表用 `defineAsyncComponent` + 视口/放行触发，首屏不下载；容器预留最终高度（Usage 图表卡片 `min-height`、Dashboard 桌面图表锚点 `min-height`）避免懒加载造成 CLS。
- **不做全量空闲预取**：控制台外壳不再空闲预取所有侧栏路由（只在悬停/聚焦时预载单个目标），避免 Lighthouse / 慢网下首屏后继续拉取大量页面 chunk。
- **不做页面入场动画**：页面主体区块与卡片不使用入场位移/淡入（原 `.st-reveal` 已移除），避免内容已可见时整块上移、或首帧 `opacity: 0` 推迟 LCP；弹窗、浮层、引导卡等局部动效可以保留。

## 二、首屏与滚动性能约定

下面是硬约束，改首页或任何长页面时逐条对照。

### 1. 只动 `transform` 和 `opacity`

这两个属性可以交给合成器，不触发重绘。其它属性的动画基本都会逐帧重绘。

```css
/* ✗ 每帧重绘 4 层渐变 */
@keyframes drift { to { background-position: 32px 32px; } }

/* ✓ 整层平移，可合成 */
@keyframes drift { to { transform: translate3d(32px, 32px, 0); } }
```

### 2. 不要用大面积 `filter: blur()`

实时模糊每帧都要重新栅格化，全屏尺寸下会直接拖垮滚动帧率。
需要柔边就用径向 / 多段渐变，视觉接近但零运行时成本。

```css
/* ✗ */ .beam { filter: blur(42px); }
/* ✓ */ .beam { background: radial-gradient(ellipse 50% 50% at 50% 50%, var(--st-brand), transparent 72%); }
```

### 3. 不要动画 `conic-gradient` 的角度

渐变角度动画无法合成，会重算整个渐变。要旋转就让元素带着静态渐变做 `transform: rotate()`。

### 4. 不要给动画元素加 `scale`

缩放会让栅格缓存失效，等价于每帧重绘。用 `opacity` 做呼吸感。

### 5. 高频事件必须合帧

`scroll` / `pointermove` / `resize` 的处理函数里如果要做 DOM 查询，必须走 `requestAnimationFrame`，
并在没有目标元素时提前返回。参考 `src/theme/composables/useChartFeedbackSync.ts`。

### 6. 表格滚动区的结构

分布类表格（模型 / 分组 / 端点）采用「表头独立 + 表体滚动」：

- 表头容器 `overflow: hidden`，**没有纵向滚动条**；
- 表体容器是唯一滚动区；
- 表头列宽由 JS 按表体实测宽度写入，保证逐列对齐。

不要改回「单表 + `position: sticky` 表头」——那样纵向滚动条会贯穿表头区域。

## 三、当前实测

首页首屏连续滚动 1.6 秒（1440×900，无 CPU 降速）：

| 指标 | 数值 |
| --- | ---: |
| 帧数 | 294 |
| 平均帧耗时 | 5.4 ms |
| p95 | 6.1 ms |
| 超过 32 ms 的帧 | 0 |

本地 `preview`（`localhost:4173` 代理后端 8891）冷缓存 Lighthouse 性能（全部 38 个主题页面，匿名 22 + 登录 16）：

| 预设 | 结果 |
| --- | --- |
| Desktop | 全部 38 页 Performance ≥ 95：35 页 100，/topup 98、/usage 97、/batch-image 99 |
| Mobile（Slow 4G + 4x CPU 模拟） | 全部 38 页 Performance ≥ 95：26 页 100、12 页 99，最低 99；FCP/LCP 约 1.4–1.7 s，TBT ≤ 50 ms，CLS ≤ 0.007 |

## 四、后续可选优化

1. 用 `rollup-plugin-visualizer` 生成 treemap，确认用户端入口 chunk 的具体构成（需引入 devDependency）。
2. 管理端页面拆包需要上游改动：把大弹窗 / 图表改成异步组件。
3. 移动端模拟（Slow 4G + 4x CPU）目前全部页面 ≥ 99 分；剩余 99 分页面受 FCP 关键图内的 `vendor-vue`（~44 KB gzip）与入口 chunk（~23 KB gzip）字节数限制。若后续要求全 100，可继续从入口拆出非首帧必需的 store 逻辑/路由辅助代码，或进一步缩小 vendor-vue 组成。

## 五、基线命令

```bash
bun run build
bun run size:report --top 20
# 任一 chunk 超过阈值时返回 1（可用于 CI）
bun run size:report --threshold 900
```
