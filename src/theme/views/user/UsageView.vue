<template>
  <UserShell>
    <section class="st-section usage">
      <div class="st-shell usage__wrap">
        <!-- 时间范围：整页共用的筛选条件，独立成卡放在最上面 -->
        <div class="st-card st-card--pad usage-range">
          <div class="usage-range__row">
            <UserDateRangePicker
              class="usage-range__interval"
              :start-date="startDate"
              :end-date="endDate"
              :active="usageRangePreset === 'custom'"
              @change="applyCustomUsageRange"
            />
            <SegmentedControl class="usage-range__presets" :model-value="usageRangePreset" :options="usageRangePresets"
              :label="t('usage.timeRange')" @update:model-value="applyUsageRangePreset" />
            <SegmentedControl class="usage-range__granularity" :model-value="granularity" :options="granularityOptions"
              :label="t('dashboard.granularity')" @update:model-value="setGranularity" />
          </div>
        </div>

        <div class="st-card stats" :aria-busy="showStatsSkeleton">
          <article v-for="card in summaryCards" :key="card.label" class="stat">
            <span class="stat__top">
              <template v-if="showStatsSkeleton">
                <span class="st-skeleton stat__sk stat__sk--label"></span>
                <span class="st-skeleton stat__sk w-10 h-3"></span>
              </template>
              <template v-else>
                <span class="st-stat__label">{{ card.label }}</span>
                <span v-if="card.tag" class="stat__tag">{{ card.tag }}</span>
              </template>
            </span>
            <span v-if="showStatsSkeleton" class="st-skeleton stat__sk stat__sk--value"></span>
            <span v-else class="st-stat__value st-num">
              {{ card.value }}<span v-if="card.unit" class="st-stat__unit">{{ card.unit }}</span>
            </span>
            <span v-if="showStatsSkeleton" class="st-skeleton stat__sk stat__sk--hint"></span>
            <span v-else-if="card.hint" class="stat__hint">{{ card.hint }}</span>
          </article>
        </div>
      </div>
    </section>

    <!-- 趋势 / 分布 -->
    <section class="st-section--tight usage-charts">
      <div class="st-shell">
        <div class="charts">
          <div class="charts__trend">
            <article :ref="(el) => setChartCard('trend', el)" class="st-card st-card--pad chart chart--trend">
              <div v-if="!chartRevealed.trend" class="chart-pending" aria-hidden="true">
                <span class="st-skeleton chart-pending__title"></span>
                <span class="st-skeleton chart-pending__body"></span>
              </div>
              <TokenUsageTrendLite v-else-if="useLiteTrendChart" :trend-data="trendData" :loading="chartsLoading" />
              <TokenUsageTrend v-else :trend-data="trendData" :loading="chartsLoading" />
            </article>

            <article :ref="(el) => setChartCard('model', el)" class="st-card st-card--pad chart chart--distribution">
              <div v-if="!chartRevealed.model" class="chart-pending" aria-hidden="true">
                <span class="st-skeleton chart-pending__title"></span>
                <span class="st-skeleton chart-pending__body"></span>
              </div>
              <ModelDistributionChart
                v-else
                v-model:metric="modelDistributionMetric"
                :model-stats="requestedModelStats"
                :visible-rows="distributionVisibleRows"
                show-series-markers
                :loading="modelStatsLoading"
                :show-source-toggle="false"
                :show-metric-toggle="true"
                :enable-breakdown="false"
                :show-account-cost="false"
                :start-date="startDate"
                :end-date="endDate"
              />
            </article>
          </div>

          <div class="charts__distribution">
            <article :ref="(el) => setChartCard('endpoint', el)" class="st-card st-card--pad chart chart--endpoint">
              <div v-if="!chartRevealed.endpoint" class="chart-pending" aria-hidden="true">
                <span class="st-skeleton chart-pending__title"></span>
                <span class="st-skeleton chart-pending__body"></span>
              </div>
              <EndpointDistributionChart
                v-else
                v-model:metric="endpointDistributionMetric"
                :endpoint-stats="inboundEndpointStats"
                :loading="endpointStatsLoading"
                :visible-rows="distributionVisibleRows"
                :show-metric-toggle="true"
              />
            </article>

            <article :ref="(el) => setChartCard('group', el)" class="st-card st-card--pad chart chart--distribution">
              <div v-if="!chartRevealed.group" class="chart-pending" aria-hidden="true">
                <span class="st-skeleton chart-pending__title"></span>
                <span class="st-skeleton chart-pending__body"></span>
              </div>
              <GroupDistributionChart
                v-else
                v-model:metric="groupDistributionMetric"
                :group-stats="groupStats"
                :visible-rows="distributionVisibleRows"
                :loading="chartsLoading"
                :show-metric-toggle="true"
                :enable-breakdown="false"
                :show-account-cost="false"
                :start-date="startDate"
                :end-date="endDate"
              />
            </article>
          </div>
        </div>
      </div>
    </section>

    <!-- 明细 -->
    <section ref="logsSectionEl" class="st-section--tight logs-sec" :aria-label="c('usage.logs.title')">
      <div class="st-shell">
        <template v-if="logsVisible">
        <header v-if="errorViewEnabled" class="logs__head">
          <SegmentedControl :model-value="activeTab"
            :options="[{ value: 'usage', label: t('usage.tabs.usage') }, { value: 'errors', label: t('usage.tabs.errors') }]"
            :label="c('usage.logs.title')" @update:model-value="value => value === 'usage' ? switchToUsage() : switchToErrors()" />
        </header>

        <div class="st-card st-card--pad filters" role="group" :aria-label="c('usage.filters.title')">
          <div v-if="activeTab === 'usage'" class="filters__grid">
            <div>
              <label class="st-label" for="usage-filter-key">{{ t('usage.apiKeyFilter') }}</label>
              <Select id="usage-filter-key" v-model="filters.api_key_id" :aria-label="t('usage.apiKeyFilter')" :options="apiKeyOptions" @change="applyFilters" />
            </div>
            <div>
              <label class="st-label" for="usage-filter-model">{{ t('usage.model') }}</label>
              <Select id="usage-filter-model" v-model="filters.model" :aria-label="t('usage.model')" :options="modelOptions" searchable @change="applyFilters" />
            </div>
            <div>
              <label class="st-label" for="usage-filter-group">{{ t('admin.usage.group') }}</label>
              <Select id="usage-filter-group" v-model="filters.group_id" :aria-label="t('admin.usage.group')" :options="groupOptions" searchable @change="applyFilters" />
            </div>
            <div>
              <label class="st-label" for="usage-filter-type">{{ t('usage.type') }}</label>
              <Select id="usage-filter-type" v-model="filters.request_type" :aria-label="t('usage.type')" :options="requestTypeOptions" @change="applyFilters" />
            </div>
            <div>
              <label class="st-label" for="usage-filter-kind">{{ t('usage.compactionFilter') }}</label>
              <Select id="usage-filter-kind" v-model="filters.native_compaction_v2" :aria-label="t('usage.compactionFilter')" :options="compactionOptions" @change="applyFilters" />
            </div>
            <div v-if="subscriptionFeatureEnabled">
              <label class="st-label" for="usage-filter-billing-type">{{ t('admin.usage.billingType') }}</label>
              <Select id="usage-filter-billing-type" v-model="filters.billing_type" :aria-label="t('admin.usage.billingType')" :options="billingTypeOptions" @change="applyFilters" />
            </div>
            <div>
              <label class="st-label" for="usage-filter-billing-mode">{{ t('admin.usage.billingMode') }}</label>
              <Select id="usage-filter-billing-mode" v-model="filters.billing_mode" :aria-label="t('admin.usage.billingMode')" :options="billingModeOptions" @change="applyFilters" />
            </div>
          </div>
          <div v-else-if="errorViewEnabled" class="filters__grid">
            <div>
              <label class="st-label" for="usage-error-filter-key">{{ t('usage.errors.keyName') }}</label>
              <Select id="usage-error-filter-key" v-model="errorFilter.api_key_id" :aria-label="t('usage.errors.keyName')" :options="errorKeyOptions" @change="applyErrorFilters" />
            </div>
            <div>
              <label class="st-label" for="usage-error-filter-model">{{ t('usage.errors.model') }}</label>
              <Select
                id="usage-error-filter-model"
                v-model="errorFilter.model"
                :aria-label="t('usage.errors.model')"
                :options="errorModelOptions"
                searchable
                creatable
                clearable
                :placeholder="t('usage.errors.modelPlaceholder')"
                @change="applyErrorFilters"
              />
            </div>
            <div>
              <label class="st-label" for="usage-error-filter-category">{{ t('usage.errors.category') }}</label>
              <Select id="usage-error-filter-category" v-model="errorFilter.category" :aria-label="t('usage.errors.category')" :options="errorCategoryOptions" @change="applyErrorFilters" />
            </div>
            <div>
              <label class="st-label" for="usage-error-filter-status">{{ t('usage.errors.status') }}</label>
              <Select id="usage-error-filter-status" v-model="errorFilter.status_code" :aria-label="t('usage.errors.status')" :options="errorStatusOptions" @change="applyErrorFilters" />
            </div>
          </div>

          <div class="filters__actions">
            <button type="button" class="st-btn st-btn--quiet st-btn--sm" @click="refreshData" :disabled="activeTab === 'errors' ? errorLoading : loading">
              {{ t('common.refresh') }}
            </button>
            <button type="button" class="st-btn st-btn--quiet st-btn--sm" @click="resetFilters">
              {{ t('common.reset') }}
            </button>
            <div class="st-colset">
              <button
                type="button"
                data-testid="usage-column-settings"
                class="st-btn st-btn--quiet st-btn--sm"
                :aria-expanded="showColumnDropdown"
                @click="showColumnDropdown = !showColumnDropdown"
              >
                <Icon name="grid" size="sm" />
                {{ c('usage.logs.colSettings') }}
              </button>
              <div v-if="showColumnDropdown" class="st-colset__menu st-colset__menu--custom">
                    <div class="st-colset__head">
                      <p class="st-colset__title">{{ c('usage.logs.colSettings') }} · {{ currentVisibleColumnsCount }}/{{ currentAllColumnsCount }}</p>
                      <button
                        type="button"
                        class="st-colset__reset"
                        :disabled="isCurrentColumnsDefault"
                        @click="resetCurrentColumns"
                      >
                        {{ t('common.reset') }}
                      </button>
                    </div>
                    <div class="st-colset__list">
                      <button
                        v-for="col in currentToggleableColumns"
                        :key="col.key"
                        type="button"
                        :data-testid="'usage-column-toggle-' + col.key"
                        class="st-colset__item"
                        :aria-pressed="isCurrentColumnVisible(col.key)"
                        @click="toggleCurrentColumn(col.key)"
                      >
                        <span>{{ col.label }}</span>
                        <Icon v-if="isCurrentColumnVisible(col.key)" name="check" size="sm" class="st-accent" />
                      </button>
                    </div>
              </div>
            </div>
            <button
              v-if="activeTab === 'usage'"
              type="button"
              class="st-btn st-btn--primary st-btn--sm"
              @click="exportToCSV"
              :disabled="exporting"
            >
              {{ exporting ? t('usage.exporting') : t('usage.exportCsv') }}
            </button>
          </div>
        </div>

        <template v-if="activeTab === 'usage'">
          <div v-if="loadError" class="st-card st-card--pad error-state">
            <span class="error-state__mark"><Icon name="exclamationCircle" size="lg" /></span>
            <div class="flex flex-col gap-1">
              <h2 class="st-display-3">{{ c('usage.errorTitle') }}</h2>
              <p class="st-body">{{ c('usage.errorBody') }}</p>
            </div>
            <button type="button" class="st-btn st-btn--primary st-btn--sm" @click="refreshData">{{ c('usage.retry') }}</button>
          </div>

          <EmptyState
            v-else-if="!loading && usageLogs.length === 0"
            class="st-card st-card--pad st-card--halo"
            :title="c('usage.logs.empty')"
            :description="c('usage.logs.emptyHint')"
          >
            <template #icon>
              <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="1.6">
                <path d="M4 7h16M4 12h10M4 17h7" stroke-linecap="round" />
                <circle cx="18" cy="16" r="3.2" />
              </svg>
            </template>
            <template #action>
              <RouterLink to="/keys" class="st-btn st-btn--primary st-btn--sm">{{ c('usage.logs.emptyCta') }}</RouterLink>
            </template>
          </EmptyState>

          <!-- 明细表：骨架与真实表格共用同一个容器，数据到达后原地替换，避免整块跳动 -->
          <div v-else class="logs" :aria-busy="showLogsSkeleton" :class="{ 'logs--paging': pagingLogs }">
            <div v-if="showLogsSkeleton" class="ulog-sk" aria-hidden="true">
              <!-- 真实表格在有 IP 时会出现「批量获取归属地」工具条，骨架照它的高度留位 -->
              <div class="ulog-sk__geo">
                <span class="st-skeleton ulog-sk__geo-hint"></span>
                <span class="st-skeleton ulog-sk__geo-btn"></span>
              </div>
              <div class="ulog-sk__scroll">
                <table class="ulog-sk__table">
                  <thead>
                    <tr>
                      <th
                        v-for="col in visibleColumns"
                        :key="col.key"
                        class="ulog-sk__th"
                        :class="'ulog-sk__th--' + col.key"
                      >{{ col.label }}</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr v-for="i in pagination.page_size" :key="i" class="ulog-sk__row">
                      <td
                        v-for="col in visibleColumns"
                        :key="col.key"
                        class="ulog-sk__td"
                        :class="'ulog-sk__td--' + col.key"
                      >
                        <span class="ulog-sk__cell">
                          <span v-if="col.key === 'created_at'" class="ulog-sk__time">
                            <span class="st-skeleton ulog-sk__bar ulog-sk__bar--date"></span>
                            <span class="st-skeleton ulog-sk__bar ulog-sk__bar--clock"></span>
                          </span>
                          <span
                            v-else
                            class="st-skeleton ulog-sk__bar"
                            :class="'ulog-sk__bar--' + col.key"
                          ></span>
                        </span>
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
              <div class="ulog-sk__pager">
                <span class="st-skeleton ulog-sk__pager-meta"></span>
                <span class="st-skeleton ulog-sk__pager-nav"></span>
              </div>
            </div>

            <template v-else>
              <div v-if="pagingLogs" class="logs__loading" role="status" :aria-label="t('common.loading')">
                <span class="logs__spinner" aria-hidden="true"></span>
              </div>
              <component
                :is="UsageLogsTable"
                :logs="usageLogs"
                :columns="visibleColumns"
                :time-sort-order="sortState.sort_order"
                @toggle-time-sort="toggleTimeSort"
                @ipGeoBatchFailed="handleIpGeoBatchFailed"
                @row-context-menu="openLogContextMenu"
              >
                <template v-if="pagination.total > 0 && Pagination" #footer>
                  <div class="logs__pager">
                    <component
                      :is="Pagination"
                      :page="pagination.page"
                      :total="pagination.total"
                      :page-size="pagination.page_size"
                      @update:page="handlePageChange"
                      @update:pageSize="handlePageSizeChange"
                    />
                  </div>
                </template>
              </component>
            </template>
          </div>
        </template>

        <UserErrorRequestsTable
          v-else-if="errorViewEnabled"
          :rows="errorRows"
          :loading="errorLoading"
          :total="errorTotal"
          :page="errorPage"
          :page-size="errorPageSize"
          :visible-column-keys="errVisibleColumnKeys"
          :sort-by="errorSortBy"
          :sort-order="errorSortOrder"
          @sort="onErrorSort"
          @update:page="onErrorPage"
          @update:pageSize="onErrorPageSize"
          @ipGeoBatchFailed="handleIpGeoBatchFailed"
        />
        </template>
        <div v-else class="st-card st-card--pad" aria-hidden="true">
          <div class="st-skeleton logs-placeholder"></div>
        </div>
      </div>
    </section>
  </UserShell>
