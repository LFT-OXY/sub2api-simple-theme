<template>
  <div class="pz-store" :style="accentStyle">
    <article
      v-for="m in sortedModels"
      :key="`${m.platform}:${m.name}`"
      class="st-card st-card--lift pz-model"
      data-model-card
    >
      <header class="flex items-start gap-2.5">
        <span class="pz-model__glyph" aria-hidden="true"><ModelIcon :model="m.name" size="20px" /></span>
        <div class="min-w-0 flex-1">
          <p class="pz-model__name" :title="m.name">{{ m.name }}</p>
          <p class="pz-model__vendor">{{ platformLabel(m.platform) }}</p>
        </div>
        <button
          type="button"
          class="pz-model__copy st-icon-btn"
          :title="t('modelPlaza.table.copyModelId', { model: m.name })"
          :aria-label="t('modelPlaza.table.copyModelId', { model: m.name })"
          @click="copyToClipboard(m.name)"
        >
          <Icon name="copy" size="sm" aria-hidden="true" />
        </button>
      </header>

      <div v-if="hasBadges(m)" class="pz-model__badges">
        <span v-if="platform && m.platform !== platform" class="pz-badge" :class="platformBadgeLightClass(m.platform)">
          {{ platformLabel(m.platform) }}
        </span>
        <span v-if="isReferenceOnly(m)" class="pz-badge" :title="referenceTitle(m)">{{ lc('参考价', 'Reference') }}</span>
        <span v-if="billingMode(m) !== BILLING_MODE_TOKEN" class="pz-badge">{{ billingModeLabel(m) }}</span>
        <span
          v-if="m.long_context_basis === 'marginal'"
          class="pz-badge"
          :title="t('modelPlaza.table.tierHintMarginal')"
        >{{ t('modelPlaza.table.marginalBadge') }}</span>
        <span
          v-for="([effort, multiplier]) in singleReasoningBadges(m)"
          :key="effort"
          class="pz-badge pz-badge--effort"
          :title="t('modelPlaza.table.reasoningMultiplierHint', { effort, multiplier: formatMultiplier(multiplier) })"
          :data-reasoning-effort="effort"
        >{{ t('modelPlaza.table.reasoningMultiplierBadge', { effort, multiplier: formatMultiplier(multiplier) }) }}</span>
      </div>

      <div v-if="hasSwitches(m)" class="pz-model__switches">
        <PricingTierSwitch
          v-if="showTierSwitch(m)"
          :model-value="selectedTierKey(m)"
          :options="cardTierOptions(m)"
          :label="lc('选择计费档位', 'Choose pricing tier')"
          :caption="lc('档位', 'Tier')"
          size="sm"
          @update:model-value="setCardTier(m, $event)"
        />
        <PricingTierSwitch
          v-if="reasoningEffortMultipliers(m).length > 1"
          :model-value="selectedReasoning(m)?.[0] ?? ''"
          :options="reasoningOptions(m)"
          :label="lc('选择推理强度', 'Choose reasoning effort')"
          :caption="lc('推理强度', 'Effort')"
          size="sm"
          @update:model-value="setCardEffort(m, $event)"
        />
      </div>

      <div v-if="billingMode(m) === BILLING_MODE_TOKEN" class="pz-model__prices">
        <template v-if="tokenIntervals(m).length">
          <div
            v-for="iv in activeTokenIntervalItems(m)"
            :key="tierLabel(iv)"
            class="pz-tier"
            :class="{ 'pz-tier--no-label': showTierSwitch(m) }"
            :title="tierHint(m)"
          >
            <span v-if="!showTierSwitch(m)" class="pz-tier__label">{{ tierLabel(iv) }}</span>
            <span class="pz-tier__pairs">
              <span class="pz-tier__pair">
                <span class="pz-tier__k">{{ t('modelPlaza.table.input') }}</span>
                <span class="pz-tier__v">{{ paidPerMillion(m, iv.input_price, null) }}</span>
              </span>
              <span class="pz-tier__pair">
                <span class="pz-tier__k">{{ t('modelPlaza.table.output') }}</span>
                <span class="pz-tier__v">{{ paidPerMillion(m, iv.output_price, null) }}</span>
              </span>
            </span>
            <span class="pz-tier__cache">
              <template v-if="intervalHasCache(iv)">
                <span class="pz-faint">{{ c('plaza.price.cacheWrite') }}</span>
                {{ paidPerMillion(m, iv.cache_write_price, null) }}
                <template v-if="iv.cache_write_1h_price != null"
                  ><span class="pz-faint"> (1h </span>{{ paidPerMillion(m, iv.cache_write_1h_price, null)
                  }}<span class="pz-faint">)</span></template
                ><template v-if="iv.cache_write_12h_price != null"
                  ><span class="pz-faint"> (12h </span>{{ paidPerMillion(m, iv.cache_write_12h_price, null)
                  }}<span class="pz-faint">)</span></template
                >
                <span class="pz-faint"> {{ c('plaza.price.cacheRead') }}</span>
                {{ paidPerMillion(m, iv.cache_read_price, null) }}
              </template>
              <span v-else class="pz-faint">-</span>
            </span>
          </div>
        </template>

        <template v-else>
          <div class="pz-pair">
            <div class="pz-price">
              <span class="pz-price__k">{{ t('modelPlaza.table.input') }}</span>
              <span class="pz-price__v">{{ paidPerMillion(m, m.pricing?.input_price, null) }}</span>
            </div>
            <div class="pz-price">
              <span class="pz-price__k">{{ t('modelPlaza.table.output') }}</span>
              <span class="pz-price__v">{{ paidPerMillion(m, m.pricing?.output_price, null) }}</span>
            </div>
          </div>
          <p class="pz-model__unit">{{ c('plaza.unit') }}</p>
          <p v-if="hasCachePricing(m)" class="pz-model__cache">
            <span class="pz-faint">{{ c('plaza.price.cacheWrite') }}</span>
            {{ paidPerMillion(m, m.pricing?.cache_write_price, null)
            }}<template v-if="m.pricing?.cache_write_1h_price != null"
              ><span class="pz-faint"> (1h </span>{{ paidPerMillion(m, m.pricing.cache_write_1h_price, null)
              }}<span class="pz-faint">)</span></template
            ><template v-if="m.pricing?.cache_write_12h_price != null"
              ><span class="pz-faint"> (12h </span>{{ paidPerMillion(m, m.pricing.cache_write_12h_price, null)
              }}<span class="pz-faint">)</span></template
            >
            <span class="pz-model__cache-sep" aria-hidden="true">·</span>
            <span class="pz-faint">{{ c('plaza.price.cacheRead') }}</span>
            {{ paidPerMillion(m, m.pricing?.cache_read_price, null) }}
          </p>
        </template>
      </div>

      <div v-else class="pz-model__prices pz-model__prices--unit">
        <div v-if="requestIntervals(m).length" class="flex flex-wrap gap-1.5">
          <span v-for="iv in activeRequestIntervalItems(m)" :key="tierLabel(iv)" class="pz-unit">
            <span v-if="!showTierSwitch(m)" class="pz-faint">{{ tierLabel(iv) }}</span>
            <b>{{ paidRequestPrice(m, iv.per_request_price) }}</b>
            <span class="pz-faint">{{ perUnitSuffix(m) }}</span>
          </span>
        </div>
        <p v-else-if="m.pricing?.per_request_price != null" class="pz-price pz-price--solo">
          <span class="pz-price__v">{{ paidRequestPrice(m, m.pricing.per_request_price) }}</span>
          <span class="pz-price__k">{{ perUnitSuffix(m) }}</span>
        </p>
        <span v-else class="pz-faint">-</span>
      </div>

      <div v-if="billingMode(m) === BILLING_MODE_TOKEN && timePeriods(m).length" class="pz-model__time">
        <p v-if="m.time_pricing?.weekdays_only" class="pz-model__time-title">
          <Icon name="clock" size="xs" aria-hidden="true" />
          <span>{{ t('modelPlaza.table.timePricingWeekdays') }}</span>
        </p>
        <div
          v-for="(p, idx) in timePeriods(m)"
          :key="idx"
          class="pz-time"
          :title="timePricingRowHint(m)"
        >
          <span class="pz-time__win">{{ formatTimeWindow(p) }}</span>
          <span class="pz-time__prices">
            <span v-for="(line, lineIdx) in timePricingLines(m, p)" :key="lineIdx" class="pz-time__line">{{ line }}</span>
          </span>
          <span class="pz-time__rate">{{ periodRate(m, p) }}x</span>
        </div>
      </div>

      <footer class="pz-model__foot">
        <div v-if="hasOfficialPricing(m)" class="min-w-0 flex flex-col gap-0.5">
          <span class="pz-official__label">{{ t('modelPlaza.table.officialPrice') }}</span>
          <span class="pz-official__val">
            <template v-if="activeOfficialIntervals(m).length">
              <span v-for="iv in activeOfficialIntervals(m)" :key="tierLabel(iv)" class="pz-official__tier" :title="t('modelPlaza.table.tierHint')">
                <span class="pz-faint">{{ tierLabel(iv) }}</span>{{ ' ' }}<template v-if="intervalHasToken(iv)">
                  <template v-if="iv.input_price != null">{{ t('modelPlaza.table.input') }} {{ official(iv.input_price) }}</template>
                  <template v-if="iv.input_price != null && iv.output_price != null"> / </template>
                  <template v-if="iv.output_price != null">{{ t('modelPlaza.table.output') }} {{ official(iv.output_price) }}</template>
                </template>
                <template v-if="intervalHasCache(iv)">
                  <span v-if="intervalHasToken(iv)" class="pz-faint"> · </span>
                  <template v-if="intervalHasCacheWrite(iv)">
                    <span class="pz-faint">{{ c('plaza.price.cacheWrite') }}</span>{{ ' ' }}<template v-if="iv.cache_write_price != null">{{ official(iv.cache_write_price) }}</template>
                    <template v-if="iv.cache_write_1h_price != null"><span class="pz-faint"> (1h </span>{{ official(iv.cache_write_1h_price) }}<span class="pz-faint">)</span></template>
                    <template v-if="iv.cache_write_12h_price != null"><span class="pz-faint"> (12h </span>{{ official(iv.cache_write_12h_price) }}<span class="pz-faint">)</span></template>
                  </template>
                  <template v-if="iv.cache_read_price != null">
                    <span v-if="intervalHasCacheWrite(iv)" class="pz-faint"> · </span>
                    <span class="pz-faint">{{ c('plaza.price.cacheRead') }}</span>{{ ' ' }}{{ official(iv.cache_read_price) }}
                  </template>
                </template>
              </span>
            </template>
            <template v-else-if="m.official_pricing?.input_price != null || m.official_pricing?.output_price != null">
              <template v-if="m.official_pricing?.input_price != null">{{ t('modelPlaza.table.input') }} {{ official(m.official_pricing.input_price) }}</template>
              <template v-if="m.official_pricing?.input_price != null && m.official_pricing?.output_price != null"> / </template>
              <template v-if="m.official_pricing?.output_price != null">{{ t('modelPlaza.table.output') }} {{ official(m.official_pricing.output_price) }}</template>
            </template>
            <template v-if="officialHasCache(m) && !officialIntervalsHaveCache(m)">
              <span v-if="officialHasToken(m)" class="pz-faint"> · </span>
              <template v-if="officialHasCacheWrite(m)">
                <span class="pz-faint">{{ c('plaza.price.cacheWrite') }}</span>{{ ' ' }}<template v-if="m.official_pricing?.cache_write_price != null">{{ official(m.official_pricing.cache_write_price) }}</template>
                <template v-if="m.official_pricing?.cache_write_1h_price != null">
                  <span class="pz-faint"> (1h </span>{{ official(m.official_pricing.cache_write_1h_price) }}<span class="pz-faint">)</span>
                </template>
                <template v-if="m.official_pricing?.cache_write_12h_price != null">
                  <span class="pz-faint"> (12h </span>{{ official(m.official_pricing.cache_write_12h_price) }}<span class="pz-faint">)</span>
                </template>
              </template>
              <template v-if="m.official_pricing?.cache_read_price != null">
                <span v-if="officialHasCacheWrite(m)" class="pz-faint"> · </span>
                <span class="pz-faint">{{ c('plaza.price.cacheRead') }}</span>{{ ' ' }}{{ official(m.official_pricing.cache_read_price) }}
              </template>
            </template>
            <span class="pz-official__unit">{{ c('plaza.unit') }}</span>
          </span>
        </div>

        <span class="pz-model__ratebox" :title="t('modelPlaza.table.rate')">
          <span class="pz-model__rate-k">{{ c('plaza.price.rate') }}</span>
          <span
            v-if="isReferenceOnly(m)"
            class="pz-model__rate pz-model__rate--muted"
            :title="referenceTitle(m)"
          >—</span>
          <span v-else-if="usesIndependentMediaRate(m)" class="pz-model__rate" data-rate>{{ formatDisplayRate(requestRate(m)) }}x</span>
          <template v-else-if="hasCustomRate">
            <span class="pz-model__rate-old">{{ rateMultiplier }}x</span>
            <span class="pz-model__rate" data-rate>{{ formatDisplayRate(effectiveDisplayRate(m)) }}x</span>
          </template>
          <span v-else class="pz-model__rate" data-rate>{{ formatDisplayRate(effectiveDisplayRate(m)) }}x</span>
        </span>
      </footer>
    </article>
  </div>
