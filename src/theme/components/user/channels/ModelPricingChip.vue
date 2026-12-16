<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import ModelIcon from '@/theme/components/common/ModelIcon.vue'
import PricingTierSwitch from '@/theme/components/common/PricingTierSwitch.vue'
import Icon from '@/theme/components/icons/Icon.vue'
import ProviderIcon from '@/theme/components/icons/ProviderIcon.vue'
import type {
  UserAvailableGroup,
  UserChannelPlatformSection,
  UserSupportedModel,
  UserSupportedModelPricing,
} from '@/api/channels'
import type { ModelPlazaGroup, PlazaModel } from '@/api/modelPlaza'
import type { Group } from '@/types'
import { useBoundaryFloating } from '@/composables/useBoundaryFloating'
import { useClipboard } from '@/composables/useClipboard'
import { useAppStore } from '@/stores/app'
import { platformAccentColor, platformLabel } from '@/utils/platformColors'
import { formatScaled } from '@/utils/pricing'
import { hasPeakRate as groupHasPeakRate, formatPeakRateWindow, serverTimezoneLabel } from '@/utils/peak-rate'
import { displayPlatform, formatRate } from '@/theme/utils/availableChannelPlatform'
import {
  buildPriceLines,
  defaultReasoningEffort,
  displayPeriodRate,
  effectiveRateForMode,
  formatTimePeriodWindow,
  hasVideoAbsolutePricing,
  isMediaPerRequestAmbiguous,
  normalizePricingMode,
  priceUnitType,
  reasoningEffortEntries,
  splitPriceLinesByTier,
  toRateFields,
  type PriceLine,
  type RateFields,
  type RateSourceLike,
} from '@/theme/utils/pricingDisplay'
import {
  closeModelPricingPreview,
  isOtherModelPricingPinned,
  openModelPricingPreview,
  pinModelPricing,
  unpinModelPricing,
  type ModelPricingHandle,
} from './modelPricingRegistry'

const props = withDefaults(defineProps<{
  model: UserSupportedModel
  section: UserChannelPlatformSection
  groupRates?: Record<number, number>
  groupsFailed?: boolean
  richGroups?: Record<number, Group>
  plazaGroups?: Record<number, ModelPlazaGroup>
}>(), {
  groupRates: () => ({}),
  groupsFailed: false,
  richGroups: () => ({}),
  plazaGroups: () => ({}),
})

const { t, locale } = useI18n()
const { copyToClipboard } = useClipboard()
const appStore = useAppStore()

const isZh = computed(() => {
  const raw = (locale as unknown as { value?: unknown })?.value ?? locale
  return String(raw ?? '').toLowerCase().startsWith('zh')
})
function lc(zh: string, en: string): string {
  return isZh.value ? zh : en
}

interface PricingGroupOption extends UserAvailableGroup {
  rate: number
}

const platform = computed(() => displayPlatform(props.section))
const platformAccent = computed(() => platformAccentColor(platform.value))
const platformLabelText = computed(() => (
  platform.value === 'domestic' ? lc('国模', 'Chinese AI') : platformLabel(props.section.platform)
))

function rateOf(group: UserAvailableGroup): number {
  const rate = props.groupRates[group.id]
  if (typeof rate === 'number') return rate
  const plazaRate = props.plazaGroups[group.id]?.user_rate_multiplier
  return typeof plazaRate === 'number' ? plazaRate : group.rate_multiplier
}

function peakRateTitle(group: UserAvailableGroup): string {
  return formatPeakRateWindow(group, serverTimezoneLabel(appStore.cachedPublicSettings?.server_utc_offset))
}

function groupOptionTitle(group: PricingGroupOption): string {
  const parts = [group.name + ' · ×' + formatRate(group.rate)]
  if (group.is_exclusive) parts.push(lc('专属分组', 'Exclusive group'))
  if (group.subscription_type === 'subscription') parts.push(lc('订阅分组', 'Subscription group'))
  if (groupHasPeakRate(group)) {
    parts.push(t('common.peakRateTooltip', { window: peakRateTitle(group) }))
  }
  return parts.join(' · ')
}

const pricingId = 'ch-model-pricing-' + Math.random().toString(36).slice(2, 9)
const pricingOpen = ref(false)
const pricingPinned = ref(false)
const modelButton = ref<HTMLElement | null>(null)
const pricingTrigger = ref<HTMLElement | null>(null)
const pricingHovered = ref(false)
const pricingCopied = ref(false)
const pricingGroupId = ref<number | null>(null)
const selectedTierKey = ref<string | null>(null)
const selectedEffortKey = ref<string | null>(null)
let pricingHideTimer: ReturnType<typeof setTimeout> | null = null
let pricingCopiedTimer: ReturnType<typeof setTimeout> | null = null

const {
  floatingRef: pricingEl,
  position: pricingPosition,
  maxHeight: pricingMaxHeight,
  update: updatePricingPosition,
} = useBoundaryFloating(pricingTrigger, {
  placement: 'bottom-start',
  offsetPx: 8,
  maxHeightRatio: 0.8,
})

const pricingStyle = computed<Record<string, string>>(() => ({
  position: 'fixed',
  top: pricingPosition.value.y + 'px',
  left: pricingPosition.value.x + 'px',
  maxHeight: pricingMaxHeight.value ? pricingMaxHeight.value + 'px' : '',
}))

const handle: ModelPricingHandle = { close: () => hidePricing() }

function cancelScheduledHide(): void {
  if (!pricingHideTimer) return
  clearTimeout(pricingHideTimer)
  pricingHideTimer = null
}

function resetTransientState(): void {
  pricingGroupId.value = null
  selectedTierKey.value = null
  selectedEffortKey.value = null
  pricingCopied.value = false
  if (pricingCopiedTimer) {
    clearTimeout(pricingCopiedTimer)
    pricingCopiedTimer = null
  }
}

