<template>
  <ConsoleTourRunner v-if="runnerMounted" ref="runnerRef" />
</template>

<script setup lang="ts">
import { defineAsyncComponent, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { useAuthStore } from '@/stores/auth'
import {
  isTourSandboxActive,
  readTourStatus,
  writeTourStatus,
} from './guideState'
import {
  registerTourEntryHandlers,
  tourEntryState,
  TOUR_ENTRY_DURATION_MS,
} from './tourEntry'

// 引导入口（Dashboard 顶部的提示卡）必须随首帧出现：
// 宿主本身只保留倒计时 / 入口状态（很轻），真正用到 driver.js、蒙层与沙箱数据的
// 运行器等用户真的点「开始引导」时再异步加载。
const ConsoleTourRunner = defineAsyncComponent(() => import('./ConsoleTourRunner.vue'))

const route = useRoute()
const authStore = useAuthStore()

const runnerRef = ref<{ startTour(): void } | null>(null)
const runnerMounted = ref(false)
const pendingRunnerStart = ref(false)

let disposed = false
let unregisterEntryHandlers: (() => void) | null = null
let stopAuthWatch: (() => void) | null = null
let stopRouteWatch: (() => void) | null = null
let countdownRaf = 0
let countdownRemaining = TOUR_ENTRY_DURATION_MS
let countdownLastFrame = 0
let lastDialogCheckAt = 0
let dialogOpen = false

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
  if (disposed || isTourSandboxActive() || tourEntryState.visible) return false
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
  tourEntryState.secondsLeft = Math.ceil(TOUR_ENTRY_DURATION_MS / 1000)
  countdownRemaining = TOUR_ENTRY_DURATION_MS
  stopEntryCountdown()
  countdownRaf = requestAnimationFrame(tickEntryCountdown)
}

function syncEntry(): void {
  if (disposed || tourEntryState.visible || isTourSandboxActive()) return
  if (readTourStatus() !== null) return
  if (canOfferEntry()) showEntry()
}

function launchRunner(): void {
  if (runnerMounted.value && runnerRef.value) {
    runnerRef.value.startTour()
    return
  }
  pendingRunnerStart.value = true
  runnerMounted.value = true
  void nextTick(() => {
    if (pendingRunnerStart.value && runnerRef.value) {
      pendingRunnerStart.value = false
      runnerRef.value.startTour()
    }
  })
}

watch(runnerRef, (runner) => {
  if (runner && pendingRunnerStart.value) {
    pendingRunnerStart.value = false
    runner.startTour()
  }
})

function onEntryAccept(): void {
  if (!tourEntryState.visible) return
  hideEntry()
  launchRunner()
}

function startTour(): void {
  hideEntry()
  launchRunner()
}

onMounted(() => {
  unregisterEntryHandlers = registerTourEntryHandlers({ accept: onEntryAccept, decline: onEntryDecline })
  if (isTourSandboxActive()) {
    hideEntry()
    // 引导中途刷新页面：交给运行器原地恢复真实数据，避免假数据滞留。
    runnerMounted.value = true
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
})

defineExpose({ startTour })
</script>
