import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import type { UserAnnouncement } from '@/types'

type AnnouncementsApiModule = typeof import('@/api/announcements')
let announcementsApiPromise: Promise<AnnouncementsApiModule> | null = null
function loadAnnouncementsAPI(): Promise<AnnouncementsApiModule> {
  if (!announcementsApiPromise) announcementsApiPromise = import('@/api/announcements')
  return announcementsApiPromise
}

const THROTTLE_MS = 20 * 60 * 1000 // 20 minutes

export const useAnnouncementStore = defineStore('announcements', () => {
  // State
  const announcements = ref<UserAnnouncement[]>([])
  const loading = ref(false)
  const lastFetchTime = ref(0)
  /** 当前正在弹的那一条（同时只弹一条） */
  const currentPopup = ref<UserAnnouncement | null>(null)

  // Session-scoped dedup set — not reactive, used as plain lookup only
  let shownPopupIds = new Set<number>()
  let fetchGeneration = 0

  // Getters
  const unreadCount = computed(() =>
    announcements.value.filter((a) => !a.read_at).length
  )

  // Actions
  async function fetchAnnouncements(force = false) {
    const now = Date.now()
    if (!force && lastFetchTime.value > 0 && now - lastFetchTime.value < THROTTLE_MS) {
      return
    }

    // Set immediately to prevent concurrent duplicate requests
    lastFetchTime.value = now
    const generation = ++fetchGeneration

    try {
      loading.value = true
      // 复用 index.html 在解析阶段发起的预取；失败或无预取时回退到正常请求。
      const prefetched = (window as unknown as {
        __API_PREFETCH__?: Record<string, Promise<UserAnnouncement[] | null> | undefined>
      }).__API_PREFETCH__?.['/announcements']
      let all = prefetched ? await prefetched : null
      if (!all) {
        const { default: announcementsAPI } = await loadAnnouncementsAPI()
        all = await announcementsAPI.list(false)
      }
      if (generation !== fetchGeneration) return
      announcements.value = all.slice(0, 20)
      enqueueNewPopups()
    } catch (err: any) {
      if (generation !== fetchGeneration) return
      // Revert throttle timestamp on failure so retry is allowed
      lastFetchTime.value = 0
      console.error('Failed to fetch announcements:', err)
    } finally {
      if (generation === fetchGeneration) loading.value = false
    }
  }

  /**
   * 弹窗策略（产品约定）：
   * 1. 只看「最新的一条公告」（按发布时间最新），它没读才弹；
   * 2. 用户点「已读」后写回后端，以后进入页面不再弹这一条；
   * 3. 其余更早的未读公告一律不弹，只在顶栏铃铛角标上累计未读数。
   *
   * 注意不能直接用 announcements[0]：后端按「未读优先 + ID 倒序」返回，
   * 最新那条已读时，数组首项会变成更早的未读公告。
   */
  function enqueueNewPopups() {
    if (currentPopup.value) return

    const latest = announcements.value.reduce<UserAnnouncement | null>(
      (newest, item) => (!newest || item.id > newest.id ? item : newest),
      null
    )
    if (!latest) return
    if (latest.notify_mode !== 'popup' || latest.read_at) return
    if (shownPopupIds.has(latest.id)) return

    currentPopup.value = latest
    shownPopupIds.add(latest.id)
  }

  async function dismissPopup() {
    if (!currentPopup.value) return
    const id = currentPopup.value.id
    currentPopup.value = null

    // 点「已读」后写回后端；后续再进页面就不会再弹这一条
    await markAsRead(id)
  }

  async function markAsRead(id: number) {
    try {
      const { default: announcementsAPI } = await loadAnnouncementsAPI()
      await announcementsAPI.markRead(id)
      const ann = announcements.value.find((a) => a.id === id)
      if (ann) {
        ann.read_at = new Date().toISOString()
      }
      return true
    } catch (err: any) {
      console.error('Failed to mark announcement as read:', err)
      return false
    }
  }

  async function markAllAsRead() {
    const unread = announcements.value.filter((a) => !a.read_at)
    if (unread.length === 0) return

    try {
      loading.value = true
      const { default: announcementsAPI } = await loadAnnouncementsAPI()
      const results = await Promise.allSettled(unread.map(async (a) => {
        await announcementsAPI.markRead(a.id)
        a.read_at = new Date().toISOString()
      }))
      const failure = results.find((result) => result.status === 'rejected')
      if (failure) throw failure.reason
    } catch (err: any) {
      console.error('Failed to mark all as read:', err)
      throw err
    } finally {
      loading.value = false
    }
  }

  function reset() {
    fetchGeneration++
    announcements.value = []
    lastFetchTime.value = 0
    shownPopupIds = new Set()
    currentPopup.value = null
    loading.value = false
  }

  return {
    // State
    announcements,
    loading,
    currentPopup,
    // Getters
    unreadCount,
    // Actions
    fetchAnnouncements,
    dismissPopup,
    markAsRead,
    markAllAsRead,
    reset,
  }
})
