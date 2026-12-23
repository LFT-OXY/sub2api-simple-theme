<template>
  <div class="st-root st-root--user-palette st-grain cc" :class="{ 'cc--rail-collapsed': railCollapsed }">
    <div v-if="isDesktop" class="cc__rail-column">
      <ConsoleRail
        v-model:collapsed="railCollapsed"
        :groups="railGroups"
        :brand-name="brandName"
        :rail-version="railVersion"
        :pending-to="pendingTo"
        :nav-capture="onNavCapture"
        :preload-route="preloadRouteFromEvent"
      />
    </div>

    <div class="cc__body">
      <header ref="topRef" class="cc__top" :class="{ 'cc__top--scrolled': hasScrolled }">
        <div ref="topContentRef" class="cc__top-content">
          <div class="cc__top-inner">
            <div class="cc__page-head">
              <button
                ref="burgerRef"
                class="cc__burger"
                type="button"
                :aria-label="c('nav.menu')"
                :aria-expanded="drawerOpen"
                aria-controls="cc-drawer"
                @click="drawerOpen = !drawerOpen"
              >
                <svg viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.6">
                  <path v-if="!drawerOpen" d="M3.5 6h13M3.5 10h13M3.5 14h13" stroke-linecap="round" />
                  <path v-else d="M5.5 5.5l9 9M14.5 5.5l-9 9" stroke-linecap="round" />
                </svg>
              </button>
              <span class="cc__page-ico" aria-hidden="true">
                <span v-if="activeItem?.iconSvg" class="cc__custom-ico w-4 h-4" v-html="activeItem.iconSvg"></span>
                <Icon v-else :name="pageIcon" size="sm" :stroke-width="1.6" />
              </span>
              <h1 class="cc__page-title" :title="pageTitle">{{ pageTitle }}</h1>
            </div>

            <div class="cc__top-right">
              <ConsoleBalance v-if="user && isDesktop" :available="user.balance" :frozen="user.frozen_balance" />
              <LocaleSwitcher v-if="isDesktop" class="cc__top-lang" />
              <AnnouncementPopover class="cc__top-announcement" />

              <div ref="userMenuRef" class="cc__user">
                <button
                  class="cc__user-trigger"
                  :class="{ 'cc__user-trigger--open': menuOpen }"
                  type="button"
                  :aria-label="c('nav.account')"
                  aria-haspopup="menu"
                  :aria-expanded="menuOpen"
                  @click="menuOpen = !menuOpen"
                >
                  <span class="cc__avatar" aria-hidden="true">
                    <img v-if="avatarUrl" :src="avatarUrl" alt="" />
                    <span v-else>{{ initial }}</span>
                  </span>
                  <span class="cc__user-copy">
                    <span class="cc__user-name">{{ displayName }}</span>
                  </span>
                  <svg class="cc__user-chev" viewBox="0 0 16 16" width="12" height="12" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true">
                    <path d="M4.5 6l3.5 4 3.5-4" stroke-linecap="round" stroke-linejoin="round" />
                  </svg>
                </button>

                <div v-if="menuOpen" class="cc__user-card">
                  <UserAccountCard
                    :palette="palette"
                    show-tour
                    @select-palette="palette = $event"
                    @navigate="menuOpen = false"
                    @logout="signOut"
                    @start-tour="startTourFromMenu"
                  />
                </div>
              </div>
            </div>
          </div>
          <ConsoleDrawer
            v-if="drawerMounted"
            :open="drawerOpen"
            :groups="railGroups"
            :pending-to="pendingTo"
            :nav-capture="onNavCapture"
            :preload-route="preloadRouteFromEvent"
          />
        </div>
      </header>

      <main class="cc__main">
        <div :key="route.path" class="cc__page">
          <slot />
        </div>
      </main>

    </div>
    <UserContextMenu v-if="contextMenuMounted" />
    <ConsoleTourHost ref="tourHostRef" />
  </div>
</template>

