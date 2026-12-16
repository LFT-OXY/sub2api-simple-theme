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
import { readTourStatus, writeTourStatus, type TourStatus } from './guideState'

const route = useRoute()
const authStore = useAuthStore()

let previousStatus: TourStatus | null = null

const tour = useConsoleTour({
  onClose: ({ completed }) => {
    const userId = authStore.user?.id
    if (userId != null) {
      if (completed) writeTourStatus(userId, 'completed')
      else if (previousStatus !== 'completed') writeTourStatus(userId, 'skipped')
    }
    previousStatus = null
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

async function startTour(): Promise<void> {
  if (active.value) return
  const userId = authStore.user?.id
  if (userId == null) return
  const prevStatus = readTourStatus(userId)
  previousStatus = prevStatus
  if (prevStatus !== 'completed') writeTourStatus(userId, 'started')
  await start()
}

let autoTimer: ReturnType<typeof setTimeout> | null = null
let autoAttempted = false
let autoDisposed = false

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
        await startTour()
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
  stopSilently()
})

defineExpose({ startTour })
</script>