</template>

<script setup lang="ts">
import { computed, reactive } from 'vue'
import { useI18n } from 'vue-i18n'
import Icon from '@/theme/components/icons/Icon.vue'
import ModelIcon from '@/theme/components/common/ModelIcon.vue'
import PricingTierSwitch from '@/theme/components/common/PricingTierSwitch.vue'
import { useClipboard } from '@/composables/useClipboard'
import { useMiscCopy } from '@/composables/copy/miscPlaza'
import { formatScaled } from '@/utils/pricing'
import { platformAccentColor, platformBadgeLightClass, platformLabel } from '@/utils/platformColors'
import {
  displayPeriodRate,
  effectiveRateForMode,
  isMediaPerRequestAmbiguous,
  reasoningEffortEntries,
  resolveIntervalPricing,
  toRateFields,
  type RateFields,
} from '@/theme/utils/pricingDisplay'
import {
  BILLING_MODE_TOKEN,
  BILLING_MODE_IMAGE,
  BILLING_MODE_VIDEO,
  type BillingMode,
} from '@/constants/channel'
import type { PlazaModel, PlazaTimePricingPeriod } from '@/api/modelPlaza'
import type { UserPricingInterval } from '@/api/channels'

function reasoningEffortMultipliers(model: PlazaModel): [string, number][] {
  return reasoningEffortEntries(model.pricing?.reasoning_effort_multipliers)
}

