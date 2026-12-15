<!-- 渠道状态详情：概览条 + 模型卡片网格，桌面双列 / 移动单列。 -->
<template>
  <BaseDialog
    :show="show"
    :title="title"
    :eyebrow="t('channelStatus.title')"
    width="wide"
    @close="$emit('close')"
  >
    <div v-if="loading" class="mdd__state">
      <LoadingSpinner size="sm" color="secondary" />
      <span>{{ t('common.loading') }}</span>
    </div>

    <div v-else-if="!detail" class="mdd__state mdd__state--error" role="alert">
      <Icon name="exclamationCircle" size="md" aria-hidden="true" />
      <span>{{ t('channelStatus.detailLoadError') }}</span>
    </div>

    <div v-else class="mdd">
      <section class="mdd__hero">
        <div class="mdd__hero-main">
          <span class="mdd__provider" :class="providerTileClass">
            <ProviderIcon :provider="detail.provider" :size="24" brand />
          </span>
          <div class="mdd__hero-copy">
            <p class="mdd__hero-title">{{ providerName }}</p>
            <p class="mdd__hero-meta">
              <span v-if="detail.group_name" class="mdd__meta-piece">
                <span class="mdd__meta-k">{{ t('channelStatus.columns.groupName') }}</span>
                <span>{{ detail.group_name }}</span>
              </span>
              <span v-if="detail.group_name" class="mdd__meta-sep" aria-hidden="true">/</span>
              <span class="mdd__meta-piece">{{ modelCountLabel }}</span>
            </p>
          </div>
        </div>

        <div v-if="overallStatus" class="mdd__hero-state">
          <span class="mdd__hero-state-k">{{ c('status.detailOverall') }}</span>
          <span class="st-pill st-pill--dot" :class="overallStatusClass">
            {{ statusLabel(overallStatus) }}
          </span>
        </div>
      </section>

      <ul v-if="rows.length" class="mdd__grid">
        <li v-for="row in rows" :key="row.key" class="mdd__card">
          <header class="mdd__card-head">
            <span class="mdd__model-icon" aria-hidden="true">
              <ModelIcon :model="row.model.model" size="18px" />
            </span>
            <h4 class="mdd__model" :title="row.name">{{ row.name }}</h4>
            <span class="st-pill st-pill--dot mdd__status" :class="row.statusClass">
              {{ row.statusText }}
            </span>
          </header>

          <section class="mdd__section">
            <p class="mdd__section-k">{{ c('status.availability') }}</p>
            <ul class="mdd__avail">
              <li
                v-for="win in row.windows"
                :key="win.key"
                class="mdd__avail-item"
                :aria-label="win.ariaLabel"
              >
                <span class="mdd__avail-k">{{ win.label }}</span>
                <strong class="mdd__avail-v st-num">{{ win.display }}</strong>
                <span class="mdd__track" aria-hidden="true">
                  <i class="mdd__fill" :style="win.barStyle"></i>
                </span>
              </li>
            </ul>
          </section>

          <dl class="mdd__latency">
            <div class="mdd__latency-item">
              <dt>{{ c('status.detailLatestLatency') }}</dt>
              <dd class="st-num">
                {{ row.latestLatency }}<small v-if="row.latestHasUnit">ms</small>
              </dd>
            </div>
            <div class="mdd__latency-item">
              <dt>{{ c('status.detailAvgLatency') }}</dt>
              <dd class="st-num mdd__latency-v--muted">
                {{ row.avgLatency }}<small v-if="row.avgHasUnit">ms</small>
              </dd>
            </div>
          </dl>
        </li>
      </ul>
    </div>

    <template #footer>
      <div class="flex w-full justify-end">
        <button type="button" class="btn btn-secondary" @click="$emit('close')">
          {{ t('channelStatus.closeDetail') }}
        </button>
      </div>
    </template>
  </BaseDialog>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useAppStore } from '@/stores/app'
import { extractApiErrorMessage } from '@/utils/apiError'
import {
  status as fetchChannelMonitorDetail,
  type MonitorStatus,
  type UserMonitorDetail,
  type UserMonitorModelDetail,
} from '@/api/channelMonitor'
import {
  STATUS_DEGRADED,
  STATUS_ERROR,
  STATUS_FAILED,
  STATUS_OPERATIONAL,
} from '@/constants/channelMonitor'
import { useChannelMonitorFormat, hslForPct, providerGradient } from '@/composables/useChannelMonitorFormat'
import { useMiscCopy } from '@/composables/copy/misc'
import BaseDialog from '@/theme/components/common/BaseDialog.vue'
import LoadingSpinner from '@/theme/components/common/LoadingSpinner.vue'
import ModelIcon from '@/theme/components/common/ModelIcon.vue'
import Icon from '@/theme/components/icons/Icon.vue'
import ProviderIcon from '@/theme/components/icons/ProviderIcon.vue'

interface AvailabilityWindow {
  key: '7d' | '15d' | '30d'
  label: string
  display: string
  ariaLabel: string
  barStyle: Record<string, string>
}

