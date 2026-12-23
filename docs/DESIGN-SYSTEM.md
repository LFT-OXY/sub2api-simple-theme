# 设计系统（Simple Theme）

适用于普通用户界面；管理端页面结构与交互保持上游原样。

## 原则

- 面向用户，不按管理后台排版：大标题、少表格、靠层级而不是边框堆信息。
- 一屏一件事；动效克制，只用 `--st-ease` 与既有时长令牌。
- 先复用 `.st-*` 组件类和 `--st-*` 令牌，不在页面里发明新的视觉语言。

## 令牌

颜色、圆角、间距、阴影、字体、动效统一使用 `src/theme/styles/simple-theme.css` 的 CSS 变量：

- 表面：`--st-bg`、`--st-bg-elev`、`--st-bg-soft`、`--st-bg-sink`、`--st-canvas`
- 加载占位：`--st-skeleton`（骨架底色）、`--st-pulse-min`（骨架脉动下限）
- 文字：`--st-ink`、`--st-ink-2`、`--st-ink-3`、`--st-ink-faint`
- 描边与强调：`--st-line`、`--st-line-2`、`--st-brand`、`--st-brand-text`、`--st-ok`、`--st-warn`、`--st-danger`
- 圆角、阴影、动效、字体：`--st-r-*`、`--st-shadow-*`、`--st-ease`、`--st-t-fast` / `--st-t` / `--st-t-slow`、`--st-font-*`

禁止在组件中写死十六进制色值；需要透明或混合色时使用 `color-mix()`。

## Tailwind 工具类

令牌已映射为 Tailwind 工具类（`tailwind.config.js` 的 `colors.ui` 等），值指向上面的 CSS 变量，因此**跟随主题切换**：

| 用途 | 工具类 |
| --- | --- |
| 文字 | `text-ui`、`text-ui-2`、`text-ui-3`、`text-ui-faint` |
| 表面 | `bg-ui-bg`、`bg-ui-soft`、`bg-ui-sink`、`bg-ui-elev`、`bg-ui-canvas` |
| 描边 | `border-line`、`border-line-2` |
| 品牌 | `text-brand`、`text-brand-text`、`bg-brand-soft`、`border-brand-line` |
| 状态 | `text-ok` / `text-warn` / `text-danger` 及对应 `bg-*-soft` |
| 圆角 / 阴影 / 动效 | `rounded-st-*`、`shadow-st-*`、`duration-st-fast`、`ease-st-ease` |

**布局优先用 Tailwind**（`flex`、`grid`、`gap-*`、`p-*`、`items-*` 等），不要再为此新开 CSS 块。

**以下场景仍用 `.st-*` 或原生 CSS**，因为 Tailwind 表达不了或反而更难读：

- 需要 `color-mix()`、多层渐变、`@keyframes` 的效果
- 组合了 `hover` + `focus-visible` + `[data-state]` 的复杂交互态
- 语义化组件类（`.st-btn`、`.st-card`、`.st-pill`）：它们本身是好的抽象，改成 `@apply` 只是换一层 CSS

**不要用 Tailwind 默认色板**（`gray-*`、`dark-*`、`blue-*` 等）。`simple-theme-compat.css` 会把 `.st-root` 内的色板类重定向到令牌作为兜底，新代码直接用上表。

样式分工的完整规则见 [CSS-STRATEGY.md](./CSS-STRATEGY.md)。

## 组件类

| 类型 | 类名 |
| --- | --- |
| 按钮 | `.st-btn` + `--primary / --quiet / --ghost / --danger / --sm / --lg`、`.st-icon-btn` |
| 卡片 | `.st-card` + `--pad / --lift / --soft / --halo` |
| 表单 | `.st-input`、`.st-textarea`、`.st-select`、`.st-label` |
| 标签 | `.st-pill` + `--accent / --ok / --warn / --danger / --dot` |
| 分段与统计 | `.st-seg`、`.st-stat` 及其 `__item` / `__label` / `__value` |
| 排版 | `.st-display-1..4`、`.st-lede`、`.st-body`、`.st-muted`、`.st-num`、`.st-code` |
| 布局 | `.st-root`、`.st-shell`、`.st-section` |
| 状态 | `.st-skeleton`（`--tight` 为 4px 圆角的小方块） |