</template>

<script setup lang="ts">
import { useSkeleton } from '@/composables/useSkeleton'
import { computed, defineAsyncComponent, defineComponent, h, onMounted, onUnmounted, reactive, ref, shallowRef } from 'vue'
import type { Component, ShallowRef } from 'vue'
const TokenUsageTrendLite = defineAsyncComponent(() => import('@/theme/components/charts/TokenUsageTrendLite.vue'))
import { useI18n } from 'vue-i18n'
import { useAppStore } from '@/stores/app'
import { FeatureFlags, resolveFeatureFlag } from '@/utils/featureFlags'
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

const logsSectionEl = ref<HTMLElement | null>(null)
const logsVisible = ref(false)
let logsObserver: IntersectionObserver | null = null
let logsDataRequested = false
import UserShell from '@/theme/components/shell/UserShell.vue'
import { useBillingCopy } from '@/composables/copy/billing'
import EmptyState from '@/theme/components/common/EmptyState.vue'
import SegmentedControl from '@/theme/components/common/SegmentedControl.vue'
import type { SelectOption } from '@/theme/components/common/Select.vue'
// 明细区组件只在滚动到附近时挂载，异步后首屏不会下载它们与 reka-ui 下拉组件。
const loadPagination = () => import('@/theme/components/common/Pagination.vue')
const loadSelect = () => import('@/theme/components/common/Select.vue')
const Pagination: ShallowRef<Component | null> = shallowRef(null)
// Select chunk 未到时先占住与真实触发器同高的位置，避免筛选卡在加载后突然长高
const SelectLoading = defineComponent({
  name: 'SelectLoading',
  inheritAttrs: false,
  render() {
    return h('div', { class: 'st-skeleton select-loading', 'aria-hidden': 'true' })
  },
})
const Select = defineAsyncComponent({ loader: loadSelect, loadingComponent: SelectLoading, delay: 0 })
import UserDateRangePicker from '@/theme/components/user/usage/UserDateRangePicker.vue'
import { clampUsageDateRange, getUsagePresetDates, isUsagePresetAvailable, type UsageDatePreset, type UsageDateRange } from '@/theme/components/user/usage/usageDateRange'
// 图表运行时（ECharts 约 182 kB gzip）只在图表真正放行时按需下载，不进首屏关键路径。
const ModelDistributionChart = defineAsyncComponent(() => import('@/theme/components/charts/ModelDistributionChart.vue'))
const GroupDistributionChart = defineAsyncComponent(() => import('@/theme/components/charts/GroupDistributionChart.vue'))
const EndpointDistributionChart = defineAsyncComponent(() => import('@/theme/components/charts/EndpointDistributionChart.vue'))
const TokenUsageTrend = defineAsyncComponent(() => import('@/theme/components/charts/TokenUsageTrend.vue'))
import Icon from '@/theme/components/icons/Icon.vue'
const UserErrorRequestsTable = defineAsyncComponent(() => import('@/theme/components/user/UserErrorRequestsTable.vue'))
// 日志表格不走 defineAsyncComponent：数据可能先于组件 chunk 到达，需要显式知道组件是否就绪，
// 在就绪前继续保留骨架，避免表格区先消失、页面高度缩下去再弹回来。
const UsageLogsTable: ShallowRef<Component | null> = shallowRef(null)
let usageLogsTableLoading = false
function ensureUsageLogsTable(): void {
  if (UsageLogsTable.value || usageLogsTableLoading) return
  usageLogsTableLoading = true
  void import('@/theme/components/user/usage/UsageLogsTable.vue')
    .then((mod) => {
      UsageLogsTable.value = mod.default
    })
    .catch((error: unknown) => {
      usageLogsTableLoading = false
      console.error('Failed to load usage logs table:', error)
    })
}
// 分页组件同样显式持有：就绪前继续保留骨架，表格和页脚一起出现，避免表格先撑高、页脚晚到再跳一下。
let paginationLoading = false
function ensurePagination(): void {
  if (Pagination.value || paginationLoading) return
  paginationLoading = true
  void loadPagination()
    .then((mod) => {
      Pagination.value = mod.default
    })
    .catch((error: unknown) => {
      paginationLoading = false
      console.error('Failed to load pagination:', error)
    })
}
import { getUserTablePageSize, USER_TABLE_DEFAULT_PAGE_SIZE } from '@/theme/utils/tablePageSize'
import { STORAGE_KEYS } from '@/theme/utils/storageKeys'
import { formatReasoningEffort } from '@/utils/format'
import { getBillingModeLabel, getDisplayBillingMode as resolveDisplayBillingMode } from '@/utils/billingMode'
import { resolveUsageRequestType, requestTypeToLegacyStream } from '@/utils/usageRequestType'
import type {
  ApiKey,
  EndpointStat,
  Group,
  GroupStat,
  ModelStat,
  TrendDataPoint,
  UsageLog,
  UsageQueryParams,
  UsageStatsResponse,
  UserErrorRequest,
} from '@/types'
import type { Column } from '@/theme/components/common/types'
import { COMMON_ERROR_STATUS_CODES } from '@/utils/errorBadges'
import { useContextMenu, type UserContextMenuItem } from '@/theme/composables/useUserContextMenu'
import { useClipboard } from '@/composables/useClipboard'