const props = defineProps<{
  models: PlazaModel[]
  platform?: string
  rateMultiplier: number
  userRateMultiplier?: number | null
  imageRateIndependent?: boolean
  imageRateMultiplier?: number | null
  videoRateIndependent?: boolean
  videoRateMultiplier?: number | null
  peakWindow?: string
  peakRateMultiplier?: number | null
}>()

const { t, locale } = useI18n()
const { c } = useMiscCopy()
const { copyToClipboard } = useClipboard()

const isZh = computed(() => locale.value.toLowerCase().startsWith('zh'))
function lc(zh: string, en: string): string {
  return isZh.value ? zh : en
}

const rateFields = computed<RateFields>(() => toRateFields({
  rate_multiplier: props.rateMultiplier,
  image_rate_independent: props.imageRateIndependent === true,
  image_rate_multiplier: props.imageRateMultiplier ?? 1,
  video_rate_independent: props.videoRateIndependent === true,
  video_rate_multiplier: props.videoRateMultiplier ?? 1,
}, props.userRateMultiplier ?? null))

const accentStyle = computed(() => ({ '--plaza-accent': platformAccentColor(props.platform ?? '') }))

const PER_MILLION = 1_000_000
const MIN_DECIMALS = 2

const sortedModels = computed(() => {
  return [...props.models].sort((a, b) => {
    const ta = billingMode(a) === BILLING_MODE_TOKEN
    const tb = billingMode(b) === BILLING_MODE_TOKEN
    if (ta !== tb) return ta ? -1 : 1
    const pa = a.official_pricing?.output_price ?? null
    const pb = b.official_pricing?.output_price ?? null
    if (pa != null && pb != null && pa !== pb) return pb - pa
    if (pa != null && pb == null) return -1
    if (pa == null && pb != null) return 1
    return b.name.localeCompare(a.name)
  })
})