## 外壳与布局

- 用户端统一使用 `<UserShell>`；不要使用管理端 `AppLayout`。
- 控制台正文与顶栏、侧栏共用同一套外边距；顶栏滚动后使用不透明底板，不做背景采样。
- 正文区块间距使用 `--st-console-gap`：桌面 16px，手机 12px。
- 切换功能的高亮胶囊默认只过渡 `transform` 这类可合成属性，并用 `will-change: transform` 提前建层；
  高度按目标项瞬时写入。过渡里带布局属性（如 `height`）会让胶囊每帧都要主线程 style/layout，
  切到重页面时会被取数落地后的长任务整段吞掉，看起来就是没有过渡。
- 例外：选项宽高不一致的滑块（档位切换 `PricingTierSwitch`、分段控件 `SegmentedControl`）必须让
  `width` / `height` 与 `transform` 使用同一时长和曲线同步过渡。否则从小选项切到大选项时，
  宽度会先跳到目标值而位置还在旧项上，滑块瞬间冲出轨道；同步过渡后边缘始终落在首尾两个选项之间。
- 胶囊滑动的测量、落位与过渡统一由 `theme/composables/useSlidingIndicator` 负责，
  分段控件、主题切换、渠道监控分段 Tab、控制台侧栏 / 抽屉、底部 Tab、登录注册滑片共用同一份实现；
  主题切换三档控件会等 View Transition 结束后再落位，避免被 `data-theme-updating` 的过渡冻结吞掉；
  时长与曲线以 `--st-slide-duration`（260ms）/ `--st-slide-ease`（`cubic-bezier(0.35, 0.12, 0.2, 1)`）为准，
  JS 侧用 `SLIDE_DURATION` / `SLIDE_EASING`，两边必须一致。
- 这条曲线不复用侧栏收放的 `--cc-rail-ease`：后者 42% 的时间走完 86% 行程，落在 90px 的胶囊位移上像一次跳变。
  该曲线把最陡段从 1.44px/ms 压到 0.90px/ms，同时 26ms 时仍有约 6% 行程——
  起步就看得出在动，不会像对称 ease-in-out 那样前 50ms 几乎不动。
- 卡片内部字段、说明和按钮使用更小间距；页面主体由浏览器滚动，只有侧栏、表格、弹层等独立区域内部滚动。
- 最小支持宽度 **360px**；不为 320px 以下压缩布局，整页横向滚动可以接受。

## 交互组件

