<script setup lang="ts">
import { useSkeleton } from '@/composables/useSkeleton'
import { computed, onBeforeUnmount, onMounted, reactive, ref, shallowRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import type { ModelPlazaGroup, ModelPlazaResponse, PlazaModel, PlazaOfficialPricing } from '@/api/modelPlaza'
import { prefetchedOr } from '@/utils/apiPrefetch'
import { looksLikeMarkdown, renderPlainMarkdown, renderRichMarkdown } from '@/theme/utils/lazyMarkdown'
import type { Group } from '@/types'
import { useMiscCopy } from '@/composables/copy/miscPlaza'
import { useClipboard } from '@/composables/useClipboard'
import { useAppStore } from '@/stores/app'
import { hasPeakRate, formatPeakRateWindow, serverTimezoneLabel } from '@/utils/peak-rate'
import {
  BILLING_MODE_IMAGE,
  BILLING_MODE_PER_REQUEST,
  BILLING_MODE_TOKEN,
  BILLING_MODE_VIDEO,
  REASONING_EFFORT_LEVELS,
  type BillingMode,
} from '@/constants/channel'
import BaseDialog from '@/theme/components/common/BaseDialog.vue'
import ModelIcon from '@/theme/components/common/ModelIcon.vue'
import PricingTierSwitch from '@/theme/components/common/PricingTierSwitch.vue'
import { resolveModelIcon } from '@/theme/components/common/modelIcon'
import { ensureProviderIcons } from '@/theme/components/icons/providerIconsLazy'

ensureProviderIcons()
import Icon from '@/theme/components/icons/Icon.vue'
import ProviderIcon from '@/theme/components/icons/ProviderIcon.vue'
import { platformAccentColor, platformLabel } from '@/utils/platformColors'
import { formatScaled } from '@/utils/pricing'
import {
  buildPriceLines,
  defaultReasoningEffort,
  displayPeriodRate,
  effectiveRateForMode,
  formatTimePeriodWindow,
  hasVideoAbsolutePricing,
  isMediaPerRequestAmbiguous,
  normalizePricingMode,
  pickIntervalByTier,
  priceUnitType,
  reasoningEffortEntries,
  resolveIntervalPricing,
  splitPriceLinesByTier,
  tierLabelOfInterval,
  toRateFields,
  type PriceLine,
  type RateFields,
} from '@/theme/utils/pricingDisplay'
import { useProgressiveList } from '@/theme/composables/useProgressiveList'
import { AccordionContent, AccordionHeader, AccordionItem, AccordionRoot, AccordionTrigger } from 'reka-ui'

type Offer = { group: ModelPlazaGroup; model: PlazaModel; mode: BillingMode | null }
type CatalogModel = { key: string; vendor: string; name: string; offers: Offer[] }
type PriceKind = 'input' | 'output' | 'request'
type ReasoningBadge = { key: string; effort: string; multiplier: number }
type PriceSummary = { kind: PriceKind; amount: number; from: boolean; reference: boolean }
type PriceRow = Record<PriceKind, number | null> & { rate: number; reference: boolean }

const props = defineProps<{
  response: ModelPlazaResponse | null
  loading: boolean
  error: boolean
}>()
const emit = defineEmits<{ retry: [] }>()

const { c } = useMiscCopy()
const { t, locale } = useI18n()
const appStore = useAppStore()
const { copyToClipboard } = useClipboard()
const modes = [BILLING_MODE_TOKEN, BILLING_MODE_IMAGE, BILLING_MODE_PER_REQUEST, BILLING_MODE_VIDEO]
const categories = ['all', ...modes] as const
const selectedCategory = shallowRef<(typeof categories)[number]>('all')
const selectedVendor = shallowRef<string | null>(null)
const activeModelKey = shallowRef<string | null>(null)
const copiedKey = shallowRef<string | null>(null)
let copyResetTimer: ReturnType<typeof setTimeout> | undefined

const isZh = computed(() => locale.value.toLowerCase().startsWith('zh'))

/** 登录态控制台页可读取分组详情，用于确认分组是否配置了视频绝对价。 */
const groupDetails = shallowRef<Record<number, Group>>({})
const groupDetailsLoaded = shallowRef(false)
onMounted(async () => {
  try {
    // 未登录访客不需要分组详情，直接跳过，避免无谓的 401 请求。
    const hasToken = (() => { try { return Boolean(localStorage.getItem('auth_token')) } catch { return false } })()
    if (!hasToken) { groupDetailsLoaded.value = false; return }
    const fetchGroups = () => import('@/api/groups').then((mod) => mod.getAvailable())
    const request = prefetchedOr<Group[]>('/groups/available', fetchGroups)
    const groups = await (request ?? fetchGroups())
    if (!groups) { groupDetailsLoaded.value = false; return }
    groupDetails.value = Object.fromEntries(groups.map(group => [group.id, group]))
    groupDetailsLoaded.value = true
  } catch {
    groupDetailsLoaded.value = false
  }
})

const zh = {
  allVendors: '全部厂商',
  billing: '计费模式',
  all: '全部方式',
  token: '按 Token',
  image: '按图片',
  per_request: '按次',
  video: '按视频',
  mixed: '计费模式随分组而异',
  colType: '类型',
  priceBasis: '当前价',
  originalPrice: '基准价',
  referencePrice: '参考价',
  currentPrice: '当前价',
  referenceTag: '参考价',
  unitToken: '/1M',
  unitImage: '/张',
  unitSecond: '/秒',
  unitRequest: '/次',
  imagePrice: '图片价格',
  videoPrice: '视频价格',
  perRequestPrice: '按次价格',
  exclusive: '专属',
  subscription: '订阅',
  peak: (multiplier: string) => '高峰 ×' + multiplier,
  dialogNote: '当前价 = 基准价 × 生效倍率（已含所选档位与推理强度倍率）；分时、高峰及媒体倍率按实际请求计费。',
  reasoningNote: (effort: string, multiplier: string) =>
    `推理强度 ${effort} ×${multiplier}：整次请求计费与额度消耗按该倍率计算，未配置的等级按 1 倍计费`,
  tierCaption: '档位',
  effortCaption: '推理强度',
  chooseTier: '选择计费档位',
  chooseEffort: '选择推理强度',
  referenceOnlyNote: '该分组无法确认生效倍率或视频分组价，以下仅为参考价，实际以计费为准。',
  officialReference: '官方参考价（不乘倍率）',
  timePricing: '分时价格',
  weekdaysOnly: '仅工作日',
  pricingNotes: '价格说明',
  noModels: '暂时没有可用模型。',
  dialogTitle: '模型详情',
  viewGroups: '查看定价',
  fromPrefix: '',
  fromSuffix: '起',
  officialShort: '官方',
  cacheSupported: '支持缓存',
  standardBilling: '标准计费',
  perUnitBilling: '按次 / 媒体结算',
  copyId: '复制 ID',
  copied: '已复制',
  best: '最低',
  rateFrom: (rate: number) => `${rate}x 起`,
  rateExact: (rate: number) => `${rate}x`,
  modelCount: (count: number) => `${count} 个模型`,
  groupCount: (count: number) => `${count} 个可用分组`,
  openModel: (model: string) => `查看 ${model} 的分组定价`,
}
const en: typeof zh = {
  allVendors: 'All vendors',
  billing: 'Billing',
  all: 'All billing types',
  token: 'Token',
  image: 'Image',
  per_request: 'Per request',
  video: 'Video',
  mixed: 'Billing varies by group',
  colType: 'Type',
  priceBasis: 'Your price',
  originalPrice: 'Base price',
  referencePrice: 'Reference price',
  currentPrice: 'Your price',
  referenceTag: 'Reference',
  unitToken: '/1M',
  unitImage: '/image',
  unitSecond: '/s',
  unitRequest: '/request',
  imagePrice: 'Image price',
  videoPrice: 'Video price',
  perRequestPrice: 'Per-request price',
  exclusive: 'Exclusive',
  subscription: 'Subscription',
  peak: (multiplier: string) => 'Peak ×' + multiplier,
  dialogNote: 'Your price = base price × applied multiplier (including selected tier and reasoning effort); time-based, peak and media rates follow actual billing.',
  reasoningNote: (effort: string, multiplier: string) =>
    `Reasoning effort ${effort} ×${multiplier}: billing and quota usage for the request are multiplied by ${multiplier}; unconfigured levels use 1×`,
  tierCaption: 'Tier',
  effortCaption: 'Effort',
  chooseTier: 'Choose pricing tier',
  chooseEffort: 'Choose reasoning effort',
  referenceOnlyNote: 'The applied rate or group video pricing cannot be confirmed for this group; values are reference only and actual billing applies.',
  officialReference: 'Official reference (not multiplied)',
  timePricing: 'Time-based prices',
  weekdaysOnly: 'Weekdays only',
  pricingNotes: 'Pricing notes',
  noModels: 'No models are available yet.',
  dialogTitle: 'Model details',
  viewGroups: 'View pricing',
  fromPrefix: 'From',
  fromSuffix: '',
  officialShort: 'Official',
  cacheSupported: 'Cache supported',
  standardBilling: 'Standard billing',
  perUnitBilling: 'Unit / media billing',
  copyId: 'Copy ID',
  copied: 'Copied',
  best: 'Best',
  rateFrom: (rate: number) => `From ${rate}x`,
  rateExact: (rate: number) => `${rate}x`,
  modelCount: (count: number) => count + (count === 1 ? ' model' : ' models'),
  groupCount: (count: number) => count + (count === 1 ? ' group' : ' groups'),
  openModel: (model: string) => `View group pricing for ${model}`,
}
const copy = computed(() => (isZh.value ? zh : en))

const descriptionHtml = ref('')
let descriptionToken = 0
watch(() => props.response?.description, (value) => {
  const description = (value ?? '').trim()
  const token = ++descriptionToken
  if (!description) { descriptionHtml.value = ''; return }
  descriptionHtml.value = renderPlainMarkdown(description, false)
  if (!looksLikeMarkdown(description)) return
  void renderRichMarkdown(description, false).then((html) => {
    if (token === descriptionToken) descriptionHtml.value = html
  }).catch(() => {})
}, { immediate: true })

const models = computed(() => {
  const entries = new Map<string, CatalogModel>()
  for (const group of props.response?.groups ?? []) {
    for (const model of group.models ?? []) {
      const vendor = model.platform || group.platform || 'api'
      const key = JSON.stringify([vendor, model.name])
      const entry: CatalogModel = entries.get(key) ?? { key, vendor, name: model.name, offers: [] }
      if (!entry.offers.some(offer => offer.group.id === group.id)) {
        const mode = model.pricing ? model.pricing.billing_mode || BILLING_MODE_TOKEN : null
        entry.offers.push({ group, model, mode: mode && modes.includes(mode) ? mode : null })
      }
      entries.set(key, entry)
    }
  }
  return [...entries.values()]
})

const vendors = computed(() => {
  const counts = new Map<string, number>()
  for (const model of models.value) counts.set(model.vendor, (counts.get(model.vendor) ?? 0) + 1)
  const options = [...counts].map(([id, count]) => ({ id, label: platformLabel(id), count }))
  options.sort((a, b) => a.label.localeCompare(b.label, locale.value))
  return [{ id: null, label: copy.value.allVendors, count: models.value.length }, ...options]
})

const filtersActive = computed(() => selectedVendor.value !== null || selectedCategory.value !== 'all')

function offerHasCache(offer: Offer): boolean {
  const p = offer.model.pricing
  if (!p) return false
  if (
    p.cache_read_price != null ||
    p.cache_write_price != null ||
    p.cache_write_1h_price != null ||
    p.cache_write_12h_price != null
  ) {
    return true
  }
  return (p.intervals ?? []).some(
    (iv) =>
      iv.cache_read_price != null ||
      iv.cache_write_price != null ||
      iv.cache_write_1h_price != null ||
      iv.cache_write_12h_price != null
  )
}

function reasoningBadgesOf(offers: Offer[]): ReasoningBadge[] {
  const unique = new Map<string, ReasoningBadge>()
  for (const offer of offers) {
    for (const [effort, multiplier] of reasoningEffortEntries(offer.model.pricing?.reasoning_effort_multipliers)) {
      const key = `${effort}:${multiplier}`
      if (!unique.has(key)) unique.set(key, { key, effort, multiplier })
    }
  }
  return [...unique.values()].sort((a, b) => {
    const indexA = REASONING_EFFORT_LEVELS.findIndex(level => level === a.effort)
    const indexB = REASONING_EFFORT_LEVELS.findIndex(level => level === b.effort)
    return indexA - indexB || a.multiplier - b.multiplier
  })
}

type TierSwitchOption = { value: string; label: string; meta?: string; hint?: string }
interface CardSelection { tier?: string; effort?: string }

const cardSelections = reactive<Record<string, CardSelection>>({})

function uniqueTierLabels(labels: string[]): string[] {
  return labels.filter((label, index) => Boolean(label) && labels.indexOf(label) === index)
}

function officialTierLabelsOf(offer: Offer): string[] {
  const intervals = [...(offer.model.official_pricing?.intervals ?? [])]
    .sort((a, b) => a.min_tokens - b.min_tokens)
  return uniqueTierLabels(intervals.map(tierLabelOfInterval))
}

function offerTierLabels(offer: Offer): string[] {
  const pricing = offer.model.pricing
  if (!pricing) return officialTierLabelsOf(offer)
  const split = splitPriceLinesByTier(buildPriceLines(pricing, offerMode(offer)))
  const paid = uniqueTierLabels(split.tiers.map(tier => tier.label))
  if (paid.length > 1) return paid
  const official = officialTierLabelsOf(offer)
  if (official.length > 1) return official
  return paid.length ? paid : official
}

function offersTierLabels(offers: Offer[]): string[] {
  return uniqueTierLabels(offers.flatMap(offerTierLabels))
}

function offersTierOptions(offers: Offer[], mode: BillingMode | null): TierSwitchOption[] {
  const hint = mode === BILLING_MODE_TOKEN ? t('modelPlaza.table.tierHint') : undefined
  return offersTierLabels(offers).map(label => ({ value: label, label, hint }))
}

function offersReasoningOptions(offers: Offer[]): TierSwitchOption[] {
  const byEffort = new Map<string, number[]>()
  for (const offer of offers) {
    for (const [effort, multiplier] of reasoningEffortEntries(offer.model.pricing?.reasoning_effort_multipliers)) {
      const values = byEffort.get(effort) ?? []
      if (!values.includes(multiplier)) values.push(multiplier)
      byEffort.set(effort, values)
    }
  }
  return REASONING_EFFORT_LEVELS.filter(effort => byEffort.has(effort)).map((effort) => {
    const values = (byEffort.get(effort) ?? []).slice().sort((a, b) => a - b)
    const meta = values.length === 1
      ? '×' + formatRateValue(values[0])
      : `×${formatRateValue(values[0])}–${formatRateValue(values[values.length - 1])}`
    const hint = values.length === 1
      ? t('modelPlaza.table.reasoningMultiplierHint', { effort, multiplier: formatRateValue(values[0]) })
      : copy.value.reasoningNote(effort, meta.replace('×', ''))
    return { value: effort, label: effort, meta, hint }
  })
}

function defaultEffortForOffers(offers: Offer[], options: TierSwitchOption[]): string {
  if (!options.length) return ''
  const firstEntries = offers
    .map(offer => reasoningEffortEntries(offer.model.pricing?.reasoning_effort_multipliers))
    .find(entries => entries.length > 0) ?? []
  const preferred = defaultReasoningEffort(firstEntries)
  if (preferred && options.some(option => option.value === preferred)) return preferred
  return options[0].value
}

function reasoningMultiplierForOffer(offer: Offer, effort: string | null): number {
  if (!effort) return 1
  const entry = reasoningEffortEntries(offer.model.pricing?.reasoning_effort_multipliers)
    .find(([level]) => level === effort)
  return entry?.[1] ?? 1
}

function resolveTierSelection(offers: Offer[], stored: string | undefined): string {
  const labels = offersTierLabels(offers)
  if (!labels.length) return ''
  return stored && labels.includes(stored) ? stored : labels[0]
}

function resolveEffortSelection(offers: Offer[], stored: string | undefined, options: TierSwitchOption[]): string {
  if (!options.length) return ''
  return stored && options.some(option => option.value === stored)
    ? stored
    : defaultEffortForOffers(offers, options)
}

function setCardTier(key: string, tier: string): void {
  cardSelections[key] = { ...cardSelections[key], tier }
}

function setCardEffort(key: string, effort: string): void {
  cardSelections[key] = { ...cardSelections[key], effort }
}

const cards = computed(() => {
  const list = models.value.flatMap(model => {
    if (selectedVendor.value !== null && selectedVendor.value !== model.vendor) return []
    const category = selectedCategory.value
    const offers = category === 'all' ? model.offers : model.offers.filter(offer => offer.mode === category)
    if (!offers.length) return []

    const billingModes = new Set(offers.map(offer => offer.mode).filter(mode => mode !== null))
    const mixed = billingModes.size > 1
    const mode = mixed ? null : billingModes.values().next().value ?? null
    const tierOptions = offersTierOptions(offers, mode)
    const effortOptions = offersReasoningOptions(offers)
    const stored = cardSelections[model.key] ?? {}
    const selectedTier = resolveTierSelection(offers, stored.tier)
    const selectedEffort = resolveEffortSelection(offers, stored.effort, effortOptions)
    const pricedOffers = offers.filter(offer => Boolean(offer.model.pricing))
    const exactOffers = pricedOffers.filter(offer => !isOfferReferenceOnly(offer))
    const rateOffers = exactOffers.length ? exactOffers : pricedOffers
    const offerRates = rateOffers
      .map(offer => effectiveRate(offer) * (isOfferReferenceOnly(offer) ? 1 : reasoningMultiplierForOffer(offer, selectedEffort)))
      .filter((r) => Number.isFinite(r) && r >= 0)
    const minRate = offerRates.length ? Math.min(...offerRates) : 1
    const rateVaries = offerRates.some((r) => r !== minRate)
    const hasCache = mode === BILLING_MODE_TOKEN && offers.some(offerHasCache)
    const icon = resolveModelIcon(model.name)
    const markAccent = icon.info?.color && !icon.isDarkMono ? icon.info.color : null
    const prices = mode ? summarizePrices(mode, offers, selectedTier, selectedEffort) : []
    const allReference = prices.length > 0 && prices.every(price => price.reference)
    const reasoningBadges = reasoningBadgesOf(offers)
    const hasTimePricing = offers.some(offer => (offer.model.time_pricing?.periods?.length ?? 0) > 0)
    const marginal = offers.some(offer => offer.model.long_context_basis === 'marginal')
    const tierSwitchVisible = tierOptions.length > 1
    const effortSwitchVisible = effortOptions.length > 1 && !allReference
    return [{
      ...model,
      offers,
      mode,
      mixed,
      minRate,
      rateVaries,
      hasCache,
      markAccent,
      prices,
      reasoningBadge: reasoningBadges.length === 1 ? reasoningBadges[0] : null,
      hasTimePricing,
      marginal,
      allReference,
      tierOptions,
      effortOptions,
      selectedTier,
      selectedEffort,
      tierSwitchVisible,
      effortSwitchVisible,
      hasSwitches: tierSwitchVisible || effortSwitchVisible,
    }]
  })

  if (selectedVendor.value === null) {
    list.sort((a, b) => platformLabel(a.vendor).localeCompare(platformLabel(b.vendor), locale.value))
  }
  return list
})

const vendorTotals = computed(() => {
  const counts = new Map<string, number>()
  for (const card of cards.value) counts.set(card.vendor, (counts.get(card.vendor) ?? 0) + 1)
  return counts
})

const showVendorShelves = computed(() => selectedVendor.value === null && vendorTotals.value.size > 1)

/**
 * 卡片分块渲染：模型数不多时整份渲染（与原来一致），超过阈值才分块，
 * 往下滚再追加，避免一次性渲染上百张卡片。
 */
const {
  visible: visibleCards,
  hasMore: hasMoreCards,
  sentinel: cardsSentinel,
} = useProgressiveList(cards)

const renderedSections = computed(() => {
  if (!showVendorShelves.value) {
    return [{
      key: 'flat',
      showHead: false,
      vendor: '',
      label: '',
      accent: '',
      total: 0,
      items: visibleCards.value,
    }]
  }
  const sections: Array<{
    key: string
    showHead: boolean
    vendor: string
    label: string
    accent: string
    total: number
    items: typeof visibleCards.value
  }> = []
  const byVendor = new Map<string, (typeof sections)[number]>()
  for (const card of visibleCards.value) {
    let section = byVendor.get(card.vendor)
    if (!section) {
      section = {
        key: card.vendor,
        showHead: true,
        vendor: card.vendor,
        label: platformLabel(card.vendor),
        accent: platformAccentColor(card.vendor),
        total: vendorTotals.value.get(card.vendor) ?? 0,
        items: [],
      }
      byVendor.set(card.vendor, section)
      sections.push(section)
    }
    section.items.push(card)
  }
  return sections
})

const activeCard = computed(() => {
  if (props.loading || props.error || activeModelKey.value === null) return null
  return cards.value.find(card => card.key === activeModelKey.value) ?? null
})

const dialogTierKey = ref<string | null>(null)
const dialogEffortKey = ref<string | null>(null)
const dialogTierOptions = computed<TierSwitchOption[]>(() => (
  activeCard.value ? offersTierOptions(activeCard.value.offers, activeCard.value.mode) : []
))
const dialogEffortOptions = computed<TierSwitchOption[]>(() => (
  activeCard.value ? offersReasoningOptions(activeCard.value.offers) : []
))
const selectedDialogTier = computed(() => {
  const options = dialogTierOptions.value
  const stored = dialogTierKey.value ?? undefined
  if (!options.length) return ''
  return stored && options.some(option => option.value === stored) ? stored : options[0].value
})
const selectedDialogEffort = computed(() => (
  activeCard.value
    ? resolveEffortSelection(activeCard.value.offers, dialogEffortKey.value ?? undefined, dialogEffortOptions.value)
    : ''
))
const dialogHasSwitches = computed(() => (
  dialogTierOptions.value.length > 1 || dialogEffortOptions.value.length > 1
))
const dialogReasoningNote = computed(() => {
  const effort = selectedDialogEffort.value
  if (!effort || !dialogEffortOptions.value.length) return ''
  const option = dialogEffortOptions.value.find(item => item.value === effort)
  const multiplier = (option?.meta ?? '').replace(/^×/, '') || '1'
  return copy.value.reasoningNote(effort, multiplier)
})
interface DialogPriceLine {
  key: string
  label: string
  original: number
  kind: 'token' | 'request'
  unit: string
}

interface DialogTimeLine {
  key: string
  label: string
  value: number
  kind: 'token' | 'request'
  unit: string
}

interface DialogTimePeriod {
  key: string
  window: string
  rateText: string
  lines: DialogTimeLine[]
}

interface DialogTimePricing {
  timezone: string
  weekdaysOnly: boolean
  periods: DialogTimePeriod[]
}

interface DialogOffer {
  offer: Offer
  rate: number
  referenceOnly: boolean
  isBest: boolean
  lines: DialogPriceLine[]
  timePricing: DialogTimePricing | null
}

const dialogOffers = computed<DialogOffer[]>(() => {
  const offers = activeCard.value?.offers ?? []
  const tierKey = selectedDialogTier.value
  const effortKey = selectedDialogEffort.value
  const mapped = offers
    .map((offer) => {
      const referenceOnly = isOfferReferenceOnly(offer)
      const multiplier = referenceOnly ? 1 : reasoningMultiplierForOffer(offer, effortKey || null)
      const lines = buildDialogLines(offer, tierKey)
      return {
        offer,
        rate: effectiveRate(offer) * multiplier,
        referenceOnly,
        lines,
        timePricing: buildOfferTimePricing(offer, tierKey, effortKey || null),
      }
    })
    .sort((a, b) =>
      Number(a.referenceOnly) - Number(b.referenceOnly) ||
      a.rate - b.rate ||
      a.offer.group.name.localeCompare(b.offer.group.name, locale.value))
  const exactRates = mapped
    .filter(row => !row.referenceOnly && row.lines.length > 0)
    .map(row => row.rate)
  const minRate = exactRates.length ? Math.min(...exactRates) : null
  const varies = exactRates.length > 1 && exactRates.some(rate => rate !== minRate)
  return mapped.map((row) => ({
    ...row,
    isBest: !row.referenceOnly && row.lines.length > 0 && varies && row.rate === minRate,
  }))
})

const dialogHasExact = computed(() =>
  dialogOffers.value.some(row => !row.referenceOnly && row.lines.length > 0)
)

/** 默认展开全部分组；换模型时 Accordion 靠 :key 重建，展开状态回到默认。 */
const dialogGroupValues = computed(() => dialogOffers.value.map(row => String(row.offer.group.id)))

/** 计费模式图标：身份区一眼能看出按 Token / 图片 / 视频 / 按次。 */
function modeIconName(mode: BillingMode | null | undefined) {
  if (mode === BILLING_MODE_IMAGE) return 'sparkles'
  if (mode === BILLING_MODE_VIDEO) return 'play'
  if (mode === BILLING_MODE_PER_REQUEST) return 'calculator'
  if (mode === BILLING_MODE_TOKEN) return 'cpu'
  return 'swap'
}
const modeIcon = computed(() => modeIconName(activeCard.value?.mode))

watch(activeCard, (card) => {
  if (!card) closeModel()
})

function rateFieldsOfOffer(offer: Offer): RateFields {
  return toRateFields(offer.group, offer.group.user_rate_multiplier ?? null)
}

function offerMode(offer: Offer): BillingMode {
  return normalizePricingMode(offer.mode ?? offer.model.pricing?.billing_mode)
}

function effectiveRate(offer: Offer): number {
  return effectiveRateForMode(rateFieldsOfOffer(offer), offerMode(offer))
}

function isOfferReferenceOnly(offer: Offer): boolean {
  const mode = offerMode(offer)
  if (mode === BILLING_MODE_VIDEO) {
    const detail = groupDetails.value[offer.group.id]
    if (!groupDetailsLoaded.value || !detail || hasVideoAbsolutePricing(detail)) return true
  }
  return isMediaPerRequestAmbiguous(rateFieldsOfOffer(offer), mode)
}

function buildOfferTimePricing(
  offer: Offer,
  tierKey: string,
  effortKey: string | null,
): DialogTimePricing | null {
  if (isOfferReferenceOnly(offer)) return null
  const mode = offerMode(offer)
  if (mode !== BILLING_MODE_TOKEN) return null
  const pricing = offer.model.pricing
  const time = offer.model.time_pricing
  if (!pricing || !time?.periods?.length) return null
  const rate = effectiveRate(offer) * reasoningMultiplierForOffer(offer, effortKey)
  const allLines = buildPriceLines(pricing, mode)
  const split = splitPriceLinesByTier(allLines)
  let tokenLines = allLines.filter(line => line.kind === 'token')
  let includeTierLabel = true
  if (split.tiers.length > 1) {
    const active = split.tiers.find(tier => tier.key === tierKey) ?? split.tiers[0]
    tokenLines = [...active.lines, ...split.base].filter(line => line.kind === 'token')
    includeTierLabel = false
  }
  if (!tokenLines.length) return null
  return {
    timezone: time.timezone,
    weekdaysOnly: time.weekdays_only === true,
    periods: time.periods.map((period, index) => {
      const periodRate = rate * period.multiplier
      return {
        key: `${index}-${period.start_time}-${period.end_time}`,
        window: formatTimePeriodWindow(period.start_time, period.end_time),
        rateText: formatRateValue(displayPeriodRate(rate, period.multiplier)),
        lines: tokenLines.map(line => ({
          key: `${index}-${line.key}`,
          label: includeTierLabel && line.tierLabel
            ? `${line.tierLabel} · ${dialogFieldLabel(line.field)}`
            : dialogFieldLabel(line.field),
          value: line.base * periodRate,
          kind: line.kind,
          unit: dialogLineUnit(line),
        })),
      }
    }),
  }
}

function dialogFieldLabel(field: PriceLine['field']): string {
  switch (field) {
    case 'input': return t('availableChannels.pricing.inputPrice')
    case 'output': return t('availableChannels.pricing.outputPrice')
    case 'cacheWrite5m': return t('availableChannels.pricing.cacheWrite5mPrice')
    case 'cacheWrite1h': return t('availableChannels.pricing.cacheWrite1hPrice')
    case 'cacheWrite12h': return t('availableChannels.pricing.cacheWrite12hPrice')
    case 'cacheRead': return t('availableChannels.pricing.cacheReadPrice')
    case 'imageInput': return t('availableChannels.pricing.imageInputPrice')
    case 'imageOutput': return t('availableChannels.pricing.imageOutputPrice')
    case 'image': return copy.value.imagePrice
    case 'video': return copy.value.videoPrice
    case 'request': return copy.value.perRequestPrice
    default: return ''
  }
}

function dialogLineUnit(line: PriceLine): string {
  switch (priceUnitType(line)) {
    case 'perMillion': return copy.value.unitToken
    case 'perImage': return copy.value.unitImage
    case 'perSecond': return copy.value.unitSecond
    default: return copy.value.unitRequest
  }
}

function buildDialogLines(offer: Offer, tierKey: string): DialogPriceLine[] {
  const pricing = offer.model.pricing
  if (!pricing) return []
  const allLines = buildPriceLines(pricing, offerMode(offer))
  const split = splitPriceLinesByTier(allLines)
  let lines = allLines
  if (split.tiers.length > 1) {
    const active = split.tiers.find(tier => tier.key === tierKey) ?? split.tiers[0]
    lines = [...active.lines.map(line => ({ ...line, tierLabel: undefined })), ...split.base]
  }
  return lines.map(line => ({
    key: line.key,
    label: line.tierLabel ? `${line.tierLabel} · ${dialogFieldLabel(line.field)}` : dialogFieldLabel(line.field),
    original: line.base,
    kind: line.kind,
    unit: dialogLineUnit(line),
  }))
}

function summarizePrices(
  mode: BillingMode,
  offers: Offer[],
  tierKey: string,
  effortKey: string,
): PriceSummary[] {
  const matching = offers.filter(offer => offer.mode === mode)
  const tokenBilling = mode === BILLING_MODE_TOKEN
  const kinds: PriceKind[] = tokenBilling ? ['input', 'output'] : ['request']
  const rows = matching.flatMap<PriceRow>((offer) => {
    const pricing = offer.model.pricing
    if (!pricing) return []
    const referenceOnly = isOfferReferenceOnly(offer)
    const rate = referenceOnly ? 1 : effectiveRate(offer) * reasoningMultiplierForOffer(offer, effortKey || null)
    if (tokenBilling) {
      const intervals = [...(pricing.intervals ?? [])].sort((a, b) => a.min_tokens - b.min_tokens)
      const baseTier = pickIntervalByTier(intervals, tierKey)
      const tier = baseTier ? resolveIntervalPricing(baseTier, pricing) : pricing
      return [{
        rate,
        reference: referenceOnly,
        input: tier.input_price ?? null,
        output: tier.output_price ?? null,
        request: null,
      }]
    }
    const requestLines = buildPriceLines(pricing, mode).filter(line => line.kind === 'request')
    const tiered = requestLines.filter(line => line.tierLabel)
    if (tiered.length) {
      const chosen = tiered.find(line => line.tierLabel === tierKey) ?? tiered[0]
      return [{
        rate,
        reference: referenceOnly,
        input: null,
        output: null,
        request: chosen.base,
      }]
    }
    return requestLines.map(line => ({
      rate,
      reference: referenceOnly,
      input: null,
      output: null,
      request: line.base,
    }))
  })
  return kinds.flatMap((kind) => {
    const items = rows.filter(row => row[kind] != null)
    if (!items.length) return []
    const exact = items.filter(row => !row.reference)
    const referenceItems = items.filter(row => row.reference)
    const candidates = exact.length ? exact : referenceItems
    const amounts = candidates.flatMap((row) => {
      const price = row[kind]
      if (price == null) return []
      const amount = price * row.rate
      return Number.isFinite(amount) && amount >= 0 ? [amount] : []
    })
    if (!amounts.length) return []
    const amount = amounts.reduce((minimum, value) => Math.min(minimum, value))
    const from = matching.length !== offers.length || candidates.length !== matching.length || amounts.some(value => value !== amount)
    return [{ kind, amount, from, reference: exact.length === 0 }]
  })
}

function priceLabel(kind: PriceKind, mode: BillingMode | null): string {
  if (kind === 'input') return c('plaza.price.input')
  if (kind === 'output') return c('plaza.price.output')
  if (mode === BILLING_MODE_IMAGE) return copy.value.imagePrice
  if (mode === BILLING_MODE_VIDEO) return copy.value.videoPrice
  return copy.value.perRequestPrice
}

function formatPriceAmount(amount: number, kind: PriceKind): string {
  return formatScaled(amount, kind === 'request' ? 1 : 1_000_000, 2)
}

function cardPriceUnit(kind: PriceKind, mode: BillingMode | null): string {
  if (kind !== 'request') return copy.value.unitToken
  if (mode === BILLING_MODE_IMAGE) return copy.value.unitImage
  if (mode === BILLING_MODE_VIDEO) return copy.value.unitSecond
  return copy.value.unitRequest
}

function formatRatePill(minRate: number, rateVaries: boolean): string {
  return rateVaries ? copy.value.rateFrom(minRate) : copy.value.rateExact(minRate)
}

function formatRateValue(rate: number): string {
  return Number.isInteger(rate) ? String(rate) : String(Math.round(rate * 100) / 100)
}

function officialHasCachePrices(source: {
  cache_write_price?: number | null
  cache_write_1h_price?: number | null
  cache_write_12h_price?: number | null
  cache_read_price?: number | null
}): boolean {
  return source.cache_write_price != null ||
    source.cache_write_1h_price != null ||
    source.cache_write_12h_price != null ||
    source.cache_read_price != null
}

function officialSummary(offers: Offer[], tierKey?: string): string {
  const official = offers
    .map(offer => offer.model.official_pricing)
    .find((value): value is NonNullable<typeof value> => Boolean(value))
  if (!official) return ''
  const parts: string[] = []
  const format = (value: number): string => formatScaled(value, 1_000_000, 2)
  const cacheParts = (
    source: Pick<PlazaOfficialPricing, 'cache_write_price' | 'cache_write_1h_price' | 'cache_write_12h_price' | 'cache_read_price'>,
  ): string[] => {
    const result: string[] = []
    const push = (label: string, value: number | null | undefined): void => {
      if (value == null || !Number.isFinite(value)) return
      result.push(`${label} ${format(value)}`)
    }
    push(c('plaza.price.cacheWrite'), source.cache_write_price)
    push(t('availableChannels.pricing.cacheWrite1hPrice'), source.cache_write_1h_price)
    push(t('availableChannels.pricing.cacheWrite12hPrice'), source.cache_write_12h_price)
    push(c('plaza.price.cacheRead'), source.cache_read_price)
    return result
  }
  const intervals = [...(official.intervals ?? [])]
    .sort((a, b) => a.min_tokens - b.min_tokens)
    .filter(iv => iv.input_price != null || iv.output_price != null || officialHasCachePrices(iv))
  if (intervals.length) {
    const iv = pickIntervalByTier(intervals, tierKey)
    if (iv) {
      const pieces: string[] = []
      if (iv.input_price != null) pieces.push(`${t('modelPlaza.table.input')} ${format(iv.input_price)}`)
      if (iv.output_price != null) pieces.push(`${t('modelPlaza.table.output')} ${format(iv.output_price)}`)
      const ivCache = cacheParts(iv)
      if (ivCache.length) pieces.push(...ivCache)
      if (pieces.length) {
        const label = tierLabelOfInterval(iv)
        parts.push(label ? `${label} ${pieces.join(' ')}` : pieces.join(' '))
      }
      if (!ivCache.length) parts.push(...cacheParts(official))
    }
  } else {
    if (official.input_price != null) parts.push(`${t('modelPlaza.table.input')} ${format(official.input_price)}`)
    if (official.output_price != null) parts.push(`${t('modelPlaza.table.output')} ${format(official.output_price)}`)
    parts.push(...cacheParts(official))
  }
  return parts.length ? `${parts.join(' · ')}${copy.value.unitToken}` : ''
}

function formatDialogValue(value: number, kind: 'token' | 'request'): string {
  return kind === 'token' ? formatScaled(value, 1_000_000, 2) : formatScaled(value, 1, 2)
}

function rateTone(rate: number): string {
  if (rate > 1) return 'is-up'
  if (rate < 1) return 'is-down'
  return ''
}

function groupPeakLabel(group: ModelPlazaGroup): string {
  return copy.value.peak(formatRateValue(group.peak_rate_multiplier ?? 1))
}

function groupPeakTitle(group: ModelPlazaGroup): string {
  return formatPeakRateWindow(group, serverTimezoneLabel(appStore.cachedPublicSettings?.server_utc_offset))
}

function openModel(key: string) {
  dialogTierKey.value = null
  dialogEffortKey.value = null
  activeModelKey.value = key
}

function onCardClick(key: string) {
  const selection = typeof window !== 'undefined' ? window.getSelection()?.toString() : ''
  if (selection) return
  openModel(key)
}

function copyModelName(card: { key: string; name: string }) {
  void copyToClipboard(card.name, undefined, { silent: true })
  copiedKey.value = card.key
  if (copyResetTimer) clearTimeout(copyResetTimer)
  copyResetTimer = setTimeout(() => {
    if (copiedKey.value === card.key) copiedKey.value = null
  }, 1400)
}

function closeModel() {
  activeModelKey.value = null
  dialogTierKey.value = null
  dialogEffortKey.value = null
}

function resetFilters() {
  selectedVendor.value = null
  selectedCategory.value = 'all'
}

onBeforeUnmount(() => {
  if (copyResetTimer) clearTimeout(copyResetTimer)
})

const { showSkeleton } = useSkeleton(computed(() => props.loading))
</script>

<template>
  <div class="grid gap-4 min-w-0">
    <div v-if="showSkeleton" role="status" class="catalog-grid">
      <span class="sr-only">{{ t('modelPlaza.loading') }}</span>
      <div v-for="index in 6" :key="index" class="st-skeleton catalog-placeholder" aria-hidden="true"></div>
    </div>

    <div v-else-if="error" class="st-card catalog-state" role="alert">
      <p>{{ c('plaza.loadFailed') }}</p>
      <button type="button" class="st-btn st-btn--quiet" @click="emit('retry')">{{ c('action.retry') }}</button>
    </div>

    <template v-else>
      <section v-if="descriptionHtml" class="catalog-notes" :aria-label="copy.pricingNotes">
        <Icon name="infoCircle" size="sm" aria-hidden="true" />
        <div class="catalog-notes__body" v-html="descriptionHtml"></div>
      </section>

      <div v-if="models.length" class="st-card catalog-filters">
        <div class="catalog-filter" role="group" :aria-label="c('plaza.filter.platform')">
          <span class="catalog-filter__label" aria-hidden="true">{{ c('plaza.filter.platform') }}</span>
          <div class="catalog-filter__options">
            <button
              v-for="vendor in vendors"
              :key="vendor.id ?? ''"
              type="button"
              class="catalog-filter__option"
              :aria-pressed="vendor.id === selectedVendor"
              @click="selectedVendor = vendor.id"
            >
              <span class="grid flex-none place-items-center w-4" aria-hidden="true">
                <ProviderIcon v-if="vendor.id !== null" :provider="vendor.id" :size="15" />
                <Icon v-else name="grid" size="sm" />
              </span>
              {{ vendor.label }}
              <span class="catalog-filter__count st-num">{{ vendor.count }}</span>
            </button>
          </div>
        </div>

        <div class="catalog-filter" role="group" :aria-label="copy.billing">
          <span class="catalog-filter__label" aria-hidden="true">{{ copy.billing }}</span>
          <div class="catalog-filter__options">
            <button
              v-for="category in categories"
              :key="category"
              type="button"
              class="catalog-filter__option"
              :aria-pressed="category === selectedCategory"
              @click="selectedCategory = category"
            >{{ copy[category] }}</button>
          </div>
        </div>
      </div>

      <div v-if="models.length" class="catalog-results">
        <p class="catalog-results__count st-num" role="status">{{ copy.modelCount(cards.length) }}</p>
      </div>

      <!-- 模型目录：全部厂商且多于 1 家时按厂商分节；单选厂商时直接平铺 -->
      <div v-if="cards.length" class="flex flex-col gap-6 min-w-0">
        <section v-for="section in renderedSections" :key="section.key" class="flex flex-col gap-3 min-w-0">
          <header v-if="section.showHead" class="catalog-shelf__head">
            <span class="catalog-shelf__icon" :style="{ '--card-accent': section.accent }" aria-hidden="true">
              <ProviderIcon :provider="section.vendor" :size="15" />
            </span>
            <h2 class="catalog-shelf__title">{{ section.label }}</h2>
            <span class="catalog-shelf__count st-num">{{ section.total }}</span>
            <span class="catalog-shelf__rule" aria-hidden="true"></span>
          </header>

          <div class="catalog-grid">
            <article
              v-for="card in section.items"
              :key="card.key"
              class="st-card catalog-card flex flex-col gap-3 min-w-0 cursor-pointer"
              @click="onCardClick(card.key)"
            >
              <header class="flex items-start gap-2.5 min-w-0">
                <span
                  class="catalog-card__mark"
                  :class="{ 'catalog-card__mark--mono': !card.markAccent }"
                  :style="card.markAccent ? { '--mark-accent': card.markAccent } : undefined"
                  aria-hidden="true"
                >
                  <ModelIcon :model="card.name" size="20px" />
                </span>
                <div class="flex-1 min-w-0 flex flex-col gap-1.5">
                  <component :is="section.showHead ? 'h3' : 'h2'" class="catalog-card__name" :title="card.name">
                    {{ card.name }}
                  </component>
                  <div class="catalog-card__tags">
                    <span
                      class="catalog-card__tag catalog-card__tag--vendor"
                      :style="{ '--tag-accent': platformAccentColor(card.vendor) }"
                    >
                      <ProviderIcon :provider="card.vendor" :size="12" aria-hidden="true" />
                      {{ platformLabel(card.vendor) }}
                    </span>
                    <span class="catalog-card__tag">
                      <Icon :name="modeIconName(card.mode)" size="xs" aria-hidden="true" />
                      {{ card.mode ? copy[card.mode] : copy.mixed }}
                    </span>
                    <span v-if="card.hasTimePricing" class="catalog-card__tag">
                      <Icon name="clock" size="xs" aria-hidden="true" />
                      {{ copy.timePricing }}
                    </span>
                    <span v-if="card.marginal" class="catalog-card__tag" :title="t('modelPlaza.table.tierHintMarginal')">
                      {{ t('modelPlaza.table.marginalBadge') }}
                    </span>
                    <span
                      v-if="card.reasoningBadge"
                      class="catalog-card__tag catalog-card__tag--effort"
                      :title="t('modelPlaza.table.reasoningMultiplierHint', { effort: card.reasoningBadge.effort, multiplier: formatRateValue(card.reasoningBadge.multiplier) })"
                    >
                      {{ t('modelPlaza.table.reasoningMultiplierBadge', { effort: card.reasoningBadge.effort, multiplier: formatRateValue(card.reasoningBadge.multiplier) }) }}
                    </span>
                  </div>
                </div>
                <div class="flex items-center gap-1 flex-none">
                  <span v-if="card.prices.length && card.minRate < 1 && !card.allReference" class="catalog-card__rate st-num">
                    {{ formatRatePill(card.minRate, card.rateVaries) }}
                  </span>
                  <button
                    type="button"
                    class="st-icon-btn catalog-card__copy"
                    :class="{ 'catalog-card__copy--done': copiedKey === card.key }"
                    :title="t('modelPlaza.table.copyModelId', { model: card.name })"
                    :aria-label="t('modelPlaza.table.copyModelId', { model: card.name })"
                    @click.stop="copyModelName(card)"
                  >
                    <Icon :name="copiedKey === card.key ? 'check' : 'copy'" size="sm" aria-hidden="true" />
                  </button>
                </div>
              </header>

              <div class="catalog-card__well">
                <template v-if="card.prices.length">
                  <span class="catalog-card__well-label">{{ card.allReference ? copy.referencePrice : copy.priceBasis }}</span>
                  <div v-if="card.hasSwitches" class="catalog-card__switches" @click.stop>
                    <PricingTierSwitch
                      v-if="card.tierSwitchVisible"
                      :model-value="card.selectedTier"
                      :options="card.tierOptions"
                      :label="copy.chooseTier"
                      :caption="copy.tierCaption"
                      size="md"
                      @update:model-value="setCardTier(card.key, $event)"
                    />
                    <PricingTierSwitch
                      v-if="card.effortSwitchVisible"
                      :model-value="card.selectedEffort"
                      :options="card.effortOptions"
                      :label="copy.chooseEffort"
                      :caption="copy.effortCaption"
                      size="md"
                      @update:model-value="setCardEffort(card.key, $event)"
                    />
                  </div>
                  <dl class="catalog-card__prices" :class="{ 'catalog-card__prices--single': card.prices.length === 1 }">
                    <div v-for="price in card.prices" :key="price.kind" class="catalog-card__price">
                      <dt>
                        {{ priceLabel(price.kind, card.mode) }}
                        <span v-if="price.reference && !card.allReference" class="catalog-card__ref-tag" :title="copy.referenceOnlyNote">{{ copy.referenceTag }}</span>
                      </dt>
                      <dd class="st-num">
                        <span v-if="price.from && copy.fromPrefix" class="catalog-card__from">{{ copy.fromPrefix }}</span>
                        <span class="catalog-card__amount">{{ formatPriceAmount(price.amount, price.kind) }}</span><span class="catalog-card__unit">{{ cardPriceUnit(price.kind, card.mode) }}</span>
                        <span v-if="price.from && copy.fromSuffix" class="catalog-card__from">{{ copy.fromSuffix }}</span>
                      </dd>
                    </div>
                  </dl>
                </template>
                <p v-else class="catalog-card__no-price">
                  {{ card.mixed ? copy.mixed : t('modelPlaza.detail.noPricing') }}
                </p>
              </div>

              <footer class="catalog-card__footer">
                <span class="st-num">{{ copy.groupCount(card.offers.length) }}</span>
                <button
                  type="button"
                  class="catalog-card__details"
                  aria-haspopup="dialog"
                  :aria-label="copy.openModel(card.name)"
                  @click.stop="openModel(card.key)"
                >
                  <span>{{ copy.viewGroups }}</span>
                  <Icon name="chevronRight" size="xs" class="catalog-card__arrow" aria-hidden="true" />
                </button>
              </footer>
            </article>
          </div>
        </section>

        <!-- 分块渲染的哨兵：滚到附近再追加一批（见 useProgressiveList） -->
        <span v-if="hasMoreCards" ref="cardsSentinel" class="catalog-grid__sentinel" aria-hidden="true"></span>
      </div>

      <div v-else class="st-card catalog-state">
        <p>{{ filtersActive ? c('plaza.empty') : copy.noModels }}</p>
        <button v-if="filtersActive" type="button" class="st-btn st-btn--quiet" @click="resetFilters">
          {{ c('action.clearFilters') }}
        </button>
      </div>
    </template>

    <BaseDialog
      :show="activeCard !== null"
      :title="copy.dialogTitle"
      width="normal"
      @close="closeModel"
    >
      <div v-if="activeCard" class="catalog-dialog">
        <!-- 模型身份：品牌图标 + 名称 + 厂商/计费/官方参考 -->
        <div class="catalog-dialog__identity">
          <span
            class="catalog-dialog__mark"
            :class="{ 'catalog-dialog__mark--mono': !activeCard.markAccent }"
            :style="activeCard.markAccent ? { '--mark-accent': activeCard.markAccent } : undefined"
            aria-hidden="true"
          >
            <ModelIcon :model="activeCard.name" size="22px" />
          </span>
          <div class="catalog-dialog__identity-main">
            <div class="catalog-dialog__name-row">
              <h3 class="catalog-dialog__name">{{ activeCard.name }}</h3>
              <button
                type="button"
                class="catalog-dialog__copy-btn"
                :class="{ 'is-done': copiedKey === activeCard.key }"
                @click="copyModelName(activeCard)"
              >
                <Icon :name="copiedKey === activeCard.key ? 'check' : 'copy'" size="xs" aria-hidden="true" />
                <span>{{ copiedKey === activeCard.key ? copy.copied : copy.copyId }}</span>
              </button>
            </div>
            <div class="catalog-dialog__meta">
              <span
                class="catalog-dialog__chip catalog-dialog__chip--vendor"
                :style="{ '--chip-accent': platformAccentColor(activeCard.vendor) }"
              >
                <ProviderIcon :provider="activeCard.vendor" :size="13" aria-hidden="true" />
                {{ platformLabel(activeCard.vendor) }}
              </span>
              <span class="catalog-dialog__chip">
                <Icon :name="modeIcon" size="xs" aria-hidden="true" />
                {{ activeCard.mode ? copy[activeCard.mode] : copy.mixed }}
              </span>
            </div>
          </div>
        </div>

        <div v-if="dialogHasSwitches" class="catalog-dialog__controls">
          <PricingTierSwitch
            v-if="dialogTierOptions.length > 1"
            :model-value="selectedDialogTier"
            :options="dialogTierOptions"
            :label="copy.chooseTier"
            :caption="copy.tierCaption"
            size="md"
            @update:model-value="dialogTierKey = $event"
          />
          <PricingTierSwitch
            v-if="dialogEffortOptions.length > 1"
            :model-value="selectedDialogEffort"
            :options="dialogEffortOptions"
            :label="copy.chooseEffort"
            :caption="copy.effortCaption"
            size="md"
            @update:model-value="dialogEffortKey = $event"
          />
          <p v-if="dialogReasoningNote" class="catalog-dialog__controls-note">{{ dialogReasoningNote }}</p>
        </div>

        <p v-if="activeCard.mode === BILLING_MODE_TOKEN && officialSummary(activeCard.offers, selectedDialogTier)" class="catalog-dialog__official">
          {{ copy.officialReference }}{{ isZh ? '：' : ': ' }}{{ officialSummary(activeCard.offers, selectedDialogTier) }}
        </p>

        <!-- 分组定价：默认全部展开，reka 的 Accordion 负责键盘操作与高度动画 -->
        <AccordionRoot
          :key="activeCard.key"
          type="multiple"
          class="catalog-dialog__groups"
          :default-value="dialogGroupValues"
        >
          <AccordionItem
            v-for="row in dialogOffers"
            :key="row.offer.group.id"
            :value="String(row.offer.group.id)"
            class="catalog-dialog__group"
          >
            <AccordionHeader as="div">
              <AccordionTrigger class="catalog-dialog__group-head">
                <span class="catalog-dialog__group-title">
                  <Icon name="grid" size="xs" class="catalog-dialog__group-icon" aria-hidden="true" />
                  <span class="catalog-dialog__group-name">{{ row.offer.group.name }}</span>
                  <span v-if="row.isBest" class="catalog-dialog__best">{{ copy.best }}</span>
                  <span v-if="row.offer.group.is_exclusive" class="st-pill st-pill--accent">{{ copy.exclusive }}</span>
                  <span v-if="row.offer.group.subscription_type === 'subscription'" class="st-pill">{{ copy.subscription }}</span>
                  <span
                    v-if="hasPeakRate(row.offer.group)"
                    class="st-pill catalog-dialog__peak"
                    :title="groupPeakTitle(row.offer.group)"
                  >{{ groupPeakLabel(row.offer.group) }}</span>
                  <span v-if="activeCard.mixed && row.offer.mode" class="catalog-dialog__mode">{{ copy[row.offer.mode] }}</span>
                  <span
                    v-if="row.offer.model.long_context_basis === 'marginal'"
                    class="catalog-dialog__mode"
                    :title="t('modelPlaza.table.tierHintMarginal')"
                  >{{ t('modelPlaza.table.marginalBadge') }}</span>
                </span>
                <span v-if="!row.lines.length" class="catalog-dialog__rate catalog-dialog__rate--muted">—</span>
                <span v-else-if="row.referenceOnly" class="catalog-dialog__rate catalog-dialog__rate--muted" :title="copy.referenceOnlyNote">{{ copy.referenceTag }}</span>
                <span v-else class="catalog-dialog__rate st-num" :class="rateTone(row.rate)">×{{ formatRateValue(row.rate) }}</span>
                <span class="catalog-dialog__chevron" aria-hidden="true">
                  <Icon name="chevronDown" size="xs" />
                </span>
              </AccordionTrigger>
            </AccordionHeader>

            <AccordionContent class="catalog-dialog__group-body">
              <div class="catalog-dialog__group-body-inner">
                <!-- 费用：固定两列，和「可用渠道」价格浮层一致 -->
                <table v-if="row.lines.length" class="catalog-dialog__prices">
                  <thead>
                    <tr>
                      <th scope="col">{{ copy.colType }}</th>
                      <th scope="col">{{ row.referenceOnly ? copy.referencePrice : copy.originalPrice }}</th>
                      <th v-if="!row.referenceOnly" scope="col">{{ copy.currentPrice }}</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr v-for="line in row.lines" :key="line.key">
                      <th scope="row" class="catalog-dialog__price-k">{{ line.label }}</th>
                      <td class="catalog-dialog__price-original st-num" :class="{ 'is-marked': !row.referenceOnly && row.rate !== 1 }">
                        {{ formatDialogValue(line.original, line.kind) }}<span class="catalog-dialog__price-unit-inline">{{ line.unit }}</span>
                      </td>
                      <td v-if="!row.referenceOnly" class="catalog-dialog__price-current st-num">
                        {{ formatDialogValue(line.original * row.rate, line.kind) }}<span class="catalog-dialog__price-unit-inline">{{ line.unit }}</span>
                      </td>
                    </tr>
                  </tbody>
                </table>
                <p v-else class="catalog-dialog__no-price">{{ t('modelPlaza.detail.noPricing') }}</p>
                <p v-if="row.referenceOnly" class="catalog-dialog__ref-note">{{ copy.referenceOnlyNote }}</p>

                <div v-if="row.timePricing" class="catalog-dialog__time">
                  <div class="catalog-dialog__time-head">
                    <span>{{ copy.timePricing }}</span>
                    <span>{{ row.timePricing.weekdaysOnly ? copy.weekdaysOnly + ' · ' : '' }}{{ row.timePricing.timezone }}</span>
                  </div>
                  <div v-for="period in row.timePricing.periods" :key="period.key" class="catalog-dialog__time-period">
                    <div class="catalog-dialog__time-title">
                      <b>{{ period.window }}</b>
                      <span>×{{ period.rateText }}</span>
                    </div>
                    <div v-for="line in period.lines" :key="line.key" class="catalog-dialog__time-line">
                      <span>{{ line.label }}</span>
                      <span class="st-num">{{ formatDialogValue(line.value, line.kind) }}<span class="catalog-dialog__price-unit-inline">{{ line.unit }}</span></span>
                    </div>
                  </div>
                </div>
              </div>
            </AccordionContent>
          </AccordionItem>
        </AccordionRoot>

        <p v-if="dialogHasExact" class="catalog-dialog__note">{{ copy.dialogNote }}</p>
      </div>
    </BaseDialog>
  </div>
</template>

<style scoped>

.catalog-notes {
  display: flex;
  align-items: start;
  gap: 10px;
  padding: 12px 14px;
  border-inline-start: 3px solid var(--st-brand-line);
  border-radius: var(--st-r-xs);
  background: var(--st-bg-soft);
  color: var(--st-ink-2);
  font-size: 0.875rem;
}
.catalog-notes > svg { flex: none; margin-top: 3px; color: var(--st-brand-text); }
.catalog-notes__body { min-width: 0; overflow-x: auto; overflow-wrap: anywhere; }
.catalog-notes__body :deep(p + p) { margin-top: 0.5em; }
.catalog-notes__body :deep(a) { color: var(--st-brand-text); text-decoration: underline; }
.catalog-notes__body :deep(ul) { list-style: disc; padding-inline-start: 1.4em; }
.catalog-notes__body :deep(ol) { list-style: decimal; padding-inline-start: 1.4em; }

.catalog-filters { padding-inline: 16px; }
.catalog-filter {
  display: grid;
  grid-template-columns: minmax(5.5rem, max-content) minmax(0, 1fr);
  align-items: baseline;
  gap: 8px 12px;
  padding-block: 9px;
}
.catalog-filter + .catalog-filter { border-top: 1px solid var(--st-line); }
.catalog-filter__label { color: var(--st-ink-2); font-size: 0.8rem; font-weight: 600; }
.catalog-filter__options { display: flex; flex-wrap: wrap; gap: 5px; }
.catalog-filter__option {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-height: 36px;
  min-width: 0;
  padding: 5px 9px;
  border: 1px solid transparent;
  border-radius: var(--st-r-xs);
  color: var(--st-ink-2);
  font-size: 0.83rem;
  text-align: start;
  overflow-wrap: anywhere;
}
.catalog-filter__option:hover { background: var(--st-bg-soft); color: var(--st-ink); }
.catalog-filter__option[aria-pressed='true'] {
  border-color: var(--st-brand-line);
  background: var(--st-brand-soft);
  color: var(--st-ink);
}

.catalog-filter__count {
  min-width: 1.25rem;
  padding-inline: 4px;
  border-radius: var(--st-r-xs);
  background: var(--st-bg-sink);
  text-align: center;
  font-size: 0.7rem;
}
.catalog-filter__option:focus-visible, .catalog-card__details:focus-visible, .catalog-card__copy:focus-visible {
  outline: 2px solid var(--st-brand-text);
  outline-offset: 2px;
}

.catalog-results { display: flex; flex-wrap: wrap; align-items: baseline; justify-content: space-between; gap: 4px 16px; }
.catalog-results__count { color: var(--st-ink); font-size: 0.875rem; font-weight: 650; }
.catalog-grid__sentinel { grid-column: 1 / -1; display: block; height: 1px; }
.catalog-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 20.5rem), 1fr)); gap: clamp(16px, 1.6vw, 20px); }
.catalog-placeholder { min-height: 288px; border-radius: var(--st-r-md); }
.catalog-state { display: grid; justify-items: center; gap: 12px; padding: 32px 16px; color: var(--st-ink-2); text-align: center; }

