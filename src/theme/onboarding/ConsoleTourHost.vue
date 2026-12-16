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
import { onBeforeUnmount, onMounted, watch } from 'vue'
import { useRoute } from 'vue-router'
import { useAuthStore } from '@/stores'
import ConsoleTourOverlay from './ConsoleTourOverlay.vue'
import { useConsoleTour } from './useConsoleTour'
import {
  consumePendingTourStart,
  enterTourSandbox,
  exitTourSandbox,
  isTourSandboxActive,
  readTourStatus,
  tourOwnerUserId,
  writeTourStatus,
  type TourStatus,
} from './guideState'

const route = useRoute()
const authStore = useAuthStore()

let previousStatus: TourStatus | null = null
let autoTimer: ReturnType<typeof setTimeout> | null = null
let pendingTimer: ReturnType<typeof setTimeout> | null = null
let autoAttempted = false
let autoDisposed = false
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
      exitSandboxAndReload()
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

function exitSandboxAndReload(): void {
  stopSandboxWatcher()
  exitTourSandbox()
  window.location.reload()
}

function armSandboxExitAfterImport(): void {
  if (sandboxWatcher) return
  let optionClicked = false
  sandboxClickHandler = (event: MouseEvent) => {
    const target = event.target
    if (!(target instanceof Element) || !target.closest('.quick-import__option')) return
    if (optionClicked) return
    optionClicked = true
    // 选完导入目标后让客户端协议/写入先完成，再退出沙箱恢复真实页面。
    sandboxExitTimer = setTimeout(() => {
      exitSandboxAndReload()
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
    if (!optionClicked) exitSandboxAndReload()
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

function startTour(): void {
  if (active.value) return
  if (!isTourSandboxActive()) {
    const userId = authStore.user?.id
    if (userId == null) return
    enterTourSandbox(userId)
    window.location.reload()
    return
  }
  void startTourNow()
}

function schedulePendingStart(): void {
  if (pendingTimer) clearTimeout(pendingTimer)
  pendingTimer = setTimeout(() => {
    pendingTimer = null
    void startPendingTour()
  }, 750)
}

async function startPendingTour(): Promise<void> {
  if (autoDisposed || active.value) return
  const deadline = Date.now() + 5000
  while (Date.now() < deadline && !autoDisposed && !active.value) {
    if (!hasOpenDialog()) {
      await sleep(220)
      if (!hasOpenDialog() && !autoDisposed && !active.value) {
        await startTourNow()
      }
      return
    }
    await sleep(250)
  }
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
        if (!isTourSandboxActive()) {
          enterTourSandbox(user.id)
          window.location.reload()
        } else {
          await startTourNow()
        }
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
    if (consumePendingTourStart()) {
      schedulePendingStart()
    } else {
      // 刷新或误入沙箱：恢复真实数据，避免把假数据留在页面上。
      exitSandboxAndReload()
      return
    }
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
  if (pendingTimer) {
    clearTimeout(pendingTimer)
    pendingTimer = null
  }
  if (sandboxExitTimer) {
    clearTimeout(sandboxExitTimer)
    sandboxExitTimer = null
  }
  stopSandboxWatcher()
  stopRouteWatch?.()
  stopSilently()
})

defineExpose({ startTour })
</script>
