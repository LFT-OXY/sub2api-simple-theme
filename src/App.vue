<script setup lang="ts">
import { RouterView, useRouter, useRoute } from 'vue-router'
import { computed, defineAsyncComponent, onMounted, onBeforeUnmount, ref, watch } from 'vue'
import NavigationProgress from '@/theme/components/common/NavigationProgress.vue'
import { resolveRouteDocumentTitle } from '@/router/title'
import { useAppStore } from '@/stores/app'
import { useAuthStore } from '@/stores/auth'
import { getSetupStatus } from '@/utils/setupStatus'
import type { CustomMenuItem } from '@/types'
import { updateFavicon } from '@/utils/branding'
import { FeatureFlags, isFeatureFlagEnabled } from '@/utils/featureFlags'
import { resolveBillingCapability } from '@/utils/siteBillingMode'
import { tourSandboxEpoch } from '@/theme/onboarding/guideState'

// 首屏关键路径外的重组件按需加载：
// - ConsoleShell 只在登录后的控制台路由渲染，公共页不下载；
// - AnnouncementPopup 只在真有待弹公告时下载（marked + DOMPurify 不进首屏）；
// - AdminComplianceDialog 只在管理端路由下载。
const ConsoleShell = defineAsyncComponent(() => import('@/theme/components/shell/ConsoleShell.vue'))
const AnnouncementPopup = defineAsyncComponent(() => import('@/theme/components/common/AnnouncementPopup.vue'))
const AdminComplianceDialog = defineAsyncComponent(() => import('@/upstream/components/admin/AdminComplianceDialog.vue'))
// Toast 只在第一次出现提示时加载；首屏不下载它的组件与样式。
const Toast = defineAsyncComponent(() => import('@/theme/components/common/Toast.vue'))

const router = useRouter()
const route = useRoute()
const appStore = useAppStore()
const authStore = useAuthStore()
/** 控制台：登录 + 控制台路由（含公开的模型广场）时，由 App 提供常驻外壳。
    桌面端侧栏常驻；窄屏侧栏隐藏、入口挂顶栏菜单按钮 + 抽屉（见 ConsoleShell）。 */
const CONSOLE_ROUTE_NAMES = new Set(['ModelPlaza', 'UserAvailableChannels'])

/**
 * 是否套用户端控制台外壳（ConsoleShell）。
 *
 * 管理端（requiresAdmin）页面自带 AppLayout（管理侧栏 + 顶栏），绝不能再套一层用户端外壳，
 * 否则会出现双壳：.st-root 的令牌、compat 层、body:has(.st-root) 的弹窗/滚动条规则
 * 会全部命中管理端，同时 BaseDialog 也会把管理端弹窗误判成用户端弹窗。
 */
const consoleChrome = computed(
  () =>
    !!authStore?.isAuthenticated &&
    route.meta?.requiresAdmin !== true &&
    !String(route.path ?? '').startsWith('/admin') &&
    (route.meta?.requiresAuth === true || CONSOLE_ROUTE_NAMES.has(String(route.name ?? ''))),
)

// 公告与订阅 store 都不参与首屏渲染：动态按需加载，避免把两份 store 代码压进入口包。
type SubscriptionStore = ReturnType<typeof import('@/stores/subscriptions')['useSubscriptionStore']>
type AnnouncementStore = ReturnType<typeof import('@/stores/announcements')['useAnnouncementStore']>
let subscriptionStore: SubscriptionStore | null = null
let subscriptionStorePromise: Promise<SubscriptionStore> | null = null
function ensureSubscriptionStore(): Promise<SubscriptionStore> {
  if (subscriptionStore) return Promise.resolve(subscriptionStore)
  if (!subscriptionStorePromise) {
    subscriptionStorePromise = import('@/stores/subscriptions').then((mod) => {
      subscriptionStore = mod.useSubscriptionStore()
      return subscriptionStore
    })
  }
  return subscriptionStorePromise
}
let announcementStore: AnnouncementStore | null = null
let announcementStorePromise: Promise<AnnouncementStore> | null = null
function ensureAnnouncementStore(): Promise<AnnouncementStore> {
  if (announcementStore) return Promise.resolve(announcementStore)
  if (!announcementStorePromise) {
    announcementStorePromise = import('@/stores/announcements').then((mod) => {
      announcementStore = mod.useAnnouncementStore()
      watch(
        () => announcementStore?.currentPopup ?? null,
        (popup) => { if (popup) announcementPopupMounted.value = true },
        { immediate: true },
      )
      return announcementStore
    })
  }
  return announcementStorePromise
}
// 管理端 / 安装向导的 Tailwind 样式独立成包，按路由加载，不拖累用户端首屏 CSS。
let adminStylesPromise: Promise<unknown> | null = null
function ensureAdminStyles() {
  if (!adminStylesPromise) {
    // 管理端/安装向导需要同时补回全局滚动条样式（用户端走 theme-ui-core 分片自带）。
    adminStylesPromise = Promise.all([
      import('@/style-admin.css'),
      import('@/theme/styles/scrollbar.css'),
    ])
  }
  return adminStylesPromise
}

