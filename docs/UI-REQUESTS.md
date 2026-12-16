# UI 需求登记（界面 → 后端字段）

本仓库不修改 `src/api/**` 与 `src/types/**`。界面缺少后端字段时，在此登记并与后端对齐；在此之前优先用已有字段派生，不自行拼请求或猜类型。

## 模板

```md
## YYYY-MM-DD 一句话需求
- 页面/组件：
- 期望字段：列表新增 `foo_bar`（类型、可空、示例值）
- 用途：
- 现状替代方案：
- 状态：待确认 / 已支持 / 已接入
```

## 当前需求

## 2026-12-16 用户端定价 DTO 缺服务档位倍率与分组视频绝对价

### 1. 服务档位（fast / flex / ultrafast）倍率未透出

- 页面/组件：模型广场（`src/theme/components/modelPlaza/PlazaCatalog.vue`、`PlazaModelPricingTable.vue`）、可用渠道（`src/theme/components/user/channels/ModelPricingChip.vue`）
- 期望字段：用户端模型定价 DTO（`/model-plaza` 的 `pricing`、`/channels/available` 的模型定价）新增 `fast_multiplier?: number | null`、`flex_multiplier?: number | null`、`ultrafast_multiplier?: number | null`
- 用途：管理端渠道已可配置并保存三项服务档位倍率，用户端需要据此展示对应档位的价格/倍率；当前接口不返回这些字段
- 现状替代方案：不展示（只展示基础价，不猜算；管理端已保存的倍率在用户端不可见）
- 状态：待确认

### 2. 模型广场缺分组视频绝对价 / 视频模型价

- 页面/组件：模型广场（`src/theme/components/modelPlaza/PlazaCatalog.vue`、`PlazaModelPricingTable.vue`）
- 期望字段：`/model-plaza` 的分组新增 `video_price_480p` / `video_price_720p` / `video_price_1080p`（number | null）与 `video_model_prices`（Record<string, Record<string, number>>），或直接在模型 `pricing` 返回应用分组绝对价后的最终视频单价
- 用途：分组配置了视频独立倍率与视频绝对价时，`/groups/available` 已能看到分组视频价，但 `/model-plaza` 只返回渠道基价；前端无法计算最终价，只能把视频标为参考价
- 现状替代方案：视频分组价/独立倍率场景下降级为参考价，并提示以实际计费为准
- 状态：待确认

## 2026-12-08 上游 v0.2.28 新增管理端字段

同步上游 `v0.2.28`（ref `aa5d53fe`）后，管理端上游代码引用了以下后端已提供、本地类型尚未登记的新字段。
按约定先登记，再补 `src/types/**` 与 `src/api/admin/riskControl.ts` 的类型声明（不改请求逻辑）。

### 1. Codex Model Manifest 保留隐藏 auto 模式

- 页面/组件：`src/upstream/views/admin/GroupsView.vue`、`src/upstream/components/admin/group/CodexManifestAccountsField.vue`
- 期望字段：`CodexModelsManifestConfig.keep_hidden_auto_modes?: boolean`（可空，缺省 `false`）
- 用途：控制固定账号获取 Codex 模型清单时是否保留上游隐藏的 auto 模式项
- 现状替代方案：无
- 状态：已支持（后端已提供，类型补在 `src/types/index.ts`）

### 2. 组合路由预览候选平台

- 页面/组件：`src/upstream/views/admin/GroupsView.vue`（组合路由预览）
- 期望字段：组合路由预览决策新增 `candidate_platforms?: AccountPlatform[]`（可空）
- 用途：预览时列出可承接该路由的候选平台，供管理员判断分流结果
- 现状替代方案：无，缺失时仅能显示是否匹配
- 状态：已支持（类型补在 `src/types/index.ts`）

### 3. 内容审核排除账号

- 页面/组件：`src/upstream/views/admin/RiskControlView.vue`、`src/upstream/components/admin/RiskControlExcludedAccountsSelector.vue`
- 期望字段：
  - `ContentModerationConfig.excluded_accounts?: ContentModerationExcludedAccount[]`（可空）
  - `UpdateContentModerationConfig.excluded_account_ids?: number[]`（可空）
  - 新增导出类型 `ContentModerationExcludedAccount`
- 用途：把指定账号排除在内容审核之外（如内部测试账号）
- 现状替代方案：无
- 状态：已支持（类型补在 `src/api/admin/riskControl.ts`）

### 4. 监控图标 ollama_cloud

- 页面/组件：`src/upstream/components/user/monitor/ProviderIcon.vue`
- 期望字段：`Provider` 联合类型新增 `'ollama_cloud'`
- 用途：渠道监控图标表需要为新平台提供官方 logo
- 现状替代方案：无，缺类型会退化成默认图标
- 状态：已支持（类型补在 `src/types/index.ts`）

## 2026-12-05 `PublicSettings` 购买订阅开关

- 页面/组件：充值中心、订阅入口（`src/utils/siteBillingMode.ts`、`src/upstream-ext/payment/PaymentView.vue`）
- 期望字段：`purchase_subscription_enabled?: boolean`（可空；缺省视为开启）
- 用途：控制「购买订阅」入口与订阅购买 tab 的显隐
- 现状替代方案：无，只能读 `subscription_enabled` 粗粒度判断
- 状态：已支持（后端已提供，前端已接入；类型补在 `src/types/index.ts`，内核登记见 `docs/KERNEL-PATCHES.md`）