<script setup lang="ts">
import { computed, defineAsyncComponent, nextTick, onBeforeUnmount, onMounted, provide, ref, shallowRef, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { useSimpleCopy } from '@/composables/useSimpleCopy'
import { useBatchImageAccess } from '@/composables/useBatchImageAccess'
import { Icon } from '@/theme/components/icons'
import { iconForNav } from './navIcons'
import { useUserPalette } from './userPalette'

import AnnouncementPopover from './AnnouncementPopover.vue'
import { useAppStore } from '@/stores/app'
import { useAuthStore } from '@/stores/auth'
import { sanitizeUrl } from '@/utils/url'
import { useConsoleCapabilities } from '@/theme/composables/useConsoleCapabilities'
import { prefetchedSync } from '@/utils/apiPrefetch'
import { SLIDE_DURATION } from '@/theme/composables/useSlidingIndicator'
import { provideUserShell } from '@/composables/useUserShell'
import ConsoleTourHost from '@/theme/onboarding/ConsoleTourHost.vue'
import { useContextMenu } from '@/theme/composables/useUserContextMenu'
import type { UserContextMenuItem } from '@/theme/composables/useUserContextMenu'
import { useClipboard } from '@/composables/useClipboard'
import { parseContactInfo } from '@/theme/utils/contactChannels'
import { STORAGE_KEYS } from '@/theme/utils/storageKeys'

// 非首屏组件按需加载：
// - 账户卡片只在点开菜单时挂载（内部用到配色二级浮层）；
// - 右键菜单只在真正发生 contextmenu 时挂载。
// 新手引导宿主本身很轻（只维护入口提示），重运行时由它在点击开始后异步加载。
const UserAccountCard = defineAsyncComponent(() => import('./UserAccountCard.vue'))
// 顶栏余额仅桌面端显示；语言切换仅桌面顶栏或移动端抽屉打开时出现——二者都按需加载。
const ConsoleBalance = defineAsyncComponent(() => import('./ConsoleBalance.vue'))
const LocaleSwitcher = defineAsyncComponent(() => import('@/theme/components/common/LocaleSwitcher.vue'))
// 桌面侧栏与移动端抽屉各自独立成块：桌面端挂载侧栏时才加载，窄屏抽屉首次打开才加载，
// 窄屏首屏既不下发侧栏/主题开关/语言切换代码，也不包含抽屉模板。
const ConsoleRail = defineAsyncComponent(() => import('./ConsoleRail.vue'))
const ConsoleDrawer = defineAsyncComponent(() => import('./ConsoleDrawer.vue'))
const UserContextMenu = defineAsyncComponent(() => import('./UserContextMenu.vue'))

// 告诉页面里的 UserShell：外壳已经在 App 层，别再渲染一遍导航
provide('consoleShellActive', true)
// 同时声明本子树属于用户端外壳（共享组件判断外观用，见 composables/useUserShell）
provideUserShell()

const { c } = useSimpleCopy()
const { t, locale } = useI18n()
const route = useRoute()
const router = useRouter()
const authStore = useAuthStore()
const appStore = useAppStore()
const caps = useConsoleCapabilities()
const { state: contextMenuState, openMenu: openContextMenu, closeMenu: closeContextMenu } = useContextMenu()
const { copyToClipboard } = useClipboard()
const lc = (zh: string, en: string) => (String(locale.value ?? '').toLowerCase().startsWith('zh') ? zh : en)
// 品牌未知时为空串：此时不写 aria-label，避免读屏念出兜底品牌
const brandName = computed(() => appStore.siteName)
const railVersion = computed(() => {
  const version = appStore.siteVersion.trim()
  return /^\d/.test(version) ? 'v' + version : version
})

const user = computed(() => authStore.user)
const displayName = computed(() => user.value?.username || user.value?.email?.split('@')[0] || '')
const initial = computed(() => String(user.value?.username || user.value?.email || '?').trim().charAt(0).toUpperCase())
const avatarUrl = computed(() => sanitizeUrl(user.value?.avatar_url || '', { allowRelative: true, allowDataUrl: true }))

const iconFor = iconForNav
function isActive(to: string) {
  return route.path === to || route.path.startsWith(to + '/')
}

// 桌面折叠状态与移动端抽屉状态独立，跨断点时保留桌面偏好。
function readRailCollapsed(): boolean {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.railCollapsed)
    return raw === 'true' || raw === '1'
  } catch {
    return false
  }
}
const railCollapsed = ref<boolean>(readRailCollapsed())
watch(railCollapsed, (value) => {
  try {
    window.localStorage.setItem(STORAGE_KEYS.railCollapsed, value ? 'true' : 'false')
  } catch {
    // 存不了就只在本次会话生效
  }
})

const mcpEnabled = computed(() => appStore.cachedPublicSettings?.mcp_enabled === true)
const MCP_CONFIG_PREFETCH = '/user/mcp/config'
type McpConfigData = { resource?: string }
// HTML 阶段已经预取过配置时同步初始化，避免挂载后再更新状态触发整壳重渲染。
const prefetchedMcpConfig = prefetchedSync<McpConfigData>(MCP_CONFIG_PREFETCH)
const canUseMcp = ref(Boolean(prefetchedMcpConfig && sanitizeUrl(prefetchedMcpConfig.resource ?? '')))
const { canUseBatchImage, refreshBatchImageAccess } = useBatchImageAccess()
const userId = computed(() => authStore.isAuthenticated ? user.value?.id : undefined)

/** 能力探测（MCP / 批量生图）不参与首屏：等首屏绘制完成、浏览器空闲后再发，避免探测模块进入关键路径。 */
function scheduleIdle(task: () => void): void {
  if (typeof window === 'undefined') return
  const run = () => {
    const idle = window.requestIdleCallback
    if (typeof idle === 'function') idle(task, { timeout: 2000 })
    else window.setTimeout(task, 350)
  }
  window.requestAnimationFrame(() => window.setTimeout(run, 250))
}

watch([userId, mcpEnabled], ([id, enabled], _, onCleanup) => {
  if (id === undefined || !enabled) {
    canUseMcp.value = false
    return
  }
  const cached = prefetchedSync<McpConfigData>(MCP_CONFIG_PREFETCH)
  if (cached) {
    const value = Boolean(sanitizeUrl(cached.resource ?? ''))
    if (canUseMcp.value !== value) canUseMcp.value = value
    return
  }
  canUseMcp.value = false
  let current = true
  onCleanup(() => { current = false })
  scheduleIdle(() => {
    if (!current) return
    // 探测接口按需加载：axios 与 API 模块不进外壳首屏关键路径。
    void import('@/api/mcp')
      .then(({ mcpAPI }) => mcpAPI.getConnectionConfig())
      .then((config) => {
        if (current) canUseMcp.value = Boolean(sanitizeUrl(config?.resource ?? ''))
      })
      .catch(() => {
        // 连接配置不可用时，入口保持隐藏。
      })
  })
}, { immediate: true })