const effectiveRate = computed(() => effectiveRateForMode(rateFields.value, BILLING_MODE_TOKEN))
const hasCustomRate = computed(
  () => props.userRateMultiplier != null && props.userRateMultiplier !== props.rateMultiplier
)

const cardState = reactive<Record<string, { tier?: string; effort?: string }>>({})
function cardKey(m: PlazaModel): string {
  return `${m.platform}:${m.name}`
}
function cardStateOf(m: PlazaModel): { tier?: string; effort?: string } {
  return cardState[cardKey(m)] ?? {}
}
function setCardTier(m: PlazaModel, tier: string): void {
  const key = cardKey(m)
  cardState[key] = { ...cardState[key], tier }
}
function setCardEffort(m: PlazaModel, effort: string): void {
  const key = cardKey(m)
  cardState[key] = { ...cardState[key], effort }
}
function uniqueLabels(labels: string[]): string[] {
  return labels.filter((label, index) => Boolean(label) && labels.indexOf(label) === index)
}
function cardTierLabels(m: PlazaModel): string[] {
  const paid = billingMode(m) === BILLING_MODE_TOKEN
    ? uniqueLabels(tokenIntervals(m).map(tierLabel))
    : uniqueLabels(requestIntervals(m).map(tierLabel))
  if (paid.length > 1) return paid
  const official = uniqueLabels(officialIntervals(m).map(tierLabel))
  if (official.length > 1) return official
  return paid.length ? paid : official
}
function cardTierOptions(m: PlazaModel): { value: string; label: string; hint?: string }[] {
  const hint = billingMode(m) === BILLING_MODE_TOKEN ? tierHint(m) : undefined
  return cardTierLabels(m).map(label => ({ value: label, label, hint }))
}
function showTierSwitch(m: PlazaModel): boolean {
  return cardTierLabels(m).length > 1
}
function showTierLabel(m: PlazaModel): boolean {
  return cardTierLabels(m).length <= 1
}
function selectedTierKey(m: PlazaModel): string {
  const labels = cardTierLabels(m)
  if (!labels.length) return ''
  const stored = cardStateOf(m).tier
  return stored && labels.includes(stored) ? stored : labels[0]
}
function pickCardInterval(m: PlazaModel, list: UserPricingInterval[]): UserPricingInterval[] {
  if (!list.length) return []
  const labels = cardTierLabels(m)
  const key = selectedTierKey(m)
  const index = labels.indexOf(key)
  const byLabel = list.find(iv => tierLabel(iv) === key)
  const chosen = byLabel ?? (index >= 0 ? list[index] : null) ?? list[0]
  return chosen ? [chosen] : []
}
function activeTokenIntervalItems(m: PlazaModel): UserPricingInterval[] {
  return pickCardInterval(m, tokenIntervals(m))
}
function activeRequestIntervalItems(m: PlazaModel): UserPricingInterval[] {
  return pickCardInterval(m, requestIntervals(m))
}
function activeOfficialIntervals(m: PlazaModel): UserPricingInterval[] {
  return pickCardInterval(m, officialIntervals(m))
}
function formatMultiplier(value: number): string {
  return Number.isInteger(value) ? String(value) : String(Math.round(value * 1000) / 1000)
}
function formatDisplayRate(value: number): string {
  return String(Math.round(value * 1000) / 1000)
}
function selectedReasoning(m: PlazaModel): [string, number] | null {
  const entries = reasoningEffortMultipliers(m)
  if (!entries.length) return null
  const stored = cardStateOf(m).effort
  return entries.find(([effort]) => effort === stored)
    ?? entries.find(([, multiplier]) => multiplier === 1)
    ?? entries[0]
}
function reasoningMultiplier(m: PlazaModel): number {
  return selectedReasoning(m)?.[1] ?? 1
}
function reasoningOptions(m: PlazaModel): { value: string; label: string; meta: string; hint: string }[] {
  return reasoningEffortMultipliers(m).map(([effort, multiplier]) => ({
    value: effort,
    label: effort,
    meta: '×' + formatMultiplier(multiplier),
    hint: t('modelPlaza.table.reasoningMultiplierHint', { effort, multiplier: formatMultiplier(multiplier) }),
  }))
}
function singleReasoningBadges(m: PlazaModel): [string, number][] {
  const entries = reasoningEffortMultipliers(m)
  return entries.length === 1 ? entries : []
}
function hasSwitches(m: PlazaModel): boolean {
  return showTierSwitch(m) || reasoningEffortMultipliers(m).length > 1
}
function effectiveDisplayRate(m: PlazaModel): number {
  return effectiveRate.value * reasoningMultiplier(m)
}

