import { defineConfig, type Connect, type Plugin } from 'vite'
import vue from '@vitejs/plugin-vue'
import { resolve } from 'path'
import { AsyncLocalStorage } from 'node:async_hooks'
import type { OutputChunk } from 'rollup'
import { LOCALE_STORAGE_KEY } from './src/i18n/localeKey'
import { localePacksForPath } from './src/i18n/routePacks'
import { loadEnvFile } from './scripts/env'
import { cleanTmpArtifacts } from './scripts/dev/clean-tmp'

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (character) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  })[character] || character)
}

function isSafeImageUrl(value: string): boolean {
  const trimmed = value.trim()
  if ((trimmed.startsWith('/') && !trimmed.startsWith('//')) || /^data:image\//i.test(trimmed)) {
    return true
  }
  try {
    const parsed = new URL(trimmed)
    return parsed.protocol === 'http:' || parsed.protocol === 'https:'
  } catch {
    return false
  }
}

function injectBranding(html: string, config: { site_name?: string; site_logo?: string }): string {
  let brandedHtml = html
  const siteName = config.site_name?.trim()
  if (siteName) {
    brandedHtml = brandedHtml.replace(
      /<title>[^<]*<\/title>/i,
      `<title>${escapeHtml(siteName)} - AI API Gateway</title>`,
    )
  }

  const siteLogo = config.site_logo?.trim()
  if (siteLogo && isSafeImageUrl(siteLogo)) {
    brandedHtml = brandedHtml.replace(
      /<link\s+rel=["']icon["'][^>]*>/i,
      `<link rel="icon" href="${escapeHtml(siteLogo)}" />`,
    )
  }
  return brandedHtml
}


/**
 * 开发态登录态注入（仅 .env 驱动，默认关闭）。
 *
 * 只在把 /api 反代到某个基于 sub2api 的中转站后端时才需要：对方开了 Cloudflare Turnstile，
 * sitekey 绑定线上域名，localhost 渲染不出验证码、登录会被拒。此时在 .env 写
 * VITE_DEV_SESSION_TOKEN=<token>，dev server 会把它预置进 localStorage，直接进控制台。
 *
 * 不写这个变量就完全不注入，正常走登录流程（要验证就自己在本地后端造数据）。
 *
 * 安全约束（注入的是真实凭据，务必保持）：
 * - 只在 `vite dev`（apply: 'serve'）生效，构建产物里没有这段脚本；
 * - 只注入来自本机的请求：server.host 是 0.0.0.0，别把 token 发给局域网其它机器；
 * - 这些键不得写入浏览器端的 import.meta.env；
 * - 日志里不输出 token。
 */

/** 缺省用户：auth store 要求 auth_token 与 auth_user 同时存在才恢复登录态，真实信息随后由 /auth/me 覆盖 */
const DEV_SESSION_STUB_USER = { id: 0, username: 'dev-session', email: 'dev@example.invalid', role: 'user' }

/**
 * 请求级标记：transformIndexHtml 拿不到当前 HTTP 请求，而 dev server 多请求并发，
 * 用 server 上的布尔标记会互相覆盖，可能把 token 发给远端请求。用 AsyncLocalStorage
 * 沿调用链精确传递。
 */
const devSessionScope = new AsyncLocalStorage<{ local: boolean }>()

/** 是否来自本机（兜底，不是安全边界；真正的开关是 .env 里有没有写 token） */
function isLocalRequest(req: Connect.IncomingMessage): boolean {
  const remote = req.socket?.remoteAddress || ''
  if (!(remote === '::1' || remote === '::ffff:127.0.0.1' || remote.startsWith('127.'))) return false
  const host = (req.headers.host || '').toLowerCase()
  const hostname = host.startsWith('[') ? host.slice(0, host.indexOf(']') + 1) : host.replace(/:\d+$/, '')
  return hostname === 'localhost' || hostname === '[::1]' || hostname.startsWith('127.')
}

function injectDevSession(env: Record<string, string | undefined>): Plugin {
  const token = (env.VITE_DEV_SESSION_TOKEN || '').trim()
  const user: unknown = DEV_SESSION_STUB_USER
  /** token 有效期（小时），与 scripts/dev/shot.mjs 一致 */
  const ttlHours = 400

  return {
    name: 'inject-dev-session',
    apply: 'serve',
    configureServer(server) {
      if (!token) return
      server.middlewares.use((req, _res, next) => devSessionScope.run({ local: isLocalRequest(req) }, next))
    },
    transformIndexHtml: {
      order: 'pre',
      handler(html) {
        if (!token || !devSessionScope.getStore()?.local) return html
        const expiresAt = Date.now() + ttlHours * 3600 * 1000
        const script = [
          '<script>',
          '(function(){try{',
          'localStorage.setItem("auth_token",' + JSON.stringify(token) + ');',
          'localStorage.setItem("auth_user",' + JSON.stringify(JSON.stringify(user ?? {})) + ');',
          'localStorage.setItem("token_expires_at",String(' + expiresAt + '));',
          '}catch(e){}})();',
          '</script>',
        ].join('')
        return html.replace('</head>', script + '\n</head>')
      }
    }
  }
}

/**
 * 开发启动时后台清理仓库根目录的 .tmp-* 过程产物（具体规则见 scripts/dev/clean-tmp.ts）。
 *
 * 以前残留的 .tmp-perf 等目录会被 chokidar 全量监听拖垮 dev server；watch.ignored 已统一兜底，
 * 这里再把占盘的过程产物清掉。清理异步执行，不阻塞启动，被占用的条目跳过。
 */
function cleanTmpOnDevStart(): Plugin {
  return {
    name: 'clean-tmp-on-dev-start',
    apply: 'serve',
    configureServer(server) {
      void cleanTmpArtifacts(__dirname)
        .then((result) => {
          if (result.removed.length > 0) {
            server.config.logger.info(`[clean-tmp] 已清理 ${result.removed.length} 项 .tmp-* 临时产物`)
          }
          if (result.failed.length > 0) {
            server.config.logger.warn(`[clean-tmp] ${result.failed.length} 项 .tmp-* 临时产物被占用，已跳过`)
          }
        })
        .catch(() => {
          // 清理失败不影响 dev server 启动
        })
    },
  }
}

/**
 * Vite 插件：开发模式下注入公开配置到 index.html
 * 与生产模式的后端注入行为保持一致，消除闪烁
 */
function injectPublicSettings(backendUrl: string): Plugin {
  return {
    name: 'inject-public-settings',
    apply: 'serve',
    transformIndexHtml: {
      order: 'pre',
      async handler(html) {
        try {
          const response = await fetch(`${backendUrl}/api/v1/settings/public`, {
            signal: AbortSignal.timeout(2000)
          })
          if (response.ok) {
            const data = await response.json()
            if (data.code === 0 && data.data) {
              const script = `<script>window.__APP_CONFIG__=${JSON.stringify(data.data)};</script>`
              return injectBranding(html, data.data).replace('</head>', `${script}\n</head>`)
            }
          }
        } catch (e) {
          console.warn('[vite] 无法获取公开配置，将回退到 API 调用:', (e as Error).message)
        }
        return html
      }
    }
  }
}

/**
 * 首屏预载（仅构建期）。
 *
 * 三类资源在 HTML 阶段就发起下载，与入口并行，少几个串行往返：
 *   1. 当前语言的基础包（只预载一种，两份都下会白传 40+ kB）；
 *   2. 演示构建的 mock chunk；
 *   3. /dashboard、/keys、/usage 三个控制台入口的页面 chunk + 静态依赖闭包
 *      （含 ECharts 与路由 CSS），否则要等页面 chunk 解析后才开始下载。
 * 只提前下载，不改渲染；语言判断与 src/i18n 的 getDefaultLocale() 共用 localeKey。
 */
function preloadInitialChunks(): Plugin {
  // 预载 href 必须是「base + 文件名」的绝对路径：相对路径在深层路由
  // （/legal/privacy）会被解析到 /legal/assets/...，变成一次 404 预载。
  let base = '/'
  return {
    name: 'preload-initial-locale',
    apply: 'build',
    configResolved(config) {
      base = config.base.endsWith('/') ? config.base : config.base + '/'
    },
    transformIndexHtml: {
      order: 'post',
      handler(html, ctx) {
        const bundle = ctx.bundle
        if (!bundle) return html

        const chunkWithModule = (suffix: string): OutputChunk | undefined =>
          Object.values(bundle).find((item): item is OutputChunk => {
            if (item.type !== 'chunk' || item.isEntry) return false
            if ((item.facadeModuleId || '').replace(/\\/g, '/').endsWith(suffix)) return true
            return Object.keys(item.modules || {}).some((id) => id.replace(/\\/g, '/').endsWith(suffix))
          })

        const chunkFor = (locale: string) => chunkWithModule('/i18n/locales/' + locale + '/core.ts')

        const zh = chunkFor('zh')
        const en = chunkFor('en')
        if (!zh || !en) return html

        // 演示构建多一个 mock chunk，早于入口预载，避免它串在首次导航前。
        // 生产构建里这个 chunk 不存在，chunkFor 返回 undefined，不会注入。
        const demo = Object.values(bundle).find(
          (item): item is OutputChunk =>
            item.type === 'chunk' &&
            !item.isEntry &&
            (item.facadeModuleId || '').replace(/\\/g, '/').endsWith('/upstream-ext/demo/bootstrap.ts'),
        )


        // 主题路由页 chunk + 控制台外壳：正常要等入口执行后由路由懒加载才开始下载，
        // 这里按当前路径提前 modulepreload/preload，与入口并行，渲染结果不变。
        // 未匹配的路径不预载，避免为不确定的访问白下 chunk。
        const entryViews: Array<[string, string]> = [
          ['/home', '/theme/views/HomeView.vue'],
          ['/login', '/theme/views/auth/LoginView.vue'],
          ['/register', '/theme/views/auth/RegisterView.vue'],
          ['/forgot-password', '/theme/views/auth/ForgotPasswordView.vue'],
          ['/reset-password', '/theme/views/auth/ResetPasswordView.vue'],
          ['/email-verify', '/theme/views/auth/EmailVerifyView.vue'],
          ['/key-usage', '/theme/views/KeyUsageView.vue'],
          ['/model-plaza', '/theme/views/ModelPlazaView.vue'],
          ['/auth/callback', '/theme/views/auth/OAuthCallbackView.vue'],
          ['/auth/linuxdo/callback', '/theme/views/auth/LinuxDoCallbackView.vue'],
          ['/auth/wechat/callback', '/theme/views/auth/WechatCallbackView.vue'],
          ['/auth/wechat/payment/callback', '/theme/views/auth/WechatPaymentCallbackView.vue'],
          ['/auth/dingtalk/callback', '/theme/views/auth/DingTalkCallbackView.vue'],
          ['/auth/dingtalk/email-completion', '/theme/views/auth/DingTalkEmailCompletionView.vue'],
          ['/auth/oidc/callback', '/theme/views/auth/OidcCallbackView.vue'],
          ['/dashboard', '/theme/views/user/DashboardView.vue'],
          ['/keys', '/theme/views/user/KeysView.vue'],
          ['/batch-image', '/theme/views/user/BatchImageGuideView.vue'],
          ['/usage', '/theme/views/user/UsageView.vue'],
          ['/redeem', '/theme/views/user/RedeemView.vue'],
          ['/affiliate', '/theme/views/user/AffiliateView.vue'],
          ['/available-channels', '/theme/views/user/AvailableChannelsView.vue'],
          ['/settings/mcp', '/theme/views/user/MCPView.vue'],
          ['/oauth/mcp/authorize', '/theme/views/auth/MCPOAuthAuthorizeView.vue'],
          ['/profile', '/theme/views/user/ProfileView.vue'],
          ['/topup', '/upstream-ext/payment/PaymentView.vue'],
          ['/topup/balance', '/upstream-ext/payment/PaymentView.vue'],
          ['/subscriptions', '/upstream-ext/payment/PaymentView.vue'],
          ['/purchase', '/upstream-ext/payment/PaymentView.vue'],
          ['/orders', '/theme/views/user/UserOrdersView.vue'],
          ['/monitor', '/theme/views/user/ChannelStatusView.vue'],
          ['/payment/qrcode', '/upstream-ext/payment/PaymentQRCodeView.vue'],
          ['/payment/result', '/upstream-ext/payment/PaymentResultView.vue'],
          ['/payment/stripe', '/upstream-ext/payment/StripePaymentView.vue'],
          ['/payment/airwallex', '/upstream-ext/payment/AirwallexPaymentView.vue'],
          ['/payment/stripe-popup', '/upstream-ext/payment/StripePopupView.vue'],
        ]
        // 动态参数路由按前缀匹配
        const prefixViews: Array<[string, string]> = [
          ['/legal/', '/theme/views/public/LegalDocumentView.vue'],
          ['/custom/', '/theme/views/user/CustomPageView.vue'],
        ]
        // 渲染 ConsoleShell（登录态控制台外壳）的路径；公共路由不预载外壳 chunk。
        const consolePaths = new Set([
          '/dashboard', '/keys', '/batch-image', '/usage', '/redeem', '/affiliate',
          '/available-channels', '/settings/mcp', '/oauth/mcp/authorize', '/profile',
          '/topup', '/topup/balance', '/subscriptions', '/purchase', '/orders', '/monitor',
          '/payment/qrcode', '/model-plaza',
        ])
        const consolePrefixes = ['/custom/']
        // 页面 chunk 的静态依赖闭包：外壳组件、图表运行时等。只预载页面 chunk
        // 的话，这些依赖要等它解析完才开始下载，慢网下多出一两个往返。
        type ChunkWithCss = OutputChunk & { viteMetadata?: { importedCss?: Set<string> } }
        const chunkClosure = (fileName: string): { js: string[]; css: string[] } => {
          const js = new Set<string>()
          const css = new Set<string>()
          const visit = (file: string) => {
            if (js.has(file)) return
            const item = bundle[file]
            if (!item || item.type !== 'chunk') return
            js.add(file)
            for (const dep of (item as ChunkWithCss).viteMetadata?.importedCss ?? []) css.add(dep)
            for (const dep of item.imports) visit(dep)
          }
          visit(fileName)
          return { js: [...js], css: [...css] }
        }
        const chunkBySuffix = chunkWithModule
        const shellChunk = chunkBySuffix('/theme/components/shell/ConsoleShell.vue')
        const shellClosure = shellChunk ? chunkClosure(shellChunk.fileName) : null
        const mergeClosure = (...closures: Array<{ js: string[]; css: string[] } | null>) => {
          const js = new Set<string>()
          const css = new Set<string>()
          for (const c of closures) {
            if (!c) continue
            for (const f of c.js) js.add(f)
            for (const f of c.css) css.add(f)
          }
          return { js: [...js], css: [...css] }
        }
        const entryChunks: Record<string, { js: string[]; css: string[]; shell?: { js: string[]; css: string[] } }> = {}
        const addEntry = (routePath: string, viewSuffix: string) => {
          const chunk = chunkBySuffix(viewSuffix)
          if (!chunk) return
          const needsShell = consolePaths.has(routePath) || consolePrefixes.some((prefix) => routePath.startsWith(prefix))
          entryChunks[routePath] = {
            ...mergeClosure(chunkClosure(chunk.fileName)),
            ...(needsShell && shellClosure ? { shell: shellClosure } : {}),
          }
        }
        for (const [routePath, viewSuffix] of entryViews) addEntry(routePath, viewSuffix)
        for (const [routePath, viewSuffix] of prefixViews) addEntry(routePath, viewSuffix)
        // 先把路由专属语言包算出来（下面和路由闭包合并进同一段预载脚本，数据去重后体积更小）。
        const packChunks: Record<string, { zh: string[]; en: string[] }> = {}
        const addPackRoute = (routePath: string) => {
          const packs = localePacksForPath(routePath)
          if (!packs.length) return
          const zhFiles = new Set<string>()
          const enFiles = new Set<string>()
          for (const pack of packs) {
            const zhChunk = chunkWithModule('/i18n/locales/zh/packs/' + pack + '.ts')
            if (zhChunk) for (const file of chunkClosure(zhChunk.fileName).js) zhFiles.add(file)
            const enChunk = chunkWithModule('/i18n/locales/en/packs/' + pack + '.ts')
            if (enChunk) for (const file of chunkClosure(enChunk.fileName).js) enFiles.add(file)
          }
          if (zhFiles.size || enFiles.size) {
            packChunks[routePath] = { zh: [...zhFiles], en: [...enFiles] }
          }
        }
        for (const [routePath] of entryViews) addPackRoute(routePath)
        for (const [routePath] of prefixViews) addPackRoute(routePath)

        // 所有文件列表（JS/CSS 闭包）做去重：每个唯一列表只出现一次，路由表只引用下标。
        // 生产 index.html 里这段内联脚本随每个页面下载，重复的 shell 闭包与重复路由列表会被抹平。
        const jsLists: string[][] = []
        const cssLists: string[][] = []
        const listIndex = new Map<string, number>()
        const stripAssets = (file: string) => (file.startsWith('assets/') ? file.slice(7) : file)
        const internList = (table: string[][], keyPrefix: string, files: string[]): number => {
          const normalized = files.map(stripAssets)
          const key = keyPrefix + normalized.join('|')
          const existing = listIndex.get(key)
          if (existing !== undefined) return existing
          const index = table.length
          table.push(normalized)
          listIndex.set(key, index)
          return index
        }
        const routesCompact: Record<string, number[]> = {}
        for (const [routePath, entry] of Object.entries(entryChunks)) {
          const jsIdx = internList(jsLists, 'j', entry.js)
          const cssIdx = internList(cssLists, 'c', entry.css)
          routesCompact[routePath] = entry.shell
            ? [jsIdx, cssIdx, internList(jsLists, 'j', entry.shell.js), internList(cssLists, 'c', entry.shell.css)]
            : [jsIdx, cssIdx]
        }
        const assetUrl = (fileName: string) => base + fileName
        const demoLink = demo
          ? '<link rel="modulepreload" crossorigin href="' + assetUrl(demo.fileName) + '">'
          : ''
        const coreLocaleFiles = {
          zh: chunkClosure(zh.fileName).js,
          en: chunkClosure(en.fileName).js,
        }
        const coreLists = {
          zh: internList(jsLists, 'j', coreLocaleFiles.zh),
          en: internList(jsLists, 'j', coreLocaleFiles.en),
        }
        const packsCompact: Record<string, number[]> = {}
        for (const [routePath, packs] of Object.entries(packChunks)) {
          packsCompact[routePath] = [
            internList(jsLists, 'j', packs.zh),
            internList(jsLists, 'j', packs.en),
          ]
        }
        const script = '<script>(function(){try{' +
          'var saved=localStorage.getItem(' + JSON.stringify(LOCALE_STORAGE_KEY) + ');' +
          "var zh=(saved==='zh'||saved==='en')?saved==='zh':/^zh/i.test(navigator.language||'');" +
          'var J=' + JSON.stringify(jsLists) + ',C=' + JSON.stringify(cssLists) + ';' +
          'var core=' + JSON.stringify(coreLists) + ',packs=' + JSON.stringify(packsCompact) + ',routes=' + JSON.stringify(routesCompact) + ';' +
          'var p=location.pathname.replace(/\\/+$/,"");' +
          'var seen={};var head=document.head;' +
          'var preloadList=function(idx){var a=J[idx];for(var i=0;i<a.length;i++){var f=a[i];if(seen[f])continue;seen[f]=1;var s=document.createElement("link");s.rel="modulepreload";s.crossOrigin="";s.href="' + base + 'assets/"+f;head.appendChild(s)}};' +
          'var preloadCss=function(idx){var a=C[idx];for(var i=0;i<a.length;i++){var f=a[i];if(seen[f])continue;seen[f]=1;var c=document.createElement("link");c.rel="preload";c.as="style";c.crossOrigin="";c.href="' + base + 'assets/"+f;head.appendChild(c)}};' +
          'preloadList(zh?core.zh:core.en);' +
          'var pk=packs[p]||null;if(!pk){for(var k in packs){if(k.slice(-1)==="/"&&p.indexOf(k)===0){pk=packs[k];break}}}' +
          'if(pk)preloadList(zh?pk[0]:pk[1]);' +
          'var list=routes[p]||null;if(!list){for(var k2 in routes){if(k2.slice(-1)==="/"&&p.indexOf(k2)===0){list=routes[k2];break}}}' +
          'if(list){preloadList(list[0]);preloadCss(list[1]);var authed=false;try{authed=!!(localStorage.getItem("auth_token")&&localStorage.getItem("auth_user"))}catch(e){}' +
          'if(authed&&list[2]!=null){preloadList(list[2]);preloadCss(list[3])}}' +
          '}catch(e){}})();</script>';
        return html.replace('</head>', demoLink + script + '\n</head>')
      },
    },
  }
}

export default defineConfig(() => {
  const env = { ...loadEnvFile(__dirname), ...process.env }
  const publicEnv = Object.entries(env).filter(([key, value]) =>
    value !== undefined && key.startsWith('VITE_') && !key.startsWith('VITE_DEV_SESSION_'),
  )
  // 兜底与 scripts/devstack/paths.ts 的 PORTS.backend 保持一致。
  // `bun dev` 是纯 vite 命令，不加载 paths.ts，走这里的兜底；指向别处时在 .env 设 VITE_DEV_PROXY_TARGET。
  const backendUrl = env.VITE_DEV_PROXY_TARGET || 'http://127.0.0.1:8891'
  const devPort = 3000

  return {
    // 由项目加载根目录 .env，关闭 Vite 的多文件加载与自动变量暴露。
    envDir: false as const,
    envPrefix: [],
    define: {
      ...Object.fromEntries(publicEnv.map(([key, value]) => [`import.meta.env.${key}`, JSON.stringify(value)])),
      // 全项目均为组合式 API + <script setup>：关闭 Options API 兼容与生产 devtools，缩小 vendor-vue。
      __VUE_OPTIONS_API__: false,
      __VUE_PROD_DEVTOOLS__: false,
      __VUE_PROD_HYDRATION_MISMATCH_DETAILS__: false,
    },
    plugins: [
      vue(),
      injectPublicSettings(backendUrl),
      injectDevSession(env),
      cleanTmpOnDevStart(),
      preloadInitialChunks(),
    ],
  resolve: {
    alias: {
      '@': resolve(__dirname, 'src'),
      // 用轻量兼容子集替代完整 vue-i18n 运行时（每个页面省约 20 kB gzip）。
      'vue-i18n': resolve(__dirname, 'src/i18n/vueI18nShim.ts')
    }
  },
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    // 上游管理端 AccountsView 是冻结文件，无法在页面内做异步拆分；
    // 它是当前唯一的超大 chunk（约 864 kB / gzip 180 kB），阈值定在 900 kB：
    // 以后再冒出来超过 900 kB 的包，说明新增了需要拆分的东西。
    chunkSizeWarningLimit: 900,
    rollupOptions: {
      output: {
        // Keep Rollup's shared helpers out of feature chunks that also import Vue.
        onlyExplicitManualChunks: true,

        /**
         * 手动分包配置
         * 分离第三方库并按功能合并应用代码，避免循环依赖
         */
        manualChunks(id: string) {
          const cleanId = id.replace(/\\/g, '/')
          // 主题公共外壳与基础工具：每个用户端页面都会加载这几个模块，
          // 合成一个共享块减少关键路径上的独立请求数（不改变总字节）。
          // 控制台外壳布局（登录/首页等匿名页面不需要）。
          if (
            /\/src\/(?:theme\/components\/shell\/(?:UserShell|UserTopNav|UserTabBar)\.vue|composables\/(?:useUserShell|useNavLinks)\.ts)(?:\?.*)?$/.test(cleanId)
          ) {
            return 'app-shell-core'
          }
          // 所有主题页共用的图标/文案/品牌基础件（匿名页面也会用到，独立于控制台外壳）。
          if (
            /\/src\/(?:theme\/components\/(?:shell\/BrandMark\.vue|icons\/Icon\.vue)|composables\/useSimpleCopy\.ts)(?:\?.*)?$/.test(cleanId)
          ) {
            return 'theme-ui-core'
          }
          if (id.includes('node_modules')) {
            // Vue 核心库（精确到包名，避免 @floating-ui/vue 等含 /vue/ 路径的包被误并入，
            // 否则会与 @floating-ui/core|dom 形成跨 chunk 初始化环）
            if (
              /node_modules[\\/](?:vue|vue-router|vue-demi|pinia|@vue)[\\/]/.test(id)
            ) {
              return 'vendor-vue'
            }

            // xlsx 只在导出报表时按需加载，单独成块，避免把 vendor-ui 撑大
            if (id.includes('/xlsx/')) {
              return 'vendor-xlsx'
            }

            // UI 工具库（较大，单独分离）
            if (id.includes('/@vueuse/')) {
              return 'vendor-ui'
            }

            // 图表库（上游管理端用 chart.js）
            if (id.includes('/chart.js/') || id.includes('/vue-chartjs/')) {
              return 'vendor-chart'
            }

            // 用户端图表运行时（echarts）不手动合并：由 Rollup 按图类拆分共享核心与
            // 折线/饼图子集，只加载当前图表真正用到的部分（如趋势图不下载饼图代码）。

            // 国际化
            if (id.includes('/vue-i18n/') || id.includes('/@intlify/')) {
              return 'vendor-i18n'
            }

            // Stripe 仅在支付流程中按需加载，避免进入首页公共依赖。
            if (id.includes('/@stripe/stripe-js/')) {
              return 'vendor-stripe'
            }

            // DOMPurify 只在管理员配置了自定义首页 HTML 时才用（HomeView 里动态 import），
            // 独立成块后普通访客的首屏完全不下载它。
            if (id.includes('/dompurify/')) {
              return 'vendor-dompurify'
            }
            // 其余依赖由 Rollup 按入口拆分，避免把公共运行时与依赖 Vue 的组件捆在同一块。
          }

          // 应用代码：按入口点自动分包，不手动干预
          // 这样可以避免循环依赖，同时保持合理的 chunk 数量
        }
      }
    }
  },
    server: {
      host: '0.0.0.0',
      port: devPort,
      /**
       * 启动时就预编译首屏要用的模块，避免「打开页面后干等好几秒」。
       *
       * 背景：vite dev 是按需编译的。首次访问 / 时浏览器要发 180+ 个模块请求，
       * 每个都得等 vite 现场转换；实测首屏要 4~5s 才挂载，而同一进程里第二次访问只要 0.3s。
       * 预热后这些转换在 vite 启动阶段就做完了，页面直接命中缓存。
       *
       * 只列首屏真正用到的（入口、路由、样式、store、首屏视图），不要贪多——
       * 预热是串行做的，列太多会拖慢 vite 启动本身。
       */
      warmup: {
        clientFiles: [
          './index.html',
          './src/main.ts',
          './src/App.vue',
          './src/router/index.ts',
          './src/style.css',
          './src/stores/*.ts',
          './src/i18n/index.ts',
          './src/theme/styles/*.css',
          './src/theme/views/HomeView.vue',
          /**
           * 用户端控制台各页：侧栏切换的目标页。
           *
           * dev server 是按需编译的，首次进入某个路由要现场转译整棵依赖树
           * （使用记录页会连带 ECharts），点击后要等一两秒才切过去。
           * 这里在启动时就预热，侧栏切换变成即点即到。
           * 只列用户会来回切的页面，不预热管理端那批更大的视图。
           */
          './src/theme/views/user/*.vue',
          './src/theme/components/charts/*.vue',
        ],
      },
      watch: {
        /**
         * 只排除「监听了会让 dev server 崩掉」的目录，其余全部走 Vite 默认行为。
         *
         * 不要在这里加 usePolling：它是 WSL2 的兜底方案，代价是持续高 CPU；
         * 也不要加 atomic / awaitWriteFinish，chokidar 默认已经处理编辑器原子替换，
         * 叠加这些选项反而会把连续保存的事件攒批，让热更新慢一拍。
         */
        ignored: [
          '**/.*.tmpdir/**',
          '**/*.tmp',
          '**/.git/**',
          // 本地临时目录 .tmp-*（见 .gitignore）：截图、性能采样、子代理产物、无头浏览器
          // profile 等动辄数万文件，浏览器独占文件还会 EBUSY；不排除会让 watcher 建立海量
          // 监听，拖垮事件循环与内存，进而卡死 dev server。分隔符兼容 POSIX 与 Windows。
          /[/\\]\.tmp-/,
          // 开发栈目录：首次启动并行下载/解压的压缩包与 PG 数据文件被 tar/initdb 独占，
          // chokidar 监听会 EBUSY 崩掉 dev server；这里面的文件也与前端编译无关
          /\.devstack/,
        ],
      },
      proxy: {
        // ws: true 是必需的：管理端「实时 QPS」走 /api/v1/admin/ops/ws/qps 的 WebSocket，
        // 不开的话升级请求会被 dev server 当成普通 HTTP 处理，浏览器侧直接连不上。
        '/api': {
          target: backendUrl,
          changeOrigin: true,
          ws: true
        },
        '/v1': {
          target: backendUrl,
          changeOrigin: true
        },
        '/setup': {
          target: backendUrl,
          changeOrigin: true
        }
      }
    },
    // 预览本地构建产物时同样把 API 转发到后端，便于验证“独立项目 + 真实后端”的联调
    preview: {
      host: '0.0.0.0',
      port: 4173,
      proxy: {
        '/api': { target: backendUrl, changeOrigin: true, ws: true },
        '/v1': { target: backendUrl, changeOrigin: true },
        '/setup': { target: backendUrl, changeOrigin: true }
      }
    }
  }
})