const { t, locale } = useI18n()
const lc = (zh: string, en: string) => (String(locale.value ?? '').toLowerCase().startsWith('zh') ? zh : en)
const { openMenu: openUsageContextMenu } = useContextMenu()
const { copyToClipboard } = useClipboard()
const appStore = useAppStore()

const { c } = useBillingCopy()

// ── 日期预设 ──
const defaultUsagePreset = isUsagePresetAvailable('24h') ? '24h' : 'today'
const usageRangePreset = ref<UsageDatePreset | 'custom'>(defaultUsagePreset)

const usageRangePresets = computed(() => [
  { value: 'today' as const, label: c('usage.range.today') },
  { value: '24h' as const, label: c('usage.range.24h') },
  { value: '7d' as const, label: c('usage.range.7d') },
].filter(preset => isUsagePresetAvailable(preset.value)))

function applyUsageRangePreset(preset: UsageDatePreset | 'custom') {
  if (preset === 'custom') return
  usageRangePreset.value = preset
  onDateRangeChange(getUsagePresetDates(preset))
}

function applyCustomUsageRange(range: UsageDateRange) {
  usageRangePreset.value = 'custom'
  onDateRangeChange(range)
}

function setGranularity(value: string) {
  const next: 'day' | 'hour' = value === 'hour' ? 'hour' : 'day'
  if (granularity.value === next) return
  granularity.value = next
  void loadChartData()
}

function fmtMoney(value: number | null | undefined, digits = 2): string {
  const amount = Number(value ?? 0)
  return '$' + (Number.isFinite(amount) ? amount : 0).toFixed(digits)
}

function fmtCompact(value: number | null | undefined): string {
  const amount = Number(value ?? 0)
  if (!Number.isFinite(amount) || amount <= 0) return '0'
  if (amount >= 1_000_000_000) return (amount / 1_000_000_000).toFixed(1).replace(/\.0$/, '') + 'B'
  if (amount >= 1_000_000) return (amount / 1_000_000).toFixed(1).replace(/\.0$/, '') + 'M'
  if (amount >= 1_000) return (amount / 1_000).toFixed(1).replace(/\.0$/, '') + 'K'
  return String(Math.round(amount))
}

/** 首次加载（还没有任何统计数据）时才显示骨架；刷新时保留旧数据不闪 */
/**
 * 明细表：首次取数期间、以及取数完成但异步表格组件尚未就绪期间都保留同尺寸骨架。
 * 否则数据先到、表格 chunk 后到时，骨架消失又出现，页面高度和滚动条会闪一下。
 * 翻页/换筛选：保留旧表格但加遮罩（见 pagingLogs），避免整片闪白。
 */
const showLogsSkeleton = computed(() => {
  if (usageLogs.value.length === 0) return loading.value
  if (UsageLogsTable.value === null) return true
  return pagination.total > 0 && Pagination.value === null
})

/** 已有数据时的加载（翻页、改筛选）：表格上方盖一层半透明遮罩 + 转圈 */
const pagingLogs = computed(() => loading.value && usageLogs.value.length > 0)

const summaryCards = computed(() => {
  const stats = usageStats.value
  const spend = stats?.total_actual_cost ?? 0
  const standard = stats?.total_cost ?? 0
  const requests = stats?.total_requests ?? 0
  const tokens = stats?.total_tokens ?? 0
  const avgCost = requests > 0 ? spend / requests : 0
  const latency = stats?.average_duration_ms ?? 0
  const rangeLabel = c('usage.range.' + usageRangePreset.value)
  // 四张等权统计卡：花费 / 请求数 / Token / 平均耗时（平均单价并入花费卡备注）
  return [
    {
      label: c('usage.sum.spend'),
      value: fmtMoney(spend),
      unit: '',
      tag: rangeLabel,
      hint: standard > spend ? c('usage.sum.standard') + ' ' + fmtMoney(standard) : '',
    },
    {
      label: c('usage.sum.requests'),
      value: fmtCompact(requests),
      unit: '',
      tag: '',
      hint: requests > 0 ? c('usage.sum.avgCost') + ' ' + fmtMoney(avgCost, 4) + ' / ' + c('usage.sum.perCall') : '',
    },
    {
      label: c('usage.sum.tokens'),
      value: fmtCompact(tokens),
      unit: '',
      tag: '',
      hint: '',
    },
    {
      label: c('usage.sum.avgLatency'),
      value: String(Math.max(0, Math.round(latency))),
      unit: 'ms',
      tag: '',
      hint: '',
    },
  ]
})

/* ---- 单笔调用详情：点任意一行展开全部字段（请求 / Token / 费用 / 性能） ---- */



type DistributionMetric = 'tokens' | 'actual_cost'

const usageStats = ref<UsageStatsResponse | null>(null)
const usageLogs = ref<UsageLog[]>([])
const trendData = ref<TrendDataPoint[]>([])
const requestedModelStats = ref<ModelStat[]>([])
const groupStats = ref<GroupStat[]>([])
const inboundEndpointStats = ref<EndpointStat[]>([])
const upstreamEndpointStats = ref<EndpointStat[]>([])
const endpointPathStats = ref<EndpointStat[]>([])

const loading = ref(false)
const statsLoading = ref(false)
const { showSkeleton: showStatsSkeleton } = useSkeleton(computed(() => statsLoading.value && !usageStats.value))
const loadError = ref(false)
const chartsLoading = ref(false)


const modelStatsLoading = ref(false)
const endpointStatsLoading = ref(false)
const exporting = ref(false)
/**
 * 图表分两段挂载。
 *
 * 四张图的首次初始化原来挤在同一个任务里：实测那一段 286~370ms、阻塞 234~317ms
 * （ECharts 自身 102ms，读设计令牌又触发 42ms 强制样式解析），期间浏览器一次绘制
 * 机会都没有；单张图初始化本身也是 80~150ms 的任务。
 *
 * 所以：① 视口里的两张按帧放行，帧与帧之间浏览器能绘制；② 视口外的那一行
 * （模型 / 分组分布，首屏通常看不到）等滚到附近再放行 —— 看不到的图表不该占用
 * 切换窗口的 CPU，快速连点时尤其明显（第二次点击的胶囊动画会被这些任务推迟）。
 * 实测首屏那一段从 286ms（阻塞 235ms、强制布局 172ms）降到 150ms（阻塞 99ms、强制布局 26ms）。
 */
// 移动端首屏趋势图用轻量 SVG 渲染，避免为一张图下载并执行 100+ kB 的 ECharts 运行时。
const useLiteTrendChart =
  typeof window !== 'undefined' && typeof window.matchMedia === 'function'
    ? window.matchMedia('(max-width: 767px)').matches
    : false

type ChartKey = 'trend' | 'endpoint' | 'model' | 'group'
const CHART_KEYS: readonly ChartKey[] = ['trend', 'model', 'endpoint', 'group']
const chartRevealed = ref({ trend: false, endpoint: false, model: false, group: false })
const chartEls = new Map<ChartKey, HTMLElement>()
/** 待执行的放行帧与让路计时器；reset 与卸载时一起取消 */
const chartRevealFrames = new Set<number>()
const chartRevealTimers = new Set<number>()
/** 用户刚动过手时让路到这个时刻（performance.now 口径） */
let revealPausedUntil = 0
const REVEAL_PAUSE_MS = 400
let chartObserver: IntersectionObserver | null = null

/** 每张图表卡单独观察：只放行真正进入视口的卡，避免为视口外图表下载并初始化 ECharts。 */
function setChartCard(key: ChartKey, el: unknown) {
  const componentEl = el && typeof el === 'object' && '$el' in el ? (el as { $el?: unknown }).$el : null
  const node = el instanceof HTMLElement ? el : componentEl instanceof HTMLElement ? componentEl : null
  if (!node) {
    chartEls.delete(key)
    return
  }
  chartEls.set(key, node)
  if (chartObserver) {
    chartObserver.observe(node)
    if (chartRevealed.value[key]) chartObserver.unobserve(node)
  }
}

const errorRows = ref<UserErrorRequest[]>([])
const errorLoading = ref(false)
const errorPage = ref(1)
const errorPageSize = ref(USER_TABLE_DEFAULT_PAGE_SIZE)
const errorSortBy = ref('created_at')
const errorSortOrder = ref<'asc' | 'desc'>('desc')
const errorTotal = ref(0)
const errorFilter = ref<{ model: string | null; category: string; api_key_id: number | null; status_code: number | null }>({
  model: '',
  category: '',
  api_key_id: null,
  status_code: null,
})

const errorKeyOptions = computed<SelectOption[]>(() => [
  { value: null, label: t('usage.errors.allKeys') },
  ...apiKeys.value.map((k) => ({ value: k.id, label: k.name })),
])

// 模型候选取自当前已加载错误中出现过的模型；creatable 允许输入任意片段做后端模糊。
const errorModelOptions = computed<SelectOption[]>(() => {
  const seen = new Set<string>()
  const opts: SelectOption[] = []
  for (const r of errorRows.value) {
    if (r.model && !seen.has(r.model)) {
      seen.add(r.model)
      opts.push({ value: r.model, label: r.model })
    }
  }
  return opts
})

const errorCategoryCodes = ['auth', 'rate_limit', 'quota', 'invalid_request', 'service_unavailable', 'upstream', 'internal', 'cyber']

const errorCategoryOptions = computed<SelectOption[]>(() => [
  { value: '', label: t('usage.errors.allCategories') },
  ...errorCategoryCodes.map((c) => ({ value: c, label: t('usage.errors.categories.' + c) })),
])

// 状态码候选用固定常用列表(与管理端 UsageFilters 共用常量),不受当前页数据限制:
// 后端 status_code 过滤对全量生效,若只列当前页出现过的码,用户就选不到仅在后续页的码。
const errorStatusOptions = computed<SelectOption[]>(() => [
  { value: null, label: t('usage.errors.allStatuses') },
  ...COMMON_ERROR_STATUS_CODES.map((c) => ({ value: c, label: String(c) })),
])

const applyErrorFilters = () => {
  errorPage.value = 1
  void loadErrors()
}

