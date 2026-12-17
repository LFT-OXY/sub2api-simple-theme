<template>
  <ConsoleTourOverlay
    v-if="active && currentStep"
    :step="currentStep"
    :index="index"
    :total="total"
    :ready="ready"
    :busy="busy"
    :target-rect="targetRect"
    :target-kind="targetKind"
    :cursor="cursor"
    :ripple="ripple"
    @next="next"
    @prev="prev"
    @skip="skip"
  />
</template>

<script setup lang="ts">
import { nextTick, onBeforeUnmount, onMounted, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useAnnouncementStore, useAuthStore, useSubscriptionStore } from '@/stores'
import type { User, UserAnnouncement, UserSubscription } from '@/types'
import { installTourSandbox, uninstallTourSandbox } from '@/composables/tourSandboxBridge'
import ConsoleTourOverlay from './ConsoleTourOverlay.vue'
import { useConsoleTour } from './useConsoleTour'
import {
  enterTourSandbox,
  exitTourSandbox,
  isTourSandboxActive,
  readTourStatus,
  tourSandboxEpoch,
  writeTourStatus,
  type TourStatus,
} from './guideState'
import {
  registerTourEntryHandlers,
  tourEntryState,
  TOUR_ENTRY_DURATION_MS,
} from './tourEntry'

const route = useRoute()
const router = useRouter()
const authStore = useAuthStore()
const announcementStore = useAnnouncementStore()
const subscriptionStore = useSubscriptionStore()

let previousStatus: TourStatus | null = null
let disposed = false
let transitioning = false
let exiting = false
let preSandboxUser: User | null = null
let preSandboxAnnouncements: UserAnnouncement[] | null = null
let preSandboxSubscriptions: UserSubscription[] | null = null
let unregisterEntryHandlers: (() => void) | null = null
let stopAuthWatch: (() => void) | null = null
let stopRouteWatch: (() => void) | null = null
let countdownRaf = 0
let countdownRemaining = TOUR_ENTRY_DURATION_MS
let countdownLastFrame = 0
let lastDialogCheckAt = 0
let dialogOpen = false

const tour = useConsoleTour({
  onClose: ({ completed }) => {
    if (completed) writeTourStatus('completed')
    else if (previousStatus !== 'completed') writeTourStatus('skipped')
    previousStatus = null
    // 点击「完成」或「跳过」的那一刻立即回到用户真实页面（关闭演示弹窗、卸载沙箱、原地重挂当前页）
    if (isTourSandboxActive()) {
      void exitSandboxInPlace({ closeModals: true })
    }
  },
})
const { active, index, total, ready, busy, targetRect, targetKind, cursor, ripple, currentStep, start, next, prev, skip, stopSilently } = tour

function hasOpenDialog(): boolean {
  const nodes = document.querySelectorAll<HTMLElement>(
    '[role="dialog"], [role="alertdialog"], .modal-content--simple, .ann-modal__panel',
  )
  for (const el of nodes) {
    if (el.closest('.st-tour-card') || el.closest('.tour-entry')) continue
    const rect = el.getBoundingClientRect()
    if (rect.width <= 0 || rect.height <= 0) continue
    const style = window.getComputedStyle(el)
    if (style.visibility === 'hidden' || style.display === 'none' || style.pointerEvents === 'none') continue
    return true
  }
  return false
}

function closeAnyModal(): void {
  const closer = document.querySelector<HTMLElement>('.modal-content .modal-close')
  if (closer) closer.click()
}

/** 原地退出沙箱：先恢复缓存页面与偏好并重挂当前页，再后台刷新真实数据，避免闪帧。 */
async function exitSandboxInPlace(options: { closeModals?: boolean } = {}): Promise<void> {
  if (exiting) return
  exiting = true
  transitioning = true
  try {
    if (options.closeModals) closeAnyModal()
    await uninstallTourSandbox()
    exitTourSandbox()
    if (preSandboxUser) {
      authStore.user = preSandboxUser
      preSandboxUser = null
    } else {
      try {
        const raw = localStorage.getItem('auth_user')
        if (raw) authStore.user = JSON.parse(raw) as User
      } catch {
        /* ignore */
      }
    }
    if (preSandboxAnnouncements) {
      announcementStore.announcements = preSandboxAnnouncements
      preSandboxAnnouncements = null
    }
    if (preSandboxSubscriptions) {
      subscriptionStore.activeSubscriptions = preSandboxSubscriptions
      preSandboxSubscriptions = null
    }
    tourSandboxEpoch.value += 1
    await nextTick()
    // 真实页面帧已经排好，再异步刷新真实接口数据
    void authStore.refreshUser().catch(() => {})
    void announcementStore.fetchAnnouncements(true).catch(() => {})
    void subscriptionStore.fetchActiveSubscriptions(true).catch(() => {})
  } finally {
    exiting = false
    transitioning = false
  }
}

function stopEntryCountdown(): void {
  if (countdownRaf) cancelAnimationFrame(countdownRaf)
  countdownRaf = 0
  countdownLastFrame = 0
  lastDialogCheckAt = 0
  dialogOpen = false
}

function hideEntry(): void {
  tourEntryState.visible = false
  stopEntryCountdown()
}

function canOfferEntry(): boolean {
  if (disposed || active.value || isTourSandboxActive() || tourEntryState.visible) return false
  if (!authStore.isAuthenticated) return false
  const user = authStore.user
  if (!user || user.role === 'admin') return false
  return readTourStatus() === null
}

