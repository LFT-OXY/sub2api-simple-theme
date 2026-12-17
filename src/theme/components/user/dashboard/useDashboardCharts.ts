import { onBeforeUnmount, shallowRef, watch } from 'vue'
import type { ModelStat, TrendDataPoint } from '@/types'
import { lazyApi } from '@/theme/utils/lazyApi'
// 本模块私有的首帧后延迟实现（内联避免共享 afterPaint 小块在首屏多占一条连接）。
function afterFirstPaint(delay = 250): Promise<void> {
  if (typeof window === 'undefined') return Promise.resolve()
  return new Promise((resolve) => {
    window.requestAnimationFrame(() => { window.setTimeout(resolve, delay) })
  })
}
const usageAPI = lazyApi<typeof import('@/api/usage')['usageAPI']>(() => import('@/api/usage').then((mod) => mod.usageAPI))
import { formatDateLocalInput } from '@/utils/format'

export type DashboardChartRange = 'today' | 'yesterday' | 'last7Days'
export type DashboardChartGranularity = 'day' | 'hour'

export function getDashboardDateRange(range: DashboardChartRange) {
  const end = new Date()
  if (range === 'yesterday') end.setDate(end.getDate() - 1)
  const start = new Date(end)
  if (range === 'last7Days') start.setDate(start.getDate() - 6)
  return { start_date: formatDateLocalInput(start), end_date: formatDateLocalInput(end) }
}

export function useDashboardCharts() {
  const range = shallowRef<DashboardChartRange>('last7Days')
  const granularity = shallowRef<DashboardChartGranularity>('day')
  const trend = shallowRef<TrendDataPoint[]>([])
  const models = shallowRef<ModelStat[]>([])
  const loading = shallowRef(true)
  const failed = shallowRef(false)
  let requestId = 0

  async function load() {
    const id = ++requestId
    loading.value = true
    failed.value = false
    try {
      await afterFirstPaint(250)
      const snapshot = await usageAPI.getDashboardSnapshotV2({
        ...getDashboardDateRange(range.value),
        granularity: granularity.value,
        include_trend: true,
        include_model_stats: true,
        include_group_stats: false,
      })
      if (id !== requestId) return
      trend.value = snapshot.trend ?? []
      models.value = snapshot.models ?? []
    } catch {
      if (id === requestId) failed.value = true
    } finally {
      if (id === requestId) loading.value = false
    }
  }

  // 首次加载由图表挂载时显式触发；这里只响应范围/粒度切换。
  watch([range, granularity], () => { void load() })
  onBeforeUnmount(() => { requestId += 1 })

  return { range, granularity, trend, models, loading, failed, load }
}