function hidePricing(): void {
  cancelScheduledHide()
  pricingHovered.value = false
  pricingOpen.value = false
  pricingTrigger.value = null
  pricingPinned.value = false
  resetTransientState()
  closeModelPricingPreview(handle)
  unpinModelPricing(handle)
}

/** 等浮层从 display:none 变为可见后再挂触发器，避免 Floating UI 把浮层宽度锁成模型按钮宽度。 */
function syncFloatingPosition(): void {
  void nextTick(() => {
    if (!pricingOpen.value || !modelButton.value) return
    pricingTrigger.value = modelButton.value
    if (pricingEl.value) pricingEl.value.style.width = ''
    updatePricingPosition()
  })
}

/** 给鼠标留一点时间从标签移入浮层（两者之间有 8px 间距）。 */
function scheduleHide(): void {
  if (pricingPinned.value || pricingHovered.value) return
  cancelScheduledHide()
  pricingHideTimer = setTimeout(() => {
    pricingHideTimer = null
    if (!pricingPinned.value && !pricingHovered.value) hidePricing()
  }, 160)
}

function showPreview(): void {
  if (isOtherModelPricingPinned(handle)) return
  cancelScheduledHide()
  const wasOpen = pricingOpen.value
  if (!wasOpen) resetTransientState()
  pricingOpen.value = true
  openModelPricingPreview(handle)
  if (!wasOpen) syncFloatingPosition()
}

function onModelEnter(): void {
  if (pricingPinned.value) return
  showPreview()
}

function onModelFocus(): void {
  if (pricingPinned.value) return
  showPreview()
}

function onModelLeave(): void {
  scheduleHide()
}

function onPricingEnter(): void {
  pricingHovered.value = true
  cancelScheduledHide()
}

function onPricingLeave(): void {
  pricingHovered.value = false
  scheduleHide()
}

async function copyPricingName(): Promise<void> {
  const ok = await copyToClipboard(props.model.name, lc('已复制', 'Copied'), { silent: true })
  if (!ok) return
  pricingCopied.value = true
  if (pricingCopiedTimer) clearTimeout(pricingCopiedTimer)
  pricingCopiedTimer = setTimeout(() => {
    pricingCopied.value = false
    pricingCopiedTimer = null
  }, 1800)
}

function onModelClick(): void {
  if (pricingPinned.value && pricingOpen.value) {
    hidePricing()
    return
  }
  cancelScheduledHide()
  const wasOpen = pricingOpen.value
  if (!wasOpen) resetTransientState()
  pricingOpen.value = true
  pricingPinned.value = true
  pinModelPricing(handle)
  if (!wasOpen) syncFloatingPosition()
}

function onDocumentPointerDown(event: PointerEvent): void {
  if (!pricingPinned.value) return
  const target = event.target as Node | null
  if (!target) return
  if (pricingEl.value?.contains(target) || pricingTrigger.value?.contains(target)) return
  hidePricing()
}

function onDocumentKeydown(event: KeyboardEvent): void {
  if (event.key !== 'Escape' || !pricingOpen.value) return
  const trigger = pricingTrigger.value
  hidePricing()
  // 关闭后把焦点还给页面，避免标签保留 :focus-visible 的强调描边。
  if (trigger && document.activeElement === trigger) trigger.blur()
}

function rateTone(rate: number): string {
  if (rate > 1) return 'is-up'
  if (rate < 1) return 'is-down'
  return ''
}

const pricingGroups = computed<PricingGroupOption[]>(() => (
  [...props.section.groups]
    .map(group => ({ ...group, rate: rateOf(group) }))
    .sort((a, b) => a.rate - b.rate || a.name.localeCompare(b.name, isZh.value ? 'zh-CN' : 'en'))
))

const activeGroup = computed<PricingGroupOption | null>(() => (
  pricingGroups.value.find(group => group.id === pricingGroupId.value) ?? pricingGroups.value[0] ?? null
))

const activeRichGroup = computed<Group | null>(() => {
  const id = activeGroup.value?.id
  return id != null ? props.richGroups[id] ?? null : null
})

const activePlazaGroup = computed<ModelPlazaGroup | null>(() => {
  const id = activeGroup.value?.id
  return id != null ? props.plazaGroups[id] ?? null : null
})

const modelPlatformKey = computed(() => (props.model.platform || props.section.platform || '').trim().toLowerCase())

function findPlazaModel(group: ModelPlazaGroup | null): PlazaModel | null {
  if (!group) return null
  const name = props.model.name.trim().toLowerCase()
  const named = (group.models ?? []).filter(model => model.name.trim().toLowerCase() === name)
  if (!named.length) return null
  const platform = modelPlatformKey.value
  const exact = named.find(model => (model.platform || group.platform || '').trim().toLowerCase() === platform)
  if (exact) return exact
  if (named.length === 1 && (!named[0].platform || !platform)) return named[0]
  return null
}

const activePlazaModel = computed<PlazaModel | null>(() => findPlazaModel(activePlazaGroup.value))

/** 优先使用模型广场按分组探针得到的计费同源定价；拿不到时退回渠道参考价（只展示参考价，不算当前价）。 */
const pricingSource = computed<UserSupportedModelPricing | null>(() => (
  activePlazaModel.value?.pricing ?? props.model.pricing
))

const authoritative = computed(() => Boolean(activePlazaModel.value?.pricing))

const displayMode = computed(() => normalizePricingMode(
  activePlazaModel.value?.pricing?.billing_mode ?? props.model.pricing?.billing_mode,
))