watch(userId, () => {
  // 预取已同步初始化时不会发请求；没有预取才在空闲时探测。
  scheduleIdle(() => { void refreshBatchImageAccess() })
}, { immediate: true })
watch(() => route.name, (name, previous) => {
  if (previous === 'Keys' && name !== 'Keys') void refreshBatchImageAccess(true)
})

interface ConsoleNavItem {
  to: string
  label: string
  iconSvg?: string
}

interface ConsoleNavGroup {
  key: string
  label: string
  items: ConsoleNavItem[]
}

// DOMPurify 仅在有自定义菜单 SVG 图标时才需要；按需加载，避免拖进外壳首屏。
const sanitizeSvgLazy = shallowRef<((svg: string) => string) | null>(null)
const customMenuSource = computed(() =>
  (appStore.cachedPublicSettings?.custom_menu_items ?? [])
    .filter(item => item.visibility === 'user')
    // 启用卡网充值时，这些档位已在充值中心展示，侧栏不再重复
    .filter(item => !caps.billing.value.cardShopTiers.some(tier => tier.id === item.id))
    .sort((a, b) => a.sort_order - b.sort_order),
)
watch(
  () => customMenuSource.value.some(item => Boolean(item.icon_svg)),
  (hasSvg) => {
    if (!hasSvg || sanitizeSvgLazy.value) return
    void import('@/utils/sanitize').then((mod) => { sanitizeSvgLazy.value = mod.sanitizeSvg })
  },
  { immediate: true },
)
const customPageLinks = computed<ConsoleNavItem[]>(() =>
  customMenuSource.value.map(item => ({
    to: router.resolve({ name: 'CustomPage', params: { id: item.id } }).path,
    label: item.label,
    iconSvg: item.icon_svg && sanitizeSvgLazy.value ? sanitizeSvgLazy.value(item.icon_svg) : undefined,
  })),
)

// 桌面侧栏和移动抽屉共用菜单：功能开关关掉时整组/整条入口消失。
const railGroups = computed<ConsoleNavGroup[]>(() => {
  const billing = caps.billing.value
  const groups: ConsoleNavGroup[] = [
    {
      key: 'workspace',
      label: c('console.groups.workspace'),
      items: [
        { to: '/dashboard', label: c('nav.overview') },
        ...(canUseMcp.value ? [{ to: '/settings/mcp', label: 'MCP' }] : []),
        ...(canUseBatchImage.value ? [{ to: '/batch-image', label: t('batchImageGuide.title') }] : []),
        // 使用记录是「查明细」的入口，放到工作台分组最后
        { to: '/usage', label: c('nav.usageRecords') },
      ],
    },
    {
      key: 'models',
      label: c('console.groups.models'),
      items: [
        // API 密钥是「拿模型 / 渠道去调用」的入口，和模型、渠道同组，排第一位
        { to: '/keys', label: c('nav.passes') },
        ...(caps.modelPlaza.value ? [{ to: '/model-plaza', label: lc('模型广场', 'Model Plaza') }] : []),
        ...(caps.availableChannels.value ? [{ to: '/available-channels', label: c('nav.channels') }] : []),
        ...(caps.channelMonitor.value ? [{ to: '/monitor', label: t('nav.channelStatus') }] : []),
      ],
    },
    {
      key: 'account',
      label: c('console.groups.account'),
      items: [
        { to: '/profile', label: c('nav.profile') },
        ...(billing.showBillingCenter ? [{ to: '/topup', label: c(billing.billingCenterKey) }] : []),
        ...(billing.showOrders ? [{ to: '/orders', label: t('nav.myOrders') }] : []),
        { to: '/redeem', label: c('account.redeem') },
        ...(caps.affiliate.value ? [{ to: '/affiliate', label: c('account.affiliate') }] : []),
      ],
    },
    // 管理员才出现的入口：管理端页面自带 AppLayout，点击即离开用户端外壳。
    ...(authStore.isAdmin
      ? [{
          key: 'admin',
          label: c('console.groups.admin'),
          items: [{ to: '/admin/dashboard', label: c('account.admin') }],
        }]
      : []),
    ...(customPageLinks.value.length ? [{
      key: 'other',
      label: lc('其他', 'Resources'),
      items: customPageLinks.value,
    }] : []),
  ]
  return groups.filter(group => group.items.length > 0)
})
const railLinks = computed(() => railGroups.value.flatMap((group) => group.items))

const activeItem = computed(() => railLinks.value.find((item) => isActive(item.to)))
const pageIcon = computed(() => iconFor(activeItem.value?.to ?? route.path))
const pageTitle = computed(() => {
  if (activeItem.value) return activeItem.value.label
  const titleKey = typeof route.meta.titleKey === 'string' ? route.meta.titleKey : ''
  const translated = titleKey ? t(titleKey) : ''
  if (translated && translated !== titleKey) return translated
  return typeof route.meta.title === 'string' ? route.meta.title : c('nav.overview')
})

/* ---- 桌面端判定：与 App 的 consoleChrome 同一断点（min-width: 1024px） ----
   桌面端显示常驻侧栏；窄屏侧栏隐藏，入口改挂顶栏菜单按钮 + 抽屉。 */
const isDesktop = ref(typeof window === 'undefined' ? true : window.matchMedia('(min-width: 1024px)').matches)
let railMq: MediaQueryList | null = null

