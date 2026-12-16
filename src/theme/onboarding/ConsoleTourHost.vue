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
import { bindGuideStarter } from './useConsoleTour'
import { useConsoleTour } from './useConsoleTour'
import { readGuideStatus, writeGuideStatus, type GuideStatus } from './guideState'

const route = useRoute()
const authStore = useAuthStore()

let previousStatus: GuideStatus | null = null

const tour = useConsoleTour({
  onClose: ({ guideId, completed }) => {
    const userId = authStore.user?.id
    if (userId != null) {
      if (completed) writeGuideStatus(userId, guideId, 'completed')
      else if (previousStatus !== 'completed') writeGuideStatus(userId, guideId, 'skipped')
    }
    previousStatus = null
  },
})
const { active, index, total, ready, busy, targetRect, cursor, ripple, actionHint, currentStep, startGuide, next, prev, skip, stopSilently } = tour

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

async function startTour(guideId: string): Promise<void> {
  if (active.value) return
  const userId = authStore.user?.id
  if (userId == null) return
  const prev = readGuideStatus(userId, guideId)
  previousStatus = prev
  if (prev !== 'completed') writeGuideStatus(userId, guideId, 'started')
  await startGuide(guideId)
}

let autoTimer: ReturnType<typeof setTimeout> | null = null
let autoAttempted = false
let autoDisposed = false

async function checkAutoStart(): Promise<void> {
  if (autoAttempted || autoDisposed || active.value) return
  if (route.path !== '/dashboard' || !authStore.isAuthenticated) return
  const user = authStore.user
  if (!user || user.role === 'admin') return
  if (readGuideStatus(user.id, 'basic') !== null) return
  autoAttempted = true
  const deadline = Date.now() + 20000
  while (Date.now() < deadline && !autoDisposed && !active.value) {
    if (route.path !== '/dashboard') return
    if (!hasOpenDialog()) {
      await sleep(300)
      if (route.path === '/dashboard' && !hasOpenDialog() && !autoDisposed && !active.value) {
        await startTour('basic')
      }
      return
    }
    await sleep(320)
  }
}

function scheduleAutoCheck(): void {
  if (autoTimer) clearTimeout(autoTimer)
  autoTimer = setTimeout(() => {
    autoTimer = null
    void checkAutoStart()
  }, 3600)
}

let stopRouteWatch: (() => void) | null = null

onMounted(() => {
  bindGuideStarter((guideId) => {
    void startTour(guideId)
  })
  scheduleAutoCheck()
  stopRouteWatch = watch(
    () => route.path,
    (path) => {
      if (path === '/dashboard' && !autoAttempted && !autoTimer) scheduleAutoCheck()
    },
  )
})

onBeforeUnmount(() => {
  autoDisposed = true
  if (autoTimer) {
    clearTimeout(autoTimer)
    autoTimer = null
  }
  stopRouteWatch?.()
  bindGuideStarter(null)
  stopSilently()
})

defineExpose({ startTour })
</script>