function rateSourceValue<K extends keyof RateSourceLike>(
  source: Group | ModelPlazaGroup | UserAvailableGroup | null,
  key: K,
): RateSourceLike[K] | undefined {
  if (!source || !(key in source)) return undefined
  return (source as unknown as RateSourceLike)[key]
}

const rateFields = computed<RateFields>(() => {
  const group = activeGroup.value
  const source = activeRichGroup.value ?? activePlazaGroup.value ?? group
  const userRate = group && typeof props.groupRates[group.id] === 'number'
    ? props.groupRates[group.id]
    : (activePlazaGroup.value?.user_rate_multiplier ?? null)
  return toRateFields({
    rate_multiplier: group?.rate_multiplier ?? rateSourceValue(source, 'rate_multiplier'),
    image_rate_independent: rateSourceValue(source, 'image_rate_independent'),
    image_rate_multiplier: rateSourceValue(source, 'image_rate_multiplier'),
    video_rate_independent: rateSourceValue(source, 'video_rate_independent'),
    video_rate_multiplier: rateSourceValue(source, 'video_rate_multiplier'),
  }, userRate)
})

const pricingLines = computed<PriceLine[]>(() => {
  const pricing = pricingSource.value
  return pricing ? buildPriceLines(pricing, displayMode.value) : []
})

const priceLineSplit = computed(() => splitPriceLinesByTier(pricingLines.value))
const tierOptions = computed(() => priceLineSplit.value.tiers.map(tier => ({ value: tier.key, label: tier.label })))
const selectedTier = computed(() => {
  const options = tierOptions.value
  if (!options.length) return null
  return options.find(option => option.value === selectedTierKey.value)?.value ?? options[0].value
})
const showTierSwitch = computed(() => tierOptions.value.length > 1)
const activePricingLines = computed<PriceLine[]>(() => {
  const split = priceLineSplit.value
  if (split.tiers.length <= 1) return pricingLines.value
  const active = split.tiers.find(tier => tier.key === selectedTier.value) ?? split.tiers[0]
  return [
    ...active.lines.map(line => ({ ...line, tierLabel: undefined })),
    ...split.base,
  ]
})

const activeRate = computed(() => effectiveRateForMode(rateFields.value, displayMode.value))
const effortEntries = computed(() => (
  displayMode.value === 'token'
    ? reasoningEffortEntries(pricingSource.value?.reasoning_effort_multipliers)
    : []
))
const effortOptions = computed(() => effortEntries.value.map(([effort, multiplier]) => {
  const meta = '×' + formatRate(multiplier)
  return {
    value: effort,
    label: effort,
    meta,
    hint: t('modelPlaza.table.reasoningMultiplierHint', { effort, multiplier: formatRate(multiplier) }),
  }
}))
const selectedEffort = computed(() => {
  const entries = effortEntries.value
  if (!entries.length) return null
  return entries.some(([effort]) => effort === selectedEffortKey.value)
    ? selectedEffortKey.value
    : defaultReasoningEffort(entries)
})
const activeEffort = computed(() => effortEntries.value.find(([effort]) => effort === selectedEffort.value) ?? null)
const effortMultiplier = computed(() => activeEffort.value?.[1] ?? 1)
const displayRate = computed(() => activeRate.value * effortMultiplier.value)
const rateToneClass = computed(() => rateTone(displayRate.value))

type ReferenceReason = 'plaza-unavailable' | 'video-unverified' | 'media-rate-ambiguous' | null

const referenceReason = computed<ReferenceReason>(() => {
  if (!authoritative.value) return 'plaza-unavailable'
  if (displayMode.value === 'video') {
    const rich = activeRichGroup.value
    if (!rich || hasVideoAbsolutePricing(rich)) return 'video-unverified'
  }
  if (isMediaPerRequestAmbiguous(rateFields.value, displayMode.value)) return 'media-rate-ambiguous'
  return null
})

const canComputeCurrent = computed(() => (
  authoritative.value && referenceReason.value === null && pricingLines.value.length > 0
))
const showEffortSwitch = computed(() => canComputeCurrent.value && effortEntries.value.length > 1)

const referenceWarning = computed(() => {
  switch (referenceReason.value) {
    case 'plaza-unavailable':
      return lc(
        '缺少计费同源分组价，以下为参考价，实际以计费为准。',
        'Billing-source group pricing is unavailable. Showing reference prices; actual billing applies.',
      )
    case 'video-unverified':
      return lc(
        '无法确认视频分组按秒价，以下为参考价，实际以计费为准。',
        'Group video per-second pricing cannot be confirmed. Showing reference prices; actual billing applies.',
      )
    case 'media-rate-ambiguous':
      return lc(
        '按次媒体模型可能使用独立倍率，以下为参考价，实际以计费为准。',
        'Per-request media may use an independent rate. Showing reference prices; actual billing applies.',
      )
    default:
      return ''
  }
})

const showRatesFailed = computed(() => (
  canComputeCurrent.value &&
  props.groupsFailed &&
  activePlazaGroup.value?.user_rate_multiplier == null
))

const pricingModeLabel = computed(() => (
  pricingSource.value ? billingModeText(displayMode.value) : ''
))

const billingModeIcon = computed(() => {
  switch (displayMode.value) {
    case 'image': return 'sparkles'
    case 'video': return 'play'
    case 'per_request': return 'calculator'
    default: return 'cpu'
  }
})

function selectPricingGroup(id: number): void {
  pricingGroupId.value = id
}