.catalog-shelf__head { display: flex; align-items: center; gap: 8px; min-width: 0; }
.catalog-shelf__icon {
  display: grid;
  flex: none;
  place-items: center;
  width: 24px;
  height: 24px;
  border-radius: var(--st-r-xs);
  border: 1px solid color-mix(in srgb, var(--card-accent) 26%, var(--st-line));
  background: color-mix(in srgb, var(--card-accent) 10%, var(--st-bg-soft));
  color: var(--card-accent);
}
.catalog-shelf__title {
  margin: 0;
  color: var(--st-ink);
  font-family: var(--st-font-display);
  font-size: 0.94rem;
  font-weight: 600;
  letter-spacing: -0.015em;
}
.catalog-shelf__count {
  padding: 1px 6px;
  border-radius: var(--st-r-xs);
  background: var(--st-bg-sink);
  color: var(--st-ink-2);
  font-size: 0.72rem;
}
.catalog-shelf__rule { flex: 1; height: 1px; background: var(--st-line); }

.catalog-card {
  gap: 14px;
  padding: 18px;
  border-radius: var(--st-r-lg);
  transition: border-color var(--st-t) var(--st-ease), box-shadow var(--st-t) var(--st-ease),
    transform var(--st-t) var(--st-ease);
}
.catalog-card:hover,
.catalog-card:has(.catalog-card__details:focus-visible) {
  border-color: var(--st-line-2);
  box-shadow: var(--st-shadow-1);
  transform: translateY(-1px);
}
.catalog-card__mark {
  display: grid;
  flex: none;
  place-items: center;
  width: 40px;
  height: 40px;
  border: 1px solid color-mix(in srgb, var(--mark-accent) 16%, var(--st-line));
  border-radius: var(--st-r-sm);
  background: color-mix(in srgb, var(--mark-accent) 6%, var(--st-bg-soft));
}
.catalog-card__mark--mono {
  border-color: var(--st-line);
  background: var(--st-bg-soft);
}
.dark .catalog-card__mark--mono {
  border-color: var(--st-line);
  background: var(--st-bg-sink);
}
.dark .catalog-card__mark--mono :deep(.st-brand-icon--on-dark path) {
  fill: color-mix(in srgb, var(--st-brand-icon-color, var(--st-ink-inv)) 22%, var(--st-ink));
}
.catalog-card__well-label { color: var(--st-ink-3); font-size: 0.66rem; font-weight: 600; letter-spacing: 0.02em; }
.catalog-card__tags { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 6px; min-width: 0; }
.catalog-card__tag {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  padding: 2px 8px;
  border-radius: 999px;
  background: var(--st-bg-soft);
  color: var(--st-ink-2);
  font-size: 0.7rem;
  font-weight: 550;
  line-height: 1.5;
  white-space: nowrap;
}
.dark .catalog-card__tag { background: var(--st-bg-sink); }
.catalog-card__tag--vendor {
  background: color-mix(in srgb, var(--tag-accent) 10%, var(--st-bg-soft));
  color: var(--tag-accent);
}
.dark .catalog-card__tag--vendor {
  background: color-mix(in srgb, var(--tag-accent) 16%, var(--st-bg-sink));
}
.catalog-card__tag--effort {
  background: var(--st-brand-soft);
  color: var(--st-brand-text);
}
.catalog-card__name {
  display: -webkit-box;
  margin: 0;
  overflow: hidden;
  color: var(--st-ink);
  font-family: var(--st-font-mono);
  font-size: 0.94rem;
  font-weight: 600;
  line-height: 1.35;
  overflow-wrap: anywhere;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
}
.catalog-card__rate {
  padding: 2px 7px;
  border-radius: var(--st-r-xs);
  background: var(--st-brand-soft);
  color: var(--st-brand-text);
  font-size: 0.7rem;
  font-weight: 600;
  line-height: 1.4;
  white-space: nowrap;
}
.catalog-card__copy {
  flex: none;
  width: 34px;
  height: 34px;
  margin-top: -2px;
  color: var(--st-ink-3);
}
.catalog-card:hover .catalog-card__copy { color: var(--st-ink-2); }
.catalog-card__copy--done { color: var(--st-brand-text) !important; }

