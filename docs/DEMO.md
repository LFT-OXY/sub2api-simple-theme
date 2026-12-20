# Live Demo（GitHub Pages 演示站）

把用户端主题发布成可点的在线演示：**不需要后端**，所有数据活在浏览器内存里，刷新即重置。

线上地址（首次部署后可用）：`https://geekmus.github.io/sub2api-web-simple-theme/`

---

## 1. 它是什么

| 项 | 说明 |
| --- | --- |
| 形态 | 纯静态 SPA，托管在 GitHub Pages 的**项目站点**（子路径 `/sub2api-web-simple-theme/`） |
| 数据 | 浏览器内存（`src/upstream-ext/demo/**`），不连任何真实后端 |
| 交互 | 可登录、可增删改 API 密钥、可兑换、可下单（都只改内存） |
| 更新节奏 | **与发版强绑定**：只在 `release.yml` 发布成功后部署，版本号取 release 结果 |
| 演示账号 | `demo@local.com` / `demo123`；登录页默认已填好，任意邮箱 + 6 位以上密码也能进 |

- 不挂底部常驻提示条；说明由「演示站说明」公告承担（写明演示账号与源码仓库）。公告每个浏览器只弹一次，已读状态存 `localStorage`（`sub2api-demo:read-announcements`），之后可在顶栏公告铃铛回看；时间取构建期 `buildTime`，不写死相对日期。
- 登录页预填：`bootstrap.ts` 写 `window.__DEMO_CREDENTIALS__` → `demoLogin.ts` → `LoginView.vue` 填表。演示环境会覆盖邮箱/密码两字段；生产构建不执行预填，密码也不落盘。
- 首页页脚仓库入口只在演示构建出现（`VITE_DEMO === '1'`）：`HomeView.vue` 的 `showRepoLink` 在构建期为常量，非演示构建异步组件不会被引用，产物里也没有对应组件/样式/图标。

---

## 2. 实现方式

`src/api/**` 是只读后端契约，演示层不碰它，而是在 `src/upstream-ext/demo/` 替换传输层：

- `bootstrap.ts`：安装时替换 `apiClient` 与 `axios.defaults` 的 adapter，并包装 `axios.create`；注入 `window.__APP_CONFIG__`（公开配置）与 `window.__DEMO_CREDENTIALS__`（登录预填）。
- `adapter.ts`：拼 URL、信封、错误与取消语义；axios 的拦截器、`{code,data}` 拆包、401 刷新照常运行。
- `fetch-shim.ts`：接管绕过 axios 的原生 `fetch`（`/v1/**` 与 `/api/v1/pages/**`）。
- `handlers.ts`：内存后端；`data.ts`：种子数据（用户、密钥、用量、订阅、公告、分组、渠道监控）。

> `axios.create()` 会快照当时的 adapter，所以必须同时替换已创建的 `apiClient`、`axios.defaults` 以及后续 `create` 出来的实例。

---

## 3. 覆盖范围

**已覆盖**（用户端）：

- 鉴权：登录、注册、`/auth/me`、刷新 token、登出
- 控制台：仪表盘（统计 / 趋势 / 模型分布 / 服务状态）、使用记录（列表 / 统计 / 图表 / 错误请求）、个人资料、兑换、邀请返利
- 模型与渠道：API 密钥（增删改查、批量；默认端点 + 5 个带描述的自定义端点，用于展示端点区「其他端点」浮层）、模型广场、可用渠道（分组 + 完整模型定价）、渠道状态（V1 主动探测与 V2 被动监控接口，默认 V1）
- 定价展示场景（可用渠道与模型广场共用同源 mock）：
  - 普通 token、用户专属倍率（Claude 专用 1.5x → 1.2x）
  - 长上下文阶梯（Claude 专用 ≤200K/>200K；Gemini 超出部分计价）与关闭阶梯（Claude 轻量包）
  - 分时倍率（claude-haiku-4-5 工作日 09:00–18:00 ×0.8）与高峰倍率（订阅套餐 A ×1.5）
  - 分组模型价覆盖（极速专线 gpt-4o）、生图独立倍率 0.5x + 分组图片档位价（默认分组）
  - 按次媒体倍率歧义（gpt-4o-audio-preview 选默认分组 → 参考价）
  - 视频独立倍率（Grok 视频独立倍率 1.5x）与分组视频绝对价降级（Grok 视频分组价 → 参考价）
  - 缺失同源定价降级（deepseek-v4-flash 只出现在可用渠道 → 渠道参考价）
  - 官方参考价：Token 模型按档展示阶梯与分档缓存价（claude-sonnet-4-5、gemini-2.5-pro）；缺省的 1h 缓存写入价按 5m 回填（与真实后端一致）；Token 模型缺失官方参考价时不显示（gpt-5-mini）
  - 非 Token 模型即使带 Token 口径官方参考价也不展示（gpt-image-1、gpt-4o-audio-preview）；按次模型的官方区间不触发长上下文未启用提示，关闭阶梯提示仅由 Token 模型官方阶梯触发（Claude 轻量包）
  - 多档位切换：上下文/质量档位（如 ≤200K/>200K、1K/2K/4K、standard/pro）与推理强度倍率（o3-mini）在模型卡片与价格浮层中分段切换，只展示当前档位
  - 模型广场聚合卡片按分组/档位显示「起」，全为参考价时标注参考价；卡片与弹窗标注分时价格、超出部分计价与推理强度倍率（o3-mini）
  - 登录态模型广场卡片只展示当前价与档位切换，官方参考价移至模型详情弹窗；卡片按内容自适应高度，卡片内不再展示官方参考价长文