function fieldLabel(field: PriceLine['field']): string {
  switch (field) {
    case 'input': return t('availableChannels.pricing.inputPrice')
    case 'output': return t('availableChannels.pricing.outputPrice')
    case 'cacheWrite5m': return t('availableChannels.pricing.cacheWrite5mPrice')
    case 'cacheWrite1h': return t('availableChannels.pricing.cacheWrite1hPrice')
    case 'cacheWrite12h': return t('availableChannels.pricing.cacheWrite12hPrice')
    case 'cacheRead': return t('availableChannels.pricing.cacheReadPrice')
    case 'imageInput': return t('availableChannels.pricing.imageInputPrice')
    case 'imageOutput': return t('availableChannels.pricing.imageOutputPrice')
    case 'request': return t('availableChannels.pricing.perRequestPrice')
    case 'image': return lc('按张价格', 'Per image')
    case 'video': return lc('按秒价格', 'Per second')
    default: return ''
  }
}

function lineLabel(line: PriceLine): string {
  const label = fieldLabel(line.field)
  return line.tierLabel ? `${line.tierLabel} · ${label}` : label
}

function lineUnit(line: Pick<PriceLine, 'kind' | 'field'>): string {
  switch (priceUnitType(line)) {
    case 'perMillion': return '/1M'
    case 'perImage': return lc('/张', '/image')
    case 'perSecond': return lc('/秒', '/s')
    default: return lc('/次', '/request')
  }
}

function formatPricingLine(line: Pick<PriceLine, 'base' | 'kind'>, rate: number): string {
  return line.kind === 'token'
    ? formatScaled(line.base * rate, 1_000_000, 2)
    : formatScaled(line.base * rate, 1, 2)
}

const timePricing = computed(() => {
  if (!canComputeCurrent.value || displayMode.value !== 'token') return null
  const time = activePlazaModel.value?.time_pricing
  return time && time.periods?.length ? time : null
})

const timePriceGroups = computed(() => {
  const time = timePricing.value
  if (!time) return []
  const tokenLines = activePricingLines.value.filter(line => line.kind === 'token')
  if (!tokenLines.length) return []
  return time.periods.map((period, index) => {
    const rate = displayRate.value * period.multiplier
    return {
      key: `${index}-${period.start_time}-${period.end_time}`,
      window: formatTimePeriodWindow(period.start_time, period.end_time),
      rateText: formatRate(displayPeriodRate(displayRate.value, period.multiplier)),
      lines: tokenLines.map(line => ({
        key: `${index}-${line.key}`,
        label: lineLabel(line),
        value: formatPricingLine(line, rate),
        unit: lineUnit(line),
      })),
    }
  })
})

const peakNote = computed(() => {
  const group = activeGroup.value
  if (!group || !groupHasPeakRate(group) || displayMode.value !== 'token') return ''
  return lc(
    `高峰时段 ${peakRateTitle(group)}：Token 计费按高峰倍率计算；此处按标准时段展示。`,
    `Peak window ${peakRateTitle(group)}: token billing uses the peak rate. Prices shown are standard-hour.`,
  )
})

const reasoningNote = computed(() => {
  const active = activeEffort.value
  if (!active) return ''
  const [effort, multiplier] = active
  return t('modelPlaza.table.reasoningMultiplierHint', {
    effort,
    multiplier: formatRate(multiplier),
  })
})

const scopeNote = computed(() => {
  if (!canComputeCurrent.value) return ''
  if (displayMode.value === 'token') {
    return lc(
      '当前价按所选档位与推理强度计算（标准时段）；分时、高峰及附加倍率按实际请求计费。',
      'Shown for the selected tier and reasoning effort at standard hours; time-based, peak and extra rates follow the actual request.',
    )
  }
  if (displayMode.value === 'image') {
    return lc('图片按生效倍率计算；附加倍率按实际请求计费。', 'Image prices use the applied rate; extra rates follow the actual request.')
  }
  if (displayMode.value === 'video') {
    return lc('视频按生效倍率计算；附加倍率按实际请求计费。', 'Video prices use the applied rate; extra rates follow the actual request.')
  }
  return lc('按次价格按生效倍率计算；附加倍率按实际请求计费。', 'Per-request prices use the applied rate; extra rates follow the actual request.')
})

function billingModeText(mode: string | null | undefined): string {
  switch (mode) {
    case 'per_request':
      return t('availableChannels.pricing.billingModePerRequest')
    case 'image':
      return t('availableChannels.pricing.billingModeImage')
    case 'video':
      return t('availableChannels.pricing.billingModeVideo')
    case 'token':
    default:
      return t('availableChannels.pricing.billingModeToken')
  }
}

watch(() => props.model.name, () => {
  if (pricingOpen.value) hidePricing()
})

onMounted(() => {
  document.addEventListener('pointerdown', onDocumentPointerDown, true)
  document.addEventListener('keydown', onDocumentKeydown)
})

onBeforeUnmount(() => {
  cancelScheduledHide()
  if (pricingCopiedTimer) clearTimeout(pricingCopiedTimer)
  closeModelPricingPreview(handle)
  unpinModelPricing(handle)
  document.removeEventListener('pointerdown', onDocumentPointerDown, true)
  document.removeEventListener('keydown', onDocumentKeydown)
})
</script>