let abortController: AbortController | null = null
let chartReqSeq = 0
let statsReqSeq = 0
let modelStatsReqSeq = 0

const getGranularityForRange = (start: string, end: string): 'day' | 'hour' => {
  return Date.parse(end) - Date.parse(start) <= 86400000 ? 'hour' : 'day'
}

const defaultRange = getUsagePresetDates(defaultUsagePreset)
const startDate = ref(defaultRange.startDate)
const endDate = ref(defaultRange.endDate)
const granularity = ref<'day' | 'hour'>(getGranularityForRange(startDate.value, endDate.value))

const endpointDistributionMetric = ref<DistributionMetric>('tokens')
const modelDistributionMetric = ref<DistributionMetric>('tokens')
const groupDistributionMetric = ref<DistributionMetric>('tokens')
const activeTab = ref<'usage' | 'errors'>('usage')
const errorViewEnabled = computed(() => appStore.cachedPublicSettings?.allow_user_view_error_requests ?? false)

const filters = ref<UsageQueryParams>({
  request_type: undefined,
  native_compaction_v2: null,
  billing_type: null,
  billing_mode: null,
})

const pagination = reactive({
  page: 1,
  page_size: getUserTablePageSize(),
  total: 0,
})
const sortState = reactive({
  sort_by: 'created_at',
  sort_order: 'desc' as 'asc' | 'desc',
})

const granularityOptions = computed(() => [
  { value: 'day', label: t('admin.dashboard.day') },
  { value: 'hour', label: t('admin.dashboard.hour') },
])
const requestTypeOptions = computed<SelectOption[]>(() => [
  { value: null, label: t('admin.usage.allTypes') },
  { value: 'ws_v2', label: t('usage.ws') },
  { value: 'live', label: t('usage.live') },
  { value: 'stream', label: t('usage.stream') },
  { value: 'sync', label: t('usage.sync') },
])
const compactionOptions = computed<SelectOption[]>(() => [
  { value: null, label: t('usage.allCompactionTypes') },
  { value: true, label: t('usage.compactionOnly') },
])
// 订阅功能关闭后只剩余额计费，「计费类型」筛选（余额/订阅）失去意义，整块隐藏。
const subscriptionFeatureEnabled = computed(() => resolveFeatureFlag(appStore.cachedPublicSettings, FeatureFlags.subscription))
const billingTypeOptions = computed<SelectOption[]>(() => [
  { value: null, label: t('admin.usage.allBillingTypes') },
  { value: 0, label: t('admin.usage.billingTypeBalance') },
  { value: 1, label: t('admin.usage.billingTypeSubscription') },
])
const billingModeOptions = computed<SelectOption[]>(() => [
  { value: null, label: t('admin.usage.allBillingModes') },
  { value: 'token', label: t('admin.usage.billingModeToken') },
  { value: 'per_request', label: t('admin.usage.billingModePerRequest') },
  { value: 'image', label: t('admin.usage.billingModeImage') },
  { value: 'video', label: t('admin.usage.billingModeVideo') },
])

const apiKeys = ref<ApiKey[]>([])
const groups = ref<Group[]>([])
const modelOptionValues = ref<string[]>([])

const apiKeyOptions = computed<SelectOption[]>(() => [
  { value: null, label: t('usage.allApiKeys') },
  ...apiKeys.value.map((key) => ({ value: key.id, label: key.name })),
])
const groupOptions = computed<SelectOption[]>(() => [
  { value: null, label: t('admin.usage.allGroups') },
  ...groups.value.map((group) => ({ value: group.id, label: group.name })),
])
const modelOptions = computed<SelectOption[]>(() => [
  { value: null, label: t('admin.usage.allModels') },
  ...modelOptionValues.value.map((model) => ({ value: model, label: model })),
])

function setDateRange(range: UsageDateRange) {
  const bounded = clampUsageDateRange(range)
  startDate.value = bounded.startDate
  endDate.value = bounded.endDate
}

function getDateQueryParams() {
  // 跨午夜后，预设随日期前移，自定义日期仍受当前保留范围约束。
  const preset = usageRangePreset.value
  setDateRange(preset === 'custom' ? { startDate: startDate.value, endDate: endDate.value } : getUsagePresetDates(preset))
  return { start_date: startDate.value, end_date: endDate.value }
}

function normalizedFilters(): UsageQueryParams {
  const requestType = filters.value.request_type
  const legacyStream = requestType ? requestTypeToLegacyStream(requestType) : filters.value.stream
  return {
    ...filters.value,
    ...getDateQueryParams(),
    stream: legacyStream === null ? undefined : legacyStream,
  }
}

const buildUsageListParams = (page: number, pageSize: number): UsageQueryParams => ({
  page,
  page_size: pageSize,
  ...normalizedFilters(),
  sort_by: sortState.sort_by,
  sort_order: sortState.sort_order,
})

/** 右键单条使用记录：复制常用字段 / 刷新列表 */
function openLogContextMenu(event: MouseEvent, log: UsageLog) {
  const items: UserContextMenuItem[] = [
    { key: 'model', label: lc('复制模型名', 'Copy model'), icon: 'copy' },
    ...(log.request_id ? [{ key: 'request', label: lc('复制请求 ID', 'Copy request ID'), icon: 'copy' }] : []),
    ...(log.ip_address ? [{ key: 'ip', label: lc('复制 IP 地址', 'Copy IP address'), icon: 'copy' }] : []),
    { key: 'row', label: lc('复制整行信息', 'Copy row'), icon: 'clipboard', separated: true },
    { key: 'refresh', label: lc('刷新列表', 'Refresh list'), icon: 'refresh', separated: true },
  ]
  const copy = (text: string) => {
    if (text) void copyToClipboard(text, lc('已复制', 'Copied'))
  }
  openUsageContextMenu(event, items, (key) => {
    switch (key) {
      case 'model':
        copy(log.model)
        break
      case 'request':
        copy(log.request_id)
        break
      case 'ip':
        copy(log.ip_address ?? '')
        break
      case 'row':
        copy([
          log.created_at,
          log.model,
          log.api_key?.name ?? '',
          'in=' + log.input_tokens,
          'out=' + log.output_tokens,
          'cost=' + log.actual_cost,
        ].join('\t'))
        break
      case 'refresh':
        void refreshData()
        break
    }
  })
}

const loadLogs = async () => {
  abortController?.abort()
  const controller = new AbortController()
  abortController = controller
  loading.value = true
  loadError.value = false
  try {
    const res = await usageAPI.query(buildUsageListParams(pagination.page, pagination.page_size), {
      signal: controller.signal,
    })
    if (!controller.signal.aborted) {
      usageLogs.value = res.items
      pagination.total = res.total
    }
  } catch (error: any) {
    if (error?.name !== 'AbortError' && error?.code !== 'ERR_CANCELED') {
      loadError.value = true
      appStore.showError(t('usage.failedToLoad'))
    }
  } finally {
    if (abortController === controller) loading.value = false
  }
}

const loadStats = async () => {
  const seq = ++statsReqSeq
  statsLoading.value = true
  endpointStatsLoading.value = true
  try {
    const stats = await usageAPI.getStats(normalizedFilters())
    if (seq !== statsReqSeq) return
    usageStats.value = stats
    inboundEndpointStats.value = stats.endpoints || []
    upstreamEndpointStats.value = []
    endpointPathStats.value = []
  } catch (error) {
    if (seq !== statsReqSeq) return
    console.error('Failed to load usage stats:', error)
    inboundEndpointStats.value = []
    upstreamEndpointStats.value = []
    endpointPathStats.value = []
  } finally {
    if (seq === statsReqSeq) {
      statsLoading.value = false
      endpointStatsLoading.value = false
    }
  }
}

const loadModelStats = async () => {
  const seq = ++modelStatsReqSeq
  modelStatsLoading.value = true
  try {
    const response = await usageAPI.getDashboardModels({
      ...normalizedFilters(),
      model_source: 'requested',
    })
    if (seq !== modelStatsReqSeq) return
    requestedModelStats.value = response.models || []
    refreshModelOptions(response.models || [])
  } catch (error) {
    if (seq !== modelStatsReqSeq) return
    console.error('Failed to load model stats:', error)
    requestedModelStats.value = []
  } finally {
    if (seq === modelStatsReqSeq) modelStatsLoading.value = false
  }
}

const loadChartData = async () => {
  const seq = ++chartReqSeq
  chartsLoading.value = true
  try {
    const snapshot = await usageAPI.getDashboardSnapshotV2({
      ...normalizedFilters(),
      granularity: granularity.value,
      include_trend: true,
      include_model_stats: false,
      include_group_stats: true,
    })
    if (seq !== chartReqSeq) return
    trendData.value = snapshot.trend || []
    groupStats.value = snapshot.groups || []
  } catch (error) {
    if (seq !== chartReqSeq) return
    console.error('Failed to load chart data:', error)
    trendData.value = []
    groupStats.value = []
  } finally {
    if (seq === chartReqSeq) chartsLoading.value = false
  }
}

const refreshModelOptions = (models: ModelStat[]) => {
  const current = filters.value.model
  const set = new Set(modelOptionValues.value)
  models.forEach((item) => {
    if (item.model) set.add(item.model)
  })
  if (current) set.add(current)
  modelOptionValues.value = Array.from(set).sort()
}

const applyFilters = () => {
  pagination.page = 1
  void loadLogs()
  void loadStats()
  void loadModelStats()
  void loadChartData()
  resetErrorRows()
}

/** 重新开始时先把四张图收回骨架，并取消没跑的放行帧与观察者 */
function resetChartReveal(): void {
  chartRevealFrames.forEach((handle) => cancelAnimationFrame(handle))
  chartRevealFrames.clear()
  chartRevealTimers.forEach((timer) => window.clearTimeout(timer))
  chartRevealTimers.clear()
  chartObserver?.disconnect()
  chartObserver = null
  chartRevealed.value = { trend: false, endpoint: false, model: false, group: false }
}

/**
 * 用户一动手就让路：单张图的初始化是 80~150ms 的任务，点侧栏切换时它们会把胶囊
 * 动画的「首次提交」顶到过渡结束之后（实测连点 5 次里有 1 次一帧到位、看起来是硬切）。
 * 这里把还没跑的放行帧推迟到交互静下来之后，用户不操作时图表照常补齐。
 */
function noteUserInteraction(): void {
  revealPausedUntil = performance.now() + REVEAL_PAUSE_MS
}