function isReferenceOnly(m: PlazaModel): boolean {
  const mode = billingMode(m)
  if (mode === BILLING_MODE_VIDEO) return true
  return isMediaPerRequestAmbiguous(rateFields.value, mode)
}

function referenceTitle(m: PlazaModel): string {
  return billingMode(m) === BILLING_MODE_VIDEO
    ? lc('分组视频按秒价无法确认，此处为参考价，实际以计费为准', 'Group video per-second pricing cannot be confirmed; reference price only and actual billing applies.')
    : lc('按次媒体模型可能使用独立倍率，此处为参考价，实际以计费为准', 'Per-request media may use an independent rate; reference price only and actual billing applies.')
}

function billingMode(m: PlazaModel): BillingMode {
  return (m.pricing?.billing_mode || BILLING_MODE_TOKEN) as BillingMode
}

function billingModeLabel(m: PlazaModel): string {
  if (billingMode(m) === BILLING_MODE_IMAGE) return t('modelPlaza.table.perImage')
  if (billingMode(m) === BILLING_MODE_VIDEO) return lc('按视频', 'Per video')
  return t('modelPlaza.table.perRequest')
}

function hasBadges(m: PlazaModel): boolean {
  return (
    isReferenceOnly(m) ||
    (Boolean(props.platform) && m.platform !== props.platform) ||
    billingMode(m) !== BILLING_MODE_TOKEN ||
    m.long_context_basis === 'marginal' ||
    singleReasoningBadges(m).length > 0
  )
}

function periodRate(m: PlazaModel, period: PlazaTimePricingPeriod): number {
  return displayPeriodRate(effectiveDisplayRate(m), period.multiplier)
}

function paidPerMillion(
  m: PlazaModel,
  value: number | null | undefined,
  period: PlazaTimePricingPeriod | null = null,
): string {
  if (value == null) return '-'
  const rate = effectiveDisplayRate(m) * (period ? period.multiplier : 1)
  return formatScaled(value * rate, PER_MILLION, MIN_DECIMALS)
}

function usesIndependentMediaRate(m: PlazaModel): boolean {
  return (billingMode(m) === BILLING_MODE_IMAGE && props.imageRateIndependent === true) ||
    (billingMode(m) === BILLING_MODE_VIDEO && props.videoRateIndependent === true)
}

function requestRate(m: PlazaModel): number {
  return effectiveRateForMode(rateFields.value, billingMode(m)) * reasoningMultiplier(m)
}

function paidRequestPrice(m: PlazaModel, value: number | null | undefined): string {
  if (value == null) return '-'
  const rate = isReferenceOnly(m) ? 1 : requestRate(m)
  return formatScaled(value * rate, 1, MIN_DECIMALS)
}

function official(value: number | null | undefined): string {
  if (value == null) return '-'
  return formatScaled(value, PER_MILLION, MIN_DECIMALS)
}

function perUnitSuffix(m: PlazaModel): string {
  if (billingMode(m) === BILLING_MODE_IMAGE) return t('modelPlaza.table.perUnitImage')
  if (billingMode(m) === BILLING_MODE_VIDEO) return lc('/秒', '/s')
  return t('modelPlaza.table.perUnitRequest')
}

