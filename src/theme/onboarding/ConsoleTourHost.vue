<template>
  <ConsoleTourOverlay
    v-if="active && currentStep"
    :step="currentStep"
    :index="index"
    :total="total"
    :ready="ready"
    :busy="busy"
    :target-rect="targetRect"
    :cursor="cursor"
    :ripple="ripple"
    :action-hint="actionHint"
    @next="next"
    @prev="prev"
    @skip="skip"
  />
</template>

<script setup lang="ts">
import { nextTick, onBeforeUnmount, onMounted, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useAnnouncementStore, useAuthStore, useSubscriptionStore } from '@/stores'
import type { User } from '@/types'
import { installTourSandbox, uninstallTourSandbox } from '@/composables/tourSandboxBridge'
import ConsoleTourOverlay from './ConsoleTourOverlay.vue'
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

let previousStatus: TourStatus | null = null
let autoTimer: ReturnType<typeof setTimeout> | null = null
let autoAttempted = false
let autoDisposed = false
let transitioning = false
let exiting = false
let preSandboxUser: User | null = null
let sandboxWatcher: ReturnType<typeof setInterval> | null = null
let sandboxClickHandler: ((event: MouseEvent) => void) | null = null
let sandboxExitTimer: ReturnType<typeof setTimeout> | null = null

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
    if (!isTourSandboxActive()) return
    // 最后一步停在快捷导入弹窗，让用户选完或关闭弹窗后再恢复真实数据。
    if (completed && document.querySelector('[data-tour="quick-import-options"]')) {
      armSandboxExitAfterImport()
    } else {
      void exitSandboxInPlace({ closeModals: true })
    }
  },
})
const { active, index, total, ready, busy, targetRect, cursor, ripple, actionHint, currentStep, start, next, prev, skip, stopSilently } = tour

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

async function closeAnyModal(): Promise<void> {
  const closer = document.querySelector<HTMLElement>('.modal-content .modal-close')
  if (closer) closer.click()
  const deadline = Date.now() + 1000
  while (Date.now() < deadline) {
    if (!document.querySelector('.modal-content')) return
    await sleep(50)
  }
}

function stopSandboxWatcher(): void {
  if (sandboxWatcher) {
    clearInterval(sandboxWatcher)
    sandboxWatcher = null
  }
  if (sandboxClickHandler) {
    window.removeEventListener('click', sandboxClickHandler, true)
    sandboxClickHandler = null
  }
}

/** 原地退出沙箱：卸载拦截、恢复用户缓存与偏好、重挂载当前页面取真实数据，不整页刷新。 */
async function exitSandboxInPlace(options: { closeModals?: boolean } = {}): Promise<void> {
  if (exiting) return
  exiting = true
  transitioning = true
  stopSandboxWatcher()
  if (sandboxExitTimer) {
    clearTimeout(sandboxExitTimer)
    sandboxExitTimer = null
  }
  try {
    if (options.closeModals) await closeAnyModal()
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
    try {
      await authStore.refreshUser()
    } catch {
      /* 保留恢复的缓存用户 */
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
    tourSandboxEpoch.value += 1
    await nextTick()
  } finally {
    exiting = false
    transitioning = false
  }
}

function armSandboxExitAfterImport(): void {
  if (sandboxWatcher) return
  let optionClicked = false
  sandboxClickHandler = (event: MouseEvent) => {
    const target = event.target
    if (!(target instanceof Element) || !target.closest('.quick-import__option')) return
    if (optionClicked) return
    optionClicked = true
    // 选完导入目标后让客户端协议/写入先完成，再原地恢复真实页面。
    sandboxExitTimer = setTimeout(() => {
      void exitSandboxInPlace({ closeModals: true })
    }, 1200)
  }
  window.addEventListener('click', sandboxClickHandler, true)
  sandboxWatcher = setInterval(() => {
    if (!isTourSandboxActive()) {
      stopSandboxWatcher()
      return
    }
    if (document.querySelector('[data-tour="quick-import-options"]')) return
    stopSandboxWatcher()
    if (!optionClicked) void exitSandboxInPlace({ closeModals: false })
  }, 200)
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

/** 进入沙箱并直接开始引导：安装内存数据适配器、切假账号、原地重挂载页面，不刷新整页。 */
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
  try {
    enterTourSandbox(userId)
    const installed = await installTourSandbox()
    if (!installed) {
      exitTourSandbox()
      preSandboxUser = null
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
  if (!isTourSandboxActive()) {
    void enterSandboxAndStart()
    return
  }
  void startTourNow()
}

async function checkAutoStart(): Promise<void> {
  if (autoAttempted || autoDisposed || active.value) return
  if (route.path !== '/dashboard' || !authStore.isAuthenticated) return
  const user = authStore.user
  if (!user || user.role === 'admin') return
  if (readTourStatus(user.id) !== null) return
  autoAttempted = true
  const deadline = Date.now() + 20000
  while (Date.now() < deadline && !autoDisposed && !active.value) {
    if (route.path !== '/dashboard') return
    if (!hasOpenDialog()) {
      await sleep(300)
      if (route.path === '/dashboard' && !hasOpenDialog() && !autoDisposed && !active.value) {
        if (!isTourSandboxActive()) await enterSandboxAndStart()
        else await startTourNow()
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
    void checkAutoStart()
  }, 3600)
}

let stopRouteWatch: (() => void) | null = null

onMounted(() => {
  if (isTourSandboxActive()) {
    autoAttempted = true
    // 引导中途刷新页面：数据沙箱已由 main.ts 安装，这里原地恢复真实数据，避免假数据滞留。
    void exitSandboxInPlace({ closeModals: true })
  } else {
    scheduleAutoCheck()
  }
  stopRouteWatch = watch(
    () => route.path,
    (path) => {
      if (path === '/dashboard' && !autoAttempted && !autoTimer && !isTourSandboxActive()) scheduleAutoCheck()
    },
  )
})

onBeforeUnmount(() => {
  autoDisposed = true
  if (autoTimer) {
    clearTimeout(autoTimer)
    autoTimer = null
  }
  if (sandboxExitTimer) {
    clearTimeout(sandboxExitTimer)
    sandboxExitTimer = null
  }
  stopSandboxWatcher()
  stopRouteWatch?.()
  stopSilently()
  if (isTourSandboxActive()) {
    void uninstallTourSandbox()
    exitTourSandbox()
  }
})

defineExpose({ startTour })
</script>