function scheduleRevealFrame(run: () => void): void {
  const handle = requestAnimationFrame(() => {
    chartRevealFrames.delete(handle)
    const wait = revealPausedUntil - performance.now()
    if (wait > 0) {
      const timer = window.setTimeout(() => {
        chartRevealTimers.delete(timer)
        scheduleRevealFrame(run)
      }, wait)
      chartRevealTimers.add(timer)
      return
    }
    run()
  })
  chartRevealFrames.add(handle)
}

/** 逐帧放行：一次只初始化一张图，帧与帧之间浏览器能绘制 */
function revealChartsByFrame(keys: readonly ChartKey[]): void {
  const step = (index: number): void => {
    const key = keys[index]
    if (!key) return
    chartRevealed.value[key] = true
    if (index + 1 < keys.length) scheduleRevealFrame(() => step(index + 1))
  }
  scheduleRevealFrame(() => step(0))
}

/**
 * 视口里的两张先放行；下面一行等滚到附近（提前 240px）再放行。
 * 没有 IntersectionObserver 时退回「全部按帧放行」，不会把图表留在骨架上。
 */
function startChartReveal(): void {
  if (typeof IntersectionObserver === 'undefined' || chartEls.size === 0) {
    revealChartsByFrame(CHART_KEYS)
    return
  }
  chartObserver?.disconnect()
  chartObserver = new IntersectionObserver((entries) => {
    const visible: ChartKey[] = []
    for (const entry of entries) {
      if (!entry.isIntersecting) continue
      const key = (entry.target as HTMLElement).dataset.chartKey as ChartKey | undefined
      if (key && !chartRevealed.value[key]) visible.push(key)
      chartObserver?.unobserve(entry.target)
    }
    for (const key of visible) {
      if (chartRevealed.value[key]) continue
      chartRevealed.value[key] = true
    }
  }, { threshold: 0.15 })
  for (const key of CHART_KEYS) {
    if (chartRevealed.value[key]) continue
    const el = chartEls.get(key)
    if (el) {
      el.dataset.chartKey = key
      chartObserver.observe(el)
    }
  }
  chartRevealFrames.forEach((handle) => cancelAnimationFrame(handle))
  chartRevealFrames.clear()
}

/** 日志相关 chunk 与取数并行预载，避免数据先到、组件 chunk 后到造成明细区空窗 */
function ensureLogsChunks(): void {
  ensureUsageLogsTable()
  ensurePagination()
  void loadSelect().catch(() => {})
}

const ensureLogsData = () => {
  ensureLogsChunks()
  if (logsDataRequested) return
  logsDataRequested = true
  void loadFilterOptions()
  if (activeTab.value === 'errors') void loadErrors()
  else void loadLogs()
}

const refreshData = () => {
  resetChartReveal()
  // 明细区在首屏下方：挂载后先只画统计与图表，滚到附近（或真正可见）再拉日志与筛选选项。
  if (logsVisible.value) ensureLogsData()
  // 图表数据到齐后再逐帧放行；各 loader 自己吞掉错误，allSettled 保证不会卡在骨架
  const chartLoads = [loadStats(), loadModelStats(), loadChartData()]
  void Promise.allSettled(chartLoads).then(startChartReveal)
}

const resetFilters = () => {
  usageRangePreset.value = defaultUsagePreset
  const range = getUsagePresetDates(defaultUsagePreset)
  if (activeTab.value === 'errors') {
    errorFilter.value = { model: '', category: '', api_key_id: null, status_code: null }
  }
  setDateRange(range)
  filters.value = {
    request_type: undefined,
    native_compaction_v2: null,
    billing_type: null,
    billing_mode: null,
  }
  granularity.value = getGranularityForRange(startDate.value, endDate.value)
  applyFilters()
}

const onDateRangeChange = (range: UsageDateRange) => {
  setDateRange(range)
  granularity.value = getGranularityForRange(startDate.value, endDate.value)
  applyFilters()
}

const handlePageChange = (page: number) => {
  pagination.page = page
  void loadLogs()
}

const handlePageSizeChange = (pageSize: number) => {
  pagination.page_size = pageSize
  pagination.page = 1
  void loadLogs()
}

const toggleTimeSort = () => {
  sortState.sort_order = sortState.sort_order === 'desc' ? 'asc' : 'desc'
  pagination.page = 1
  void loadLogs()
}

const handleIpGeoBatchFailed = () => {
  appStore.showError(t('usage.ipGeo.batchFailed'))
}

const getRequestTypeExportText = (log: UsageLog): string => {
  const requestType = resolveUsageRequestType(log)
  if (requestType === 'cyber') return 'Cyber'
  if (requestType === 'live') return 'Live'
  if (requestType === 'ws_v2') return 'WS'
  if (requestType === 'stream') return 'Stream'
  if (requestType === 'sync') return 'Sync'
  return 'Unknown'
}

const getDisplayBillingMode = (
  row: Pick<UsageLog, 'billing_mode' | 'image_count'> | null | undefined
): string | null | undefined => resolveDisplayBillingMode(row)