interface DetailRow {
  key: string
  model: UserMonitorModelDetail
  name: string
  statusClass: string
  statusText: string
  windows: AvailabilityWindow[]
  latestLatency: string
  latestHasUnit: boolean
  avgLatency: string
  avgHasUnit: boolean
}

const props = defineProps<{
  show: boolean
  monitorId: number | null
  title: string
}>()

defineEmits<{
  (e: 'close'): void
}>()

const { t, locale } = useI18n()
const { c } = useMiscCopy()
const appStore = useAppStore()
const {
  statusLabel,
  providerLabel,
  formatLatency,
  formatPercent,
  formatMonitorModel,
} = useChannelMonitorFormat()

const detail = ref<UserMonitorDetail | null>(null)
const loading = ref(false)
const loadedId = ref<number | null>(null)
let requestVersion = 0

const STATUS_WEIGHT: Record<string, number> = {
  [STATUS_OPERATIONAL]: 0,
  [STATUS_DEGRADED]: 1,
  [STATUS_ERROR]: 2,
  [STATUS_FAILED]: 3,
}

function statusToneClass(status: MonitorStatus | ''): string {
  switch (status) {
    case STATUS_OPERATIONAL:
      return 'st-pill--ok'
    case STATUS_DEGRADED:
      return 'st-pill--warn'
    case STATUS_FAILED:
      return 'st-pill--danger'
    default:
      return ''
  }
}

function availabilityBarStyle(value: number | null | undefined): Record<string, string> {
  const pct = typeof value === 'number' && Number.isFinite(value)
    ? Math.max(0, Math.min(100, value))
    : 0
  return {
    width: `${pct}%`,
    background: hslForPct(value) ?? 'var(--st-ink-3)',
  }
}

function availabilityWindows(model: UserMonitorModelDetail): AvailabilityWindow[] {
  const defs: Array<{ key: '7d' | '15d' | '30d'; value: number; column: string }> = [
    { key: '7d', value: model.availability_7d, column: 'availability7d' },
    { key: '15d', value: model.availability_15d, column: 'availability15d' },
    { key: '30d', value: model.availability_30d, column: 'availability30d' },
  ]
  return defs.map(({ key, value, column }) => ({
    key,
    label: t(`channelStatus.windowTab.${key}`),
    display: formatPercent(value),
    ariaLabel: `${t(`channelStatus.detailColumns.${column}`)} ${formatPercent(value)}`,
    barStyle: availabilityBarStyle(value),
  }))
}

const providerName = computed(() => (detail.value ? providerLabel(detail.value.provider) : ''))
const providerTileClass = computed(() => (detail.value ? providerGradient(detail.value.provider) : ''))

const modelCountLabel = computed(() => {
  const count = detail.value?.models.length ?? 0
  if (locale.value.startsWith('zh')) return `${count} 个模型`
  return count === 1 ? '1 model' : `${count} models`
})

const overallStatus = computed<MonitorStatus | ''>(() => {
  const models = detail.value?.models ?? []
  if (!models.length) return ''
  let worst: MonitorStatus = STATUS_OPERATIONAL
  for (const model of models) {
    if (STATUS_WEIGHT[model.latest_status] > STATUS_WEIGHT[worst]) worst = model.latest_status
  }
  return worst
})

const overallStatusClass = computed(() => statusToneClass(overallStatus.value))

const rows = computed<DetailRow[]>(() => {
  const models = detail.value?.models ?? []
  return models.map((model) => ({
    key: model.model,
    model,
    name: formatMonitorModel(model.model),
    statusClass: statusToneClass(model.latest_status),
    statusText: statusLabel(model.latest_status),
    windows: availabilityWindows(model),
    latestLatency: formatLatency(model.latest_latency_ms),
    latestHasUnit: model.latest_latency_ms != null,
    avgLatency: formatLatency(model.avg_latency_7d_ms),
    avgHasUnit: model.avg_latency_7d_ms != null,
  }))
})

async function preload(id: number): Promise<void> {
  if (loadedId.value === id && !loading.value) return
  await load(id)
  loadedId.value = id
}

async function load(id: number) {
  const version = ++requestVersion
  detail.value = null
  loading.value = true
  try {
    const result = await fetchChannelMonitorDetail(id)
    if (version === requestVersion) detail.value = result
  } catch (err: unknown) {
    if (version !== requestVersion) return
    appStore.showError(extractApiErrorMessage(err, t('channelStatus.detailLoadError')))
  } finally {
    if (version === requestVersion) loading.value = false
  }
}

watch(
  () => [props.show, props.monitorId] as const,
  ([show, id], _, onCleanup) => {
    onCleanup(() => { requestVersion++ })
    if (!show) {
      detail.value = null
      loadedId.value = null
      loading.value = false
      return
    }
    if (id != null && loadedId.value !== id) void load(id)
  },
  { immediate: true },
)

defineExpose({ preload })
</script>