- 计费：充值中心、我的订单、订阅、套餐
- 其它：公告（含弹窗）、MCP 页面、批量生图说明页、自定义页面兜底

**不覆盖**：管理端（`/admin/**`，上游冻结区）、真实支付 / OAuth / Passkey / MFA、需要真实后端的写操作。认不出的端点返回空壳（列表给分页壳、对象给 `{}`），避免页面白屏。

### 为什么还需要 fetch shim

四个页面不走 axios，直接 `fetch`：密钥用量查询（`/v1/usage`）、模型清单（`/v1/models`）、批量生图（`/v1/images/batches/**`）、自定义页 Markdown（`/api/v1/pages/<slug>`）。`fetch-shim` 只拦同源且以 `/v1/` 或 `/api/v1/` 开头的请求，其余放行。

> 两个易踩点：批量生图页要求密钥所属分组 `platform === 'gemini'` 且 `allow_batch_image_generation === true`；`BatchImageJob.created_at` 等字段是**秒级数字时间戳**。自定义页按**菜单项 id** 匹配 `/custom/:id`。

---

## 4. 本地运行与验收

```bash
bun run dev:demo                       # 热更新演示站（默认 3000）
bun run dev:demo --port 3010           # 换端口

# 模拟 Pages 子路径 + 404 回退
VITE_DEMO=1 bunx vite build --base /sub2api-web-simple-theme/ --outDir .tmp-demo-dist
cp .tmp-demo-dist/index.html .tmp-demo-dist/404.html
```

演示环境不需要 `bun run serve`。匿名页可巡检：

```bash
bun scripts/dev/verify.ts '/home,/login' --themes=light --sizes=1440x900
```

登录态页面按 [agents/verify.md](../agents/verify.md) 注入会话即可；演示站接受任意 `auth_token`。

---

## 5. 部署

工作流：`.github/workflows/release.yml` 的 `demo` job。

- 只在 release 发布成功后运行（`needs: [prepare, publish]`），不单独触发；这样能复用 release 的版本号，避免 tag 竞态。
- 构建：`VITE_DEMO=1` + `--base /<repo>/`（命令行传参，不改 `vite.config.ts` 与 `package.json`）；产物 `dist/` 并复制 `404.html`。
- 部署：`actions/upload-pages-artifact` → `actions/deploy-pages`；版本号在侧边栏、演示公告、`/version.json` 三处一致。
- 首次启用需仓库管理员在 Settings → Pages → Source 选「GitHub Actions」。

---

## 6. 已知限制

| 限制 | 说明 |
| --- | --- |
| 401 跳转绝对路径 | `api/client.ts` 跳 `/login` 在子路径会丢；演示站永不返回 401 |
| 深链接 HTTP 状态码是 404 | Pages 无 rewrite，靠 `404.html` 回退渲染；页面正常，真实部署用 Nginx `try_files` |
| 资源需带 base 前缀 | 运行时注入的地址用 `import.meta.env.BASE_URL` 拼接（如 `site_logo`） |
| 生产包不含 demo | `bootstrap-*.js` 只在演示构建出现 |
| 数据不持久 | 刷新即重置；只有公告已读状态写 `localStorage` |
| 管理端不可用 | 演示只覆盖用户端 |

---

## 7. 改动边界

| 路径 | 状态 |
| --- | --- |
| `src/upstream-ext/demo/**` | 新增，可改（ext 区） |
| `src/main.ts` | 条件动态导入演示 bootstrap（compose 区） |
| `src/vite-env.d.ts` | 补 `VITE_DEMO` 类型声明 |
| `.github/workflows/release.yml` | 含部署演示站的 `demo` job |
| `src/api/**`、`src/types/**`、`src/upstream/**`、`vite.config.ts`、`package.json` | **未改动** |