- `BaseDialog`：封装 Reka Dialog 的焦点、Escape、遮罩、滚动锁与离场快照。关闭时会卸载内容；内容必须保活的弹窗（内嵌 iframe 的 `CardShopDialog`）改用原生 `<dialog>`，外观沿用同一套令牌。
- `Select`：Reka Popover + Listbox，支持搜索、远程搜索、插槽和自定义选项内容；保留值类型。指针（鼠标/触摸）打开时不自动聚焦搜索框，避免移动端弹软键盘；键盘打开时保留聚焦以支持输入过滤。
- `SegmentedControl`：基于原生按钮 + `useSlidingIndicator` 的胶囊滑块分段控件，`modelValue` / `update:modelValue` + `options`，支持 `layout="scroll"`、`layout="mobile-stack"` 和 `size="compact"`；页面里不要手写 `.st-seg` 按钮组，否则点击时缺少滑块过渡。
- 新手引导自动填写密钥名称时，窄屏或触摸设备不调用 `input.focus()`（改为直接写值并派发 input 事件），避免自动弹出系统输入法；桌面端保留焦点提示。
- `Pagination`、日期选择器、右键菜单、语言/配色/公告浮层同样使用 Reka UI。
- 使用记录的 Token 与费用明细共用 Reka Popover：鼠标悬停预览，可从图标移入卡片，收起时不抢占卡片外的焦点；触屏只通过点击开关，不响应合成鼠标事件。键盘可用 Enter / Space 开关、Esc 关闭。
- 标准线性图标统一由 Heroicons 24/outline 提供（24px 网格、1.5 描边、圆角端点），经 `Icon.vue` 单一入口按需引入，保持 `stroke="currentColor"`；品牌/专有图标（MCP、模型厂商等）保留内联 SVG。
- 使用记录的桌面时间列、移动端时间排序和用户端通用表格共用 [Lucide Arrow Down Up](https://lucide.dev/icons/arrow-down-up) 双箭头：只点亮当前方向，未参与排序的列两支都用中性色；移动端时间排序保留方向文字。
- 错误请求列表沿用表格自身的边框和滚动容器，页面不再套一层带内边距的卡片。

## 表面、主题与配色

- 表面为不透明实色，不使用 `backdrop-filter` 或背景模糊。
- 支持亮色/暗色和三套强调色：默认蓝、柠檬绿、鸢尾紫；用户选择保存在浏览器。
- 亮色以白色表面为主；暗色表面保持中性灰黑（`#101010` 画布 / `#181818` 卡片），强调色只用于按钮、图表与选中态，不参与底层混色。
- 加载占位骨架不跟内凹底色：统一用 `--st-skeleton`。亮色 `#ededef`（贴白卡片 1.17:1，维持原观感），暗色 `#3a3a3a`（贴 `#181818` 卡片 1.56:1，落在 `--st-bg-soft` 与 `--st-line-2` 之间）；用内凹底色只有 1.05:1，暗色下几乎看不见。脉动幅度用 `--st-pulse-min` 收窄（亮色 0.5、暗色 0.72），暗色骨架最暗处仍有 1.35:1，且不做 `background-position` 型 shimmer。
- 亮暗切换使用圆形揭示；快速连续切换以最后一次选择为准；减少动态效果时直接切换。
- 用户端通用弹窗共用一层页面遮罩。只要还有弹窗打开，背景就保持同样的暗度。最后一个关闭时，遮罩短暂停留后渐隐，快速打开另一个弹窗时沿用当前暗度。面板独立进退场。
- 状态色只表达状态，不参与强调色替换。

## 图表

- 仪表盘与使用记录复用 `TokenUsageTrend.vue`、`ModelDistributionChart.vue`、`GroupDistributionChart.vue`。
- 用户端图表统一使用 ECharts（`vue-echarts`）：Token 趋势、模型/分组分布、渠道状态趋势都走同一套主题令牌和 HTML tooltip。tooltip 留在图表容器内（`appendToBody: false`），靠自定义 `position` 夹到容器内避免被裁切；只有渠道状态趋势图用 `confine`。鼠标悬停和手机点击都能完整展示。
- 缓存读取、缓存命中率使用 `--st-chart-cache-read` / `--st-chart-cache-hit-rate` 语义色，不按文字灰度推导。
- 图表颜色同时适配亮暗主题和三套强调色；切换配色时同一帧更新。

## 滚动与文本

- 用户端滚动条统一由 `src/theme/styles/scrollbar.css` 管理，组件内不要写 `::-webkit-scrollbar` 等私有样式。
- 视觉隐藏滚动条使用 `.st-scrollbar-none`；页面、侧栏、表格、弹层保持同一套 6px 圆角滑块。
- 内容区（页面侧栏、筛选栏、表格、图表数据表）的滚动容器不要写 `overscroll-behavior: contain`，否则滚到边界后页面无法继续滚动；只有弹窗、菜单、Popover 等浮层才用 `contain` 锁住背后页面。
- **弹层里有输入框时必须用聚焦守卫**：统一用 `src/theme/composables/usePopoverFocusGuard.ts`，触发器挂 `@pointerdown.capture` / `@keydown.capture`，内容区挂 `@open-auto-focus`；指针（鼠标/触摸）打开不抢焦点（手机不弹软键盘），键盘打开保留默认聚焦。禁止在组件里各写一份判断。
- **滚动条只允许出现在内容区**：表格/列表的表头（标题行）必须在滚动条之外——要么把表头放在滚动容器外并保证列宽对齐，要么外层定位容器 + 内层滚动容器（表头 sticky）并用遮罩盖住表头那一段的滚动条。禁止让「包含表头/标题」的整个容器直接出现滚动条。新增带滚动的表格时必须自检：滚到最右、最下时，滚动条不得与表头或标题重叠。
- 正文、表格、日志和输入框可选择复制；导航、按钮、表单标签、表头等界面文本默认 `user-select: none`，需要复制时加 `.st-selectable`。

## 定价展示

- 用户端价格统一经 `src/theme/utils/pricingDisplay.ts` 派生：基准价来自计费同源 `pricing`，当前价 = 基准价 × 生效倍率（区间、分时、独立媒体倍率按同一套规则展开）。
- 边界状态：无法确认生效倍率或视频分组价时只显示参考价，不给当前价或倍率；缺失官方参考价时不渲染占位，多档官方价按档展示阶梯与分档缓存价。
- 官方参考价只对 Token 计费模型展示（非 Token 的按次/图片/视频模型即使带 Token 口径官方数据也不展示）；顶层或区间字段缺失时只渲染存在的部分，不输出 `-` 占位，并标注「每百万 Token」或 `/1M` 单位。
- 聚合展示（如模型广场卡片）在多分组/多档位时显示「起」；所有报价都不可精确计算时标注参考价；卡片与分组弹窗同时标明分时价格、超出部分计价与推理强度倍率。
- 模型广场登录态卡片只展示当前价与档位切换，官方参考价仅在模型详情弹窗展示；可用渠道价格浮层的滚动由内层滚动容器承担，并按外层圆角裁切滚动条。
- 可用渠道页按分组展示价格：先选分组（默认选生效倍率最低的分组，不提供「全部分组」），组合分组再按平台筛选；该分组下每个模型一张价格卡，直接列出基准价、当前价与倍率，不需要悬停。渠道名与说明只在分组标题区出现一次。价格卡与 `ModelPricingChip` 浮层共用同一套计价派生与 `.ch__pricing-*` 类名；栅格最小列宽 340px，卡片按内容自适应高度。
- 长上下文未启用提示只由 Token 计费模型的官方阶梯触发，避免按次等模型的官方 Token 区间误触发。
- 多档位定价采用分段切换：上下文/质量档位与推理强度分别用带滑块过渡的分段控件切换，只展示当前选中档位的价格与官方参考价，避免把全部档位一次性堆叠；所选档位/推理强度会影响卡片、弹窗与价格浮层显示的当前价。切换项用弹性布局双向居中内容，文字与倍率以基线对齐，不写死补偿像素。
- 登录态模型广场卡片栅格最小列宽 20.5rem，价格区不设固定最小高度、随内容自适应，金额与档位切换保持清晰层级；卡片内档位控件收紧内边距与间距以避免窄桌面下换行，整体宽高紧凑均衡，窄屏下依次折为两列、单列。

## 文案

- 中文说人话、动词开头、句子短；英文表达同义，不逐字翻译。
- 用户端专用文案放 `src/composables/copy/*`；通用 key 放 `src/i18n/locales/{zh,en}`，两边保持同步。
- 术语统一：缓存写入 / 缓存读取 / 缓存命中率；基准价 / 当前价 / 参考价 / 官方参考价；首 Token；推理强度；计费模式。
- 说明文字按需展示：只解释当前模式相关的例外；通用口径放信息提示，不堆在卡片底部。
- 数字、金额和百分比使用 `.st-num`。

## 硬边界

1. 不修改 `src/api/**`、`src/types/**`、`src/upstream/**`。
2. 管理端页面结构与布局保持上游原样；内核文案术语统一须登记 [KERNEL-PATCHES.md](./KERNEL-PATCHES.md)。
3. 不改后端请求参数、权限判断和业务事件语义；只改模板、class、样式和展示派生。
4. 不新增依赖；不改后端契约语义；zh / en 文案键集保持同步。
   - 唯一例外：图表库 `echarts` / `vue-echarts`（用户明确要求引入组件库统一图表，替代 canvas 手工实现）；回滚方式见 `git log --oneline -- package.json`。

## 验收

布局、溢出、列数与可见性先用脚本断言；确实需要视觉判断的细节按 [agents/verify.md](../agents/verify.md) 用无头浏览器检查。不需要为交付专门补截图，不写单元测试。