const escapeCSVValue = (value: unknown): string => {
  if (value == null) return ''
  const str = String(value)
  const escaped = str.replace(/"/g, '""')
  if (str === '-') return str
  if (/^[=+\-@\t\r]/.test(str)) return `"\'${escaped}"`
  if (/[,"\n\r]/.test(str)) return `"${escaped}"`
  return str
}

const EXPORT_PAGE_SIZE = 1000
const EXPORT_RATE_LIMIT_MAX_RETRIES = 3
const EXPORT_RATE_LIMIT_MAX_WAIT_SECONDS = 60

// 导出逐页请求计入按用户的重查询限流；429 时按 Retry-After 等待后重试同一页。
const queryExportPage = async (params: UsageQueryParams) => {
  for (let attempt = 0; ; attempt++) {
    try {
      return await usageAPI.query(params)
    } catch (error: any) {
      if (error?.status !== 429 || attempt >= EXPORT_RATE_LIMIT_MAX_RETRIES) throw error
      const waitSeconds = Math.min(
        Math.max(error.retry_after_seconds ?? EXPORT_RATE_LIMIT_MAX_WAIT_SECONDS, 1),
        EXPORT_RATE_LIMIT_MAX_WAIT_SECONDS
      )
      appStore.showInfo(t('usage.exportRateLimited', { seconds: waitSeconds }))
      await new Promise((resolve) => setTimeout(resolve, waitSeconds * 1000))
    }
  }
}

const exportToCSV = async () => {
  if (pagination.total === 0) {
    appStore.showWarning(t('usage.noDataToExport'))
    return
  }
  exporting.value = true
  appStore.showInfo(t('usage.preparingExport'))
  try {
    const allLogs: UsageLog[] = []
    const exportParams = buildUsageListParams(1, EXPORT_PAGE_SIZE)
    const totalPages = Math.ceil(pagination.total / EXPORT_PAGE_SIZE)
    for (let page = 1; page <= totalPages; page++) {
      const response = await queryExportPage({ ...exportParams, page })
      allLogs.push(...response.items)
    }
    if (allLogs.length === 0) {
      appStore.showWarning(t('usage.noDataToExport'))
      return
    }
    const headers = [
      'Time',
      'API Key Name',
      'Model',
      'Reasoning Effort',
      'Inbound Endpoint',
      'IP Address',
      'Type',
      'Billing Mode',
      'Input Tokens',
      'Output Tokens',
      'Cache Read Tokens',
      'Cache Write Tokens',
      'Rate Multiplier',
      'Billed Cost',
      'Original Cost',
      'First Token (ms)',
      'Duration (ms)',
    ]
    const rows = allLogs.map((log) => [
      log.created_at,
      log.api_key?.name || '',
      log.model,
      formatReasoningEffort(log.reasoning_effort),
      log.inbound_endpoint || '',
      log.ip_address || '',
      getRequestTypeExportText(log),
      getBillingModeLabel(getDisplayBillingMode(log), t),
      log.input_tokens,
      log.output_tokens,
      log.cache_read_tokens,
      log.cache_creation_tokens,
      log.rate_multiplier,
      log.actual_cost.toFixed(8),
      log.total_cost.toFixed(8),
      log.first_token_ms ?? '',
      log.duration_ms ?? '',
    ].map(escapeCSVValue))
    const csvContent = [
      headers.map(escapeCSVValue).join(','),
      ...rows.map((row) => row.join(',')),
    ].join('\n')
    const blob = new Blob(['\uFEFF' + csvContent], { type: 'text/csv;charset=utf-8;' })
    const url = window.URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `usage_${exportParams.start_date}_to_${exportParams.end_date}.csv`
    link.click()
    window.URL.revokeObjectURL(url)
    appStore.showSuccess(t('usage.exportSuccess'))
  } catch (error) {
    console.error('CSV Export failed:', error)
    appStore.showError(t('usage.exportFailed'))
  } finally {
    exporting.value = false
  }
}

const ALWAYS_VISIBLE = ['created_at']
/* 端点和 User-Agent 默认收起，用户可在「显示字段」中开启。 */
const DEFAULT_HIDDEN_COLUMNS = ['user_agent', 'endpoint']
/* 用户端列设置独立存储，与管理端分开 */
const HIDDEN_COLUMNS_KEY = STORAGE_KEYS.usageHiddenColumns

/* 费用列固定在表格最右侧（横向滚动时始终可见），因此不参与「显示字段」开关。 */
const PINNED_COLUMNS = ['cost']

/* 列定义顺序供表格、加载骨架和字段菜单共用。 */
const allColumns = computed<Column[]>(() => [
  { key: 'created_at', label: t('usage.time'), sortable: true },
  { key: 'api_key', label: t('usage.apiKeyFilter'), sortable: false },
  { key: 'group', label: t('admin.usage.group'), sortable: false },
  { key: 'model', label: t('usage.model'), sortable: true },
  { key: 'reasoning_effort', label: t('usage.reasoningEffort'), sortable: false },
  { key: 'ip_address', label: 'IP', sortable: false },
  { key: 'tokens', label: t('usage.tokens'), sortable: false },
  { key: 'latency', label: t('usage.latency'), sortable: false },
  { key: 'stream', label: t('usage.type'), sortable: false },
  { key: 'billing_mode', label: t('admin.usage.billingMode'), sortable: false },
  { key: 'endpoint', label: t('usage.endpoint'), sortable: false },
  { key: 'user_agent', label: t('usage.userAgent'), sortable: false },
  { key: 'cost', label: t('usage.cost'), sortable: false },
])

const hiddenColumns = reactive<Set<string>>(new Set())
const toggleableColumns = computed(() =>
  allColumns.value.filter((col) => !ALWAYS_VISIBLE.includes(col.key) && !PINNED_COLUMNS.includes(col.key))
)
const visibleColumns = computed(() =>
  allColumns.value.filter((col) => ALWAYS_VISIBLE.includes(col.key) || !hiddenColumns.has(col.key))
)
const isColumnVisible = (key: string) => !hiddenColumns.has(key)
const toggleColumn = (key: string) => {
  if (hiddenColumns.has(key)) hiddenColumns.delete(key)
  else hiddenColumns.add(key)
  localStorage.setItem(HIDDEN_COLUMNS_KEY, JSON.stringify([...hiddenColumns]))
}
const loadSavedColumns = () => {
  try {
    const saved = localStorage.getItem(HIDDEN_COLUMNS_KEY)
    const values = saved ? JSON.parse(saved) as string[] : DEFAULT_HIDDEN_COLUMNS
    values.forEach((key) => hiddenColumns.add(key))
  } catch {
    DEFAULT_HIDDEN_COLUMNS.forEach((key) => hiddenColumns.add(key))
  }
}

// 错误请求 tab 独立列设置(机制同用量列设置,存储互不影响)
const ERR_ALWAYS_VISIBLE = ['status', 'created_at']
const ERR_DEFAULT_HIDDEN_COLUMNS = ['endpoint', 'user_agent']
const ERR_HIDDEN_COLUMNS_KEY = STORAGE_KEYS.usageErrorHiddenColumns

// key 须与 UserErrorRequestsTable 的 allColumns 一致
const errAllColumns = computed<Column[]>(() => [
  { key: 'created_at', label: t('usage.errors.time') },
  { key: 'key_name', label: t('usage.errors.keyName') },
  { key: 'group', label: t('admin.usage.group') },
  { key: 'model', label: t('usage.errors.model') },
  { key: 'status', label: t('usage.errors.status') },
  { key: 'client_ip', label: 'IP' },
  { key: 'endpoint', label: t('usage.errors.endpoint') },
  { key: 'type', label: t('usage.type') },
  { key: 'platform', label: t('usage.errors.platform') },
  { key: 'category', label: t('usage.errors.category') },
  { key: 'message', label: t('usage.errors.message') },
  { key: 'user_agent', label: t('usage.userAgent') },
])

const errHiddenColumns = reactive<Set<string>>(new Set())
const errToggleableColumns = computed(() =>
  errAllColumns.value.filter((col) => !ERR_ALWAYS_VISIBLE.includes(col.key))
)
const errVisibleColumnKeys = computed(() =>
  errAllColumns.value
    .filter((col) => ERR_ALWAYS_VISIBLE.includes(col.key) || !errHiddenColumns.has(col.key))
    .map((col) => col.key)
)
const isErrColumnVisible = (key: string) => !errHiddenColumns.has(key)
const toggleErrColumn = (key: string) => {
  if (errHiddenColumns.has(key)) errHiddenColumns.delete(key)
  else errHiddenColumns.add(key)
  localStorage.setItem(ERR_HIDDEN_COLUMNS_KEY, JSON.stringify([...errHiddenColumns]))
}
const loadSavedErrColumns = () => {
  try {
    const saved = localStorage.getItem(ERR_HIDDEN_COLUMNS_KEY)
    const values = saved ? (JSON.parse(saved) as string[]) : ERR_DEFAULT_HIDDEN_COLUMNS
    values.forEach((key) => errHiddenColumns.add(key))
  } catch {
    ERR_DEFAULT_HIDDEN_COLUMNS.forEach((key) => errHiddenColumns.add(key))
  }
}

// 列设置下拉按当前 tab 分发
const currentToggleableColumns = computed(() =>
  activeTab.value === 'errors' ? errToggleableColumns.value : toggleableColumns.value
)
const isCurrentColumnVisible = (key: string) =>
  activeTab.value === 'errors' ? isErrColumnVisible(key) : isColumnVisible(key)
const toggleCurrentColumn = (key: string) => {
  if (activeTab.value === 'errors') toggleErrColumn(key)
  else toggleColumn(key)
}

/** 重置当前 tab 的列显示为默认值 */
const currentHiddenColumns = computed(() => (activeTab.value === 'errors' ? errHiddenColumns : hiddenColumns))
const currentDefaultHidden = computed(() =>
  activeTab.value === 'errors' ? ERR_DEFAULT_HIDDEN_COLUMNS : DEFAULT_HIDDEN_COLUMNS,
)
const currentAllColumnsCount = computed(() =>
  activeTab.value === 'errors' ? errAllColumns.value.length : allColumns.value.length,
)
const currentVisibleColumnsCount = computed(
  () => currentAllColumnsCount.value - currentHiddenColumns.value.size,
)
const isCurrentColumnsDefault = computed(() => {
  const hidden = currentHiddenColumns.value
  const defaults = currentDefaultHidden.value
  return hidden.size === defaults.length && defaults.every((key) => hidden.has(key))
})
const resetCurrentColumns = () => {
  const hidden = currentHiddenColumns.value
  const defaults = currentDefaultHidden.value
  hidden.clear()
  defaults.forEach((key) => hidden.add(key))
  const storageKey = activeTab.value === 'errors' ? ERR_HIDDEN_COLUMNS_KEY : HIDDEN_COLUMNS_KEY
  localStorage.setItem(storageKey, JSON.stringify([...hidden]))
}

const showColumnDropdown = ref(false)
function onColumnDropdownOutside(event: MouseEvent): void {
  if (!showColumnDropdown.value) return
  const target = event.target as HTMLElement | null
  if (target && !target.closest('.st-colset')) showColumnDropdown.value = false
}

// 分布表格最多显示 3 行，更多数据在表格内容区里滚动
const distributionVisibleRows = 3

const loadApiKeys = async () => {
  const firstPage = await keysAPI.list(1, 100)
  const keys = [...firstPage.items]
  for (let page = 2; page <= firstPage.pages && keys.length > 0; page++) {
    const response = await keysAPI.list(page, 100)
    if (response.items.length === 0) break
    keys.push(...response.items)
  }
  return keys
}

const loadFilterOptions = async () => {
  try {
    const [keys, availableGroups] = await Promise.all([
      loadApiKeys(),
      userGroupsAPI.getAvailable(),
    ])
    apiKeys.value = keys
    groups.value = availableGroups
  } catch (error) {
    console.error('Failed to load usage filter options:', error)
  }
}

const resetErrorRows = () => {
  errorPage.value = 1
  if (activeTab.value === 'errors') {
    void loadErrors()
  } else {
    errorRows.value = []
    errorTotal.value = 0
  }
}

const loadErrors = async () => {
  errorLoading.value = true
  try {
    const resp = await usageAPI.listMyErrorRequests({
      page: errorPage.value,
      page_size: errorPageSize.value,
      ...getDateQueryParams(),
      model: (errorFilter.value.model ?? '').trim() || undefined,
      category: errorFilter.value.category || undefined,
      api_key_id: errorFilter.value.api_key_id ?? undefined,
      status_code: errorFilter.value.status_code ?? undefined,
      sort_by: errorSortBy.value,
      sort_order: errorSortOrder.value,
    })
    errorRows.value = resp.items
    errorTotal.value = resp.total
  } catch (error) {
    console.error('[UsageView] loadErrors failed:', error)
    appStore.showError(t('usage.errors.failedToLoad'))
  } finally {
    errorLoading.value = false
  }
}

const onErrorSort = (sortBy: string, sortOrder: 'asc' | 'desc') => {
  errorSortBy.value = sortBy
  errorSortOrder.value = sortOrder
  errorPage.value = 1
  void loadErrors()
}

const onErrorPage = (page: number) => {
  errorPage.value = page
  void loadErrors()
}

const onErrorPageSize = (pageSize: number) => {
  errorPageSize.value = pageSize
  errorPage.value = 1
  void loadErrors()
}

const switchToUsage = () => {
  activeTab.value = 'usage'
  showColumnDropdown.value = false
  if (logsVisible.value) ensureLogsChunks()
}

const switchToErrors = () => {
  activeTab.value = 'errors'
  showColumnDropdown.value = false
  if (errorRows.value.length === 0) void loadErrors()
}

/**
 * 先把各区块的 loading 打开，再去取数。
 *
 * 取数被推迟到首帧绘制之后（见 onMounted），而各 loader 是在自己开头才置 loading 的。
 * 如果这里不先打开：首帧渲染的是「暂无数据 / 空态」，数据到了又整体突然出现，很突兀。
 */
function enterLoadingState(): void {
  loading.value = true
  statsLoading.value = true
  endpointStatsLoading.value = true
  chartsLoading.value = true
  modelStatsLoading.value = true
  if (activeTab.value === 'errors') errorLoading.value = true
}

let firstPaintFrame = 0
let firstPaintTimer: ReturnType<typeof setTimeout> | undefined

onMounted(() => {
  loadSavedColumns()
  loadSavedErrColumns()
  enterLoadingState()
  // 图表放行要让开用户的点击/键盘：见 scheduleRevealFrame
  window.addEventListener('pointerdown', noteUserInteraction, { capture: true, passive: true })
  window.addEventListener('keydown', noteUserInteraction, { capture: true })
  window.addEventListener('click', onColumnDropdownOutside)
  /**
   * 先让外壳和各区块自己的骨架画出去，再去取数。
   *
   * 每个区块都有自己的骨架（指标卡、表格、图表），数据到了谁就替换谁。但如果取数和
   * 挂载挤在同一个任务里，浏览器要等这个任务跑完才能绘制——后端响应快时尤其明显：
   * 骨架一帧都没出现过。
   *
   * rAF 排在当前帧渲染之前，setTimeout 又排在这一帧绘制之后，这样首帧一定先画骨架。
   */
  firstPaintFrame = requestAnimationFrame(() => {
    firstPaintTimer = setTimeout(() => {
      firstPaintTimer = undefined
      refreshData()
    }, 0)
  })
  if (typeof IntersectionObserver !== 'undefined' && logsSectionEl.value) {
    // 首屏内已在视口附近时同步展开明细区：放到 IntersectionObserver 回调里会晚一帧，
    // 首帧先画 520px 占位卡再换成完整骨架，看起来会闪一下。
    if (logsSectionEl.value.getBoundingClientRect().top < window.innerHeight + 240) {
      logsVisible.value = true
      ensureLogsData()
    } else {
      logsObserver = new IntersectionObserver((entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return
        logsVisible.value = true
        logsObserver?.disconnect()
        logsObserver = null
        ensureLogsData()
      }, { rootMargin: '240px 0px', threshold: 0.01 })
      logsObserver.observe(logsSectionEl.value)
    }
  } else {
    logsVisible.value = true
    ensureLogsData()
  }
})


onUnmounted(() => {
  window.removeEventListener('click', onColumnDropdownOutside)
  logsObserver?.disconnect()
  logsObserver = null
  // 被推迟的取数要一起取消：否则切走之后它还会发一轮请求、改一轮状态，
  // 正好压在下一次切换的过渡上，看起来就是「没有过渡、硬切」。
  cancelAnimationFrame(firstPaintFrame)
  window.removeEventListener('pointerdown', noteUserInteraction, { capture: true })
  window.removeEventListener('keydown', noteUserInteraction, { capture: true })
  // 没跑的放行帧、让路计时器与「滚到再放行」的观察者一起收掉
  resetChartReveal()
  if (firstPaintTimer !== undefined) {
    clearTimeout(firstPaintTimer)
    firstPaintTimer = undefined
  }
  abortController?.abort()
})
</script>

<style scoped>
/*
 * 页面主体把外壳剩余高度接下来：内容少时明细卡片兜住剩余空间，页面底部不留空白。
 * 链路：.cc__main → .cc__page → .usage → .usage__wrap（.st-shell）→ .logs-sec → .logs → 卡片，
 * 每级 flex: 1 1 auto + min-height: 0；内容比视口高时照常撑开、页面滚动。
 */
.usage { padding-top: clamp(14px, 1.6vw, 20px); padding-bottom: clamp(10px, 1.2vw, 16px); display: flex; flex-direction: column; flex: 1 1 auto; min-height: 0; }
.usage-charts { padding-block: 0; }
.usage-charts > .st-shell { container: usage-charts / inline-size; }
.logs-sec { padding-top: var(--st-console-gap, 16px); display: flex; flex-direction: column; flex: 1 1 auto; min-height: 0; }
.logs-placeholder { height: 520px; border-radius: 16px; }
.logs-sec > .st-shell { display: flex; flex-direction: column; flex: 1 1 auto; min-height: 0; }
.usage__wrap { display: flex; flex-direction: column; gap: var(--st-console-gap, 16px); flex: 1 1 auto; min-height: 0; }
/* 日期预设、区间与粒度共用一条工具栏。 */
.usage-range { padding-block: 12px; }
.usage-range__row { display: flex; flex-wrap: wrap; align-items: center; gap: 10px; }
.usage-range__interval { min-width: 0; }
.usage-range__granularity { margin-inline-start: auto; }

.stats { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); }
/*
 * min-height 与「有数据时」的行高对齐：骨架态每格 81.3px、真实态 87.2px（实测），
 * 差 5.9px 会把下面整个图表区推下去 6px —— 进入页面时那一下「高度变一下」主要就是它。
 * 取 88px：两态都被这个下限兜住，真实内容更高时也只会按内容长。
 */
.stat { display: flex; flex-direction: column; gap: 4px; min-width: 0; min-height: 88px; padding: 10px clamp(12px, 1.35vw, 18px); }
.stat:nth-child(even) { border-inline-start: 1px solid var(--st-line); }
.stat:nth-child(n + 3) { border-top: 1px solid var(--st-line); }
.stat__top { display: flex; flex-wrap: wrap; align-items: baseline; justify-content: space-between; column-gap: 8px; min-height: 18px; }
.stat__tag { font-size: 0.7rem; color: var(--st-ink-3); }
.stat .st-stat__value { overflow-wrap: anywhere; }
.stat__hint { font-size: 0.75rem; line-height: 1.35; color: var(--st-ink-3); overflow-wrap: anywhere; }

.stat__sk { display: block; border-radius: 6px; }
.stat__sk--label { width: 62px; height: 12px; }

.stat__sk--value { width: min(100%, 92px); height: clamp(21px, 1.65vw, 25px); }
.stat__sk--hint { width: min(100%, 84px); height: 12px; }

/* 明细表骨架：与 UsageLogsTable 的 .ulog__table 同结构、同内边距、同行高，
   加载完成时只是把单元格里的灰条换成文字，表格高度不变 */

/* 骨架整卡与真实 .ulog--with-footer 同外框：边框、圆角、底色、阴影一致 */
.ulog-sk {
  display: flex;
  flex-direction: column;
  min-width: 0;
  overflow: clip;
  border: 1px solid var(--st-line);
  border-radius: var(--st-r-lg);
  background: var(--st-bg);
  box-shadow: var(--st-shadow-1);
}
/* 工具条：与 .ulog__geo 同内边距 / 同边框（量得 49px） */
.ulog-sk__geo {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 10px;
  padding: 8px 14px;
  border-bottom: 1px solid var(--st-line);
  background: var(--st-bg-soft);
}
.ulog-sk__geo-hint { display: block; width: 118px; height: 12px; border-radius: 999px; }
.ulog-sk__geo-btn { display: block; width: 96px; height: 32px; border-radius: 999px; }

/* 骨架与真实表同一个固定高度（见 UsageLogsTable 的 .ulog__scroll），加载完不跳高度 */
.ulog-sk__scroll {
  overflow-x: auto;
  background: var(--st-bg);
}
.ulog-sk__table {
  width: 100%;
  min-width: 1180px;
  border-collapse: separate;
  border-spacing: 0;
  font-size: 0.84rem;
}
.ulog-sk__th {
  padding: 10px 14px;
  text-align: left;
  white-space: nowrap;
  font-size: 0.68rem;
  font-weight: 600;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--st-ink-3);
  background: var(--st-bg-soft);
  border-bottom: 1px solid var(--st-line);
}
.ulog-sk__th--cost { text-align: right; }

/* 行高按真实行量出来：真实 td 内边距 11px + 内容 38px = 60px（首行无上边框，其余 +1px） */
.ulog-sk__td {
  padding: 11px 14px;
  vertical-align: middle;
  border-top: 1px solid var(--st-line);
  line-height: 0;
}
/* 内容层锁高 57.5px：真实数据行实测 81px（内边距 11px×2 + Token 三行指标 58px + 边框），
   10 行骨架与真实表格等高，数据落地时行区和下方分页不跳。line-height: 1 消掉行内盒行距 */
.ulog-sk__cell { display: flex; align-items: center; height: 57.5px; line-height: 1; }
.ulog-sk__row:first-child .ulog-sk__td { border-top: 0; }
.ulog-sk__td--created_at { white-space: nowrap; }
.ulog-sk__th--created_at, .ulog-sk__td--created_at { min-width: 78px; }
.ulog-sk__th--api_key, .ulog-sk__td--api_key { min-width: 118px; }
.ulog-sk__th--model, .ulog-sk__td--model { min-width: 160px; }
.ulog-sk__th--reasoning_effort, .ulog-sk__td--reasoning_effort { min-width: 84px; }
.ulog-sk__th--ip_address, .ulog-sk__td--ip_address { min-width: 146px; }
.ulog-sk__th--group, .ulog-sk__td--group { min-width: 170px; }
.ulog-sk__th--stream, .ulog-sk__td--stream { min-width: 76px; white-space: nowrap; }
.ulog-sk__th--billing_mode, .ulog-sk__td--billing_mode { min-width: 84px; }
.ulog-sk__th--tokens, .ulog-sk__td--tokens { min-width: 108px; }
.ulog-sk__th--cost, .ulog-sk__td--cost { min-width: 96px; }
.ulog-sk__th--latency, .ulog-sk__td--latency { min-width: 154px; }
.ulog-sk__th--endpoint, .ulog-sk__td--endpoint { min-width: 150px; }
.ulog-sk__td--cost { text-align: right; }

.ulog-sk__bar { display: inline-block; height: 12px; border-radius: 4px; vertical-align: middle; }
.ulog-sk__bar--created_at { width: 56px; }
.ulog-sk__bar--api_key { width: 84px; }
.ulog-sk__bar--model { width: 128px; }
.ulog-sk__bar--reasoning_effort { width: 52px; }
.ulog-sk__bar--ip_address { width: 96px; }
.ulog-sk__bar--group { width: 88px; }
.ulog-sk__bar--stream { width: 48px; }
.ulog-sk__bar--billing_mode { width: 56px; }
.ulog-sk__bar--tokens { width: 64px; }
.ulog-sk__bar--cost { width: 62px; }
.ulog-sk__bar--latency { width: 58px; }
.ulog-sk__bar--endpoint { width: 110px; }
.ulog-sk__bar--user_agent { width: 130px; }
/* 时间列是上下两行（日期 + 时刻），骨架也照两行排，总高锁在真实内容的 38px */
.ulog-sk__time { display: flex; flex-direction: column; justify-content: center; gap: 4px; line-height: 1; }
.ulog-sk__bar--date { width: 44px; height: 11px; }
.ulog-sk__bar--clock { width: 32px; height: 9px; }

/* 分页占位：与 .st-pagination 同高（57px：1px 上边框 + 20px 内边距 + 36px 控件） */
.ulog-sk__pager {
  display: flex;
  align-items: center;
  justify-content: space-between;
  height: 57px;
  padding: 0 14px;
  border-top: 1px solid var(--st-line);
  background: var(--st-bg);
}
.ulog-sk__pager-meta { display: block; width: min(42%, 170px); height: 12px; border-radius: 6px; }
.ulog-sk__pager-nav { display: block; width: 132px; height: 30px; border-radius: 8px; }

@media (max-width: 719px) {
  .ulog-sk__table { min-width: 760px; }
  .ulog-sk__th, .ulog-sk__td { padding-left: 10px; padding-right: 10px; }
}

.charts,
.charts__trend,
.charts__distribution { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--st-console-gap, 16px); min-width: 0; align-items: start; }
/* 分布行两张卡必须等高：模型/分组表的行数、以及是否出横向滚动条都不一样，
   沿用 align-items: start 时两张卡各按内容高，宽屏下会一高一矮（3 行 vs 2 行）。 */