.catalog-card__well {
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  gap: 10px;
  padding: 14px 15px;
  border: 1px solid color-mix(in srgb, var(--st-line) 62%, transparent);
  border-radius: var(--st-r-md);
  background: var(--st-bg-soft);
}
.dark .catalog-card__well {
  border-color: color-mix(in srgb, var(--st-line) 80%, transparent);
  background: var(--st-bg-sink);
}
.catalog-card__switches { display: flex; flex-direction: column; gap: 7px; min-width: 0; }
.catalog-card__switches :deep(.st-tier-switch) { gap: 4px; }
.catalog-card__switches :deep(.st-tier-switch--md .st-tier-switch__item) { padding-inline: 8px; }
.catalog-card__prices {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px 16px;
  margin: 0;
}
.catalog-card__prices--single { grid-template-columns: minmax(0, 1fr); }
.catalog-card__price { display: flex; flex-direction: column; gap: 3px; min-width: 0; }
.catalog-card__price + .catalog-card__price {
  padding-inline-start: 16px;
  border-inline-start: 1px solid color-mix(in srgb, var(--st-line) 78%, transparent);
}
.catalog-card__price dt { color: var(--st-ink-2); font-size: 0.78rem; line-height: 1.35; }
.catalog-card__price dd { margin: 0; overflow-wrap: anywhere; }
.catalog-card__price dd:first-of-type {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 4px;
}
.catalog-card__amount {
  color: var(--st-ink);
  font-family: var(--st-font-display);
  font-size: 1.42rem;
  font-weight: 600;
  line-height: 1.15;
  letter-spacing: -0.025em;
}
.catalog-card__unit { color: var(--st-ink-3); font-size: 0.76rem; font-weight: 500; }
.catalog-card__from { color: var(--st-ink-3); font-size: 0.74rem; font-weight: 500; }
.catalog-card__no-price { margin: 0; color: var(--st-ink-2); font-size: 0.78rem; }

