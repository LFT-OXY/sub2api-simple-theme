<template>
  <UserShell>
    <section class="st-section keys">
      <div class="st-shell keys__inner">
        <KeysToolbar :vm="keysToolbarVm" />

        <KeysEmptyState
          v-if="!apiKeys.length"
          :loading="loading"
          :filtered="!!(filterSearch || filterStatus || filterGroupId !== '')"
          @clear="resetEmptyFilters"
          @create="showCreateModal = true"
        />

        <div v-else-if="viewMode === 'table'" class="keys__table-wrap">
          <LoadingOverlay :show="pagingKeys" :label="t('common.loading')" />
          <KeysTable :rows="apiKeys" :vm="keysTableVm" />
        </div>

        <div v-else class="keys__grid" role="list" :aria-busy="loading">
          <KeyCard
            v-for="(row, index) in apiKeys"
            :key="row.id"
            :row="row"
            :vm="keyCardVm"
            :data-tour="index === 0 ? 'keys-list' : undefined"
          />
        </div>

        <!-- 表格模式：分页器（表格不做无限滚动） -->
        <div v-if="viewMode === 'table' && apiKeys.length > 0" class="keys__pagination">
          <Pagination
            :page="pagination.page"
            :total="pagination.total"
            :page-size="pagination.page_size"
            @update:page="onTablePageChange"
            @update:page-size="onTablePageSizeChange"
          />
        </div>

        <!-- 无限滚动：哨兵滚进视口就自动取下一页 -->
        <div v-if="apiKeys.length > 0 && viewMode === 'cards'" ref="loadMoreSentinel" class="keys__loadmore" aria-live="polite">
          <span v-if="loadingMore" class="keys__loadmore-text">
            <span class="keys__loadmore-spin" aria-hidden="true"></span>
            {{ lc('加载更多…', 'Loading more…') }}
          </span>
          <span v-else-if="showEndOfList" class="keys__loadmore-text">{{ lc('没有更多了', 'No more items') }}</span>
        </div>
      </div>
    </section>


    <QuickImportDialog
      v-if="quickImportMounted"
      :show="quickImportKey !== null"
      :api-key="quickImportKey"
      :fallback-group="quickImportKey?.group ?? groups.find((group) => group.id === quickImportKey?.group_id) ?? null"
      :api-base-url="endpointBaseUrl"
      :site-name="publicSettings?.site_name"
      :hide-ccs="publicSettings?.hide_ccs_import_button"
      @close="quickImportKey = null"
      @ccs="handleQuickImportCcs"
      @manual="handleQuickImportManual"
      @success="appStore.showSuccess"
      @error="appStore.showError"
    />

    <component
      :is="UseKeyModal"
      v-if="UseKeyModal && manualConfigMounted"
      :show="manualConfigKey !== null"
      :api-key="manualConfigKey?.key ?? ''"
      :base-url="endpointBaseUrl"
      :platform="manualConfigGroup?.platform ?? null"
      :claude-code-only="manualConfigGroup?.claude_code_only ?? false"
      :allow-messages-dispatch="manualConfigGroup?.allow_messages_dispatch ?? false"
      @close="manualConfigKey = null"
    />

    <BaseDialog
      v-if="ccsDialogMounted"
      :show="ccsClientKey !== null"
      :title="t('keys.ccsClientSelect.title')"
      width="narrow"
      @close="ccsClientKey = null"
    >
      <p class="st-body">{{ t('keys.ccsClientSelect.description') }}</p>
      <template #footer>
        <button type="button" class="st-btn st-btn--quiet" @click="ccsClientKey && importToCcSwitch(ccsClientKey, 'claude')">
          {{ t('keys.ccsClientSelect.claudeCode') }}
        </button>
        <button type="button" class="st-btn st-btn--quiet" @click="ccsClientKey && importToCcSwitch(ccsClientKey, 'gemini')">
          {{ t('keys.ccsClientSelect.geminiCli') }}
        </button>
      </template>
    </BaseDialog>

    <KeyFormDialog v-if="formDialogMounted" :vm="formDialogVm" />

    <BulkEditKeysModal
      v-if="bulkEditMounted"
      :show="showBulkEditModal"
      :selected-keys="selectedApiKeys"
      :groups="groups"
      @close="showBulkEditModal = false"
      @updated="handleBulkUpdated"
    />

    <!-- Delete Confirmation Dialog -->
    <ConfirmDialog
      v-if="deleteDialogMounted"
      :show="showDeleteDialog"
      :title="t('keys.deleteKey')"
      :message="t('keys.deleteConfirmMessage', { name: selectedKey?.name })"
      :confirm-text="t('common.delete')"
      :cancel-text="t('common.cancel')"
      :danger="true"
      @confirm="handleDelete"
      @cancel="showDeleteDialog = false"
    />

    <!-- Bulk Delete Confirmation Dialog -->
    <ConfirmDialog
      v-if="bulkDeleteDialogMounted"
      :show="showBulkDeleteDialog"
      :title="lc('批量删除 API Key', 'Delete API keys')"
      :message="lc(`将删除已选中的 ${selectedIds.length} 个密钥，此操作不可撤销。`, `This will permanently delete the ${selectedIds.length} selected keys.`)"
      :confirm-text="t('common.delete')"
      :cancel-text="t('common.cancel')"
      :danger="true"
      @confirm="bulkDelete"
      @cancel="showBulkDeleteDialog = false"
    />

    <!-- Reset Quota Confirmation Dialog -->
    <ConfirmDialog
      v-if="resetQuotaDialogMounted"
      :show="showResetQuotaDialog"
      :title="t('keys.resetQuotaTitle')"
      :message="t('keys.resetQuotaConfirmMessage', { name: selectedKey?.name, used: selectedKey?.quota_used?.toFixed(4) })"
      :confirm-text="t('keys.reset')"
      :cancel-text="t('common.cancel')"
      :danger="true"
      @confirm="resetQuotaUsed"
      @cancel="showResetQuotaDialog = false"
    />

    <!-- Reset Rate Limit Confirmation Dialog -->
    <ConfirmDialog
      v-if="resetRateLimitDialogMounted"
      :show="showResetRateLimitDialog"
      :title="t('keys.resetRateLimitTitle')"
      :message="t('keys.resetRateLimitConfirmMessage', { name: selectedKey?.name })"
      :confirm-text="t('keys.reset')"
      :cancel-text="t('common.cancel')"
      :danger="true"
      @confirm="resetRateLimitUsage"
      @cancel="showResetRateLimitDialog = false"
    />



    <!-- 卡片右键快捷菜单（原生右键已禁用） -->
    <ContextMenu
      :open="bulkMenuOpen"
      :x="bulkMenuX"
      :y="bulkMenuY"
      :items="bulkMenuItems"
      @select="onBulkMenuSelect"
      @close="bulkMenuOpen = false"
    />
    <ContextMenu
      :open="ctxOpen"
      :x="ctxX"
      :y="ctxY"
      :items="ctxItems"
      @select="onCtxSelect"
      @close="ctxOpen = false"
    />

  </UserShell>
</template>


<script setup lang="ts">
	import { defineAsyncComponent, ref, computed, watch, onMounted, onUnmounted, type ComponentPublicInstance } from 'vue'
	import { useI18n } from 'vue-i18n'
	import { useAppStore } from '@/stores/app'
	import { useOnboardingStore } from '@/stores/onboarding'
	import { useClipboard } from '@/composables/useClipboard'
import { getUserTablePageSize } from '@/theme/utils/tablePageSize'
import { STORAGE_KEYS } from '@/theme/utils/storageKeys'
import LoadingOverlay from '@/theme/components/common/LoadingOverlay.vue'
import ContextMenu from '@/theme/components/user/common/ContextMenu.vue'
import { useKeyColumns } from '@/theme/composables/useKeyColumns'
import { formatRemainingTime } from '@/theme/utils/relativeTime'
import { useUserCoreCopy } from '@/composables/copy/userCore'
import { getUseKeyModal } from '@/composables/useKeyModalBridge'

const { t, locale } = useI18n()

/** 页内小文案：中英各写一句，与全站 lc 习惯一致。 */
const isZh = computed(() => {
  const raw = (locale as unknown as { value?: unknown })?.value ?? locale
  return String(raw ?? '').toLowerCase().startsWith('zh')
})
function lc(zh: string, en: string): string {
  return isZh.value ? zh : en
}
import { buildGatewayUrl } from '@/api/url'

/**
 * 首屏主数据走 HTML 预取；API 模块按需动态加载，
 * 避免 axios 进入 FCP 关键路径，也避免 @/api 桶导入把全部接口打包进来。
 */
