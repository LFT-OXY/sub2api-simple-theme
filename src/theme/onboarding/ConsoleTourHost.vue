<template>
  <ConsoleTourPrompt
    v-if="promptVisible"
    @accept="onPromptAccept"
    @decline="onPromptDecline"
  />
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
import { nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useAnnouncementStore, useAuthStore, useSubscriptionStore } from '@/stores'
import type { User, UserAnnouncement, UserSubscription } from '@/types'
import { installTourSandbox, uninstallTourSandbox } from '@/composables/tourSandboxBridge'
import ConsoleTourOverlay from './ConsoleTourOverlay.vue'
import ConsoleTourPrompt from './ConsoleTourPrompt.vue'
import { useConsoleTour } from './useConsoleTour'
import {
  enterTourSandbox,
  exitTourSandbox,
  isTourSandboxActive,
  readTourStatus,
  tourOwnerUserId,
  tourSandboxEpoch,
  writeTourStatus,
  type TourStatus,
} from './guideState'

const route = useRoute()
const router = useRouter()
const authStore = useAuthStore()
const announcementStore = useAnnouncementStore()
const subscriptionStore = useSubscriptionStore()

const promptVisible = ref(false)
let previousStatus: TourStatus | null = null
let autoTimer: ReturnType<typeof setTimeout> | null = null
let autoAttempted = false
let autoDisposed = false
let transitioning = false
let exiting = false
let preSandboxUser: User | null = null
let preSandboxAnnouncements: UserAnnouncement[] | null = null
let preSandboxSubscriptions: UserSubscription[] | null = null

function ownerUserId(): number | string | null {
  return tourOwnerUserId() ?? authStore.user?.id ?? null
}

const tour = useConsoleTour({
  onClose: ({ completed }) => {
    const userId = ownerUserId()
    if (userId != null) {
      if (completed) writeTourStatus(userId, 'completed')
      else if (previousStatus !== 'completed') writeTourStatus(userId, 'skipped')
    }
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
    if (el.closest('.st-tour-card')) continue
    const rect = el.getBoundingClientRect()
    if (rect.width <= 0 || rect.height <= 0) continue
    const style = window.getComputedStyle(el)
    if (style.visibility === 'hidden' || style.display === 'none' || style.pointerEvents === 'none') continue
    return true
  }
  return false
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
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

async function startTourNow(): Promise<void> {
  if (active.value) return
  const userId = ownerUserId()
  if (userId == null) return
  const prev = readTourStatus(userId)
  previousStatus = prev
  if (prev !== 'completed') writeTourStatus(userId, 'started')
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
    enterTourSandbox(userId)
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
  promptVisible.value = false
  if (!isTourSandboxActive()) {
    void enterSandboxAndStart()
    return
  }
  void startTourNow()
}

function onPromptAccept(): void {
  if (!promptVisible.value) return
  promptVisible.value = false
  void enterSandboxAndStart()
}

function onPromptDecline(): void {
  if (!promptVisible.value) return
  promptVisible.value = false
  const userId = ownerUserId()
  if (userId != null) writeTourStatus(userId, 'skipped')
}

/** 首次进入仪表盘时只询问一次，用户明确同意后才进入沙箱引导；拒绝后不再自动询问。 */
async function checkFirstVisit(): Promise<void> {
  if (autoAttempted || autoDisposed || active.value || promptVisible.value) return
  if (route.path !== '/dashboard' || !authStore.isAuthenticated) return
  const user = authStore.user
  if (!user || user.role === 'admin') return
  if (readTourStatus(user.id) !== null) return
  autoAttempted = true
  const deadline = Date.now() + 20000
  while (Date.now() < deadline && !autoDisposed && !active.value && !promptVisible.value) {
    if (route.path !== '/dashboard') return
    if (!hasOpenDialog()) {
      await sleep(300)
      if (
        route.path === '/dashboard'
        && !hasOpenDialog()
        && !autoDisposed
        && !active.value
        && authStore.isAuthenticated
        && readTourStatus(user.id) === null
      ) {
        promptVisible.value = true
      }
      return
    }
    await sleep(320)
  }
}

function scheduleAutoCheck(): void {
  if (isTourSandboxActive()) return
  if (autoTimer) clearTimeout(autoTimer)
  autoTimer = setTimeout(() => {
    autoTimer = null
    void checkFirstVisit()
  }, 3600)
}

let stopRouteWatch: (() => void) | null = null

onMounted(() => {
  if (isTourSandboxActive()) {
    autoAttempted = true
    // 引导中途刷新页面：主入口已临时安装沙箱，这里原地恢复真实数据，避免假数据滞留。
    void exitSandboxInPlace({ closeModals: true })
  } else {
    scheduleAutoCheck()
  }
  stopRouteWatch = watch(
    () => route.path,
    (path) => {
      if (promptVisible.value && path !== '/dashboard') promptVisible.value = false
      if (path === '/dashboard' && !autoAttempted && !autoTimer && !isTourSandboxActive()) scheduleAutoCheck()
    },
  )
})

onBeforeUnmount(() => {
  autoDisposed = true
  promptVisible.value = false
  if (autoTimer) {
    clearTimeout(autoTimer)
    autoTimer = null
  }
  stopRouteWatch?.()
  stopSilently()
  if (isTourSandboxActive()) {
    void uninstallTourSandbox()
    exitTourSandbox()
  }
})

defineExpose({ startTour })
</script>