function hasCachePricing(m: PlazaModel): boolean {
  return m.pricing?.cache_write_price != null || m.pricing?.cache_write_1h_price != null ||
    m.pricing?.cache_write_12h_price != null || m.pricing?.cache_read_price != null
}

function officialHasCache(m: PlazaModel): boolean {
  const o = m.official_pricing
  return !!o && (o.cache_write_price != null || o.cache_read_price != null ||
    o.cache_write_1h_price != null || o.cache_write_12h_price != null)
}

function officialHasToken(m: PlazaModel): boolean {
  const o = m.official_pricing
  if (!o) return false
  return o.input_price != null || o.output_price != null || officialIntervals(m).length > 0
}

function officialIntervalsHaveCache(m: PlazaModel): boolean {
  return officialIntervals(m).some(intervalHasCache)
}

function officialHasCacheWrite(m: PlazaModel): boolean {
  const o = m.official_pricing
  return !!o && (o.cache_write_price != null || o.cache_write_1h_price != null || o.cache_write_12h_price != null)
}

function hasOfficialPricing(m: PlazaModel): boolean {
  return billingMode(m) === BILLING_MODE_TOKEN && (officialHasToken(m) || officialHasCache(m))
}

function intervalHasToken(iv: UserPricingInterval): boolean {
  return iv.input_price != null || iv.output_price != null
}

function intervalHasCacheWrite(iv: UserPricingInterval): boolean {
  return iv.cache_write_price != null || iv.cache_write_1h_price != null ||
    iv.cache_write_12h_price != null
}

function intervalHasCache(iv: UserPricingInterval): boolean {
  return intervalHasCacheWrite(iv) || iv.cache_read_price != null
}

function timePeriods(m: PlazaModel): PlazaTimePricingPeriod[] {
  return m.time_pricing?.periods ?? []
}

function timePricingRowHint(m: PlazaModel): string {
  const key = m.time_pricing?.weekdays_only
    ? 'modelPlaza.table.timePricingRowHintWeekdays'
    : 'modelPlaza.table.timePricingRowHint'
  let hint = t(key, { timezone: m.time_pricing?.timezone })
  if (props.peakWindow) {
    hint += t('modelPlaza.table.timePricingRowHintPeak', {
      window: props.peakWindow,
      multiplier: props.peakRateMultiplier ?? 1,
    })
  }
  return hint
}

function formatTimeWindow(p: PlazaTimePricingPeriod): string {
  const clock = (v: string) => v.replace(/^(\d{2}:\d{2}):00$/, '$1')
  return `${clock(p.start_time)}–${clock(p.end_time)}`
}

function sortByContext(intervals: UserPricingInterval[]): UserPricingInterval[] {
  return [...intervals].sort((a, b) => a.min_tokens - b.min_tokens)
}

function tokenIntervals(m: PlazaModel): UserPricingInterval[] {
  return sortByContext(m.pricing?.intervals ?? []).map((iv) => resolveIntervalPricing(iv, m.pricing!))
}

function timePricingLines(m: PlazaModel, period: PlazaTimePricingPeriod): string[] {
  const tiers = activeTokenIntervalItems(m)
  const cacheText = (iv: {
    cache_write_price?: number | null
    cache_write_1h_price?: number | null
    cache_write_12h_price?: number | null
    cache_read_price?: number | null
  }): string => {
    const parts: string[] = []
    if (iv.cache_write_price != null) {
      parts.push(`${c('plaza.price.cacheWrite')} ${paidPerMillion(m, iv.cache_write_price, period)}`)
    }
    if (iv.cache_write_1h_price != null) parts.push(`(1h ${paidPerMillion(m, iv.cache_write_1h_price, period)})`)
    if (iv.cache_write_12h_price != null) parts.push(`(12h ${paidPerMillion(m, iv.cache_write_12h_price, period)})`)
    if (iv.cache_read_price != null) {
      parts.push(`${c('plaza.price.cacheRead')} ${paidPerMillion(m, iv.cache_read_price, period)}`)
    }
    return parts.length ? ` · ${parts.join(' ')}` : ''
  }
  if (tiers.length) {
    return tiers.map(iv => {
      const tier = tierLabel(iv)
      const prefix = tier && showTierLabel(m) ? `${tier}: ` : ''
      return `${prefix}${paidPerMillion(m, iv.input_price, period)} / ${paidPerMillion(m, iv.output_price, period)}${cacheText(iv)}`
    })
  }
  const flat = `${paidPerMillion(m, m.pricing?.input_price, period)} / ${paidPerMillion(m, m.pricing?.output_price, period)}`
  return [flat + cacheText({
    cache_write_price: m.pricing?.cache_write_price,
    cache_write_1h_price: m.pricing?.cache_write_1h_price,
    cache_write_12h_price: m.pricing?.cache_write_12h_price,
    cache_read_price: m.pricing?.cache_read_price,
  })]
}

