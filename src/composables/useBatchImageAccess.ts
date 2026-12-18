import { computed, ref } from 'vue'
import { useAuthStore } from '@/stores/auth'
import { prefetchedOr, prefetchedSync } from '@/utils/apiPrefetch'
import type { ApiKey } from '@/types'

const BATCH_PROBE_PATH = '/keys?page=1&page_size=100&status=active&sort_by=created_at&sort_order=desc'
type KeysPage = Awaited<ReturnType<typeof import('@/api/keys')['keysAPI']['list']>>

/** keys API 按需加载：能力探测不应把 axios/API 模块拉进外壳首屏关键路径。 */
let keysApiPromise: Promise<typeof import('@/api/keys')['keysAPI']> | null = null
function loadKeysAPI() {
  if (!keysApiPromise) keysApiPromise = import('@/api/keys').then((mod) => mod.keysAPI)
  return keysApiPromise
}

const loaded = ref(false)
const loading = ref(false)
const hasAllowedBatchImageKey = ref(false)
const checkedUserId = ref<number>()
let pendingLoad: Promise<boolean> | null = null
const pageSize = 100

function keyAllowsBatchImage(key: ApiKey): boolean {
  return (
    key.status === 'active' &&
    key.group?.platform === 'gemini' &&
    key.group?.allow_batch_image_generation === true
  )
}

const probeQuery = { status: 'active', sort_by: 'created_at', sort_order: 'desc' } as const

/** 首屏能力状态直接用 HTML 阶段预取好的结果同步初始化，避免挂载后二次更新。 */
function hydrateFromPrefetch(userId: number | undefined): boolean {
  if (userId === undefined) return false
  if (checkedUserId.value === userId && loaded.value) return true
  const cached = prefetchedSync<KeysPage>(BATCH_PROBE_PATH)
  if (!cached || !Array.isArray(cached.items)) return false
  checkedUserId.value = userId
  hasAllowedBatchImageKey.value = cached.items.some(keyAllowsBatchImage)
  loaded.value = true
  return true
}

async function findAllowedKey(): Promise<boolean> {
  for (let page = 1; ; page += 1) {
    let response: KeysPage
    if (page === 1) {
      const first = prefetchedOr<KeysPage>(BATCH_PROBE_PATH, () =>
        loadKeysAPI().then((keysAPI) => keysAPI.list(1, pageSize, probeQuery)),
      )
      response = await (first ?? loadKeysAPI().then((keysAPI) => keysAPI.list(1, pageSize, probeQuery)))
    } else {
      const keysAPI = await loadKeysAPI()
      response = await keysAPI.list(page, pageSize, probeQuery)
    }
    const items = response.items ?? []
    if (items.some(keyAllowsBatchImage)) return true
    if (page >= response.pages || items.length === 0) return false
  }
}

async function loadBatchImageAccess(force = false): Promise<boolean> {
  const authStore = useAuthStore()
  const userId = authStore.isAuthenticated ? authStore.user?.id : undefined
  if (checkedUserId.value !== userId || userId === undefined) {
    checkedUserId.value = userId
    hasAllowedBatchImageKey.value = false
    loaded.value = false
    loading.value = false
    pendingLoad = null
  }
  if (userId === undefined) return false
  if (!force && hydrateFromPrefetch(userId)) return hasAllowedBatchImageKey.value
  if (pendingLoad) return pendingLoad
  if (loaded.value && !force) return hasAllowedBatchImageKey.value

  loading.value = true
  const request = findAllowedKey()
    .then(allowed => {
      if (pendingLoad !== request || !authStore.isAuthenticated || authStore.user?.id !== userId) return false
      hasAllowedBatchImageKey.value = allowed
      loaded.value = true
      return allowed
    })
    .catch(() => {
      if (pendingLoad === request) {
        hasAllowedBatchImageKey.value = false
        loaded.value = false
      }
      return false
    })
    .finally(() => {
      if (pendingLoad === request) {
        loading.value = false
        pendingLoad = null
      }
    })
  pendingLoad = request
  return request
}

export function useBatchImageAccess() {
  const authStore = useAuthStore()
  hydrateFromPrefetch(authStore.isAuthenticated ? authStore.user?.id : undefined)
  const isCurrentUser = computed(() => authStore.isAuthenticated &&
    checkedUserId.value !== undefined && authStore.user?.id === checkedUserId.value)

  return {
    canUseBatchImage: computed(() => isCurrentUser.value && hasAllowedBatchImageKey.value),
    batchImageAccessLoaded: computed(() => isCurrentUser.value && loaded.value),
    batchImageAccessLoading: computed(() => isCurrentUser.value && loading.value),
    refreshBatchImageAccess: loadBatchImageAccess,
  }
}