/* ---- 乐观高亮：懒加载路由落地前先点亮目标项，避免快速切换时旧菜单残留闪烁 ----
   router.beforeEach 覆盖点击 / 前进后退 / 程序化跳转；落地后交还 route 驱动。 */
const pendingTo = ref<string | null>(null)
const removePendingGuards = [
  router.beforeEach((to) => {
    const next = railLinks.value.find((item) => to.path === item.to || to.path.startsWith(item.to + '/'))
    pendingTo.value = next && !isActive(next.to) ? next.to : null
  }),
  // 导航失败（如 chunk 加载出错）时回退高亮，避免错误项常亮；
  // 仅当失败的仍是当前 pending 项才回退，防止快速连点时误清新导航的高亮
  router.afterEach((to, _from, failure) => {
    if (!failure) return
    const failed = railLinks.value.find((item) => to.path === item.to || to.path.startsWith(item.to + '/'))
    if (failed && pendingTo.value === failed.to) pendingTo.value = null
  }),
]
watch(() => route.path, () => {
  pendingTo.value = null
})

/* ---- 侧栏 / 抽屉的高亮胶囊由各自的异步组件维护 ---- */
/* ---- 头像卡片 ---- */
const menuOpen = ref(false)
const userMenuRef = ref<HTMLElement | null>(null)

/* ---- 右键菜单宿主：首次打开时才下载 —— 共用状态变化即挂载 ---- */
const contextMenuMounted = ref(false)
watch(() => contextMenuState.open, (open) => {
  if (open) contextMenuMounted.value = true
}, { immediate: true })

/* ---- 新手引导宿主：入口控制随外壳一起挂载，重运行器由宿主按需加载 ---- */
const tourHostRef = ref<{ startTour(): void } | null>(null)

function startTourFromMenu() {
  menuOpen.value = false
  void nextTick().then(() => tourHostRef.value?.startTour())
}
const palette = useUserPalette()

function closeDrawerOnEsc(e: KeyboardEvent) {
  if (e.key === 'Escape') {
    drawerOpen.value = false
    menuOpen.value = false
  }
}

/* ---- 移动端菜单抽屉：<1024px 时侧栏隐藏，功能入口改挂顶栏菜单按钮 ---- */
const drawerOpen = ref(false)
const drawerMounted = ref(false)
watch(drawerOpen, (open) => { if (open) drawerMounted.value = true }, { immediate: true })
const burgerRef = ref<HTMLElement | null>(null)

function closeDrawerOnOutside(e: MouseEvent) {
  const eventPath = typeof e.composedPath === 'function' ? e.composedPath() : []
  const isInside = (el: HTMLElement | null) => {
    if (!el) return false
    if (eventPath.includes(el)) return true
    const target = e.target as Node | null
    return !!target && target.isConnected && el.contains(target)
  }
  if (menuOpen.value && !isInside(userMenuRef.value)) menuOpen.value = false
  if (!drawerOpen.value) return
  // 新手引导的蒙层与教练卡挂在 body 下，不属于抽屉：点它们时不能把正在演示的菜单抽屉收走
  if (eventPath.some((node) => node instanceof HTMLElement && node.classList.contains('st-tour-layer'))) return
  if (isInside(document.getElementById('cc-drawer')) || isInside(burgerRef.value)) return
  drawerOpen.value = false
}
// 切换路由后抽屉自动收起；宽度跨回桌面端（侧栏回归）时也收起，避免抽屉悬空
let drawerCloseTimer: ReturnType<typeof setTimeout> | undefined
watch(() => route.fullPath, () => {
  if (!drawerOpen.value) return
  // 先让高亮胶囊滑到刚点的项上，再收起抽屉——移动端才有和 PC 侧栏一样的切换观感。
  // 立刻收起的话动画还没开始就被带走了。
  if (drawerCloseTimer !== undefined) clearTimeout(drawerCloseTimer)
  drawerCloseTimer = setTimeout(() => {
    drawerCloseTimer = undefined
    drawerOpen.value = false
  }, SLIDE_DURATION)
})
watch(isDesktop, (desktop) => { if (desktop) drawerOpen.value = false })

/* ---- 视图预加载：路由组件是懒加载 chunk，慢网络下点击要等 chunk 下载完才会换页。
   只在用户明确指向某个入口时（悬停 / 按下 / 键盘聚焦）拉对应 chunk，不再挂载即
   预载全部侧栏视图——否则代码分割形同虚设，移动端要多下所有控制台页面。 */
const preloadedViews = new Set<string>()
function preloadRouteView(to: string): void {
  if (preloadedViews.has(to)) return
  preloadedViews.add(to)
  try {
    router.resolve(to).matched.forEach((record) => {
      Object.values(record.components ?? {}).forEach((comp) => {
        if (typeof comp === 'function') void (comp as () => Promise<unknown>)()
      })
    })
  } catch {
    /* 预加载失败不影响导航，路由守卫自己会拉 chunk */
  }
}

/**
 * 侧栏/抽屉导航：先把胶囊的起点画出去，再发起路由切换。
 *
 * 点击时路由解析、目标页挂载（使用记录还要初始化 4 张图表）都排在同一个任务里，
 * 浏览器要等这个任务跑完才有机会绘制 —— 胶囊的 transform 过渡也才在这时移交给合成器。
 * 表现出来就是「菜单文字先变色 → 内容先到 → 胶囊才滑」，快速连点时更像硬切。
 *
 * 这里沿用 UsageView 取数那套「rAF 排在绘制前、setTimeout 排在绘制后」：
 * 先让这一帧把胶囊起点提交掉，再 push 路由，重活就落在动画后面跑。
 * 用捕获阶段拦 router-link 的点击（defaultPrevented 后 RouterLink 自己会跳过），
 * 中键 / 组合键 / 新标签页照旧交给浏览器。
 */