<template>
  <button
    ref="modelButton"
    type="button"
    class="ch-model"
    :class="{
      'ch-model--active': pricingOpen,
      'ch-model--pinned': pricingPinned && pricingOpen,
    }"
    :style="{ '--accent': platformAccent }"
    :title="pricingPinned && pricingOpen ? lc('已固定，点击取消固定', 'Pinned, click to unpin') : undefined"
    :aria-expanded="pricingOpen"
    :aria-controls="pricingId"
    :aria-describedby="pricingOpen ? pricingId : undefined"
    @click="onModelClick"
    @mouseenter="onModelEnter"
    @mouseleave="onModelLeave"
    @focus="onModelFocus"
    @blur="onModelLeave"
  >
    <ModelIcon :model="model.name" size="14px" />
    <span class="ch-model__name">{{ model.name }}</span>
    <span v-if="pricingPinned && pricingOpen" class="ch-model__pinbadge" aria-hidden="true">
      <svg
        viewBox="0 0 24 24"
        width="10"
        height="10"
        fill="none"
        stroke="currentColor"
        stroke-width="2.4"
        stroke-linecap="round"
        stroke-linejoin="round"
        aria-hidden="true"
      >
        <path d="M15 4.5l-4 4l-4 1.5l-1.5 1.5l7 7l1.5 -1.5l1.5 -4l4 -4" />
        <path d="M9 15l-4.5 4.5" />
        <path d="M14.5 4l5.5 5.5" />
      </svg>
    </span>
  </button>

  <!-- 模型价格：hover / focus 预览，点击固定；Teleport 避免被卡片裁切 -->
  <Teleport to="body">
    <div
      v-show="pricingOpen"
      :id="pricingId"
      ref="pricingEl"
      class="ch__pricing"
      :class="{ 'is-pinned': pricingPinned }"
      :style="pricingStyle"
      role="tooltip"
      @mouseenter="onPricingEnter"
      @mouseleave="onPricingLeave"
    >
      <template v-if="pricingOpen">
        <div class="ch__pricing-scroll">
        <div class="ch__pricing-head">
          <span class="ch__pricing-mark" :style="{ '--accent': platformAccent }" aria-hidden="true">
            <ModelIcon :model="model.name" size="22px" />
          </span>
          <div class="ch__pricing-title">
            <div class="ch__pricing-name-row">
              <h3 class="ch__pricing-name" :title="model.name">{{ model.name }}</h3>
              <button
                type="button"
                class="ch__pricing-copy-btn"
                :class="{ 'is-done': pricingCopied }"
                :title="pricingCopied ? lc('已复制', 'Copied') : lc('复制模型 ID', 'Copy model ID')"
                :aria-label="pricingCopied ? lc('已复制', 'Copied') : lc('复制模型 ID ' + model.name, 'Copy model ID ' + model.name)"
                @click.stop="copyPricingName"
              >
                <Icon :name="pricingCopied ? 'check' : 'copy'" size="xs" aria-hidden="true" />
                <span>{{ pricingCopied ? lc('已复制', 'Copied') : lc('复制 ID', 'Copy ID') }}</span>
              </button>
            </div>
            <div class="ch__pricing-tags">
              <span
                class="ch__pricing-chip ch__pricing-chip--vendor"
                :style="{ '--chip-accent': platformAccent }"
              >
                <ProviderIcon
                  v-if="platform !== 'domestic'"
                  :provider="platform"
                  :size="13"
                  aria-hidden="true"
                />
                <span v-else class="ch__pricing-chip-glyph" aria-hidden="true">国</span>
                {{ platformLabelText }}
              </span>
              <span v-if="pricingModeLabel" class="ch__pricing-chip">
                <Icon :name="billingModeIcon" size="xs" aria-hidden="true" />
                {{ pricingModeLabel }}
              </span>
            </div>
          </div>
        </div>
        <div class="ch__pricing-body">
          <section
            v-if="pricingGroups.length > 1"
            class="ch__pricing-section"
            :aria-label="lc('适用分组', 'Available groups')"
          >
            <div class="ch__pricing-section-head">
              <span class="ch__pricing-section-title">{{ lc('适用分组', 'Available groups') }}</span>
              <span class="ch__pricing-section-note">
                {{ pricingGroups.length }} {{ lc('个分组', 'groups') }}
              </span>
            </div>
            <div class="ch__pricing-groups" role="group" :aria-label="lc('选择分组', 'Choose a group')">
              <button
                v-for="group in pricingGroups"
                :key="group.id"
                type="button"
                class="ch__pricing-group"
                :class="{ 'is-active': activeGroup?.id === group.id }"
                :aria-pressed="activeGroup?.id === group.id"
                :title="groupOptionTitle(group)"
                @click="selectPricingGroup(group.id)"
              >
                <span class="ch__pricing-group-name">{{ group.name }}</span>
              </button>
            </div>
          </section>

          <template v-if="pricingSource && pricingLines.length">
            <section class="ch__pricing-panel" :aria-label="lc('价格明细', 'Price breakdown')">
              <div class="ch__pricing-panel-head">
                <span class="ch__pricing-panel-title">
                  <Icon name="grid" size="xs" class="ch__pricing-panel-icon" aria-hidden="true" />
                  {{ lc('价格明细', 'Price breakdown') }}
                  <span
                    v-if="scopeNote"
                    class="ch__pricing-help"
                    role="note"
                    tabindex="0"
                    :title="scopeNote"
                    :aria-label="scopeNote"
                  >
                    <Icon name="infoCircle" size="xs" aria-hidden="true" />
                  </span>
                </span>
                <span v-if="canComputeCurrent" class="ch__pricing-rate st-num" :class="rateToneClass">×{{ formatRate(displayRate) }}</span>
                <span v-else class="ch__pricing-rate" :title="referenceWarning" aria-label="rate not applied">—</span>
              </div>
              <div class="ch__pricing-panel-body">
                <div v-if="showTierSwitch || showEffortSwitch" class="ch__pricing-controls">
                  <PricingTierSwitch
                    v-if="showTierSwitch"
                    :model-value="selectedTier ?? ''"
                    :options="tierOptions"
                    :label="lc('选择价格档位', 'Choose pricing tier')"
                    :caption="lc('档位', 'Tier')"
                    size="sm"
                    @update:model-value="selectedTierKey = $event"
                  />
                  <PricingTierSwitch
                    v-if="showEffortSwitch"
                    :model-value="selectedEffort ?? ''"
                    :options="effortOptions"
                    :label="lc('选择推理强度', 'Choose reasoning effort')"
                    :caption="lc('推理强度', 'Effort')"
                    size="sm"
                    @update:model-value="selectedEffortKey = $event"
                  />
                </div>
                <table class="ch__pricing-prices">
                  <thead>
                    <tr>
                      <th scope="col">{{ lc('类型', 'Type') }}</th>
                      <th scope="col">{{ canComputeCurrent ? lc('基准价', 'Base price') : lc('参考价', 'Reference price') }}</th>
                      <th v-if="canComputeCurrent" scope="col">{{ lc('当前价', 'Your price') }}</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr v-for="line in activePricingLines" :key="line.key">
                      <th scope="row" class="ch__pricing-price-k">{{ lineLabel(line) }}</th>
                      <td class="ch__pricing-price-original st-num" :class="{ 'is-marked': canComputeCurrent && displayRate !== 1 }">
                        {{ formatPricingLine(line, 1) }}<span class="ch__pricing-price-unit">{{ lineUnit(line) }}</span>
                      </td>
                      <td v-if="canComputeCurrent" class="ch__pricing-price-current st-num">
                        {{ formatPricingLine(line, displayRate) }}<span class="ch__pricing-price-unit">{{ lineUnit(line) }}</span>
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </section>

            <section v-if="timePriceGroups.length" class="ch__pricing-panel ch__pricing-time">
              <div class="ch__pricing-panel-head">
                <span class="ch__pricing-panel-title">
                  <Icon name="clock" size="xs" class="ch__pricing-panel-icon" aria-hidden="true" />
                  {{ lc('分时价格', 'Time-based prices') }}
                </span>
                <span class="ch__pricing-time-meta">
                  {{ timePricing?.weekdays_only ? lc('仅工作日', 'Weekdays only') : '' }} {{ timePricing?.timezone }}
                </span>
              </div>
              <div class="ch__pricing-panel-body">
                <div v-for="group in timePriceGroups" :key="group.key" class="ch__time-group">
                  <div class="ch__time-head">
                    <span>{{ group.window }}</span>
                    <b>×{{ group.rateText }}</b>
                  </div>
                  <div v-for="line in group.lines" :key="line.key" class="ch__time-line">
                    <span>{{ line.label }}</span>
                    <span class="st-num">{{ line.value }}<span class="ch__pricing-price-unit">{{ line.unit }}</span></span>
                  </div>
                </div>
              </div>
            </section>

            <p v-if="referenceWarning" class="ch__pricing-warn">{{ referenceWarning }}</p>
            <p v-if="showRatesFailed" class="ch__pricing-warn">
              {{ lc('专属倍率加载失败，当前按分组默认倍率计算', 'Could not load your rate; using the group default') }}
            </p>
            <p v-if="peakNote" class="ch__pricing-peak">{{ peakNote }}</p>
            <p v-if="reasoningNote" class="ch__pricing-note">{{ reasoningNote }}</p>
            <p class="ch__pricing-pin" :class="{ 'is-pinned': pricingPinned }">
              {{ pricingPinned
                ? lc('已固定 · Esc 或点击空白处关闭', 'Pinned · Esc or click outside to close')
                : lc('点击模型可固定', 'Click model to pin') }}
            </p>
          </template>
          <div v-else class="ch__pricing-empty">
            <Icon name="exclamationCircle" size="sm" aria-hidden="true" />
            <span>{{ lc('该模型暂无定价信息', 'No pricing info for this model') }}</span>
          </div>
        </div>
        </div>
      </template>
    </div>
  </Teleport>