const announcementPopupMounted = ref(false)
// 非控制台页面把内容渲染放到首帧之后的一个任务里：先让入口脚本与样式稳定，
// 内容（Home/Login/模型广场）在下一帧渲染，避免首帧渲染任务把入口包整段算进 FCP 关键路径。
const contentReady = ref(false)
// Toast 懒挂载：存在提示时才实例化。
const toastMounted = ref(false)
watch(() => appStore.toasts.length, (count) => { if (count > 0) toastMounted.value = true }, { immediate: true })

// 管理端 store 只在管理员登录时按需加载，普通用户入口包不包含它们。
type ComplianceStore = ReturnType<typeof import('@/stores/adminCompliance')['useAdminComplianceStore']>
let complianceStore: ComplianceStore | null = null
const adminCustomMenuItems = ref<CustomMenuItem[]>([])
let adminMenuWatchStop: (() => void) | null = null
async function loadComplianceStore(): Promise<ComplianceStore> {
  if (!complianceStore) {
    const { useAdminComplianceStore } = await import('@/stores/adminCompliance')
    complianceStore = useAdminComplianceStore()
  }
  return complianceStore
}
async function syncAdminStores(isAdmin: boolean): Promise<void> {
  if (!isAdmin) {
    adminCustomMenuItems.value = []
    adminMenuWatchStop?.()
    adminMenuWatchStop = null
    complianceStore?.reset()
    return
  }
  const { useAdminSettingsStore } = await import('@/stores/adminSettings')
  const settingsStore = useAdminSettingsStore()
  adminCustomMenuItems.value = settingsStore.customMenuItems
  adminMenuWatchStop?.()
  adminMenuWatchStop = watch(() => settingsStore.customMenuItems, (items) => {
    adminCustomMenuItems.value = items
  }, { deep: true })
  try {
    const store = await loadComplianceStore()
    await store.fetchStatus()
  } catch (error) {
    console.error('Failed to fetch admin compliance status:', error)
  }
}

function updateDocumentTitle() {
  const customMenuItems = [
    ...(appStore.cachedPublicSettings?.custom_menu_items ?? []),
    ...(authStore.isAdmin ? adminCustomMenuItems.value : []),
  ]
  const billing = resolveBillingCapability(appStore.cachedPublicSettings)
  document.title = resolveRouteDocumentTitle(route, appStore.siteName, customMenuItems, {
    billingMode: billing.mode,
    billingCenterKey: billing.billingCenterKey,
  })
}

// Watch for site settings changes and update favicon/title
watch(
  () => appStore.siteLogo,
  (newLogo) => {
    if (newLogo) {
      updateFavicon(newLogo)
    }
  },
  { immediate: true }
)

watch(
  [
    () => route.fullPath,
    () => route.meta.title,
    () => route.meta.titleKey,
    () => appStore.siteName,
    () => appStore.cachedPublicSettings?.custom_menu_items,
    () => appStore.cachedPublicSettings?.payment_enabled,
    () => appStore.cachedPublicSettings?.subscription_enabled,
    () => appStore.cachedPublicSettings?.payment_balance_disabled,
    () => appStore.cachedPublicSettings?.purchase_subscription_enabled,
    () => authStore.isAdmin,
    () => adminCustomMenuItems.value,
  ],
  updateDocumentTitle,
  { deep: true }
)

// Watch for authentication state and manage subscription data + announcements
function onVisibilityChange() {
  if (document.visibilityState === 'visible' && authStore.isAuthenticated) {
    announcementStore?.fetchAnnouncements()
  }
}

function onAdminComplianceRequired(event: Event) {
  const detail = (event as CustomEvent<Record<string, string>>).detail || {}
  void loadComplianceStore().then((store) => store.requireAcknowledgement(detail)).catch(() => {})
}