.charts__distribution { align-items: stretch; }
/* 趋势行：两张卡片等高；趋势卡不设固定高度，两列时由右边的分布卡决定行高 */
.charts__trend { align-items: stretch; }
.chart { min-width: 0; min-height: var(--chart-min-h, 0px); padding: clamp(12px, 1.2vw, 16px); }
/* 未进入视口的图表卡：先用同尺寸骨架占位，避免提前下载 ECharts 运行时。 */
.chart-pending { display: flex; flex-direction: column; gap: 12px; min-height: 0; }
.chart-pending__title { width: min(40%, 160px); height: 16px; border-radius: 6px; }
.chart-pending__body { width: 100%; height: 176px; border-radius: 12px; }
/* 图表卡最小高度：按容器宽度分档锁死，让骨架态与真实图表的卡片高度始终一致，
   避免图表揭示时下方所有内容一起跳动。
   分档取各宽度下真实图表内容驱动的最大高度并留 1~2px 余量：
   - 单列窄卡：分布图单列堆叠（趋势 300 / 模型·端点 401 / 分组 362）；
   - 单列宽卡：分布图并排（均 ≤262）；
   - 两列窄卡（容器 680–973）：分布图仍堆叠（≤390；≤720 视口表格切换为移动布局时 ≤401）；
   - 两列宽卡（容器 ≥974）：分布图并排，并固定环图直径，统一 241。 */