function lazyApi<T extends object>(loader: () => Promise<T>): T {
  return new Proxy({} as T, {
    get(_target, prop) {
      return (...args: unknown[]) => loader().then((api) => {
        const fn = (api as Record<string | symbol, unknown>)[prop]
        if (typeof fn !== 'function') throw new TypeError('API method missing: ' + String(prop))
        return fn.apply(api, args)
      })
    },
  })
}
const keysAPI = lazyApi<typeof import('@/api/keys')['keysAPI']>(() => import('@/api/keys').then((mod) => mod.keysAPI))
const usageAPI = lazyApi<typeof import('@/api/usage')['usageAPI']>(() => import('@/api/usage').then((mod) => mod.usageAPI))
const userGroupsAPI = lazyApi<typeof import('@/api/groups')['userGroupsAPI']>(() => import('@/api/groups').then((mod) => mod.userGroupsAPI))
const userChannelsAPI = lazyApi<typeof import('@/api/channels')['userChannelsAPI']>(() => import('@/api/channels').then((mod) => mod.userChannelsAPI))

/** 首屏绘制完成前的辅助数据（密钥用量、分组、费率）推迟到下一帧之后再请求。 */
let keysAfterPaintDone = false
let keysAfterPaintWaiters: Array<() => void> = []
function whenKeysAfterPaint(): Promise<void> {
  if (keysAfterPaintDone) return Promise.resolve()
  return new Promise((resolve) => {
    keysAfterPaintWaiters.push(resolve)
    if (keysAfterPaintWaiters.length === 1) {
      window.requestAnimationFrame(() => {
        window.setTimeout(() => {
          keysAfterPaintDone = true
          const waiters = keysAfterPaintWaiters
          keysAfterPaintWaiters = []
          for (const fn of waiters) fn()
        }, 250)
      })
    }
  })
}
import type { UserAvailableChannel } from '@/api/channels'
import UserShell from '@/theme/components/shell/UserShell.vue'
import KeysToolbar from './keys/KeysToolbar.vue'
import KeyCard from './keys/KeyCard.vue'
import KeysEmptyState from './keys/KeysEmptyState.vue'
// 弹窗、表格模式与外层选择器只在打开/切到对应视图时才需要：按需下载并异步挂载，
// 避免首屏为隐藏弹窗和 reka 弹层/列表运行时买单。
const Pagination = defineAsyncComponent(() => import('@/theme/components/common/Pagination.vue'))
const BulkEditKeysModal = defineAsyncComponent(() => import('@/theme/components/keys/BulkEditKeysModal.vue'))
// 创建/编辑弹窗只在点开时加载，模板与组件独立成块。
const KeyFormDialog = defineAsyncComponent(() => import('./keys/KeyFormDialog.vue'))
const QuickImportDialog = defineAsyncComponent(() => import('@/theme/components/keys/QuickImportDialog.vue'))
const BaseDialog = defineAsyncComponent(() => import('@/theme/components/common/BaseDialog.vue'))
const ConfirmDialog = defineAsyncComponent(() => import('@/theme/components/common/ConfirmDialog.vue'))
const KeysTable = defineAsyncComponent(() => import('./keys/KeysTable.vue'))
	import type { ApiKey, Group, PaginatedResponse, SubscriptionType, GroupPlatform, UpdateApiKeyRequest } from '@/types'
import { prefetchedOr } from '@/utils/apiPrefetch'
import type { BatchApiKeyUsageStats } from '@/api/usage'
import { formatDateTime } from '@/utils/format'
import { extractI18nErrorMessage } from '@/utils/apiError'
import { maskApiKey } from '@/utils/maskApiKey'
import {
  buildCcSwitchImportDeeplink,
  CC_SWITCH_USAGE_SCRIPT,
  type CcSwitchClientType,
} from '@/utils/ccswitchImport'
import { KEY_GROUP_PROVIDERS, getKeyGroupProvider, groupMatchesKeyProvider, type KeyGroupProvider } from '@/utils/keyGroupProviders'

