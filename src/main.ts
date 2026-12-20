import { createApp } from 'vue'
import { createPinia } from 'pinia'
import App from './App.vue'
import router from './router'
import i18n, { initI18n } from './i18n'
import { useAppStore } from '@/stores/app'
import { updateFavicon } from '@/utils/branding'
import { initializeTheme, syncStoredThemePreference } from '@/utils/theme-transition'
import { isTourSandboxActive } from '@/theme/onboarding/guideState'
import { installTourSandbox, registerTourSandboxLoader } from '@/composables/tourSandboxBridge'
import { registerUseKeyModalLoader } from '@/composables/useKeyModalBridge'
// 全站样式（Tailwind 基础/组件/工具类 + 主题样式）统一跟随 theme-ui-core 分片加载：
// 每个主题页都会在挂载前同步加载它；管理端/安装向导由 style-admin.css 自带同一份基础样式。
// 入口不再生成阻塞 <link rel=stylesheet>，首屏少一个渲染阻塞资源。

function isIOSDevice(): boolean {
  if (typeof navigator === 'undefined') return false
  const ua = navigator.userAgent || ''
  // iPadOS 13+ 桌面模式下 UA 伪装成 macOS，需要靠触控点数识别。
  return /\b(iPhone|iPad|iPod)\b/i.test(ua) || (navigator.platform === 'MacIntel' && (navigator.maxTouchPoints ?? 0) > 1)
}

function initIOSViewportZoomFix() {
  // iOS Safari 在输入框字号小于 16px 时聚焦会自动放大页面，且失焦后不会恢复。
  // 限制 maximum-scale 可阻止该行为；iOS 10+ 用户仍可双指手动缩放，不影响可访问性。
  // 仅在 iOS 设备上注入，避免影响 Android Chrome 的手动缩放能力。
  if (!isIOSDevice()) return

  const viewport = document.querySelector('meta[name="viewport"]')
  if (!viewport) return

  const content = viewport.getAttribute('content') || ''
  if (/maximum-scale/i.test(content)) return
  viewport.setAttribute('content', `${content}, maximum-scale=1.0`)
}

function initVitePreloadErrorRecovery() {
  // 热升级/滚动发版后，已打开的旧标签页按需加载已被新版本替换的静态资源时，
  // 后端对缺失的 /assets/* 返回 404 + no-store，此处与 router.onError 共享
  // 10 秒防死循环保护，自动刷新一次拉取最新 index.html。
  window.addEventListener('vite:preloadError', (event) => {
    const reloadKey = 'chunk_reload_attempted'
    const lastReload = sessionStorage.getItem(reloadKey)
    const now = Date.now()
    if (!lastReload || now - parseInt(lastReload, 10) > 10000) {
      event.preventDefault()
      sessionStorage.setItem(reloadKey, now.toString())
      window.location.reload()
    }
  })
}