function officialIntervals(m: PlazaModel): UserPricingInterval[] {
  return sortByContext(m.official_pricing?.intervals ?? [])
    .filter((iv) => iv.input_price != null || iv.output_price != null || intervalHasCache(iv))
}

function tierHint(m: PlazaModel): string {
  return m.long_context_basis === 'marginal'
    ? t('modelPlaza.table.tierHintMarginal')
    : t('modelPlaza.table.tierHint')
}

function requestIntervals(m: PlazaModel): UserPricingInterval[] {
  return sortByContext(m.pricing?.intervals ?? []).filter((iv) => iv.per_request_price != null)
}

function tierLabel(iv: UserPricingInterval): string {
  if (iv.tier_label) return iv.tier_label
  const { min_tokens: min, max_tokens: max } = iv
  return max == null ? `>${formatTokenCount(min)}` : `≤${formatTokenCount(max)}`
}

function formatTokenCount(n: number): string {
  if (n >= 1_000_000) return `${trimZero(n / 1_000_000)}M`
  if (n >= 1_000) return `${trimZero(n / 1_000)}K`
  return String(n)
}

function trimZero(n: number): string {
  return String(Math.round(n * 100) / 100)
}
</script>

<style scoped>
.pz-store {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(100%, 268px), 1fr));
  gap: 16px;
  padding: clamp(14px, 1.8vw, 22px) 0 0;
  --pz-accent-soft: color-mix(in srgb, var(--plaza-accent) 10%, transparent);
  --pz-accent-line: color-mix(in srgb, var(--plaza-accent) 30%, transparent);
}

.pz-model {
  display: flex;
  flex-direction: column;
  gap: 14px;
  padding: clamp(16px, 1.8vw, 20px);
  border-radius: var(--st-r-lg);
  background: var(--st-bg);
  overflow: hidden;
  box-shadow: var(--st-shadow-2);
  transition: border-color var(--st-t) var(--st-ease), box-shadow var(--st-t) var(--st-ease),
    transform var(--st-t) var(--st-ease);
}
.pz-model:hover {
  border-color: var(--st-brand-line);
  box-shadow: var(--st-shadow-3);
  transform: translateY(-2px);
}


.pz-model__glyph {
  display: grid;
  place-items: center;
  width: 36px;
  height: 36px;
  flex-shrink: 0;
  border-radius: 10px;
  border: 1px solid var(--pz-accent-line);
  background: var(--pz-accent-soft);
  color: var(--plaza-accent);
}

.pz-model__name {
  margin: 0;
  font-family: var(--st-font-display);
  font-size: 0.96rem;
  font-weight: 600;
  letter-spacing: -0.02em;
  line-height: 1.3;
  color: var(--st-ink);
  overflow-wrap: anywhere;
}
.pz-model__vendor {
  margin: 3px 0 0;
  font-size: 0.68rem;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--st-ink-3);
}
.pz-model__copy { width: 34px; height: 34px; flex-shrink: 0; }

.pz-model__badges { display: flex; flex-wrap: wrap; gap: 5px; }
.pz-model__switches { display: flex; flex-direction: column; gap: 6px; min-width: 0; }
.pz-badge {
  display: inline-flex;
  align-items: center;
  height: 20px;
  padding-inline: 7px;
  border-radius: 6px;
  border: 1px solid var(--st-line);
  font-size: 10.5px;
  font-weight: 550;
  letter-spacing: 0.02em;
  color: var(--st-ink-2);
  white-space: nowrap;
}
.pz-badge--effort {
  border-color: var(--st-brand-line);
  background: var(--st-brand-soft);
  color: var(--st-brand-text);
}

.pz-model__prices { display: flex; flex-direction: column; gap: 6px; }
.pz-pair { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
.pz-price { display: flex; flex-direction: column; gap: 1px; }
.pz-price--solo { flex-direction: row; align-items: baseline; gap: 5px; }
.pz-price__k { font-size: 0.68rem; letter-spacing: 0.04em; color: var(--st-ink-3); }
.pz-price__v {
  font-family: var(--st-font-display);
  font-size: clamp(1.3rem, 2vw, 1.5rem);
  font-weight: 600;
  letter-spacing: -0.03em;
  color: var(--st-ink);
  font-variant-numeric: tabular-nums;
  overflow-wrap: anywhere;
}
.pz-model__unit { margin: 0; font-size: 0.68rem; color: var(--st-ink-3); }
.pz-model__cache {
  margin: 0;
  font-size: 0.72rem;
  line-height: 1.65;
  color: var(--st-ink-2);
  font-variant-numeric: tabular-nums;
  overflow-wrap: anywhere;
}
.pz-model__cache-sep { margin-inline: 5px; color: var(--st-line-2); }
.pz-faint { color: var(--st-ink-3); }

.pz-tier {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) auto;
  grid-template-areas: 'label pairs cache';
  align-items: baseline;
  gap: 8px;
  padding: 6px 0;
  border-top: 1px dashed var(--st-line);
  font-variant-numeric: tabular-nums;
}
.pz-tier.pz-tier--no-label {
  grid-template-columns: minmax(0, 1fr) auto;
  grid-template-areas: 'pairs cache';
}
.pz-tier:first-child { border-top: 0; }
.pz-tier__label {
  grid-area: label;
  font-size: 0.68rem;
  color: var(--st-ink-3);
  letter-spacing: 0.02em;
  white-space: nowrap;
}
.pz-tier__pairs {
  grid-area: pairs;
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 4px 10px;
  min-width: 0;
}
.pz-tier__pair { display: inline-flex; align-items: baseline; gap: 4px; }
.pz-tier__k { font-size: 0.68rem; color: var(--st-ink-3); }
.pz-tier__v { font-size: 0.9rem; font-weight: 600; color: var(--st-ink); }
.pz-tier__cache {
  grid-area: cache;
  font-size: 0.68rem;
  color: var(--st-ink-2);
  text-align: right;
  max-width: 14ch;
}