/**
 * RouterLink 渲染出的 href 自带应用 base（子路径部署时形如 `/sub2api-web-simple-theme/keys`），
 * 但 router.push() 自己还会再加一次 base；直接拿 href 去 push 会变成双 base。
 * 这里只把应用 base 剥掉，得到路由自身的 path 再交给 router。
 */
function routePathFromHref(href: string): string {
  const base = import.meta.env.BASE_URL
  if (!base || base === '/') return href
  const normalizedBase = base.endsWith('/') ? base.slice(0, -1) : base
  if (!normalizedBase) return href
  if (href === normalizedBase) return '/'
  if (href.startsWith(normalizedBase + '/')) return href.slice(normalizedBase.length)
  return href
}

function onNavCapture(event: MouseEvent): void {
  if (event.defaultPrevented || event.button !== 0) return
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
  const anchor = (event.target as HTMLElement | null)?.closest?.('a[href]') as HTMLAnchorElement | null
  if (!anchor || (anchor.target && anchor.target !== '_self')) return
  const to = routePathFromHref(anchor.getAttribute('href') ?? '')
  if (!to.startsWith('/')) return
  // 点到当前项：交给 RouterLink 自己处理（等价于原地导航），不做推迟
  if (isActive(to)) return
  const target = railLinks.value.find((item) => to === item.to || to.startsWith(item.to + '/'))
  event.preventDefault()
  if (target) pendingTo.value = target.to
  requestAnimationFrame(() => {
    window.setTimeout(() => { void router.push(to) }, 0)
  })
}

function preloadRouteFromEvent(to: string): void {
  preloadRouteView(to)
}

async function signOut() {
  menuOpen.value = false
  await authStore.logout()
  router.push('/login')
}

watch(() => route.fullPath, () => {
  menuOpen.value = false
  closeContextMenu()
})

/* ---- 自定义右键：控制台内统一使用定制菜单；剪切/复制/粘贴由菜单自己处理 ---- */
/** 空白处右键：通用操作（刷新/回到顶部/复制链接/主题/文档/客服） */
function openBlankContextMenu(event: MouseEvent) {
  const contact = parseContactInfo(appStore.cachedPublicSettings?.contact_info).channels[0]
  const docUrl = sanitizeUrl(appStore.docUrl, { allowRelative: true })
  const items: UserContextMenuItem[] = [
    { key: 'reload', label: lc('刷新页面', 'Refresh page'), icon: 'refresh' },
    { key: 'top', label: lc('回到顶部', 'Back to top'), icon: 'arrowUp', disabled: window.scrollY <= 0 },
    { key: 'copy-link', label: lc('复制页面链接', 'Copy page link'), icon: 'link', separated: true },
    ...(docUrl
      ? [{ key: 'docs', label: lc('打开使用文档', 'Open documentation'), icon: 'book', separated: true }]
      : []),
    ...(contact?.id
      ? [{ key: 'copy-contact', label: lc('复制客服 QQ 号', 'Copy support QQ'), icon: 'copy' }]
      : []),
    ...(contact?.url
      ? [{ key: 'join-contact', label: lc('加入客服群', 'Join support group'), icon: 'externalLink' }]
      : []),
  ]
  openContextMenu(event, items, (key) => {
    switch (key) {
      case 'reload':
        window.location.reload()
        break
      case 'top':
        window.scrollTo({ top: 0, behavior: 'smooth' })
        break
      case 'copy-link':
        void copyToClipboard(window.location.href, lc('已复制页面链接', 'Page link copied'))
        break
      case 'docs':
        if (docUrl) window.open(docUrl, '_blank', 'noopener,noreferrer')
        break
      case 'copy-contact':
        if (contact?.id) void copyToClipboard(contact.id, lc('已复制客服 QQ 号', 'Support QQ copied'))
        break
      case 'join-contact':
        if (contact?.url) window.open(contact.url, '_blank', 'noopener,noreferrer')
        break
    }
  })
}

const EDITABLE_TARGET_SELECTOR = 'input, textarea, [contenteditable="true"], [contenteditable=""]'

/**
 * 可编辑目标（input / textarea / contenteditable）的兜底：
 * 在**捕获阶段**就拦住原生菜单并直接弹定制菜单。
 * 这样即使某个组件在冒泡阶段 stopPropagation（或 input 自身有特殊行为），
 * 也不会回退成浏览器原生菜单。冒泡阶段看到 defaultPrevented 会跳过，不会重复弹。
 */
function suppressEditableNativeContextMenu(e: MouseEvent) {
  const target = e.target as HTMLElement | null
  if (!target?.closest(EDITABLE_TARGET_SELECTOR)) return
  e.preventDefault()
  openBlankContextMenu(e)
}

function suppressNativeContextMenu(e: MouseEvent) {
  const target = e.target as HTMLElement | null
  if (!target) return
  // 二维码图片等显式标记的原生菜单区域（长按保存 / 右键另存）交还给浏览器
  if (target.closest('[data-native-context-menu]')) return
  // 行/卡片自己处理过（preventDefault）时不再弹空白菜单；
  // 可编辑目标已由捕获阶段兜底处理，这里同样跳过。
  if (e.defaultPrevented) return
  e.preventDefault()
  openBlankContextMenu(e)
}