</template>

<style scoped>
.ch-model {
  position: relative;
  display: inline-flex;
  align-items: center;
  gap: 5px;
  max-width: 100%;
  padding: 3px 7px;
  border: 1px solid var(--st-line);
  border-radius: 7px;
  background: var(--st-bg);
  color: var(--st-ink-2);
  font-family: var(--st-font-mono);
  font-size: 0.75rem;
  line-height: 1.45;
  cursor: pointer;
  transition: color var(--st-t-fast) var(--st-ease), border-color var(--st-t-fast) var(--st-ease),
    background-color var(--st-t-fast) var(--st-ease), transform var(--st-t-fast) var(--st-ease);
}
.ch-model__name { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ch-model:hover,
.ch-model:focus-visible,
.ch-model--active {
  border-color: color-mix(in srgb, var(--accent) 50%, transparent);
  background: color-mix(in srgb, var(--accent) 10%, var(--st-bg));
  color: var(--accent);
}
.ch-model:focus-visible {
  outline: 2px solid color-mix(in srgb, var(--accent) 55%, transparent);
  outline-offset: 2px;
}
.ch-model--active { box-shadow: 0 0 0 2px color-mix(in srgb, var(--accent) 22%, transparent); }
.ch-model--pinned {
  border-color: color-mix(in srgb, var(--accent) 65%, transparent);
  background: color-mix(in srgb, var(--accent) 14%, var(--st-bg));
  box-shadow: 0 0 0 2px color-mix(in srgb, var(--accent) 30%, transparent);
}
.ch-model__pinbadge {
  position: absolute;
  top: -6px;
  right: -6px;
  z-index: 2;
  display: grid;
  place-items: center;
  width: 16px;
  height: 16px;
  border: 1.5px solid var(--st-bg);
  border-radius: 50%;
  background: var(--accent);
  color: #fff;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.28);
  pointer-events: none;
}
.ch-model:active { transform: scale(0.97); }

/* ---- 模型价格浮层（hover / click） ---- */
.ch__pricing {
  z-index: 100000030;
  display: flex;
  flex-direction: column;
  width: 380px;
  max-width: calc(100vw - 24px);
  border: 1px solid var(--st-line);
  border-radius: var(--st-r-md);
  background: var(--st-bg);
  box-shadow: var(--st-shadow-3);
  overflow: hidden;
  pointer-events: auto;
}
.ch__pricing-scroll {
  flex: 1 1 auto;
  min-height: 0;
  overflow-x: hidden;
  overflow-y: auto;
  overscroll-behavior: contain;
  border-radius: calc(var(--st-r-md) - 1px);
  clip-path: inset(0 round calc(var(--st-r-md) - 1px));
}
.ch__pricing-head {
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 14px 14px 12px;
  border-bottom: 1px solid var(--st-line);
  background: var(--st-bg);
}
.ch__pricing-mark {
  display: grid;
  flex: none;
  place-items: center;
  width: 42px;
  height: 42px;
  border: 1px solid color-mix(in srgb, var(--accent) 20%, var(--st-line));
  border-radius: var(--st-r-sm);
  background: color-mix(in srgb, var(--accent) 9%, var(--st-bg-soft));
}
.ch__pricing-title { display: flex; flex: 1 1 auto; flex-direction: column; gap: 8px; min-width: 0; }
.ch__pricing-tags { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 10px; min-width: 0; }
.ch__pricing-chip {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 2px 8px;
  border: 1px solid transparent;
  border-radius: 999px;
  background: var(--st-bg-soft);
  color: var(--st-ink-2);
  font-size: 0.72rem;
  font-weight: 550;
  line-height: 1.5;
  white-space: nowrap;
}
.dark .ch__pricing-chip { background: var(--st-bg-sink); }
.ch__pricing-chip--vendor {
  border-color: color-mix(in srgb, var(--chip-accent) 22%, transparent);
  background: color-mix(in srgb, var(--chip-accent) 10%, var(--st-bg-soft));
  color: var(--chip-accent);
}
.dark .ch__pricing-chip--vendor {
  background: color-mix(in srgb, var(--chip-accent) 16%, var(--st-bg-sink));
}
.ch__pricing-chip-glyph { font-size: 0.6rem; font-weight: 700; }
.ch__pricing-name-row { display: flex; align-items: center; gap: 10px; min-width: 0; }
.ch__pricing-name {
  flex: 1 1 auto;
  min-width: 0;
  margin: 0;
  overflow: hidden;
  color: var(--st-ink);
  font-family: var(--st-font-mono);
  font-size: 0.86rem;
  font-weight: 650;
  line-height: 1.35;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.ch__pricing-copy-btn {
  display: inline-flex;
  align-items: center;
  flex: none;
  gap: 4px;
  margin-inline-start: auto;
  padding: 1px 5px;
  border: 0;
  border-radius: var(--st-r-xs);
  background: none;
  color: var(--st-ink-3);
  font-family: inherit;
  font-size: 0.72rem;
  font-weight: 550;
  line-height: 1.5;
  white-space: nowrap;
  cursor: pointer;
  transition: background-color var(--st-t-fast) var(--st-ease), color var(--st-t-fast) var(--st-ease);
}
.ch__pricing-copy-btn:hover { background: var(--st-bg-soft); color: var(--st-ink); }
.ch__pricing-copy-btn:focus-visible { outline: 2px solid var(--st-brand); outline-offset: 1px; }
.ch__pricing-copy-btn.is-done { color: var(--st-brand-text); }
.ch__pricing-body { display: flex; flex-direction: column; gap: 10px; padding: 11px 14px 12px; }
.ch__pricing-section { display: flex; flex-direction: column; gap: 5px; min-width: 0; }
.ch__pricing-section-head { display: flex; align-items: baseline; justify-content: space-between; gap: 10px; }
.ch__pricing-section-title {
  color: var(--st-ink-2);
  font-size: 0.66rem;
  font-weight: 700;
  letter-spacing: 0.06em;
  text-transform: uppercase;
}
.ch__pricing-section-note { color: var(--st-ink-3); font-size: 0.64rem; font-weight: 500; white-space: nowrap; }
.ch__pricing-groups {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  max-height: 90px;
  overflow-y: auto;
  padding: 1px;
  margin: -1px;
}
.ch__pricing-group {
  display: inline-flex;
  align-items: center;
  width: auto;
  max-width: 100%;
  min-height: 26px;
  padding: 3px 10px;
  border: 1px solid var(--st-line);
  border-radius: 999px;
  background: var(--st-bg);
  color: var(--st-ink-2);
  font-family: inherit;
  font-size: 0.72rem;
  font-weight: 550;
  line-height: 1.5;
  text-align: start;
  cursor: pointer;
  transition: border-color var(--st-t-fast) var(--st-ease), background-color var(--st-t-fast) var(--st-ease),
    color var(--st-t-fast) var(--st-ease);
}
.ch__pricing-group:hover { border-color: var(--st-line-2); color: var(--st-ink); }
.ch__pricing-group:focus-visible { outline: 2px solid var(--st-brand); outline-offset: 1px; }
.ch__pricing-group.is-active {
  border-color: color-mix(in srgb, var(--st-brand) 55%, var(--st-line));
  background: var(--st-brand-soft);
  color: var(--st-brand-text);
  font-weight: 600;
}
.ch__pricing-group-name {
  max-width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
/* 价格面板：与模型详情弹窗的分组卡片一致 */
.ch__pricing-panel {
  overflow: hidden;
  border: 1px solid var(--st-line);
  border-radius: var(--st-r-md);
  background: var(--st-bg);
  box-shadow: var(--st-shadow-1);
}
.dark .ch__pricing-panel { background: var(--st-bg-soft); }
.ch__pricing-panel-head {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 12px 10px 14px;
  border-bottom: 1px solid var(--st-line);
  background: var(--st-bg-soft);
}
.dark .ch__pricing-panel-head { background: var(--st-bg-sink); }
.ch__pricing-panel-title {
  display: flex;
  flex: 1;
  align-items: center;
  gap: 6px;
  min-width: 0;
  color: var(--st-ink);
  font-size: 0.8rem;
  font-weight: 650;
}
.ch__pricing-panel-icon { flex: none; color: var(--st-brand-text); }
.ch__pricing-help {
  display: inline-flex;
  align-items: center;
  margin-inline-start: 2px;
  color: var(--st-ink-3);
  cursor: help;
}
.ch__pricing-help:hover { color: var(--st-ink-2); }
.ch__pricing-help:focus-visible { outline: 2px solid var(--st-brand); outline-offset: 2px; border-radius: 50%; }
.ch__pricing-rate {
  display: inline-flex;
  flex: none;
  align-items: center;
  padding: 1px 8px;
  border: 1px solid var(--st-line);
  border-radius: 999px;
  background: var(--st-bg);
  color: var(--st-ink-2);
  font-size: 0.72rem;
  font-weight: 700;
  line-height: 1.6;
  font-variant-numeric: tabular-nums;
}
.ch__pricing-rate.is-down {
  border-color: color-mix(in srgb, var(--st-ok) 45%, transparent);
  background: var(--st-ok-soft);
  color: var(--st-ok);
}
.ch__pricing-rate.is-up {
  border-color: color-mix(in srgb, var(--st-warn) 45%, transparent);
  background: var(--st-warn-soft);
  color: var(--st-warn);
}
.ch__pricing-panel-body { padding: 8px 14px 13px; }
.ch__pricing-controls { display: flex; flex-direction: column; gap: 6px; margin-bottom: 9px; }

/* 费用：与模型详情弹窗同一套表格（类型 / 基准价 / 当前价） */
.ch__pricing-prices { width: 100%; border-collapse: collapse; font-variant-numeric: tabular-nums; }
.ch__pricing-prices thead th {
  padding: 0 0 7px;
  border-bottom: 1px solid var(--st-line);
  color: var(--st-ink-3);
  font-size: 0.64rem;
  font-weight: 600;
  letter-spacing: 0.06em;
  text-align: end;
  white-space: nowrap;
}
.ch__pricing-prices thead th:first-child { text-align: start; }
.ch__pricing-prices thead th:not(:first-child),
.ch__pricing-prices tbody td { padding-inline-start: 16px; }
.ch__pricing-prices tbody th { font-weight: 500; text-align: start; }
.ch__pricing-prices tbody th,
.ch__pricing-prices tbody td {
  padding-top: 7px;
  padding-bottom: 7px;
  border-bottom: 1px solid color-mix(in srgb, var(--st-line) 60%, transparent);
}
.ch__pricing-prices tbody tr:last-child th,
.ch__pricing-prices tbody tr:last-child td { border-bottom: 0; }
.ch__pricing-price-k { min-width: 0; color: var(--st-ink); font-size: 0.78rem; overflow-wrap: anywhere; }
.ch__pricing-price-original { color: var(--st-ink-2); font-size: 0.76rem; text-align: end; white-space: nowrap; }
.ch__pricing-price-original.is-marked {
  color: var(--st-ink-3);
  text-decoration: line-through;
  text-decoration-color: color-mix(in srgb, var(--st-ink-3) 60%, transparent);
}
.ch__pricing-price-current {
  color: var(--st-brand-text);
  font-size: 0.8rem;
  font-weight: 700;
  text-align: end;
  white-space: nowrap;
}
.ch__pricing-price-unit {
  margin-inline-start: 4px;
  color: var(--st-ink-3);
  font-size: 0.64rem;
  font-weight: 500;
  font-variant-numeric: tabular-nums;
}
.ch__pricing-warn { margin: 0; color: var(--st-warn); font-size: 0.66rem; line-height: 1.45; }
.ch__pricing-note { margin: 0; color: var(--st-ink-3); font-size: 0.66rem; line-height: 1.55; }
.ch__pricing-pin {
  margin: 0;
  padding-top: 8px;
  border-top: 1px dashed var(--st-line);
  color: var(--st-ink-3);
  font-size: 0.66rem;
  font-weight: 500;
  line-height: 1.4;
}
.ch__pricing-pin.is-pinned { color: var(--st-brand-text); font-weight: 600; }
.ch__pricing-empty {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 7px;
  padding: 14px 10px;
  border: 1px dashed var(--st-line);
  border-radius: 10px;
  color: var(--st-ink-2);
  font-size: 0.76rem;
}

.ch__pricing-time-meta { color: var(--st-ink-3); font-size: 0.62rem; font-weight: 500; white-space: nowrap; }
.ch__time-group + .ch__time-group { margin-top: 9px; padding-top: 9px; border-top: 1px dashed var(--st-line); }
.ch__time-head { display: flex; align-items: baseline; justify-content: space-between; gap: 8px; color: var(--st-ink-2); font-size: 0.7rem; font-weight: 600; }
.ch__time-head b { color: var(--st-brand-text); font-variant-numeric: tabular-nums; }
.ch__time-line { display: flex; justify-content: space-between; align-items: baseline; gap: 10px; padding-top: 4px; color: var(--st-ink-2); font-size: 0.68rem; line-height: 1.45; }
.ch__time-line > span:first-child { min-width: 0; overflow-wrap: anywhere; }
.ch__time-line > span:last-child { flex: none; color: var(--st-ink); font-weight: 600; white-space: nowrap; }
.ch__pricing-peak { margin: 0; color: var(--st-warn); font-size: 0.66rem; line-height: 1.45; }

@media (max-width: 480px) {
  .ch__pricing-head { gap: 12px; padding: 12px 12px 10px; }
  .ch__pricing-name { font-size: 0.82rem; }
  .ch__pricing-body { padding: 10px 12px 11px; }
}
</style>
