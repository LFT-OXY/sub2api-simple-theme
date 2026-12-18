<template>
  <div class="flex flex-col gap-3 min-w-0">
    <h3 class="chart-box__title chart-box__title--mb">
      {{ t('dashboard.tokenUsageTrend') }}
    </h3>
    <div v-if="showSkeleton" class="chart-skeleton">
      <span v-for="i in 4" :key="i" class="st-skeleton chart-skeleton__row"></span>
    </div>
    <div v-else-if="trendData.length > 0 && chart" class="chart-line chart-line--lite">
      <div class="chart-line__legend" role="group" :aria-label="t('dashboard.tokenUsageTrend')">
        <button
          v-for="item in legendItems"
          :key="item.key"
          type="button"
          class="chart-line__legend-item"
          :class="{ 'chart-line__legend-item--off': !selectedSeries[item.key] }"
          :aria-pressed="selectedSeries[item.key]"
          @click="toggleSeries(item.key)"
        >
          <span class="chart-line__legend-dot" :style="{ backgroundColor: item.color }" aria-hidden="true"></span>
          <span class="chart-line__legend-label">{{ item.label }}</span>
        </button>
      </div>
      <div class="chart-line__chart">
        <svg
          class="chart-line__svg"
          :viewBox="'0 0 ' + chart.width + ' ' + chart.height"
          preserveAspectRatio="xMidYMid meet"
          role="img"
          :aria-label="t('dashboard.tokenUsageTrend')"
        >
          <g aria-hidden="true">
            <line
              v-for="(y, i) in chart.gridYs"
              :key="'g' + i"
              :x1="chart.padLeft"
              :x2="chart.width - chart.padRight"
              :y1="y"
              :y2="y"
              class="chart-line__grid"
            />
            <text
              v-for="(label, i) in chart.yLabels"
              :key="'yl' + i"
              :x="chart.padLeft - 4"
              :y="chart.gridYs[i] + 3"
              text-anchor="end"
              class="chart-line__tick"
            >{{ label }}</text>
            <text
              v-for="(label, i) in chart.rateLabels"
              :key="'rl' + i"
              :x="chart.width - chart.padRight + 4"
              :y="chart.gridYs[i] + 3"
              text-anchor="start"
              class="chart-line__tick"
            >{{ label }}</text>
            <text
              v-for="(label, i) in chart.xLabels"
              :key="'xl' + i"
              :x="label.x"
              :y="chart.height - 4"
              :text-anchor="label.anchor"
              class="chart-line__tick"
            >{{ label.text }}</text>
          </g>
          <g v-if="selectedSeries.hitRate" aria-hidden="true">
            <polyline
              v-if="chart.hitRatePoints"
              :points="chart.hitRatePoints"
              fill="none"
              :stroke="colors.hitRate"
              stroke-width="2"
              stroke-dasharray="5 3"
              stroke-linecap="round"
              stroke-linejoin="round"
              vector-effect="non-scaling-stroke"
            />
          </g>
          <g v-for="item in tokenSeries" :key="item.key" aria-hidden="true">
            <template v-if="selectedSeries[item.key]">
              <polygon
                v-if="item.areaPoints"
                :points="item.areaPoints"
                :fill="item.color"
                fill-opacity="0.09"
              />
              <polyline
                :points="item.points"
                fill="none"
                :stroke="item.color"
                stroke-width="2"
                stroke-linecap="round"
                stroke-linejoin="round"
                vector-effect="non-scaling-stroke"
              />
            </template>
          </g>
        </svg>
      </div>
    </div>
    <div v-else class="chart-empty">
      {{ t('dashboard.noDataAvailable') }}
    </div>
  </div>
</template>

<script setup lang="ts">
import { useSkeleton } from '@/composables/useSkeleton'
import { computed, reactive } from 'vue'
import { useI18n } from 'vue-i18n'
import { SERIES_COLORS } from './seriesColors'
import type { TrendDataPoint } from '@/types'

const { t, n } = useI18n()

const props = defineProps<{
  trendData: TrendDataPoint[]
  loading?: boolean
}>()

type SeriesKey = 'input' | 'output' | 'cacheCreation' | 'cacheRead' | 'hitRate'

const colors = {
  input: SERIES_COLORS[0],
  output: SERIES_COLORS[1],
  cacheCreation: SERIES_COLORS[2],
  cacheRead: SERIES_COLORS[10],
  hitRate: SERIES_COLORS[4],
}

const selectedSeries = reactive<Record<SeriesKey, boolean>>({
  input: true,
  output: true,
  cacheCreation: true,
  cacheRead: true,
  hitRate: true,
})

const legendItems = computed(() => [
  { key: 'input' as const, label: t('dashboard.input'), color: colors.input },
  { key: 'output' as const, label: t('dashboard.output'), color: colors.output },
  { key: 'cacheCreation' as const, label: t('usage.cacheCreationTokensLabel'), color: colors.cacheCreation },
  { key: 'cacheRead' as const, label: t('usage.cacheReadTokensLabel'), color: colors.cacheRead },
  { key: 'hitRate' as const, label: t('usage.cacheHitRate'), color: colors.hitRate },
])

function toggleSeries(key: SeriesKey): void {
  selectedSeries[key] = !selectedSeries[key]
}

function formatTokens(value: number): string {
  return n(value, { notation: 'compact', maximumFractionDigits: 2 })
}