const hasScrolled = shallowRef(false)
function syncTopScroll() {
  hasScrolled.value = window.scrollY > 0
}

const topRef = ref<HTMLElement | null>(null)
const topContentRef = ref<HTMLElement | null>(null)
let toastAlignObserver: ResizeObserver | null = null

/**
 * 全局 Toast 被 Teleport 到 body，默认贴视口右缘；
 * 使用顶栏右边线对齐 Toast，并留出滚动定位和键盘聚焦的顶部安全区。
 */
function syncTopGeometry() {
  const frame = topRef.value
  const content = topContentRef.value
  if (!frame || !content) return
  const gap = Math.max(8, Math.round(window.innerWidth - content.getBoundingClientRect().right))
  document.documentElement.style.setProperty('--cc-top-right', gap + 'px')
  document.documentElement.style.setProperty('--cc-top-safe', Math.ceil(frame.getBoundingClientRect().bottom) + 'px')
}

onMounted(() => {
  syncTopGeometry()
  syncTopScroll()
  window.addEventListener('scroll', syncTopScroll, { passive: true })
  window.addEventListener('pageshow', syncTopScroll)
  if (typeof ResizeObserver !== 'undefined' && topRef.value) {
    toastAlignObserver = new ResizeObserver(syncTopGeometry)
    toastAlignObserver.observe(topRef.value)
  }
  window.addEventListener('resize', syncTopGeometry)
  document.addEventListener('contextmenu', suppressEditableNativeContextMenu, true)
  document.addEventListener('contextmenu', suppressNativeContextMenu)
  if (typeof window.matchMedia === 'function') {
    railMq = window.matchMedia('(min-width: 1024px)')
    syncRailDesktop()
    if (typeof railMq.addEventListener === 'function') railMq.addEventListener('change', syncRailDesktop)
    else railMq.addListener?.(syncRailDesktop)
  }
  document.addEventListener('click', closeDrawerOnOutside, true)
  document.addEventListener('keydown', closeDrawerOnEsc)
})
function syncRailDesktop(e?: MediaQueryListEvent) {
  isDesktop.value = e ? e.matches : !!railMq?.matches
}
onBeforeUnmount(() => {
  toastAlignObserver?.disconnect()
  toastAlignObserver = null
  window.removeEventListener('resize', syncTopGeometry)
  window.removeEventListener('scroll', syncTopScroll)
  window.removeEventListener('pageshow', syncTopScroll)
  document.documentElement.style.removeProperty('--cc-top-right')
  document.documentElement.style.removeProperty('--cc-top-safe')
  document.removeEventListener('contextmenu', suppressEditableNativeContextMenu, true)
  document.removeEventListener('contextmenu', suppressNativeContextMenu)
  removePendingGuards.forEach((remove) => remove())
  if (typeof railMq?.removeEventListener === 'function') railMq.removeEventListener('change', syncRailDesktop)
  else railMq?.removeListener?.(syncRailDesktop)
  railMq = null
  document.removeEventListener('click', closeDrawerOnOutside, true)
  document.removeEventListener('keydown', closeDrawerOnEsc)
  if (drawerCloseTimer !== undefined) clearTimeout(drawerCloseTimer)
})
</script>

<style scoped>
.cc {
  --cc-rail-inset: clamp(14px, 1.53vw, 22px);
  --cc-content-gutter: clamp(26px, 2.5vw, 36px);
  --cc-top-inset: 14px;
  --cc-top-block-height: 46px;
  --cc-rail-width: 236px;
  /**
   * 侧栏收起/展开的过渡时长。
   *
   * 宽度过渡期间内容区宽度每帧都在变，图表会跟着重排——使用记录页有 4 个图表，
   * 一次切换曾经产生 50~70ms 长任务（掉帧）。解决办法不是砍动画，而是把图表的
   * 重算推迟到动画结束：所有 VChart 统一用 CHART_AUTORESIZE（见
   * src/theme/utils/chartAutoresize.ts），节流值取「本时长 + 余量」。
   * 改这个值时要同步改那里。
   */
  --cc-rail-duration: 360ms;
  --cc-rail-ease: cubic-bezier(0.22, 1, 0.36, 1);
  /**
   * 高亮胶囊的滑动曲线统一放在 --st-slide-ease（见 simple-theme.css）：
   * 不能直接复用 --cc-rail-ease —— 那条是给「侧栏收起/展开」用的收敛型曲线，
   * 42% 的时间就走完 86% 行程。放在胶囊这段 90px 的位移上，用户看到的
   * 是「一记约 100ms 的快滑 + 一条几乎看不见的尾巴」，容易被读成跳变、没有过渡。
   * --st-slide-ease 前后段都收敛、但起步就可见位移：实测最陡段从 1.44px/ms 降到
   * 0.89px/ms（不再是一记快滑），26ms 时也有约 6% 行程（点击后立刻看得出在动）。
   * 更对称的 ease-in-out 虽然行程分布更均匀，但前 50ms 几乎不动，
   * 叠上点击到首次提交的延迟会显得「先卡一下再滑」，所以不用。
   */
  --cc-content-start: calc(var(--cc-rail-inset) + var(--cc-rail-width) + var(--cc-content-gutter));
  flex-direction: row;
  align-items: flex-start;
  gap: var(--cc-content-gutter);
  padding-block: var(--cc-top-inset) 0;
  padding-inline: var(--cc-rail-inset) var(--cc-content-gutter);
  /* 与 .st-root 一致：低于最小支持宽度时整页横向滚动，不压缩布局 */
  min-width: var(--st-min-width);
}
.cc--rail-collapsed { --cc-rail-width: 72px; }
.cc__rail-column {
  flex: none;
  width: var(--cc-rail-width);
  transition: width var(--cc-rail-duration) var(--cc-rail-ease);
}