.charts__trend .chart--trend { --chart-min-h: 302px; }
.charts__trend .chart--distribution { --chart-min-h: 404px; }
.charts__distribution .chart--endpoint { --chart-min-h: 404px; }
.charts__distribution .chart--distribution { --chart-min-h: 363px; }
@container usage-charts (min-width: 477px) and (max-width: 679px) {
  .charts__trend .chart--distribution,
  .charts__distribution .chart--endpoint,
  .charts__distribution .chart--distribution { --chart-min-h: 264px; }
}
@container usage-charts (min-width: 680px) and (max-width: 690px) {
  .charts__trend .chart--trend,
  .charts__trend .chart--distribution,
  .charts__distribution .chart--endpoint,
  .charts__distribution .chart--distribution { --chart-min-h: 403px; }
}
@container usage-charts (min-width: 691px) and (max-width: 973px) {
  .charts__trend .chart--trend,
  .charts__trend .chart--distribution,
  .charts__distribution .chart--endpoint,
  .charts__distribution .chart--distribution { --chart-min-h: 392px; }
}
@container usage-charts (min-width: 974px) {
  .chart :deep(.distribution-layout) { --distribution-ring: 164px; }
  .charts__trend .chart--trend,
  .charts__trend .chart--distribution,
  .charts__distribution .chart--endpoint,
  .charts__distribution .chart--distribution { --chart-min-h: 241px; }
}
.chart :deep(.chart-box) { gap: 8px; }
/* 单列（窄屏）时趋势图定高 236px，四张卡各按内容高 */
.chart--trend :deep(:is(.chart-line, .chart-skeleton, .chart-empty)) { height: 236px; min-height: 0; }
/* 分布面板与仪表盘保持同一套布局：环形图在上、表格在下，行数按屏宽自适应 */
@container usage-charts (min-width: 680px) {
  /* 四张图表卡统一两列等宽：趋势 | 模型 / 端点 | 分组，
     这样四张卡的左右边缘逐列对齐，不再出现「趋势一行宽、分布一行窄」。 */
  .charts__trend,
  .charts__distribution { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  /* 两列时趋势卡不再定高：行高交给同一行的分布卡（环图 176 + 标题 + 内边距 ≈ 252px），
     趋势图吃掉剩余空间。四张卡因此逐行等高：上排不再比下排高 56px，
     模型分布卡底部也不会再空出一截。趋势图下限 160px，避免内容少时被压扁。 */
  .chart--trend { display: flex; flex-direction: column; }
  .chart--trend > :deep(*) { flex: 1 1 auto; min-height: 0; }
  .chart--trend :deep(:is(.chart-line, .chart-skeleton, .chart-empty)) { height: auto; flex: 1 1 auto; min-height: 160px; }
}
/* 翻页/改筛选时的加载态：旧表格保留，盖一层半透明遮罩 + 转圈。
   首次加载走骨架屏（showLogsSkeleton），这里只处理「已有数据」的情况，
   否则点了翻页表格毫无反应，看不出请求正在进行。 */
.logs { position: relative; display: flex; flex-direction: column; flex: 1 1 auto; min-height: 0; }
/* 骨架与真实表格都填满明细区，加载完成不改变页面高度 */
.logs > .ulog-sk { flex: 1 1 auto; min-height: 0; }
.logs__loading {
  position: absolute;
  inset: 0;
  z-index: 5;
  display: grid;
  place-items: center;
  border-radius: var(--st-r-lg);
  background: color-mix(in srgb, var(--st-bg) 55%, transparent);
  backdrop-filter: blur(1px);
  pointer-events: none;
}
.logs__spinner {
  width: 26px;
  height: 26px;
  border: 2px solid var(--st-line-2);
  border-top-color: var(--st-brand-text);
  border-radius: 50%;
  animation: logs-spin 0.7s linear infinite;
}
@keyframes logs-spin { to { transform: rotate(360deg); } }
@media (prefers-reduced-motion: reduce) {
  .logs__spinner { animation-duration: 2s; }
}

.logs__head { margin-bottom: 12px; }
.st-colset { position: relative; }
.st-colset__menu--custom { position: absolute; right: 0; top: calc(100% + 6px); z-index: 60; }
/* 浮层根节点 Teleport 到 body，结构样式需要全局选择器；Reka 负责视口避让 */
/* 根节点不滚动，只有内容区滚动，滚动条留在内容区内 */
:global(.st-colset__menu) {
  display: flex;
  flex-direction: column;
  width: min(240px, calc(100vw - 24px));
  max-height: min(60dvh, 420px);
  overflow: hidden;
  padding: 6px;
  border-radius: var(--st-r-md);
  border: 1px solid var(--st-line);
  background: var(--st-bg);
  box-shadow: var(--st-shadow-2);
}
:global(.st-colset__head) { display: flex; align-items: center; justify-content: space-between; gap: 8px; flex: none; padding: 2px 6px 8px; margin-bottom: 4px; border-bottom: 1px solid var(--st-line); }
:global(.st-colset__title) { margin: 0; font-size: 0.72rem; letter-spacing: 0.06em; color: var(--st-ink-3); }
:global(.st-colset__reset) {
  flex: none;
  padding: 2px 8px;
  border: 1px solid var(--st-line-2);
  border-radius: 999px;
  background: none;
  color: var(--st-ink-2);
  font-size: 0.72rem;
  cursor: pointer;
  transition: color var(--st-t-fast) var(--st-ease), border-color var(--st-t-fast) var(--st-ease);
}
:global(.st-colset__reset:hover:not(:disabled)) { color: var(--st-ink); border-color: var(--st-ink-3); }
:global(.st-colset__reset:disabled) { opacity: 0.45; cursor: not-allowed; }
:global(.st-colset__list) {
  flex: 1 1 auto;
  min-height: 0;
  overflow-y: auto;
  overscroll-behavior: contain;
  border-radius: 8px;
}
:global([data-reka-popper-content-wrapper]:has(> .st-colset__menu)) { z-index: 100000020 !important; }
:global(.st-colset__item) {
  display: flex;
  width: 100%;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  min-height: 36px;
  padding: 8px 10px;
  border-radius: 8px;
  border: 0;
  background: none;
  font-family: inherit;
  font-size: 0.84rem;
  color: var(--st-ink-2);
  text-align: left;
  cursor: pointer;
  transition: background-color var(--st-t) var(--st-ease), color var(--st-t) var(--st-ease);
}
:global(.st-colset__item:hover) { background: var(--st-bg-soft); color: var(--st-ink); }

.filters { display: flex; flex-wrap: wrap; align-items: flex-end; gap: 12px 20px; margin-bottom: 16px; }
.filters__grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 120px), 1fr)); flex: 1 1 720px; min-width: 0; gap: 12px; }
.filters__grid > div { min-width: 0; }
.filters__grid :deep(.select-trigger) { min-height: 40px; gap: 6px; padding-inline: 9px; }
.filters__grid :deep(.select-loading) { display: block; width: 100%; min-height: 40px; height: 40px; border-radius: var(--st-r-sm); }
.filters__actions { position: relative; display: flex; flex-wrap: wrap; justify-content: flex-end; gap: 8px; margin-inline-start: auto; }
.filters__actions .st-btn { min-height: 40px; border-radius: var(--st-r-sm); }
.logs__pager :deep(.st-pagination) { padding-inline: 14px; }
/* 移动端分页按钮跟随 simple theme（桌面 nav 由全局 .st-pagination 接管） */
.logs__pager :deep(.st-pagination > div:first-child button) {
  border: 1px solid var(--st-line) !important;
  border-radius: var(--st-r-sm) !important;
  background: var(--st-bg-soft) !important;
  color: var(--st-ink-2) !important;
  min-height: 40px;
}
.logs__pager :deep(.st-pagination > div:first-child span) { color: var(--st-ink-3) !important; }

.error-state { display: flex; flex-direction: column; align-items: flex-start; gap: 10px; }
.error-state__mark { display: grid; place-items: center; width: 46px; height: 46px; border-radius: 50%; background: var(--st-danger-soft); color: var(--st-danger); }

.error-state .st-btn { margin-top: 4px; }

.empty { display: flex; flex-direction: column; align-items: center; text-align: center; gap: 10px; padding-block: clamp(40px, 6vw, 72px); }
.empty .st-body { max-width: 42ch; }
.empty .st-btn { margin-top: 8px; }


.st-pill { font-size: 0.75rem; }

@media (min-width: 720px) {
  .stats { grid-template-columns: repeat(4, minmax(0, 1fr)); }
  .stat:nth-child(n + 3) { border-top: 0; }
  .stat + .stat { border-inline-start: 1px solid var(--st-line); }
}
@media (max-width: 639px) {
  .usage-range__row { display: grid; grid-template-columns: minmax(0, 1fr) auto; }
  .usage-range__interval { grid-column: 1 / -1; }
  .usage-range__presets { min-width: 0; }
  .usage-range__presets :deep(.st-seg__item) {
    flex: 1 1 0;
    min-width: 0;
    padding-inline: 4px;
    font-size: 0.75rem;
    line-height: 1.15;
    white-space: normal;
  }
  .filters__actions { width: 100%; }
  .filters__actions .st-colset { position: static; }
  .filters__grid :deep(.select-trigger), :deep(.st-seg__item), .st-btn, :global(.st-colset__item) { min-height: 44px; }
  .filters__grid :deep(.select-loading) { min-height: 44px; height: 44px; }
  .logs__pager :deep(button), .logs__pager :deep(select) { min-height: 44px; }
}
</style>