.pz-unit {
  display: inline-flex;
  align-items: baseline;
  gap: 4px;
  padding: 4px 8px;
  border-radius: 8px;
  border: 1px solid var(--st-line);
  background: var(--st-bg-soft);
  font-size: 0.72rem;
  font-variant-numeric: tabular-nums;
}
.pz-unit b { color: var(--st-ink); font-weight: 600; }

.pz-model__time {
  padding: 8px 10px;
  border-radius: 10px;
  background: var(--st-brand-soft);
  border: 1px solid var(--st-brand-line);
}
.pz-model__time-title {
  display: flex;
  align-items: center;
  gap: 5px;
  margin: 0 0 4px;
  font-size: 0.66rem;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--st-brand-text);
}
.pz-time {
  display: flex;
  align-items: baseline;
  gap: 8px;
  font-size: 0.72rem;
  font-variant-numeric: tabular-nums;
  color: var(--st-ink-2);
}
.pz-time + .pz-time { margin-top: 6px; padding-top: 6px; border-top: 1px dashed var(--st-brand-line); }
.pz-time__win { color: var(--st-ink); font-weight: 550; white-space: nowrap; }
.pz-time__prices { flex: 1; display: flex; flex-direction: column; gap: 2px; min-width: 0; }
.pz-time__line { line-height: 1.45; overflow-wrap: anywhere; }
.pz-time__rate { color: var(--st-brand-text); font-weight: 600; flex: none; white-space: nowrap; }
.pz-model__rate--muted { color: var(--st-ink-3); }

.pz-model__foot {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 10px;
  margin-top: auto;
  padding-top: 12px;
  border-top: 1px solid var(--st-line);
}

.pz-official__label {
  font-size: 0.62rem;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  color: var(--st-ink-3);
}
.pz-official__val {
  font-size: 0.72rem;
  color: var(--st-ink-2);
  font-variant-numeric: tabular-nums;
  overflow-wrap: anywhere;
}
.pz-official__tier { display: block; }
.pz-official__unit { display: block; font-size: 0.62rem; color: var(--st-ink-3); }
.pz-model__ratebox {
  flex-shrink: 0;
  margin-left: auto;
  display: inline-flex;
  align-items: baseline;
  gap: 6px;
  padding: 5px 9px;
  border-radius: 10px;
  border: 1px solid var(--st-brand-line);
  background: var(--st-brand-soft);
}
.pz-model__rate-k {
  font-size: 0.62rem;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--st-brand-text);
  opacity: 0.8;
}
.pz-model__rate {
  font-family: var(--st-font-display);
  font-size: 1.12rem;
  font-weight: 600;
  letter-spacing: -0.02em;
  color: var(--st-brand-text);
  font-variant-numeric: tabular-nums;
}
.pz-model__rate-old {
  font-size: 0.72rem;
  color: var(--st-ink-3);
  text-decoration: line-through;
}

@media (max-width: 480px) {
  .pz-store { padding-top: 10px; gap: 12px; }
  .pz-tier { grid-template-columns: auto minmax(0, 1fr); grid-template-areas: 'label pairs' 'cache cache'; }
  .pz-tier.pz-tier--no-label { grid-template-columns: minmax(0, 1fr); grid-template-areas: 'pairs' 'cache'; }
  .pz-tier__cache { text-align: left; max-width: none; }
  .pz-model__foot { flex-direction: column; align-items: flex-start; }
  .pz-model__ratebox { align-self: flex-end; }
}

@media (max-width: 560px) {
  .pz-badge,
  .pz-price__k,
  .pz-tier__label,
  .pz-tier__k,
  .pz-tier__cache,
  .pz-model__unit,
  .pz-model__vendor,
  .pz-official__label { font-size: 12px; }
  .pz-model__cache,
  .pz-official__val,
  .pz-time,
  .pz-model__rate-old { font-size: 0.78rem; }
  .pz-model__time-title { font-size: 0.72rem; }
  .pz-model__copy { width: 44px; height: 44px; }
}
</style>