/* ---- 右侧内容列 ---- */
/* 保留滚动条宽度，短页和长页切换时内容边线保持一致。 */
:global(html:has(.st-root.cc)) {
  scroll-padding-block-start: var(--cc-top-safe, 0px);
}

.cc__body {
  --cc-content-max: 2200px;
  --cc-content-width: min(100%, var(--cc-content-max));
  --cc-top-outset: clamp(0px, calc(4vw - 48px), 8px);
  --st-console-gap: 16px;
  /* 页面内容顶部相对视口的偏移（外壳内边距 + 顶栏内容块 + 内容间距）：
     页面里的吸顶元素用它避开固定顶栏；<1024 时上面两个变量会变小。 */
  --cc-desktop-top: calc(var(--cc-top-inset) + var(--cc-top-block-height) + var(--st-console-gap));
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  min-width: 0;
  min-height: calc(100dvh - var(--cc-top-inset));
}

/* 外层负责固定与背景，内层负责对齐控件和定位抽屉。 */
.cc__top {
  --cc-top-frame-padding: 8px;
  position: fixed;
  inset-block-start: 0;
  inset-inline: calc(var(--cc-content-start) - var(--cc-top-outset) - var(--cc-top-frame-padding))
    calc(var(--cc-content-gutter) - var(--cc-top-outset) - var(--cc-top-frame-padding) + var(--st-scroll-lock-gap, 0px));
  z-index: 40;
  max-width: calc(var(--cc-content-max) + 2 * (var(--cc-top-outset) + var(--cc-top-frame-padding)));
  margin-inline: auto;
  padding-block: var(--cc-top-inset) var(--cc-top-frame-padding);
  padding-inline: var(--cc-top-frame-padding);
  pointer-events: none;
  transition: inset-inline-start var(--cc-rail-duration) var(--cc-rail-ease);
}
.cc__top-content {
  position: relative;
  pointer-events: auto;
}
/* 底板常驻，滚动状态只改变透明度。 */
.cc__top::before {
  content: '';
  position: absolute;
  inset: 0;
  z-index: -1;
  border: 1px solid color-mix(in srgb, var(--st-line-2) 70%, transparent);
  border-block-start: 0;
  border-radius: 0 0 var(--st-r-lg) var(--st-r-lg);
  background: var(--st-bg);
  box-shadow: var(--st-shadow-2);
  pointer-events: none;
  opacity: 0;
  transition: opacity var(--st-t-fast) var(--st-ease);
}
.cc__top--scrolled::before {
  opacity: 1;
  transition-duration: var(--st-t);
}
.cc__main {
  width: var(--cc-content-width);
  margin-inline: auto;
}
.cc__top-inner,
.cc__top-right {
  display: flex;
  align-items: center;
  gap: 8px;
}
.cc__top-right { flex: none; }
.cc__page-head,
.cc__user-trigger {
  display: flex;
  align-items: center;
}
.cc__page-head,
.cc__user-trigger,
.cc__top-lang :deep(.ls__trigger),
.cc__top-announcement :deep(.ann__btn) {
  height: var(--cc-top-block-height);
  border: 1px solid var(--st-line);
  border-radius: var(--st-r-md);
  background: var(--st-bg);
  box-shadow: var(--st-shadow-1);
}
.cc__page-head {
  flex: 1 1 auto;
  gap: 10px;
  min-width: 0;
  padding: 0 14px 0 8px;
}
.cc__top-lang :deep(.ls__trigger) { padding-inline: 11px; }
.cc__top-announcement :deep(.ann__btn) { width: var(--cc-top-block-height); }
.cc__top-lang :deep(.ls__trigger:hover),
.cc__top-lang.ls--open :deep(.ls__trigger),
.cc__top-announcement :deep(.ann__btn:hover),
.cc__top-announcement :deep(.ann__btn--active) {
  border-color: var(--st-line-2);
  background: var(--st-bg-soft);
}
.cc__page-ico {
  display: grid;
  place-items: center;
  flex: none;
  width: 30px;
  height: 30px;
  border: 1px solid var(--st-line);
  border-radius: 9px;
  background: var(--st-bg-soft);
  color: var(--st-ink-2);
}
.cc__page-title {
  margin: 0;
  overflow: hidden;
  color: var(--st-ink);
  font-family: var(--st-font-display);
  font-size: 1.08rem;
  font-weight: 600;
  letter-spacing: -0.02em;
  text-overflow: ellipsis;
  white-space: nowrap;
}