<style scoped>
.mdd {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

/* ---- 概览条 ---- */
.mdd__hero {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 12px 18px;
  padding: 14px 16px;
  border: 1px solid var(--st-line);
  border-radius: var(--st-r-md);
  background: var(--st-bg-soft);
}
.mdd__hero-main {
  display: flex;
  align-items: center;
  gap: 12px;
  min-width: 0;
}
.mdd__provider {
  display: grid;
  place-items: center;
  flex: none;
  width: 46px;
  height: 46px;
  border: 1px solid var(--st-line);
  border-radius: var(--st-r-sm);
}
.mdd__hero-copy { min-width: 0; }
.mdd__hero-title {
  margin: 0;
  font-family: var(--st-font-display);
  font-size: 1rem;
  font-weight: 600;
  line-height: 1.25;
  letter-spacing: -0.01em;
  color: var(--st-ink);
}
.mdd__hero-meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 8px;
  margin: 4px 0 0;
  font-size: 0.78rem;
  color: var(--st-ink-2);
}
.mdd__meta-piece { display: inline-flex; align-items: baseline; gap: 5px; min-width: 0; }
.mdd__meta-k {
  font-size: 0.68rem;
  letter-spacing: 0.04em;
  color: var(--st-ink-3);
}
.mdd__meta-sep { color: var(--st-line-2); }
.mdd__hero-state {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-left: auto;
}
.mdd__hero-state-k {
  font-size: 0.7rem;
  color: var(--st-ink-3);
}

/* ---- 模型卡片 ---- */
.mdd__grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 360px), 1fr));
  gap: 12px;
  margin: 0;
  padding: 0;
  list-style: none;
}
.mdd__card {
  display: flex;
  flex-direction: column;
  gap: 14px;
  min-width: 0;
  padding: 15px 16px 14px;
  border: 1px solid var(--st-line);
  border-radius: var(--st-r-md);
  background: var(--st-bg-soft);
}
.mdd__card-head {
  display: flex;
  align-items: center;
  gap: 9px;
  min-width: 0;
}
.mdd__model-icon {
  display: grid;
  place-items: center;
  flex: none;
  width: 30px;
  height: 30px;
  border: 1px solid var(--st-line);
  border-radius: var(--st-r-sm);
  background: var(--st-bg);
}
.mdd__model {
  flex: 1 1 auto;
  min-width: 0;
  margin: 0;
  font-family: var(--st-font-mono);
  font-size: 0.82rem;
  font-weight: 600;
  line-height: 1.35;
  color: var(--st-ink);
  overflow-wrap: anywhere;
}
.mdd__status { flex: none; }

.mdd__section { display: flex; flex-direction: column; gap: 8px; }
.mdd__section-k {
  margin: 0;
  font-size: 0.68rem;
  font-weight: 500;
  letter-spacing: 0.05em;
  color: var(--st-ink-3);
}
.mdd__avail {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 10px;
  margin: 0;
  padding: 0;
  list-style: none;
}
.mdd__avail-item {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}
.mdd__avail-k {
  font-size: 0.7rem;
  color: var(--st-ink-3);
  white-space: nowrap;
}
.mdd__avail-v {
  font-family: var(--st-font-display);
  font-size: 1rem;
  font-weight: 650;
  line-height: 1.15;
  letter-spacing: -0.02em;
  color: var(--st-ink);
  white-space: nowrap;
}
.mdd__track {
  display: block;
  height: 4px;
  border-radius: 999px;
  background: var(--st-bg-sink);
  overflow: hidden;
}
.mdd__fill {
  display: block;
  height: 100%;
  border-radius: inherit;
}

.mdd__latency {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
  margin: 0;
  padding-top: 12px;
  border-top: 1px solid var(--st-line);
}
.mdd__latency-item { min-width: 0; }
.mdd__latency-item dt {
  font-size: 0.68rem;
  letter-spacing: 0.04em;
  color: var(--st-ink-3);
}
.mdd__latency-item dd {
  display: flex;
  align-items: baseline;
  gap: 4px;
  margin: 3px 0 0;
  font-family: var(--st-font-display);
  font-size: 1.05rem;
  font-weight: 600;
  line-height: 1.1;
  letter-spacing: -0.02em;
  color: var(--st-ink);
}
.mdd__latency-item dd.mdd__latency-v--muted {
  color: var(--st-ink-2);
  font-weight: 500;
}
.mdd__latency-item dd small {
  font-family: var(--st-font-body);
  font-size: 0.68rem;
  font-weight: 400;
  letter-spacing: 0;
  color: var(--st-ink-3);
}

/* ---- 加载 / 错误 ---- */
.mdd__state {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 10px;
  min-height: 176px;
  padding: 24px 16px;
  font-size: 0.88rem;
  color: var(--st-ink-2);
  text-align: center;
}
.mdd__state--error :deep(svg) { color: var(--st-danger); }

@media (max-width: 639px) {
  .mdd { gap: 12px; }
  .mdd__hero { padding: 12px 14px; }
  .mdd__provider { width: 42px; height: 42px; }
  .mdd__card { padding: 14px; gap: 12px; }
  .mdd__hero-state { margin-left: 0; }
}
</style>