// 订阅功能开关（opt-out）。关闭后不再预加载/轮询订阅接口；开关在登录后才到达时补启动，反向则清空。
const subscriptionFeatureEnabled = computed(() => isFeatureFlagEnabled(FeatureFlags.subscription))

function startSubscriptionSync(store: SubscriptionStore) {
  store.fetchActiveSubscriptions().catch((error) => {
    console.error('Failed to preload subscriptions:', error)
  })
  store.startPolling()
}

/** 只有管理端顶栏与计费页面在首屏用订阅数据；其它控制台页面不再无谓预加载。 */
function routeNeedsSubscriptionSync(): boolean {
  const path = route.path || ''
  if (route.meta?.requiresAdmin === true || path.startsWith('/admin')) return true
  return (
    path === '/topup' ||
    path === '/topup/balance' ||
    path === '/subscriptions' ||
    path === '/purchase' ||
    path.startsWith('/payment/')
  )
}

function syncSubscriptionsForRoute() {
  if (!authStore.isAuthenticated) return
  if (!subscriptionFeatureEnabled.value) {
    subscriptionStore?.clear()
    return
  }
  if (!routeNeedsSubscriptionSync()) return
  void ensureSubscriptionStore().then((store) => {
    if (!authStore.isAuthenticated || !subscriptionFeatureEnabled.value || !routeNeedsSubscriptionSync()) return
    startSubscriptionSync(store)
  })
}

watch(subscriptionFeatureEnabled, () => {
  syncSubscriptionsForRoute()
})
watch(() => route.path, () => {
  syncSubscriptionsForRoute()
})

watch(
  () => authStore.isAuthenticated,
  (isAuthenticated, oldValue) => {
    if (isAuthenticated) {
      void syncAdminStores(authStore.isAdmin)

      // User logged in: 只有当前路由需要订阅数据时才预加载并轮询。
      syncSubscriptionsForRoute()

      // 公告在首帧之后按需加载 store；新登录延迟 3s 强制拉取，刷新恢复立即拉取。
      const isNewLogin = oldValue === false
      window.requestAnimationFrame(() => window.setTimeout(() => {
        void ensureAnnouncementStore().then((store) => {
          if (!authStore.isAuthenticated) return
          if (isNewLogin) setTimeout(() => store.fetchAnnouncements(true), 3000)
          else store.fetchAnnouncements()
          document.addEventListener('visibilitychange', onVisibilityChange)
        }).catch(() => {})
      }, 0))
    } else {
      // User logged out: clear data and stop polling
      subscriptionStore?.clear()
      announcementStore?.reset()
      adminCustomMenuItems.value = []
      adminMenuWatchStop?.()
      adminMenuWatchStop = null
      complianceStore?.reset()
      document.removeEventListener('visibilitychange', onVisibilityChange)
    }
  },
  { immediate: true }
)

// Route change trigger (throttled by store)
router.afterEach(() => {
  if (authStore.isAuthenticated && announcementStore) {
    announcementStore.fetchAnnouncements()
  }
})

watch(
  () => route.fullPath,
  () => {
    if (route.meta?.requiresAdmin === true || route.path === '/setup') void ensureAdminStyles()
  },
  { immediate: true },
)

onBeforeUnmount(() => {
  document.removeEventListener('visibilitychange', onVisibilityChange)
  window.removeEventListener('admin-compliance-required', onAdminComplianceRequired)
})

onMounted(async () => {
  window.requestAnimationFrame(() => { contentReady.value = true })
  window.addEventListener('admin-compliance-required', onAdminComplianceRequired)

  // Check if setup is needed
  try {
    const status = await getSetupStatus()
    if (status.needs_setup && route.path !== '/setup') {
      router.replace('/setup')
      return
    }
  } catch {
    // If setup endpoint fails, assume normal mode and continue
  }

  // Load public settings into appStore (will be cached for other components)
  await appStore.fetchPublicSettings()

  // Re-resolve document title now that site settings are available
  updateDocumentTitle()
})
</script>

<template>
  <NavigationProgress />
  <!-- PC 控制台外壳放在路由之外：切页时导航不重挂载，滑块/过渡才能连续 -->
  <template v-if="contentReady">
    <ConsoleShell v-if="consoleChrome">
      <RouterView :key="tourSandboxEpoch" />
    </ConsoleShell>
    <RouterView v-else :key="tourSandboxEpoch" />
  </template>
  <Toast v-if="toastMounted" />
  <AnnouncementPopup v-if="announcementPopupMounted" />
  <AdminComplianceDialog v-if="route.meta.requiresAdmin === true" />
</template>