.catalog-card__footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-top: auto;
  color: var(--st-ink-3);
  font-size: 0.78rem;
}
.catalog-card__details {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  min-height: 28px;
  border-radius: var(--st-r-xs);
  color: var(--st-ink-2);
  font-weight: 600;
  text-align: start;
  transition: color var(--st-t-fast) var(--st-ease);
}
.catalog-card__arrow { transition: transform var(--st-t-fast) var(--st-ease); }
.catalog-card:hover .catalog-card__details { color: var(--st-brand-text); }
.catalog-card:hover .catalog-card__arrow { transform: translateX(2px); }

/* ---- 模型详情弹窗：单列排版，价格走表格，不加描边卡片 ---- */
.catalog-dialog { display: flex; flex-direction: column; gap: 14px; min-width: 0; }
/* 模型身份：品牌图标 + 名称 + 带图标的元信息胶囊 */
.catalog-dialog__identity { display: flex; align-items: center; gap: 14px; min-width: 0; }
.catalog-dialog__mark {
  display: grid;
  flex: none;
  place-items: center;
  width: 42px;
  height: 42px;
  border: 1px solid color-mix(in srgb, var(--mark-accent) 20%, var(--st-line));
  border-radius: var(--st-r-sm);
  background: color-mix(in srgb, var(--mark-accent) 9%, var(--st-bg-soft));
}
.catalog-dialog__mark--mono { border-color: var(--st-line); background: var(--st-bg-soft); }
.dark .catalog-dialog__mark--mono { background: var(--st-bg-sink); }
.catalog-dialog__identity-main { display: flex; flex: 1; flex-direction: column; gap: 8px; min-width: 0; }
.catalog-dialog__name-row { display: flex; align-items: center; gap: 10px; min-width: 0; }
.catalog-dialog__name {
  flex: 1 1 auto;
  min-width: 0;
  margin: 0;
  overflow: hidden;
  color: var(--st-ink);
  font-family: var(--st-font-mono);
  font-size: 0.98rem;
  font-weight: 650;
  line-height: 1.35;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.catalog-dialog__meta { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 10px; min-width: 0; }
.catalog-dialog__chip {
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
.dark .catalog-dialog__chip { background: var(--st-bg-sink); }
.catalog-dialog__chip--vendor {
  border-color: color-mix(in srgb, var(--chip-accent) 22%, transparent);
  background: color-mix(in srgb, var(--chip-accent) 10%, var(--st-bg-soft));
  color: var(--chip-accent);
}
.dark .catalog-dialog__chip--vendor {
  background: color-mix(in srgb, var(--chip-accent) 16%, var(--st-bg-sink));
}
.catalog-dialog__copy-btn {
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
  font-size: 0.72rem;
  font-weight: 550;
  cursor: pointer;
  transition: background-color var(--st-t-fast) var(--st-ease), color var(--st-t-fast) var(--st-ease);
}
.catalog-dialog__copy-btn:hover { background: var(--st-bg-soft); color: var(--st-ink); }
.catalog-dialog__copy-btn.is-done { color: var(--st-brand-text); }

.catalog-dialog__groups { display: flex; flex-direction: column; gap: 10px; }
.catalog-dialog__group {
  overflow: hidden;
  border: 1px solid var(--st-line);
  border-radius: var(--st-r-md);
  background: var(--st-bg);
  box-shadow: var(--st-shadow-1);
}
.dark .catalog-dialog__group { background: var(--st-bg-soft); }
.catalog-dialog__group-head {
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  padding: 10px 12px 10px 14px;
  border: 0;
  border-bottom: 1px solid transparent;
  background: var(--st-bg-soft);
  text-align: start;
  cursor: pointer;
  transition: background-color var(--st-t-fast) var(--st-ease), border-color var(--st-t-fast) var(--st-ease);
}
.dark .catalog-dialog__group-head { background: var(--st-bg-sink); }
.catalog-dialog__group-head:hover { background: color-mix(in srgb, var(--st-ink) 5%, var(--st-bg-soft)); }
.catalog-dialog__group-head[data-state='open'] { border-bottom-color: var(--st-line); }
.catalog-dialog__group-head:focus-visible { outline: 2px solid var(--st-brand); outline-offset: -2px; }
.catalog-dialog__group-title { display: flex; flex: 1; flex-wrap: wrap; align-items: center; gap: 5px 6px; min-width: 0; }
.catalog-dialog__group-icon { flex: none; color: var(--st-ink-3); }
.catalog-dialog__group-head[data-state='open'] .catalog-dialog__group-icon { color: var(--st-brand-text); }
.catalog-dialog__chevron {
  display: grid;
  flex: none;
  place-items: center;
  width: 22px;
  height: 22px;
  border: 1px solid var(--st-line);
  border-radius: 50%;
  background: var(--st-bg);
  color: var(--st-ink-2);
  transition: transform var(--st-t-fast) var(--st-ease), color var(--st-t-fast) var(--st-ease),
    border-color var(--st-t-fast) var(--st-ease);
}
.catalog-dialog__group-head:hover .catalog-dialog__chevron { color: var(--st-ink); }
.catalog-dialog__group-head[data-state='open'] .catalog-dialog__chevron {
  transform: rotate(180deg);
  border-color: var(--st-brand-line);
  color: var(--st-brand-text);
}

/* AccordionContent 负责高度，内层负责留白，收起时才不会残留 padding */
.catalog-dialog__group-body { overflow: hidden; }
.catalog-dialog__group-body-inner { display: flex; flex-direction: column; gap: 8px; padding: 8px 14px 13px; }
.catalog-dialog__group-body[data-state='open'] { animation: catalog-accordion-down 220ms cubic-bezier(0.32, 0.72, 0, 1); }
.catalog-dialog__group-body[data-state='closed'] { animation: catalog-accordion-up 180ms cubic-bezier(0.32, 0.72, 0, 1); }

@keyframes catalog-accordion-down {
  from { height: 0; opacity: 0.5; }
  to { height: var(--reka-accordion-content-height); opacity: 1; }
}
@keyframes catalog-accordion-up {
  from { height: var(--reka-accordion-content-height); opacity: 1; }
  to { height: 0; opacity: 0.5; }
}

@media (prefers-reduced-motion: reduce) {
  .catalog-dialog__group-body[data-state] { animation: none; }
}
.catalog-dialog__group-name { min-width: 0; color: var(--st-ink); font-size: 0.86rem; font-weight: 650; line-height: 1.35; overflow-wrap: anywhere; }
.catalog-dialog__best { flex: none; color: var(--st-ink-3); font-size: 0.68rem; font-weight: 600; }
/* 费用：与「可用渠道」价格浮层同一套表格 */
.catalog-dialog__prices { width: 100%; border-collapse: collapse; font-variant-numeric: tabular-nums; }
.catalog-dialog__prices thead th {
  padding: 0 0 6px;
  border-bottom: 1px solid var(--st-line);
  color: var(--st-ink-3);
  font-size: 0.62rem;
  font-weight: 600;
  letter-spacing: 0.06em;
  text-align: end;
  white-space: nowrap;
}
.catalog-dialog__prices thead th:first-child { text-align: start; }
.catalog-dialog__prices thead th:not(:first-child),
.catalog-dialog__prices tbody td { padding-inline-start: 14px; }
.catalog-dialog__prices tbody th { font-weight: 500; text-align: start; }
.catalog-dialog__prices tbody th,
.catalog-dialog__prices tbody td {
  padding-top: 6px;
  padding-bottom: 6px;
  border-bottom: 1px solid color-mix(in srgb, var(--st-line) 60%, transparent);
}
.catalog-dialog__prices tbody tr:last-child th,
.catalog-dialog__prices tbody tr:last-child td { border-bottom: 0; }
.catalog-dialog__price-k { min-width: 0; color: var(--st-ink-2); font-size: 0.75rem; overflow-wrap: anywhere; }
.catalog-dialog__price-original { color: var(--st-ink-2); font-size: 0.74rem; text-align: end; white-space: nowrap; }
.catalog-dialog__price-original.is-marked {
  color: var(--st-ink-3);
  text-decoration: line-through;
  text-decoration-color: color-mix(in srgb, var(--st-ink-3) 60%, transparent);
}
.catalog-dialog__price-current {
  color: var(--st-brand-text);
  font-size: 0.78rem;
  font-weight: 700;
  text-align: end;
  white-space: nowrap;
}

.catalog-dialog__price-unit-inline {
  margin-inline-start: 4px;
  color: var(--st-ink-3);
  font-size: 0.62rem;
  font-weight: 500;
  font-variant-numeric: tabular-nums;
}
.catalog-dialog__no-price { margin: 0; color: var(--st-ink-2); font-size: 0.76rem; }
.catalog-dialog__rate {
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
.catalog-dialog__rate.is-down {
  border-color: color-mix(in srgb, var(--st-ok) 45%, transparent);
  background: var(--st-ok-soft);
  color: var(--st-ok);
}
.catalog-dialog__rate.is-up {
  border-color: color-mix(in srgb, var(--st-warn) 45%, transparent);
  background: var(--st-warn-soft);
  color: var(--st-warn);
}
.catalog-dialog__mode { padding: 1px 5px; border: 1px solid var(--st-line); border-radius: 4px; color: var(--st-ink-2); font-size: 0.64rem; font-weight: 600; line-height: 1.5; }
.catalog-dialog__peak { color: var(--st-warn); border-color: color-mix(in srgb, var(--st-warn) 40%, var(--st-line)); background: var(--st-warn-soft); }
.catalog-dialog__note { margin: 0; color: var(--st-ink-3); font-size: 0.7rem; line-height: 1.55; }

@media (max-width: 560px) {
  .catalog-dialog__identity { gap: 10px; }
  .catalog-dialog__mark { width: 36px; height: 36px; }
  .catalog-dialog__prices { column-gap: 10px; }
  .catalog-dialog__price-k { font-size: 0.74rem; }
  .catalog-dialog__price-original,
  .catalog-dialog__price-current { font-size: 0.76rem; }
}

@media (max-width: 600px) {
  .catalog-filters { padding-inline: 12px; }
  .catalog-placeholder { min-height: 248px; }
  .catalog-filter { grid-template-columns: minmax(0, 1fr); }
  .catalog-filter__option, .catalog-card__details { min-height: 44px; }
  .catalog-card__copy { width: 44px; height: 44px; }
  .catalog-card__meta,
  .catalog-card__price dt,
  .catalog-card__well-meta,
  .catalog-card__from { font-size: 12px; }
}
.catalog-card__ref-tag {
  margin-inline-start: 4px;
  color: var(--st-warn);
  font-size: 0.64rem;
  font-weight: 600;
}
.catalog-dialog__rate--muted {
  color: var(--st-ink-3);
  font-size: 0.72rem;
}
.catalog-dialog__ref-note {
  margin: 8px 0 0;
  color: var(--st-warn);
  font-size: 0.72rem;
  line-height: 1.5;
}
.catalog-dialog__controls {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 18px;
  margin: 0 0 10px;
  padding: 9px 12px;
  border: 1px solid var(--st-line);
  border-radius: var(--st-r-sm);
  background: var(--st-bg-soft);
}
.catalog-dialog__controls-note {
  flex-basis: 100%;
  margin: 0;
  color: var(--st-ink-3);
  font-size: 0.7rem;
  line-height: 1.5;
}
.catalog-dialog__official {
  margin: 0 0 10px;
  padding: 6px 10px;
  border-radius: var(--st-r-xs);
  background: var(--st-bg-soft);
  color: var(--st-ink-2);
  font-size: 0.72rem;
  line-height: 1.5;
  overflow-wrap: anywhere;
}
.catalog-dialog__time {
  margin-top: 8px;
  padding: 8px 10px;
  border: 1px solid var(--st-line);
  border-radius: var(--st-r-xs);
  background: var(--st-bg-soft);
}
.catalog-dialog__time-head {
  display: flex;
  justify-content: space-between;
  gap: 8px;
  color: var(--st-ink-2);
  font-size: 0.7rem;
  font-weight: 600;
}
.catalog-dialog__time-period {
  margin-top: 6px;
  padding-top: 6px;
  border-top: 1px dashed var(--st-line);
}
.catalog-dialog__time-title {
  display: flex;
  justify-content: space-between;
  gap: 8px;
  color: var(--st-brand-text);
  font-size: 0.7rem;
}
.catalog-dialog__time-line {
  display: flex;
  justify-content: space-between;
  gap: 10px;
  padding-top: 3px;
  color: var(--st-ink-2);
  font-size: 0.68rem;
  line-height: 1.45;
}
.catalog-dialog__time-line > span:first-child { min-width: 0; overflow-wrap: anywhere; }
.catalog-dialog__time-line > span:last-child { flex: none; color: var(--st-ink); font-weight: 600; white-space: nowrap; }
</style>