/* ---- 顶栏用户入口 ---- */
.cc__user-trigger {
  flex: none;
  gap: 8px;
  max-width: 180px;
  padding: 0 10px 0 7px;
  color: inherit;
  font-family: inherit;
  cursor: pointer;
  transition: background-color var(--st-t-fast) var(--st-ease), border-color var(--st-t-fast) var(--st-ease);
}
.cc__user-trigger:hover,
.cc__user-trigger--open {
  border-color: var(--st-line-2);
  background: var(--st-bg-soft);
}
.cc__user-trigger:focus-visible {
  outline: 2px solid var(--st-brand);
  outline-offset: 2px;
}
.cc__avatar {
  display: grid;
  place-items: center;
  flex: none;
  width: 28px;
  height: 28px;
  overflow: hidden;
  border: 1px solid var(--st-line-2);
  border-radius: 50%;
  background: var(--st-bg-soft);
  color: var(--st-ink);
  font-size: 0.76rem;
  font-weight: 600;
}
.cc__avatar img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}
.cc__user-copy {
  display: flex;
  flex-direction: column;
  gap: 1px;
  min-width: 0;
  text-align: left;
}
.cc__user-name {
  overflow: hidden;
  color: var(--st-ink);
  font-size: 0.84rem;
  font-weight: 600;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.cc__user-chev {
  flex: none;
  color: var(--st-ink-3);
  transition: transform var(--st-t-fast) var(--st-ease);
}
.cc__user-trigger--open .cc__user-chev {
  transform: rotate(180deg);
}

/* ---- 用户个人卡片：自定义定位（与首页顶栏同构），视觉全部交给 UserAccountCard ---- */
/* 与首页顶栏统一：卡片距胶囊 8px，右缘贴胶囊右缘 */
.cc__user {
  position: relative;
  flex: none;
  display: flex;
  align-items: center;
}
.cc__user-card {
  position: absolute;
  top: calc(100% + 8px);
  right: 0;
  z-index: 95;
  width: 280px;
  max-height: calc(100dvh - 80px);
  overflow-y: auto;
  overscroll-behavior: contain;
  border-radius: 18px;
  /* 阴影放在滚动容器上：卡片自身阴影会被 overflow 裁成底部两角的灰色方块 */
  box-shadow: var(--st-shadow-3);
  transform-origin: top right;
  animation: cc-user-card-in 180ms var(--st-ease);
}
.cc__user-card :deep(.uac) { box-shadow: none; }
@keyframes cc-user-card-in {
  from { opacity: 0; transform: translateY(-6px) scale(0.97); }
  to { opacity: 1; transform: none; }
}
@media (prefers-reduced-motion: reduce) {
  .cc__user-card { animation: none; }
  .cc__top, .cc__top::before, .cc__rail-column { transition: none !important; }
  .cc__rail-column { transition: none; }
}

/* 外壳统一处理内容首尾和区块间距。页面只决定内部排版。 */
.cc__main {
  flex: 1 0 auto;
  min-height: 0;
  /* 内容区是 flex 列：页面可以拿到「外壳剩余高度」，需要铺满的页面（使用记录）用它做 flex 填充 */
  display: flex;
  flex-direction: column;
  /* 底部内边距与外壳内边距（侧栏 14px）对齐，内容区底边和左侧栏底边同高 */
  padding-block: calc(var(--cc-top-block-height) + var(--st-console-gap)) var(--cc-top-inset);
}
.cc__page { display: flex; flex-direction: column; gap: var(--st-console-gap); flex: 1 1 auto; min-height: 0; }
.cc__page > :deep(section) { padding-block: 0; }
.cc__page > :deep(.st-shell),
.cc__page > :deep(section > .st-shell) {
  max-width: var(--cc-panel-max, 100%);
  padding: 0;
}

/* ---- 移动端菜单按钮：默认隐藏，<1024px 才出现 ---- */
.cc__burger {
  display: none;
  place-items: center;
  flex: none;
  width: 34px;
  height: 34px;
  margin-right: 0;
  padding: 0;
  border: 1px solid var(--st-line);
  border-radius: 10px;
  background: var(--st-bg-sink);
  color: var(--st-ink-2);
  cursor: pointer;
  transition: color var(--st-t-fast) var(--st-ease), background-color var(--st-t-fast) var(--st-ease);
}
.cc__burger:hover { color: var(--st-ink); }
.cc__burger:focus-visible { outline: 2px solid var(--st-brand); outline-offset: 2px; }

/* ---- 窄屏（<1024）：侧栏退场，入口改挂顶栏菜单按钮 + 抽屉 ---- */
@media (max-width: 1023px) {
  .cc {
    --cc-top-inset: 12px;
    --cc-top-block-height: 42px;
    --cc-content-gutter: 16px;
    --cc-content-start: var(--cc-content-gutter);
    flex-direction: column;
    align-items: stretch;
    padding-inline: var(--cc-content-gutter);
  }
  .cc__rail-column { display: none; }
  .cc__top { transition: none; }
  /* 顶栏显示菜单按钮；功能区图标不展示，只留菜单按钮 + 标题 */
  .cc__burger { display: grid; }
  .cc__page-ico { display: none; }
  .cc__page-head { gap: 8px; padding-inline: 4px 10px; }
  .cc__user-trigger { justify-content: center; width: var(--cc-top-block-height); padding: 0; }
  .cc__avatar { width: 30px; height: 30px; }
  .cc__user-copy,
  .cc__user-chev { display: none; }
  /* 用户卡片：窄屏宽度自适应（位置由 JS 智能定位：放不下就翻转/夹取） */
  .cc__user-card { width: min(280px, calc(100vw - 24px)); }
}

@media (max-width: 639px) {
  .cc__body { --st-console-gap: 12px; }
}

</style>