const tokenSeries = computed(() => {
  const chart = chartModel.value
  if (!chart) return []
  const points = props.trendData
  const make = (key: Exclude<SeriesKey, 'hitRate'>, getter: (point: TrendDataPoint) => number, color: string) => {
    const coords = points.map((point, index) => {
      const x = chart.xAt(index)
      const y = chart.yForTokens(getter(point))
      return x.toFixed(1) + ',' + y.toFixed(1)
    })
    const area = chart.yForTokens(0).toFixed(1)
    return {
      key,
      color,
      points: coords.join(' '),
      areaPoints: coords.length ? chart.padLeft.toFixed(1) + ',' + area + ' ' + coords.join(' ') + ' ' + chart.xAt(points.length - 1).toFixed(1) + ',' + area : '',
    }
  }
  return [
    make('input', (p) => p.input_tokens, colors.input),
    make('output', (p) => p.output_tokens, colors.output),
    make('cacheCreation', (p) => p.cache_creation_tokens, colors.cacheCreation),
    make('cacheRead', (p) => p.cache_read_tokens, colors.cacheRead),
  ]
})

const chartModel = computed(() => {
  const points = props.trendData
  if (!points.length) return null
  const width = 320
  const height = 176
  const padLeft = 38
  const padRight = 36
  const padTop = 10
  const padBottom = 18
  const innerWidth = width - padLeft - padRight
  const innerHeight = height - padTop - padBottom
  const maxTokens = Math.max(
    1,
    ...points.flatMap((p) => [p.input_tokens, p.output_tokens, p.cache_creation_tokens, p.cache_read_tokens]),
  )
  const xAt = (index: number) => padLeft + (points.length <= 1 ? innerWidth / 2 : (index / (points.length - 1)) * innerWidth)
  const yForTokens = (value: number) => padTop + innerHeight * (1 - Math.max(0, Math.min(maxTokens, value)) / maxTokens)
  const yForRate = (value: number) => padTop + innerHeight * (1 - Math.max(0, Math.min(100, value)) / 100)
  const gridYs = [padTop, padTop + innerHeight / 2, padTop + innerHeight]
  const hitRate = points.map((p) => {
    const total = p.input_tokens + p.cache_read_tokens + p.cache_creation_tokens
    return total > 0 ? (p.cache_read_tokens / total) * 100 : 0
  })
  const hitRatePoints = points.length > 1
    ? points.map((_, i) => xAt(i).toFixed(1) + ',' + yForRate(hitRate[i]).toFixed(1)).join(' ')
    : null
  const midIndex = Math.floor((points.length - 1) / 2)
  const xLabels: Array<{ x: number; text: string; anchor: string }> = [
    { x: xAt(0), text: points[0].date, anchor: 'start' },
  ]
  if (points.length > 2) xLabels.push({ x: xAt(midIndex), text: points[midIndex].date, anchor: 'middle' })
  if (points.length > 1) xLabels.push({ x: xAt(points.length - 1), text: points[points.length - 1].date, anchor: 'end' })
  return {
    width,
    height,
    padLeft,
    padRight,
    padTop,
    padBottom,
    maxTokens,
    gridYs,
    xLabels,
    yLabels: [formatTokens(maxTokens), formatTokens(maxTokens / 2), '0'],
    rateLabels: ['100%', '50%', '0%'],
    xAt,
    yForTokens,
    hitRatePoints,
  }
})

const chart = computed(() => {
  const model = chartModel.value
  if (!model) return null
  return model
})

const { showSkeleton } = useSkeleton(computed(() => props.loading ?? false))
</script>

<style scoped>
.chart-box__title { margin: 0; font-family: var(--st-font-display); font-size: 0.95rem; font-weight: 600; letter-spacing: -0.02em; color: var(--st-ink); }
.chart-box__title--mb { margin-bottom: 2px; }
.chart-line { display: flex; flex-direction: column; gap: 8px; position: relative; height: 240px; min-width: 0; }
.chart-line__legend { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 12px; }
.chart-line__legend-item { display: inline-flex; align-items: center; gap: 6px; min-height: 28px; padding: 0; border: 0; background: none; font: inherit; font-size: 11px; color: var(--st-ink-2); cursor: pointer; }
.chart-line__legend-item:hover { color: var(--st-ink); }
.chart-line__legend-dot { flex: none; width: 8px; height: 8px; border-radius: 50%; }
.chart-line__legend-item--off .chart-line__legend-label { color: var(--st-ink-3); text-decoration: line-through; }
.chart-line__legend-item--off .chart-line__legend-dot { opacity: 0.35; }
.chart-line__chart { position: relative; flex: 1; min-height: 0; min-width: 0; overflow: visible; }
.chart-line__svg { display: block; width: 100%; height: 100%; overflow: visible; }
.chart-line__grid { stroke: var(--st-line); stroke-width: 1; }
.chart-line__tick { fill: var(--st-ink-3); font-size: 9px; font-variant-numeric: tabular-nums; }
.chart-skeleton { display: flex; flex-direction: column; gap: 10px; justify-content: center; min-height: 190px; padding: 8px 0; }
.chart-skeleton__row { display: block; height: 14px; border-radius: 999px; }
.chart-skeleton__row:nth-child(1) { width: 62%; }
.chart-skeleton__row:nth-child(2) { width: 88%; }
.chart-skeleton__row:nth-child(3) { width: 74%; }
.chart-skeleton__row:nth-child(4) { width: 52%; }
.chart-empty { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 8px; height: 190px; font-size: 0.82rem; color: var(--st-ink-3); }
.chart-empty::before { content: ""; width: 34px; height: 34px; border-radius: 50%; border: 1px solid var(--st-line); background: var(--st-bg-soft); }
</style>