async function bootstrap() {
  // 演示站（GitHub Pages live demo）：把 axios 传输层换成浏览器内存实现。
  // 用 import.meta.env 条件 + 动态 import，生产构建里这段不会执行，mock 单独成 chunk 不下载。
  //
  // 先发起下载、稍后再 await：mock 必须早于任何 API 请求安装，但不必串在
  // 语言包前面。这里让它和 locale chunk 同时下载，冷启动少一个串行往返。
  const demoReady = import.meta.env.VITE_DEMO === '1'
    ? import('@/upstream-ext/demo/bootstrap').then(({ installDemo }) => installDemo())
    : Promise.resolve()

  // 语言包下载也不依赖 DOM：先发起，等 mock 装好、首次导航开始时它多半已经回来了。
  const localeReady = initI18n()

  // 演示环境的公开配置由 installDemo() 注入，必须早于 initFromInjectedConfig()。
  // 上面已经和语言包并行下载，这里只等它落地。
  await demoReady

  // 新手引导沙箱：运行时按需加载，为真实页面提供隔离的假数据；不进入引导不下载该 chunk。
  registerTourSandboxLoader(() => import('@/upstream-ext/demo/tourSandbox'))
  // 刷新恢复：上次会话正处于引导沙箱时，在首屏请求前重新安装，随后由引导宿主原地恢复。
  if (isTourSandboxActive()) {
    await installTourSandbox()
  }
  // 本站改动：密钥页「手动配置」复用上游「使用密钥」弹窗，主题区不能直接引用上游组件，由入口装配
  registerUseKeyModalLoader(() => import('@/upstream/components/keys/UseKeyModal.vue'))

  // 桌面端口径：首帧前加载品牌字体；移动端不加载网页字体（避免换字体回流 + 省流量）。
  // 字体模块只包含桌面端需要的数据，动态加载后直接进独立小块，不进入口包。
  if (typeof window !== 'undefined' && window.matchMedia?.('(min-width: 768px)').matches) {
    const { loadWebFontsNow } = await import('@/theme/fonts')
    await loadWebFontsNow()
  }

  // Apply theme class globally before app mount to keep all routes consistent.
  initializeTheme()
  initIOSViewportZoomFix()
  initVitePreloadErrorRecovery()

  const app = createApp(App)
  // 组件树内的未捕获异常：记录日志，不打断已渲染的页面。
  app.config.errorHandler = (error, _instance, info) => {
    console.error('[vue] 组件未捕获异常（' + info + '）', error)
  }
  const pinia = createPinia()
  app.use(pinia)

  // Initialize settings from injected config BEFORE mounting (prevents flash)
  // This must happen after pinia is installed but before router and i18n
  const appStore = useAppStore()
  appStore.initFromInjectedConfig()
  // 公开配置与语言包 / 路由 chunk 并行拉取；挂载前就绪，品牌、注册开关等不再等
  // 首个接口串行返回，也不会在挂载后重复发请求。
  const publicSettingsReady = appStore.fetchPublicSettings()

  // 注入了公开配置就立刻用真实站点名写标题；没注入则保留 index.html 里的中性标题，
  // 等运行时拉取成功后再由 App.vue 的 watcher 接上（避免先闪一个兜底品牌名）
  if (appStore.siteName) {
    document.title = `${appStore.siteName} - AI API Gateway`
  }
  updateFavicon(appStore.siteLogo)

  router.afterEach((to, from, failure) => {
    if (!failure && from.meta.requiresAdmin && !to.meta.requiresAdmin) syncStoredThemePreference()
  })
  // 路由 chunk 与语言包并行：app.use(router) 立刻发起首次导航（下载页面 chunk），
  // 与上面已经开始的 locale 下载同时进行，挂载前两者都必须就绪。
  app.use(router)
  app.use(i18n)

  // 等待路由器完成初始导航后再挂载，避免竞态条件导致的空白渲染
  await Promise.all([localeReady, router.isReady(), publicSettingsReady])
  app.mount('#app')

  // 首屏后任务：版权归属 banner、图表反馈同步、邻接路由空闲预载与桌面端字体补载
  // 都延后到绘制完成后按需加载，不占入口包与首屏关键路径。
  window.requestAnimationFrame(() => window.setTimeout(() => {
    void import('@/utils/attribution').then(({ installAttribution }) => installAttribution()).catch(() => {})
    if (window.matchMedia?.('(min-width: 768px)').matches) {
      void import('@/theme/fonts').then(({ scheduleWebFonts }) => scheduleWebFonts()).catch(() => {})
    }
    void import('@/theme/composables/useChartFeedbackSync').then(({ installChartFeedbackSync }) => installChartFeedbackSync())
    void import('@/composables/useRoutePrefetch').then(({ useRoutePrefetch }) => {
      const routePrefetch = useRoutePrefetch(router)
      router.afterEach((to) => routePrefetch.triggerPrefetch(to))
      routePrefetch.triggerPrefetch(router.currentRoute.value)
    }).catch(() => {})
  }, 250))
}

/** 启动失败时的最小兜底页：避免 #app 空白导致白屏且用户拿不到任何信息。 */
function renderBootError(error: unknown): void {
  const root = document.getElementById('app')
  const message = error instanceof Error ? error.stack || error.message : String(error)
  console.error('[bootstrap] 应用初始化失败', error)
  if (!root) return
  const zh = (navigator.language || '').toLowerCase().startsWith('zh')
  const box = document.createElement('div')
  box.setAttribute('role', 'alert')
  box.style.cssText =
    'max-width:640px;margin:12vh auto;padding:24px;border:1px solid #e5e7eb;border-radius:12px;font:14px/1.7 system-ui,sans-serif;color:#111827;background:#fff'
  const title = document.createElement('h1')
  title.textContent = zh ? '页面加载失败' : 'Page failed to load'
  title.style.cssText = 'margin:0 0 8px;font-size:18px'
  const hint = document.createElement('p')
  hint.textContent = zh
    ? '请刷新页面重试；若持续失败，请把下面的错误信息反馈给管理员。'
    : 'Please refresh the page. If it keeps failing, report the error below to the administrator.'
  const detail = document.createElement('pre')
  detail.textContent = message
  detail.style.cssText =
    'margin:12px 0 0;padding:12px;overflow:auto;border-radius:8px;background:#f3f4f6;font-size:12px;white-space:pre-wrap;word-break:break-all'
  box.append(title, hint, detail)
  root.replaceChildren(box)
}

// 未处理的 Promise 拒绝只记录，不阻止浏览器默认行为，便于排查启动阶段问题。
window.addEventListener('unhandledrejection', (event) => {
  console.error('[bootstrap] 未处理的 Promise 拒绝', event.reason)
})

bootstrap().catch((error) => renderBootError(error))