/** 用户主动点「暂不」/ 关闭 / Esc：记为已跳过，之后不再自动提示。 */
function onEntryDecline(): void {
  if (!tourEntryState.visible) return
  hideEntry()
  writeTourStatus('skipped')
}

/** 倒计时结束：本次只收起入口，不落状态；下次进入仪表盘仍会重新提示。 */
function onEntryExpire(): void {
  if (!tourEntryState.visible) return
  hideEntry()
}

function tickEntryCountdown(now: number): void {
  if (!tourEntryState.visible) {
    countdownRaf = 0
    return
  }
  if (!countdownLastFrame) countdownLastFrame = now
  const delta = Math.min(now - countdownLastFrame, 100)
  countdownLastFrame = now
  if (!lastDialogCheckAt || now - lastDialogCheckAt >= 200) {
    lastDialogCheckAt = now
    dialogOpen = hasOpenDialog()
  }
  // 只在仪表盘可见且没有公告/弹窗遮挡时计时；离开页面或文档隐藏时暂停，剩余时间不浪费
  const counting = route.path === '/dashboard'
    && !dialogOpen
    && document.visibilityState !== 'hidden'
  if (counting) {
    countdownRemaining = Math.max(0, countdownRemaining - delta)
    tourEntryState.progress = TOUR_ENTRY_DURATION_MS > 0
      ? (countdownRemaining / TOUR_ENTRY_DURATION_MS) * 100
      : 0
    tourEntryState.secondsLeft = Math.max(1, Math.ceil(countdownRemaining / 1000))
    if (countdownRemaining <= 0) {
      onEntryExpire()
      return
    }
  }
  countdownRaf = requestAnimationFrame(tickEntryCountdown)
}

/** 首次进入控制台时在常用入口位置点亮引导入口；进入页面立即显示，不等待定时器。 */
function showEntry(): void {
  if (!canOfferEntry()) return
  tourEntryState.visible = true
  tourEntryState.progress = 100
  tourEntryState.secondsLeft = Math.ceil(TOUR_ENTRY_DURATION_MS / 1000)
  countdownRemaining = TOUR_ENTRY_DURATION_MS
  stopEntryCountdown()
  countdownRaf = requestAnimationFrame(tickEntryCountdown)
}

function syncEntry(): void {
  if (disposed || tourEntryState.visible || active.value || isTourSandboxActive()) return
  if (readTourStatus() !== null) return
  if (canOfferEntry()) showEntry()
}

function onEntryAccept(): void {
  if (!tourEntryState.visible || transitioning || active.value) return
  hideEntry()
  void enterSandboxAndStart()
}

async function startTourNow(): Promise<void> {
  if (active.value) return
  const prev = readTourStatus()
  previousStatus = prev
  if (prev !== 'completed') writeTourStatus('started')
  await start()
}

/** 进入沙箱并直接开始引导：运行时安装数据适配器、切假账号、原地重挂页面，不刷新整页。 */
async function enterSandboxAndStart(): Promise<void> {
  if (transitioning || active.value || exiting) return
  if (isTourSandboxActive()) {
    await startTourNow()
    return
  }
  const userId = authStore.user?.id
  if (userId == null) return
  transitioning = true
  preSandboxUser = authStore.user ? { ...authStore.user } : null
  preSandboxAnnouncements = announcementStore.announcements.map((item) => ({ ...item }))
  preSandboxSubscriptions = subscriptionStore.activeSubscriptions.map((item) => ({ ...item }))
  try {
    enterTourSandbox()
    const installed = await installTourSandbox()
    if (!installed) {
      exitTourSandbox()
      preSandboxUser = null
      preSandboxAnnouncements = null
      preSandboxSubscriptions = null
      return
    }
    try {
      await authStore.refreshUser()
    } catch {
      /* ignore */
    }
    try {
      await announcementStore.fetchAnnouncements(true)
    } catch {
      /* ignore */
    }
    try {
      await subscriptionStore.fetchActiveSubscriptions(true)
    } catch {
      /* ignore */
    }
    if (route.path !== '/dashboard') {
      await router.replace('/dashboard')
      await nextTick()
    } else {
      tourSandboxEpoch.value += 1
      await nextTick()
    }
    await startTourNow()
  } finally {
    transitioning = false
  }
}

function startTour(): void {
  if (active.value || transitioning || exiting) return
  hideEntry()
  if (!isTourSandboxActive()) {
    void enterSandboxAndStart()
    return
  }
  void startTourNow()
}

onMounted(() => {
  unregisterEntryHandlers = registerTourEntryHandlers({ accept: onEntryAccept, decline: onEntryDecline })
  if (isTourSandboxActive()) {
    hideEntry()
    // 引导中途刷新页面：主入口已临时安装沙箱，这里原地恢复真实数据，避免假数据滞留。
    void exitSandboxInPlace({ closeModals: true })
  } else {
    syncEntry()
  }
  stopAuthWatch = watch(
    () => [authStore.isAuthenticated, authStore.user?.id] as const,
    () => {
      syncEntry()
    },
  )
  stopRouteWatch = watch(
    () => route.path,
    (path) => {
      // 倒计时结束只收起本次入口；下一次进入仪表盘时若状态仍为空，重新亮起
      if (path === '/dashboard') syncEntry()
    },
  )
})

onBeforeUnmount(() => {
  disposed = true
  hideEntry()
  unregisterEntryHandlers?.()
  unregisterEntryHandlers = null
  stopAuthWatch?.()
  stopRouteWatch?.()
  stopSilently()
  if (isTourSandboxActive()) {
    void uninstallTourSandbox()
    exitTourSandbox()
  }
})

defineExpose({ startTour })
</script>