// Helper to format date for datetime-local input
const formatDateTimeLocal = (isoDate: string): string => {
  const date = new Date(isoDate)
  const pad = (n: number) => n.toString().padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`
}

interface GroupOption {
  [key: string]: unknown
  value: number
  label: string
  description: string | null
  rate: number
  userRate: number | null
  peakRateEnabled: boolean
  peakStart: string
  peakEnd: string
  peakRateMultiplier: number
  subscriptionType: SubscriptionType
  platform: GroupPlatform
}

const appStore = useAppStore()
const onboardingStore = useOnboardingStore()
const { copyToClipboard: clipboardCopy } = useClipboard()

const { allColumns, toggleableColumns, columns, isColumnVisible, toggleColumn, loadSavedColumns, resetColumns, isDefaultColumns } = useKeyColumns()

/**
 * 表格视图的字段显隐与卡片分开：
 * - 卡片默认全部显示；表格参考原版默认（隐藏速率限制 / 最近使用 / 最近 IP）；
 * - 表格里 ID 固定第一列且始终显示。
 */
const TABLE_HIDDEN_KEY = STORAGE_KEYS.keysTableHiddenColumns
const TABLE_DEFAULT_HIDDEN = ['rate_limit', 'last_used_at', 'last_used_ip']
const TABLE_LOCKED_COLUMNS = new Set(['id', 'name', 'actions'])
const tableHiddenColumns = ref<Set<string>>(new Set(TABLE_DEFAULT_HIDDEN))

function loadTableColumns(): void {
  try {
    const saved = localStorage.getItem(TABLE_HIDDEN_KEY)
    if (!saved) return
    const parsed = JSON.parse(saved) as unknown
    if (!Array.isArray(parsed)) return
    const valid = new Set(allColumns.value.map((col) => col.key))
    tableHiddenColumns.value = new Set(
      parsed.filter((key): key is string => typeof key === 'string' && valid.has(key) && !TABLE_LOCKED_COLUMNS.has(key)),
    )
  } catch {
    // 读不到就用默认隐藏项
  }
}

function saveTableColumns(): void {
  try {
    localStorage.setItem(TABLE_HIDDEN_KEY, JSON.stringify([...tableHiddenColumns.value]))
  } catch {
    // 存不了就只在本次会话生效
  }
}

const tableColumns = computed(() => {
  const visible = allColumns.value.filter((col) => !tableHiddenColumns.value.has(col.key))
  const idColumn = visible.find((col) => col.key === 'id')
  return idColumn ? [idColumn, ...visible.filter((col) => col.key !== 'id')] : visible
})

const tableToggleableColumns = computed(() =>
  allColumns.value.filter((col) => !TABLE_LOCKED_COLUMNS.has(col.key)),
)

const isTableColumnVisible = (key: string) => !tableHiddenColumns.value.has(key)

/** 表格恢复默认显示字段 */
function resetTableColumns(): void {
  tableHiddenColumns.value = new Set(TABLE_DEFAULT_HIDDEN)
  saveTableColumns()
}

const isTableColumnsDefault = computed(
  () =>
    tableHiddenColumns.value.size === TABLE_DEFAULT_HIDDEN.length &&
    TABLE_DEFAULT_HIDDEN.every((key) => tableHiddenColumns.value.has(key)),
)

function toggleTableColumn(key: string): void {
  if (TABLE_LOCKED_COLUMNS.has(key)) return
  const next = new Set(tableHiddenColumns.value)
  if (next.has(key)) next.delete(key)
  else next.add(key)
  tableHiddenColumns.value = next
  saveTableColumns()
}

const apiKeys = ref<ApiKey[]>([])
const selectedIds = ref<number[]>([])
const showBulkEditModal = ref(false)
const selectedApiKeys = computed(() => apiKeys.value.filter((key) => selectedIds.value.includes(key.id)))

/* ---- 全选 ---- */
const allSelected = computed(
  () => apiKeys.value.length > 0 && apiKeys.value.every((key) => selectedIds.value.includes(key.id)),
)
const selectionIndeterminate = computed(() => selectedIds.value.length > 0 && !allSelected.value)

/* ---- 单卡片动作的进行中状态：按钮转圈并禁用，避免"点了没反应" ---- */
type KeyPendingOp = 'status' | 'delete' | 'group'
const pendingKeyOps = ref<Record<number, KeyPendingOp>>({})

function isKeyPending(id: number, op: KeyPendingOp): boolean {
  return pendingKeyOps.value[id] === op
}

function setKeyPending(id: number, op: KeyPendingOp | null): void {
  const next = { ...pendingKeyOps.value }
  if (op) next[id] = op
  else delete next[id]
  pendingKeyOps.value = next
}

/* ---- 批量动作 ---- */
const bulkBusy = ref<'' | 'status' | 'delete'>('')
/* 弹层首开后才挂载（异步组件），关闭时保留实例以播放退场动画。 */
const quickImportMounted = ref(false)
const manualConfigMounted = ref(false)
const ccsDialogMounted = ref(false)
const formDialogMounted = ref(false)
const bulkEditMounted = ref(false)
const deleteDialogMounted = ref(false)
const bulkDeleteDialogMounted = ref(false)
const resetQuotaDialogMounted = ref(false)
const resetRateLimitDialogMounted = ref(false)
/* 批量操作收进一个「操作」下拉，避免一行摆满按钮 */
const bulkMenuOpen = ref(false)
const bulkMenuX = ref(0)
const bulkMenuY = ref(0)
const bulkMenuItems = computed<CtxItem[]>(() => [
  { key: 'edit', label: lc('编辑', 'Edit'), disabled: !!bulkBusy.value },
  { key: 'status', label: bulkToggleLabel.value, disabled: !!bulkBusy.value },
  { key: 'delete', label: lc('删除', 'Delete'), danger: true, disabled: !!bulkBusy.value }
])
function toggleBulkMenu(event?: MouseEvent): void {
  if (bulkMenuOpen.value) {
    bulkMenuOpen.value = false
    return
  }
  const rect = (event?.currentTarget as HTMLElement | null)?.getBoundingClientRect()
  if (!rect) return
  bulkMenuX.value = Math.round(rect.left)
  bulkMenuY.value = Math.round(rect.bottom + 6)
  bulkMenuOpen.value = true
}
function onBulkMenuSelect(action: string): void {
  bulkMenuOpen.value = false
  if (action === 'edit') {
    showBulkEditModal.value = true
  } else if (action === 'status') {
    void bulkSetStatus()
  } else if (action === 'delete') {
    showBulkDeleteDialog.value = true
  }
}
watch(
  () => selectedIds.value.length,
  (count) => {
    if (count === 0) bulkMenuOpen.value = false
  }
)
const showBulkDeleteDialog = ref(false)

/** 选中项全都是启用态时给"批量禁用"，否则给"批量启用" */
const bulkToggleLabel = computed(() => {
  const selected = apiKeys.value.filter((key) => selectedIds.value.includes(key.id))
  const allActive = selected.length > 0 && selected.every((key) => key.status === 'active')
  return allActive ? lc('批量禁用', 'Disable selected') : lc('批量启用', 'Enable selected')
})

async function bulkSetStatus(): Promise<void> {
  if (!selectedIds.value.length || bulkBusy.value) return
  const selected = apiKeys.value.filter((key) => selectedIds.value.includes(key.id))
  const allActive = selected.length > 0 && selected.every((key) => key.status === 'active')
  const target: 'active' | 'inactive' = allActive ? 'inactive' : 'active'
  bulkBusy.value = 'status'
  try {
    const result = await keysAPI.bulkUpdate(selectedIds.value, { status: target })
    if (result.failures.length) {
      appStore.showError(
        lc(
          `批量${target === 'active' ? '启用' : '禁用'}：成功 ${result.succeededIds.length} 个，失败 ${result.failures.length} 个`,
          `Bulk update: ${result.succeededIds.length} succeeded, ${result.failures.length} failed`,
        ),
      )
    } else {
      appStore.showSuccess(
        target === 'active'
          ? lc(`已启用 ${result.succeededIds.length} 个密钥`, `Enabled ${result.succeededIds.length} keys`)
          : lc(`已禁用 ${result.succeededIds.length} 个密钥`, `Disabled ${result.succeededIds.length} keys`),
      )
    }
    selectedIds.value = []
    await reloadKeys({ preserveLoaded: true })
  } finally {
    bulkBusy.value = ''
  }
}

async function bulkDelete(): Promise<void> {
  if (!selectedIds.value.length || bulkBusy.value) return
  bulkBusy.value = 'delete'
  const ids = [...selectedIds.value]
  try {
    // 与批量更新同一节奏：每批 5 个并发，避免一次性打爆后端
    let ok = 0
    const failed: number[] = []
    for (let offset = 0; offset < ids.length; offset += 5) {
      const batch = ids.slice(offset, offset + 5)
      const settled = await Promise.allSettled(batch.map((id) => keysAPI.delete(id)))
      settled.forEach((res, idx) => {
        if (res.status === 'fulfilled') ok += 1
        else failed.push(batch[idx])
      })
    }
    if (failed.length) {
      appStore.showError(
        lc(`批量删除：成功 ${ok} 个，失败 ${failed.length} 个`, `Bulk delete: ${ok} succeeded, ${failed.length} failed`),
      )
      selectedIds.value = failed
    } else {
      appStore.showSuccess(lc(`已删除 ${ok} 个密钥`, `Deleted ${ok} keys`))
      selectedIds.value = []
    }
    await reloadKeys({ preserveLoaded: true })
  } finally {
    bulkBusy.value = ''
    showBulkDeleteDialog.value = false
  }
}

function toggleSelectAll(): void {
  selectedIds.value = allSelected.value ? [] : apiKeys.value.map((key) => key.id)
}



const handleSelectionChange = (ids: Array<string | number>) => {
  const visibleIds = new Set(apiKeys.value.map((key) => key.id))
  selectedIds.value = [...new Set(ids.map(Number))].filter((id) => visibleIds.has(id))
}

const handleBulkUpdated = (succeededIds: number[]) => {
  const succeeded = new Set(succeededIds)
  selectedIds.value = selectedIds.value.filter((id) => !succeeded.has(id))
  reloadKeys({ preserveLoaded: true })
}

const groups = ref<Group[]>([])
/** 可用渠道：用于反推「哪些分组实际提供某厂商的模型」，分组接口的 platform 不总是准确 */
const availableChannels = ref<UserAvailableChannel[]>([])
const loading = ref(false)
const submitting = ref(false)
const now = ref(new Date())
let resetTimer: ReturnType<typeof setInterval> | null = null
const usageStats = ref<Record<string, BatchApiKeyUsageStats>>({})
const usageLoading = ref(false)
const userGroupRates = ref<Record<number, number>>({})

const pagination = ref({
  page: 1,
  page_size: getUserTablePageSize(),
  total: 0,
  pages: 0
})
/* ---- 无限滚动 ---- */
const loadingMore = ref(false)
/** 后端已返回空页（page 超过 pages）时置位，避免 total 不准导致无限请求 */
const reachedEnd = ref(false)
/** 哨兵：滚动到它就取下一页 */
const loadMoreSentinel = ref<HTMLElement | null>(null)
/** 是否还有下一页（按已加载条数判断，比 page/pages 更稳） */
const hasMore = computed(() => !reachedEnd.value && apiKeys.value.length < pagination.value.total)
/** 只有确实超过一屏时才提示「没有更多了」，单页用户不必看到 */
const showEndOfList = computed(
  () => !hasMore.value && pagination.value.total > pagination.value.page_size,
)
const sortState = ref({
  sort_by: 'created_at',
  sort_order: 'desc' as 'asc' | 'desc'
})

// Filter state
const filterSearch = ref('')
const filterStatus = ref('')
const filterGroupId = ref<string | number>('')

const showCreateModal = ref(false)
const showEditModal = ref(false)
const showDeleteDialog = ref(false)
const showResetQuotaDialog = ref(false)
const showResetRateLimitDialog = ref(false)
const selectedKey = ref<ApiKey | null>(null)
const copiedKeyId = ref<number | null>(null)
const groupSelectorKeyId = ref<number | null>(null)
/** 浮层宽度：打开时按触发按钮的实际宽度计算，与 Select 下拉保持一致 */
const publicSettings = computed(() => appStore.cachedPublicSettings)
const endpointBaseUrl = computed(() =>
  publicSettings.value?.api_base_url?.trim() || buildGatewayUrl('/').replace(/\/$/, '') || window.location.origin
)
const quickImportKey = ref<ApiKey | null>(null)
function openQuickImport(row: ApiKey): void {
  quickImportKey.value = row
}
function handleQuickImportCcs(): void {
  const row = quickImportKey.value
  quickImportKey.value = null
  if (row) importToCcSwitch(row)
}
/** 手动配置：上游「使用密钥」弹窗，按客户端给出环境变量与配置文件 */
const UseKeyModal = getUseKeyModal()
const manualConfigKey = ref<ApiKey | null>(null)
const manualConfigGroup = computed(() =>
  manualConfigKey.value?.group ?? groups.value.find((group) => group.id === manualConfigKey.value?.group_id) ?? null
)
function handleQuickImportManual(): void {
  manualConfigKey.value = quickImportKey.value
  quickImportKey.value = null
}
/** CC Switch 客户端选择：antigravity 分组需要先选 Claude Code / Gemini CLI */
const ccsClientKey = ref<ApiKey | null>(null)
function importToCcSwitch(row: ApiKey, clientType?: CcSwitchClientType): void {
  const platform = row.group?.platform
  if (platform === 'antigravity' && !clientType) {
    ccsClientKey.value = row
    return
  }
  ccsClientKey.value = null
  try {
    const deeplink = buildCcSwitchImportDeeplink({
      baseUrl: endpointBaseUrl.value,
      platform,
      clientType: clientType ?? (platform === 'gemini' ? 'gemini' : 'claude'),
      providerName: publicSettings.value?.site_name?.trim() || 'sub2api',
      apiKey: row.key,
      usageScript: CC_SWITCH_USAGE_SCRIPT,
    })
    window.open(deeplink, '_self')
    setTimeout(() => {
      if (document.hasFocus()) appStore.showError(t('keys.ccSwitchNotInstalled'))
    }, 100)
  } catch {
    appStore.showError(t('keys.ccSwitchNotInstalled'))
  }
}
const groupButtonRefs = ref<Map<number, HTMLElement>>(new Map())
let abortController: AbortController | null = null

const setGroupButtonRef = (keyId: number, el: Element | ComponentPublicInstance | null) => {
  if (el instanceof HTMLElement) {
    groupButtonRefs.value.set(keyId, el)
  } else {
    groupButtonRefs.value.delete(keyId)
  }
}

const formData = ref({
  name: '',
  group_id: null as number | null,
  status: 'active' as 'active' | 'inactive',
  use_custom_key: false,
  custom_key: '',
  enable_ip_restriction: false,
  ip_whitelist: '',
  ip_blacklist: '',
  // Quota settings (empty = unlimited)
  enable_quota: false,
  quota: null as number | null,
  // Rate limit settings
  enable_rate_limit: false,
  rate_limit_5h: null as number | null,
  rate_limit_1d: null as number | null,
  rate_limit_7d: null as number | null,
  enable_expiration: false,
  expiration_preset: '30' as '7' | '30' | '90' | 'custom',
  expiration_date: ''
})

// 自定义Key验证
const customKeyError = computed(() => {
  if (!formData.value.use_custom_key || !formData.value.custom_key) {
    return ''
  }
  const key = formData.value.custom_key
  if (key.length < 16) {
    return t('keys.customKeyTooShort')
  }
  // 检查字符：只允许字母、数字、下划线、连字符
  if (!/^[a-zA-Z0-9_-]+$/.test(key)) {
    return t('keys.customKeyInvalidChars')
  }
  return ''
})

const statusOptions = computed(() => [
  { value: 'active', label: t('common.active') },
  { value: 'inactive', label: t('common.inactive') }
])

const shouldSubmitEditStatus = (key: ApiKey, status: 'active' | 'inactive') => {
  if (key.status === 'quota_exhausted' || key.status === 'expired') {
    return status === 'active'
  }
  return true
}

// Filter dropdown options
const groupFilterOptions = computed(() => [
  { value: '', label: t('keys.allGroups') },
  { value: 0, label: t('keys.noGroup') },
  ...groups.value.map((g) => ({ value: g.id, label: g.name }))
])

const statusFilterOptions = computed(() => [
  { value: '', label: t('keys.allStatus') },
  { value: 'active', label: t('keys.status.active') },
  { value: 'inactive', label: t('keys.status.inactive') },
  { value: 'quota_exhausted', label: t('keys.status.quota_exhausted') },
  { value: 'expired', label: t('keys.status.expired') }
])

const onFilterChange = () => {
  selectedIds.value = []
  pagination.value.page = 1
  reloadKeys()
}

/** 空状态「清除筛选」：清空三个筛选条件后重新加载 */
const resetEmptyFilters = () => {
  filterSearch.value = ''
  filterStatus.value = ''
  filterGroupId.value = ''
  onFilterChange()
}

const onGroupFilterChange = (value: string | number | boolean | null) => {
  filterGroupId.value = value as string | number
  onFilterChange()
}

const onStatusFilterChange = (value: string | number | boolean | null) => {
  filterStatus.value = value as string
  onFilterChange()
}

// Convert groups to Select options format with rate multiplier and subscription type
const groupOptions = computed(() =>
  groups.value.map((group) => ({
    value: group.id,
    label: group.name,
    description: group.description,
    rate: group.rate_multiplier,
    userRate: userGroupRates.value[group.id] ?? null,
    peakRateEnabled: group.peak_rate_enabled,
    peakStart: group.peak_start,
    peakEnd: group.peak_end,
    peakRateMultiplier: group.peak_rate_multiplier,
    subscriptionType: group.subscription_type,
    platform: group.platform
  }))
)

/**
 * 国内模型名特征。后端有些分组把 platform 配成了 openai（如 GM1/GM2/GM3 国模分组），
 * 只能从渠道实际支持的模型名判断它属于「国产模型」。
 */
const DOMESTIC_MODEL_PATTERN = /^(deepseek|kimi|moonshot|glm|zhipu|minimax|qwen|hunyuan|doubao|ernie|baichuan|step[-_]|spark|yi[-_])/i

function sectionHasDomesticModels(section: { supported_models?: Array<{ name?: string }> }): boolean {
  return (section.supported_models ?? []).some((model) => !!model.name && DOMESTIC_MODEL_PATTERN.test(model.name))
}

/** 可用渠道里各平台 section 实际挂载的分组 id（按厂商归桶） */
const channelProviderGroupIds = computed<Record<KeyGroupProvider, Set<number>>>(() => {
  const map: Record<KeyGroupProvider, Set<number>> = {
    anthropic: new Set(),
    openai: new Set(),
    domestic: new Set(),
    other: new Set()
  }
  for (const channel of availableChannels.value) {
    for (const section of channel.platforms ?? []) {
      const providers = new Set<KeyGroupProvider>([getKeyGroupProvider(section.platform as GroupPlatform)])
      if (sectionHasDomesticModels(section)) providers.add('domestic')
      for (const provider of providers) {
        for (const group of section.groups ?? []) map[provider].add(group.id)
      }
    }
  }
  return map
})

/**
 * 分组下拉的全集：优先用 /groups/available；可用渠道里出现但分组接口没返回的分组，
 * 用渠道数据补一条，保证「渠道里能看到的模型，创建密钥时也能选到对应分组」。
 */
const allGroupOptions = computed<GroupOption[]>(() => {
  const options = groupOptions.value
  const seen = new Set(options.map((opt) => opt.value))
  const extra: GroupOption[] = []
  for (const channel of availableChannels.value) {
    for (const section of channel.platforms ?? []) {
      for (const group of section.groups ?? []) {
        if (seen.has(group.id)) continue
        seen.add(group.id)
        extra.push({
          value: group.id,
          label: group.name,
          description: null,
          rate: group.rate_multiplier,
          userRate: userGroupRates.value[group.id] ?? null,
          peakRateEnabled: group.peak_rate_enabled,
          peakStart: group.peak_start,
          peakEnd: group.peak_end,
          peakRateMultiplier: group.peak_rate_multiplier,
          subscriptionType: group.subscription_type as SubscriptionType,
          platform: group.platform as GroupPlatform
        })
      }
    }
  }
  return [...options, ...extra]
})

/** 分组是否可用于该厂商：混合分组看渠道实际挂载；其余看 platform 映射命中，或可用渠道里该厂商的平台挂载了这个分组 */
function groupOptionMatchesProvider(option: GroupOption, provider: KeyGroupProvider): boolean {
  const ids = channelProviderGroupIds.value
  // 本站改动：混合分组按渠道里实际配置的模型平台归类，渠道数据里找不到时回退原逻辑
  if (option.platform === 'composite' && KEY_GROUP_PROVIDERS.some((p) => ids[p].has(option.value))) {
    return ids[provider].has(option.value)
  }
  return groupMatchesKeyProvider(option.platform, provider) || channelProviderGroupIds.value[provider].has(option.value)
}

const createProvider = ref<KeyGroupProvider>('anthropic')
const createProviderOptions = computed(() => KEY_GROUP_PROVIDERS.map((value) => ({
  value,
  label: t(`keys.providers.${value}`),
  count: allGroupOptions.value.filter((option) => groupOptionMatchesProvider(option, value)).length
})))

const formGroupOptions = computed(() => showEditModal.value
  ? groupOptions.value
  : allGroupOptions.value.filter((option) => groupOptionMatchesProvider(option, createProvider.value))
)

const selectCreateProvider = (provider: KeyGroupProvider) => {
  if (createProvider.value === provider) return
  createProvider.value = provider
  formData.value.group_id = null
}

// Also handles groups arriving after the create dialog has already opened.
watch([showCreateModal, createProviderOptions], ([isOpen, providers], [wasOpen]) => {
  if (!isOpen) return
  if (!wasOpen || !providers.some((provider) => provider.value === createProvider.value && provider.count > 0)) {
    selectCreateProvider(providers.find((provider) => provider.count > 0)?.value ?? 'anthropic')
  }
  if (!formGroupOptions.value.some((group) => group.value === formData.value.group_id)) {
    formData.value.group_id = null
  }
})

// Group dropdown search
const groupSearchQuery = ref('')
const filteredGroupOptions = computed(() => {
  const query = groupSearchQuery.value.trim().toLowerCase()
  if (!query) return groupOptions.value
  return groupOptions.value.filter((opt) => {
    return opt.label.toLowerCase().includes(query) ||
      (opt.description && opt.description.toLowerCase().includes(query))
  })
})

const copyToClipboard = async (text: string, keyId: number) => {
  const success = await clipboardCopy(text, t('keys.copied'), { silent: true })
  if (success) {
    copiedKeyId.value = keyId
    setTimeout(() => {
      copiedKeyId.value = null
    }, 800)
  }
}

const isAbortError = (error: unknown) => {
  if (!error || typeof error !== 'object') return false
  const { name, code } = error as { name?: string; code?: string }
  return name === 'AbortError' || code === 'ERR_CANCELED'
}

/** 列表筛选条件：首屏与「加载更多」共用，避免两处逻辑漂移 */
function buildListFilters() {
  const filters: {
    search?: string
    status?: string
    group_id?: number | string
    sort_by?: string
    sort_order?: 'asc' | 'desc'
  } = {}
  if (filterSearch.value) filters.search = filterSearch.value
  if (filterStatus.value) filters.status = filterStatus.value
  if (filterGroupId.value !== '') filters.group_id = filterGroupId.value
  filters.sort_by = sortState.value.sort_by
  filters.sort_order = sortState.value.sort_order
  return filters
}

let listEpoch = 0
let initialPrefetchUsed = false

/**
 * 首屏列表若与入口预取键完全一致，直接复用 HTML 阶段已经发出的请求。
 * 只消费一次，且仅限无筛选的第 1 页，避免后续刷新拿到旧数据。
 */
function takeInitialKeysRequest(
  page: number,
  pageSize: number,
  filters: { search?: string; status?: string; group_id?: number | string; sort_by?: string; sort_order?: 'asc' | 'desc' },
  options: { signal?: AbortSignal },
): Promise<PaginatedResponse<ApiKey>> | null {
  if (initialPrefetchUsed || page !== 1) return null
  if (filters.search || filters.status || filters.group_id !== undefined) return null
  if (!filters.sort_by || !filters.sort_order) return null
  initialPrefetchUsed = true
  const path = `/keys?page=1&page_size=${pageSize}&sort_by=${filters.sort_by}&sort_order=${filters.sort_order}`
  return prefetchedOr<PaginatedResponse<ApiKey>>(path, () => keysAPI.list(page, pageSize, filters, options))
}

/**
 * 刷新列表。
 *
 * preserveLoaded=true：把「已滚动加载到的第 1..page 页」整段重取后合并，用于禁用/编辑/删除等
 *   修改之后——只刷新当前页会把前面几页的数据冲掉，列表只剩最后一页、后续翻页也随之错位。
 * 其它情况（首屏、筛选、排序）从第 1 页重新开始。
 */
const loadApiKeys = async (options: { preserveLoaded?: boolean } = {}) => {
  abortController?.abort()
  const controller = new AbortController()
  abortController = controller
  const { signal } = controller
  loading.value = true
  usageLoading.value = false
  reachedEnd.value = false
  listEpoch += 1
  const epoch = listEpoch
  const lastPage = options.preserveLoaded ? Math.max(1, pagination.value.page) : 1
  if (!options.preserveLoaded) pagination.value.page = 1
  try {
    const fetched: ApiKey[] = []
    let total = 0
    let pages = 0
    let fetchedPages = 0
    for (let page = 1; page <= lastPage; page += 1) {
      const filters = buildListFilters()
      const initialRequest = page === 1 && !options.preserveLoaded
        ? takeInitialKeysRequest(page, pagination.value.page_size, filters, { signal })
        : null
      const response = await (initialRequest ?? keysAPI.list(page, pagination.value.page_size, filters, { signal }))
      if (signal.aborted || epoch !== listEpoch) return
      total = response.total
      pages = response.pages
      fetchedPages = page
      fetched.push(...response.items)
      if (response.items.length === 0) break
      if (page * pagination.value.page_size >= response.total) break
    }
    const seen = new Set<number>()
    apiKeys.value = fetched.filter((key) => (seen.has(key.id) ? false : (seen.add(key.id), true)))
    pagination.value.page = Math.max(1, fetchedPages)
    handleSelectionChange(selectedIds.value)
    pagination.value.total = total
    pagination.value.pages = pages

    // 用量统计要聚合 30 天的 usage_logs，可能比列表慢很多：不阻塞表格渲染，单独加载
    usageLoading.value = apiKeys.value.length > 0
    if (apiKeys.value.length > 0) {
      void loadUsageStats(apiKeys.value.map((k) => k.id), signal)
    }
  } catch (error) {
    if (isAbortError(error)) {
      return
    }
    appStore.showError(t('keys.failedToLoad'))
  } finally {
    if (abortController === controller) {
      loading.value = false
      requestAnimationFrame(() => maybeLoadMore())
    }
  }
}

const loadUsageStats = async (keyIds: number[], signal: AbortSignal, append = false) => {
  try {
    await whenKeysAfterPaint()
    const usageResponse = await usageAPI.getDashboardApiKeysUsage(keyIds, { signal })
    if (signal.aborted) return
    // 首屏替换、加载更多时合并，否则后一批会把前一批的用量清空
    usageStats.value = append
      ? { ...usageStats.value, ...usageResponse.stats }
      : usageResponse.stats
  } catch (e) {
    if (!isAbortError(e)) {
      console.error('Failed to load usage stats:', e)
    }
  } finally {
    if (!signal.aborted) {
      usageLoading.value = false
    }
  }
}

const loadGroups = async () => {
  const [groupResult, channelResult] = await Promise.allSettled([
    userGroupsAPI.getAvailable(),
    userChannelsAPI.getAvailable()
  ])
  if (groupResult.status === 'fulfilled') {
    groups.value = groupResult.value
  } else {
    console.error('Failed to load groups:', groupResult.reason)
  }
  // 渠道接口失败不影响创建密钥主流程，只是少了一条「厂商可用性」的佐证
  availableChannels.value = channelResult.status === 'fulfilled' ? (channelResult.value ?? []) : []
}

const loadUserGroupRates = async () => {
  try {
    userGroupRates.value = await userGroupsAPI.getUserGroupRates()
  } catch (error) {
    console.error('Failed to load user group rates:', error)
  }
}

// 分组/渠道/费率只服务筛选器与创建弹窗，等首屏密钥列表绘制完、浏览器空闲后再取，
// 不和首屏数据抢带宽与主线程。
let keysDisposed = false
let secondaryIdleHandle: number | undefined
let secondaryTimer: number | undefined
function scheduleSecondaryData() {
  if (keysDisposed || secondaryIdleHandle !== undefined || secondaryTimer !== undefined) return
  const run = () => {
    secondaryIdleHandle = undefined
    secondaryTimer = undefined
    if (keysDisposed) return
    void whenKeysAfterPaint().then(() => {
      if (keysDisposed) return
      void loadGroups()
      void loadUserGroupRates()
    })
  }
  // 与首屏绘制解耦：等页面完成首帧后再拉分组/费率。
  secondaryTimer = window.setTimeout(run, 0)
}

/** 表格模式翻页/刷新时保留旧行并盖加载遮罩（首次加载走 KeysEmptyState 的 loading） */
const pagingKeys = computed(() => loading.value && viewMode.value === 'table' && apiKeys.value.length > 0)

/** 表格模式：按页加载并替换列表（表格不做无限滚动） */
const loadTablePage = async (page: number) => {
  abortController?.abort()
  const controller = new AbortController()
  abortController = controller
  const { signal } = controller
  loading.value = true
  usageLoading.value = false
  listEpoch += 1
  const epoch = listEpoch
  try {
    const filters = buildListFilters()
    const initialRequest = page === 1
      ? takeInitialKeysRequest(page, pagination.value.page_size, filters, { signal })
      : null
    const response = await (initialRequest ?? keysAPI.list(page, pagination.value.page_size, filters, { signal }))
    if (signal.aborted || epoch !== listEpoch) return
    apiKeys.value = response.items
    pagination.value.page = page
    pagination.value.total = response.total
    pagination.value.pages = response.pages
    reachedEnd.value = true
    handleSelectionChange([])
    usageLoading.value = apiKeys.value.length > 0
    if (apiKeys.value.length > 0) {
      void loadUsageStats(apiKeys.value.map((k) => k.id), signal)
    }
  } catch (error) {
    if (!isAbortError(error)) appStore.showError(t('keys.failedToLoad'))
  } finally {
    if (abortController === controller) loading.value = false
  }
}

/** 统一刷新入口：卡片走无限滚动窗口，表格走单页 */
const reloadKeys = (options: { preserveLoaded?: boolean } = {}) => {
  if (viewMode.value === 'table') {
    return loadTablePage(options.preserveLoaded ? pagination.value.page : 1)
  }
  return loadApiKeys(options)
}

const onTablePageChange = (page: number) => {
  void loadTablePage(page)
}

const onTablePageSizeChange = (size: number) => {
  pagination.value.page_size = size
  void loadTablePage(1)
}

/**
 * 加载下一页并追加。
 * 不再提供页码/每页条数控件——密钥列表通常只有个位数，翻页器纯属噪音。
 */
const loadMoreKeys = async () => {
  if (viewMode.value === 'table') return
  if (loading.value || loadingMore.value || !hasMore.value) return
  loadingMore.value = true
  const epoch = listEpoch
  const nextPage = pagination.value.page + 1
  try {
    const response = await keysAPI.list(
      nextPage,
      pagination.value.page_size,
      buildListFilters(),
    )
    // 期间列表被刷新过（改状态/编辑/删除等）：丢弃这页，避免和刷新后的窗口重复或错位
    if (epoch !== listEpoch) return
    pagination.value.page = nextPage
    pagination.value.total = response.total
    pagination.value.pages = response.pages
    if (response.items.length === 0) reachedEnd.value = true
    const seen = new Set(apiKeys.value.map((k) => k.id))
    apiKeys.value = [...apiKeys.value, ...response.items.filter((k) => !seen.has(k.id))]
    if (response.items.length > 0) {
      void loadUsageStats(response.items.map((k) => k.id), new AbortController().signal, true)
    }
  } catch (error) {
    if (!isAbortError(error)) appStore.showError(t('keys.failedToLoad'))
  } finally {
    loadingMore.value = false
    // 追加完成后哨兵可能仍在视口内（首屏很高/内容不足一屏），再补一次
    requestAnimationFrame(() => maybeLoadMore())
  }
}

/** 哨兵是否已进入视口下方 240px 的安全区 */
function maybeLoadMore() {
  if (viewMode.value === 'table') return
  const el = loadMoreSentinel.value
  if (!el) return
  const rect = el.getBoundingClientRect()
  if (rect.top <= window.innerHeight + 240) void loadMoreKeys()
}

let scrollRaf = 0
function onListScroll() {
  if (viewMode.value === 'table') return
  if (scrollRaf) return
  scrollRaf = requestAnimationFrame(() => {
    scrollRaf = 0
    maybeLoadMore()
  })
}

const handleSort = (key: string, order: 'asc' | 'desc') => {
  selectedIds.value = []
  sortState.value.sort_by = key
  sortState.value.sort_order = order
  pagination.value.page = 1
  reloadKeys()
}

const editKey = (key: ApiKey) => {
  selectedKey.value = key
  const hasIPRestriction = (key.ip_whitelist?.length > 0) || (key.ip_blacklist?.length > 0)
  const hasExpiration = !!key.expires_at
  formData.value = {
    name: key.name,
    group_id: key.group_id,
    status: key.status === 'quota_exhausted' || key.status === 'expired' ? 'inactive' : key.status,
    use_custom_key: false,
    custom_key: '',
    enable_ip_restriction: hasIPRestriction,
    ip_whitelist: (key.ip_whitelist || []).join('\n'),
    ip_blacklist: (key.ip_blacklist || []).join('\n'),
    enable_quota: key.quota > 0,
    quota: key.quota > 0 ? key.quota : null,
    enable_rate_limit: (key.rate_limit_5h > 0) || (key.rate_limit_1d > 0) || (key.rate_limit_7d > 0),
    rate_limit_5h: key.rate_limit_5h || null,
    rate_limit_1d: key.rate_limit_1d || null,
    rate_limit_7d: key.rate_limit_7d || null,
    enable_expiration: hasExpiration,
    expiration_preset: 'custom',
    expiration_date: key.expires_at ? formatDateTimeLocal(key.expires_at) : ''
  }
  showEditModal.value = true
}

const toggleKeyStatus = async (key: ApiKey) => {
  if (isKeyPending(key.id, 'status')) return
  const newStatus = key.status === 'active' ? 'inactive' : 'active'
  setKeyPending(key.id, 'status')
  try {
    await keysAPI.toggleStatus(key.id, newStatus)
    appStore.showSuccess(
      newStatus === 'active' ? t('keys.keyEnabledSuccess') : t('keys.keyDisabledSuccess')
    )
    reloadKeys({ preserveLoaded: true })
  } catch (error) {
    appStore.showError(t('keys.failedToUpdateStatus'))
  } finally {
    setKeyPending(key.id, null)
  }
}

/* ---- 卡片右键快捷菜单：原生右键在卡片上被拦截，换成我们自己的操作面板 ---- */
interface CtxItem {
  key: string
  label: string
  danger?: boolean
  disabled?: boolean
}
const ctxOpen = ref(false)
const ctxX = ref(0)
const ctxY = ref(0)
const ctxTarget = ref<ApiKey | null>(null)

const ctxItems = computed<CtxItem[]>(() => {
  const key = ctxTarget.value
  if (!key) return []
  return [
    { key: 'copy', label: t('keys.copyToClipboard') },
    { key: 'edit', label: t('common.edit') },
    {
      key: 'toggle',
      label: key.status === 'active' ? t('keys.disable') : t('keys.enable'),
    },
    { key: 'delete', label: t('common.delete'), danger: true },
  ]
})

function openKeyContextMenu(event: MouseEvent, key: ApiKey) {
  ctxTarget.value = key
  ctxX.value = event.clientX
  ctxY.value = event.clientY
  ctxOpen.value = true
}

function onCtxSelect(action: string) {
  const key = ctxTarget.value
  ctxOpen.value = false
  if (!key) return
  switch (action) {
    case 'copy':
      void copyToClipboard(key.key, key.id)
      break
    case 'edit':
      editKey(key)
      break
    case 'toggle':
      void toggleKeyStatus(key)
      break
    case 'delete':
      confirmDelete(key)
      break
  }
}

const setGroupSelectorOpen = (row: ApiKey, open: boolean) => {
  if (open) {
    groupSelectorKeyId.value = row.id
    groupSearchQuery.value = ''
  } else if (groupSelectorKeyId.value === row.id) {
    groupSelectorKeyId.value = null
  }
}

const changeGroup = async (key: ApiKey, newGroupId: number | null) => {
  groupSelectorKeyId.value = null
  if (key.group_id === newGroupId) return

  setKeyPending(key.id, 'group')
  try {
    await keysAPI.update(key.id, { group_id: newGroupId })
    appStore.showSuccess(t('keys.groupChangedSuccess'))
    reloadKeys({ preserveLoaded: true })
  } catch (error) {
    appStore.showError(t('keys.failedToChangeGroup'))
  } finally {
    setKeyPending(key.id, null)
  }
}

const confirmDelete = (key: ApiKey) => {
  selectedKey.value = key
  showDeleteDialog.value = true
}

const handleSubmit = async () => {
  // Validate group_id is required
  if (formData.value.group_id === null) {
    appStore.showError(t('keys.groupRequired'))
    return
  }

  // Validate custom key if enabled
  if (!showEditModal.value && formData.value.use_custom_key) {
    if (!formData.value.custom_key) {
      appStore.showError(t('keys.customKeyRequired'))
      return
    }
    if (customKeyError.value) {
      appStore.showError(customKeyError.value)
      return
    }
  }

  // Parse IP lists only if IP restriction is enabled
  const parseIPList = (text: string): string[] =>
    text.split('\n').map(ip => ip.trim()).filter(ip => ip.length > 0)
  const ipWhitelist = formData.value.enable_ip_restriction ? parseIPList(formData.value.ip_whitelist) : []
  const ipBlacklist = formData.value.enable_ip_restriction ? parseIPList(formData.value.ip_blacklist) : []

  // Calculate quota value (null/empty/0 = unlimited, stored as 0)
  const quota = formData.value.quota && formData.value.quota > 0 ? formData.value.quota : 0

  // Calculate expiration
  let expiresInDays: number | undefined
  let expiresAt: string | null | undefined
  if (formData.value.enable_expiration && formData.value.expiration_date) {
    if (!showEditModal.value) {
      // Create mode: calculate days from date
      const expDate = new Date(formData.value.expiration_date)
      const now = new Date()
      const diffDays = Math.ceil((expDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24))
      expiresInDays = diffDays > 0 ? diffDays : 1
    } else {
      // Edit mode: use custom date directly
      expiresAt = new Date(formData.value.expiration_date).toISOString()
    }
  } else if (showEditModal.value) {
    // Edit mode: if expiration disabled or date cleared, send empty string to clear
    expiresAt = ''
  }

  // Calculate rate limit values (send 0 when toggle is off)
  const rateLimitData = formData.value.enable_rate_limit ? {
    rate_limit_5h: formData.value.rate_limit_5h && formData.value.rate_limit_5h > 0 ? formData.value.rate_limit_5h : 0,
    rate_limit_1d: formData.value.rate_limit_1d && formData.value.rate_limit_1d > 0 ? formData.value.rate_limit_1d : 0,
    rate_limit_7d: formData.value.rate_limit_7d && formData.value.rate_limit_7d > 0 ? formData.value.rate_limit_7d : 0,
  } : { rate_limit_5h: 0, rate_limit_1d: 0, rate_limit_7d: 0 }

  submitting.value = true
  try {
    if (showEditModal.value && selectedKey.value) {
      const updates: UpdateApiKeyRequest = {
        name: formData.value.name,
        group_id: formData.value.group_id,
        ip_whitelist: ipWhitelist,
        ip_blacklist: ipBlacklist,
        quota: quota,
        expires_at: expiresAt,
        rate_limit_5h: rateLimitData.rate_limit_5h,
        rate_limit_1d: rateLimitData.rate_limit_1d,
        rate_limit_7d: rateLimitData.rate_limit_7d,
      }
      if (shouldSubmitEditStatus(selectedKey.value, formData.value.status)) {
        updates.status = formData.value.status
      }
      await keysAPI.update(selectedKey.value.id, updates)
      appStore.showSuccess(t('keys.keyUpdatedSuccess'))
    } else {
      const customKey = formData.value.use_custom_key ? formData.value.custom_key : undefined
      await keysAPI.create(
        formData.value.name,
        formData.value.group_id,
        customKey,
        ipWhitelist,
        ipBlacklist,
        quota,
        expiresInDays,
        rateLimitData
      )
      appStore.showSuccess(t('keys.keyCreatedSuccess'))
      // Only advance tour if active, on submit step, and creation succeeded
      if (onboardingStore.isCurrentStep('[data-tour="key-form-submit"]')) {
        onboardingStore.nextStep(500)
      }
    }
    closeModals()
    reloadKeys({ preserveLoaded: true })
  } catch (error: unknown) {
    appStore.showError(extractI18nErrorMessage(error, t, 'keys.errors', t('keys.failedToSave')))
    // Don't advance tour on error
  } finally {
    submitting.value = false
  }
}

/**
 * 处理删除 API Key 的操作
 * 优化：错误处理改进，优先显示后端返回的具体错误消息（如权限不足等），
 * 若后端未返回消息则显示默认的国际化文本
 */
const handleDelete = async () => {
  if (!selectedKey.value) return
  const target = selectedKey.value
  if (isKeyPending(target.id, 'delete')) return
  setKeyPending(target.id, 'delete')

  try {
    await keysAPI.delete(target.id)
    appStore.showSuccess(t('keys.keyDeletedSuccess'))
    showDeleteDialog.value = false
    reloadKeys({ preserveLoaded: true })
  } catch (error: unknown) {
    appStore.showError(extractI18nErrorMessage(error, t, 'keys.errors', t('keys.failedToDelete')))
  } finally {
    setKeyPending(target.id, null)
  }
}

const closeModals = () => {
  showCreateModal.value = false
  showEditModal.value = false
  selectedKey.value = null
  formData.value = {
    name: '',
    group_id: null,
    status: 'active',
    use_custom_key: false,
    custom_key: '',
    enable_ip_restriction: false,
    ip_whitelist: '',
    ip_blacklist: '',
    enable_quota: false,
    quota: null,
    enable_rate_limit: false,
    rate_limit_5h: null,
    rate_limit_1d: null,
    rate_limit_7d: null,
    enable_expiration: false,
    expiration_preset: '30',
    expiration_date: ''
  }
}

// Show reset quota confirmation dialog
const confirmResetQuota = () => {
  showResetQuotaDialog.value = true
}

// Set expiration date based on quick select days
const setExpirationDays = (days: number) => {
  formData.value.expiration_preset = days.toString() as '7' | '30' | '90'
  const expDate = new Date()
  expDate.setDate(expDate.getDate() + days)
  formData.value.expiration_date = formatDateTimeLocal(expDate.toISOString())
}

// Reset quota used for an API key
const resetQuotaUsed = async () => {
  const key = selectedKey.value
  if (!key) return
  showResetQuotaDialog.value = false
  try {
    const updatedKey = await keysAPI.update(key.id, { reset_quota: true })
    appStore.showSuccess(t('keys.quotaResetSuccess'))
    key.quota_used = updatedKey.quota_used
    if (key.status !== updatedKey.status) {
      key.status = updatedKey.status
      if (selectedKey.value?.id === key.id) {
        formData.value.status = updatedKey.status === 'active' ? 'active' : 'inactive'
      }
    }
  } catch (error: unknown) {
    const errorMsg = extractI18nErrorMessage(error, t, 'keys.errors', t('keys.failedToResetQuota'))
    appStore.showError(errorMsg)
  }
}

// Show reset rate limit confirmation dialog (from edit modal)
const confirmResetRateLimit = () => {
  showResetRateLimitDialog.value = true
}

// Show reset rate limit confirmation dialog (from table row)
const confirmResetRateLimitFromTable = (row: ApiKey) => {
  selectedKey.value = row
  showResetRateLimitDialog.value = true
}

// Reset rate limit usage for an API key
const resetRateLimitUsage = async () => {
  if (!selectedKey.value) return
  showResetRateLimitDialog.value = false
  try {
    await keysAPI.update(selectedKey.value.id, { reset_rate_limit_usage: true })
    appStore.showSuccess(t('keys.rateLimitResetSuccess'))
    // Refresh key data
    await reloadKeys({ preserveLoaded: true })
    // Update the editing key with fresh data
    const refreshedKey = apiKeys.value.find(k => k.id === selectedKey.value!.id)
    if (refreshedKey) {
      selectedKey.value = refreshedKey
    }
  } catch (error: unknown) {
    const errorMsg = extractI18nErrorMessage(error, t, 'keys.errors', t('keys.failedToResetRateLimit'))
    appStore.showError(errorMsg)
  }
}


function formatResetTime(resetAt: string | null): string {
  return formatRemainingTime(resetAt, now.value, t('keys.resetNow'))
}

/** 该密钥是否设置了任意时间窗口的速率限制（卡片展示状态用） */
function hasRateLimits(row: ApiKey): boolean {
  return (row.rate_limit_5h ?? 0) > 0 || (row.rate_limit_1d ?? 0) > 0 || (row.rate_limit_7d ?? 0) > 0
}

/** 只返回真正配置了上限的时间窗，供卡片里的并排小格渲染 */
function rateWindows(row: ApiKey) {
  return [
    { key: '5h', limit: row.rate_limit_5h, used: row.usage_5h, resetAt: row.reset_5h_at },
    { key: '1d', limit: row.rate_limit_1d, used: row.usage_1d, resetAt: row.reset_1d_at },
    { key: '7d', limit: row.rate_limit_7d, used: row.usage_7d, resetAt: row.reset_7d_at },
  ].filter((w) => (w.limit ?? 0) > 0)
}

const { c } = useUserCoreCopy()

// 卡片上的创建时间只保留“月+日”（跨年才带年份），避免长串时间戳挤爆卡片
function formatShortDate(iso: string | null): string {
  if (!iso) return '-'
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return iso
  const sameYear = date.getFullYear() === new Date().getFullYear()
  const dateLocale = typeof locale.value === 'string' && locale.value ? locale.value : undefined
  return new Intl.DateTimeFormat(dateLocale, sameYear
    ? { month: 'short', day: 'numeric' }
    : { year: 'numeric', month: 'short', day: 'numeric' }
  ).format(date)
}

watch([quickImportKey, manualConfigKey, ccsClientKey, showCreateModal, showEditModal, showBulkEditModal, showDeleteDialog, showBulkDeleteDialog, showResetQuotaDialog, showResetRateLimitDialog], () => {
  if (quickImportKey.value !== null) quickImportMounted.value = true
  if (manualConfigKey.value !== null) manualConfigMounted.value = true
  if (ccsClientKey.value !== null) ccsDialogMounted.value = true
  if (showCreateModal.value || showEditModal.value) formDialogMounted.value = true
  if (showBulkEditModal.value) bulkEditMounted.value = true
  if (showDeleteDialog.value) deleteDialogMounted.value = true
  if (showBulkDeleteDialog.value) bulkDeleteDialogMounted.value = true
  if (showResetQuotaDialog.value) resetQuotaDialogMounted.value = true
  if (showResetRateLimitDialog.value) resetRateLimitDialogMounted.value = true
})

onMounted(() => {
  loadSavedColumns()
  loadTableColumns()
  // 表格视图默认按 ID 顺序（从小到大）
  if (viewMode.value === 'table') {
    sortState.value.sort_by = 'id'
    sortState.value.sort_order = 'asc'
  }
  void reloadKeys().finally(() => { scheduleSecondaryData() })
  resetTimer = setInterval(() => { now.value = new Date() }, 60000)
  window.addEventListener('scroll', onListScroll, { passive: true })
  window.addEventListener('resize', onListScroll, { passive: true })
  // 首屏内容不足一屏时直接补齐
  requestAnimationFrame(() => maybeLoadMore())
})

onUnmounted(() => {
  keysDisposed = true
  if (secondaryIdleHandle !== undefined) window.cancelIdleCallback?.(secondaryIdleHandle)
  if (secondaryTimer !== undefined) window.clearTimeout(secondaryTimer)
  window.removeEventListener('scroll', onListScroll)
  window.removeEventListener('resize', onListScroll)
  if (scrollRaf) cancelAnimationFrame(scrollRaf)
  if (resetTimer) clearInterval(resetTimer)
})
const setFilterSearch = (value: string) => { filterSearch.value = value }
const clearSelection = () => { selectedIds.value = [] }
const refreshKeys = () => { reloadKeys({ preserveLoaded: true }) }
const openCreate = () => { showCreateModal.value = true }
const onSortSelect = (value: string | number | boolean | null) => {
  if (value === 'concurrency') handleSort('current_concurrency', 'asc')
  else if (value === 'id') handleSort('id', 'asc')
  else handleSort('created_at', value === 'asc' ? 'asc' : 'desc')
}

/** 视图模式：默认卡片，可切换表格；记住上次选择 */
const VIEW_MODE_KEY = STORAGE_KEYS.keysView
const viewMode = ref<'cards' | 'table'>(readStoredViewMode())
function readStoredViewMode(): 'cards' | 'table' {
  try {
    return localStorage.getItem(VIEW_MODE_KEY) === 'table' ? 'table' : 'cards'
  } catch {
    return 'cards'
  }
}
function setViewMode(mode: 'cards' | 'table') {
  viewMode.value = mode
  try { localStorage.setItem(VIEW_MODE_KEY, mode) } catch { /* 存不了就用本次会话的值 */ }
  // 表格默认按 ID 顺序展示；两种模式的数据加载方式不同，切过去要重新取数
  if (mode === 'table' && sortState.value.sort_by !== 'id') {
    handleSort('id', 'asc')
    return
  }
  void reloadKeys()
}

const keysToolbarVm = {
  t,
  c,
  lc,
  get viewMode() { return viewMode.value },
  setViewMode,
  get total() { return pagination.value.total },
  get hasKeys() { return apiKeys.value.length > 0 },
  get allSelected() { return allSelected.value },
  get selectionIndeterminate() { return selectionIndeterminate.value },
  get selectedCount() { return selectedIds.value.length },
  get bulkBusy() { return bulkBusy.value },
  get bulkMenuOpen() { return bulkMenuOpen.value },
  get loading() { return loading.value },
  get filterSearch() { return filterSearch.value },
  setFilterSearch,
  onFilterChange,
  get groupFilterOptions() { return groupFilterOptions.value },
  get filterGroupId() { return filterGroupId.value },
  onGroupFilterChange,
  get statusFilterOptions() { return statusFilterOptions.value },
  get filterStatus() { return filterStatus.value },
  onStatusFilterChange,
  get sortValue() {
    if (sortState.value.sort_by === 'current_concurrency') return 'concurrency'
    if (sortState.value.sort_by === 'id') return 'id'
    return sortState.value.sort_order
  },
  onSortSelect,
  get columnsCount() { return viewMode.value === 'table' ? tableColumns.value.length : columns.value.length },
  get allColumnsCount() { return allColumns.value.length },
  get toggleableColumns() { return viewMode.value === 'table' ? tableToggleableColumns.value : toggleableColumns.value },
  isColumnVisible: (key: string) => (viewMode.value === 'table' ? isTableColumnVisible(key) : isColumnVisible(key)),
  toggleColumn: (key: string) => (viewMode.value === 'table' ? toggleTableColumn(key) : toggleColumn(key)),
  resetColumns: () => (viewMode.value === 'table' ? resetTableColumns() : resetColumns()),
  get columnsIsDefault() { return viewMode.value === 'table' ? isTableColumnsDefault.value : isDefaultColumns.value },
  toggleSelectAll,
  toggleBulkMenu,
  clearSelection,
  refresh: refreshKeys,
  openCreate,
  get endpointBaseUrl() { return endpointBaseUrl.value },
  get customEndpoints() { return publicSettings.value?.custom_endpoints || [] },
}

const isSelected = (id: number) => selectedIds.value.includes(id)
const onKeySelectChange = (row: ApiKey, checked: boolean) => {
  handleSelectionChange(checked ? [...selectedIds.value, row.id] : selectedIds.value.filter((id) => id !== row.id))
}
const setGroupSearchQuery = (value: string) => { groupSearchQuery.value = value }

const keyCardVm = {
  t,
  lc,
  c,
  isColumnVisible,
  maskApiKey,
  copyToClipboard,
  hasRateLimits,
  rateWindows,
  formatResetTime,
  formatDateTime,
  formatShortDate,
  setGroupSelectorOpen,
  setGroupButtonRef,
  isKeyPending,
  setGroupSearchQuery,
  changeGroup,
  openQuickImport,
  toggleKeyStatus,
  editKey,
  confirmDelete,
  openKeyContextMenu,
  confirmResetRateLimitFromTable,
  onKeySelectChange,
  isSelected,
  get copiedKeyId() { return copiedKeyId.value },
  get usageLoading() { return usageLoading.value },
  get usageStats() { return usageStats.value },
  get groupSelectorKeyId() { return groupSelectorKeyId.value },
  get groupSearchQuery() { return groupSearchQuery.value },
  get filteredGroupOptions() { return filteredGroupOptions.value },
}

/** 表格视图：在卡片 vm 基础上补上列定义、排序与表格专用动作 */
/**
 * 表格视图 vm：必须用 Proxy 转发到 keyCardVm，
 * 直接展开会把 getter 求值成静态快照（分组弹层、用量、复制状态都不再更新）。
 */
const keysTableVm = new Proxy(
  {
    get columns() { return tableColumns.value },
    get userGroupRates() { return userGroupRates.value },
  } as Record<string, any>,
  {
    get(target, key) {
      if (typeof key === 'string' && key in target) return target[key]
      return (keyCardVm as Record<string, any>)[key as string]
    },
  },
)

// 创建/编辑表单的全部状态与方法通过 vm 透传给异步弹窗组件（模板已拆出本 chunk）。
const formDialogVm = {
  get showCreateModal() { return showCreateModal.value },
  get showEditModal() { return showEditModal.value },
  get formData() { return formData.value },
  get customKeyError() { return customKeyError.value },
  get createProvider() { return createProvider.value },
  get createProviderOptions() { return createProviderOptions.value },
  get groups() { return groups.value },
  get formGroupOptions() { return formGroupOptions.value },
  get statusOptions() { return statusOptions.value },
  get selectedKey() { return selectedKey.value },
  get submitting() { return submitting.value },
  selectCreateProvider,
  confirmResetQuota,
  confirmResetRateLimit,
  setExpirationDays,
  closeModals,
  handleSubmit,
}
</script>
<style scoped src="./KeysView.css"></style>