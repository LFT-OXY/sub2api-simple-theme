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
import { nextTick, onBeforeUnmount, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useAnnouncementStore } from '@/stores/announcements'
import { useAuthStore } from '@/stores/auth'
import { useSubscriptionStore } from '@/stores/subscriptions'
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

const route = useRoute()
const router = useRouter()
const authStore = useAuthStore()
const announcementStore = useAnnouncementStore()
const subscriptionStore = useSubscriptionStore()

let previousStatus: TourStatus | null = null
let transitioning = false
let exiting = false
let preSandboxUser: User | null = null
let preSandboxAnnouncements: UserAnnouncement[] | null = null
let preSandboxSubscriptions: UserSubscription[] | null = null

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
  if (!isTourSandboxActive()) {
    void enterSandboxAndStart()
    return
  }
  void startTourNow()
}

onMounted(() => {
  if (isTourSandboxActive()) {
    // 引导中途刷新页面：主入口已临时安装沙箱，这里原地恢复真实数据，避免假数据滞留。
    void exitSandboxInPlace({ closeModals: true })
  }
})

onBeforeUnmount(() => {
  stopSilently()
  if (isTourSandboxActive()) {
    void uninstallTourSandbox()
    exitTourSandbox()
  }
})

defineExpose({ startTour })
</script>
