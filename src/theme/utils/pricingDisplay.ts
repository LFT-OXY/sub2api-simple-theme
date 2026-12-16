import type { UserPricingInterval, UserSupportedModelPricing } from '@/api/channels'
import {
  BILLING_MODE_IMAGE,
  BILLING_MODE_PER_REQUEST,
  BILLING_MODE_TOKEN,
  BILLING_MODE_VIDEO,
  REASONING_EFFORT_LEVELS,
  type BillingMode,
} from '@/constants/channel'

/**
 * 展示侧统一计价工具。
 *
 * 原则：
 * - 基准价由后端同源 pricing 提供，前端只负责按生效倍率、区间倍率、分时倍率展示；
 * - 字段口径对齐后端计费（cache_write 1h/12h、图片按张/视频按秒、按次档位）；
 * - 对无法从现有接口确认倍率的场景只提供判据，不在 util 里猜价格。
 */

export type DisplayPriceField =
  | 'input'
  | 'output'
  | 'cacheWrite5m'
  | 'cacheWrite1h'
  | 'cacheWrite12h'
  | 'cacheRead'
  | 'imageInput'
  | 'imageOutput'
  | 'request'
  | 'image'
  | 'video'

export type DisplayPriceKind = 'token' | 'request'

export interface PriceLine {
  key: string
  field: DisplayPriceField
  base: number
  kind: DisplayPriceKind
  tierLabel?: string
}

export interface RateFields {
  baseRate: number
  userRate: number | null
  imageRateIndependent: boolean
  imageRateMultiplier: number
  videoRateIndependent: boolean
  videoRateMultiplier: number
}

export interface RateSourceLike {
  rate_multiplier?: number
  user_rate_multiplier?: number | null
  image_rate_independent?: boolean
  image_rate_multiplier?: number
  video_rate_independent?: boolean
  video_rate_multiplier?: number
}

export interface VideoPriceSource {
  video_price_480p?: number | null
  video_price_720p?: number | null
  video_price_1080p?: number | null
  video_model_prices?: Record<string, Record<string, number>> | null
}

function finiteOr(value: number | null | undefined, fallback: number): number {
  return value != null && Number.isFinite(value) ? value : fallback
}

function clampRate(value: number | null | undefined, fallback = 1): number {
  const n = finiteOr(value, fallback)
  return Math.max(0, n)
}

export function normalizePricingMode(mode: string | null | undefined): BillingMode {
  if (mode === BILLING_MODE_IMAGE || mode === BILLING_MODE_PER_REQUEST || mode === BILLING_MODE_VIDEO) {
    return mode
  }
  return BILLING_MODE_TOKEN
}

/** 按固定档位顺序整理推理强度倍率，过滤非法值。 */
export function reasoningEffortEntries(
  multipliers: Record<string, number> | null | undefined,
): Array<[string, number]> {
  if (!multipliers) return []
  const entries: Array<[string, number]> = []
  for (const effort of REASONING_EFFORT_LEVELS) {
    const value = multipliers[effort]
    if (typeof value === 'number' && Number.isFinite(value) && value > 0) {
      entries.push([effort, value])
    }
  }
  return entries
}

export function toRateFields(source: RateSourceLike | null | undefined, userRate?: number | null): RateFields {
  const baseRate = clampRate(source?.rate_multiplier, 1)
  const explicitUser = userRate !== undefined ? userRate : (source?.user_rate_multiplier ?? null)
  const normalizedUser = explicitUser != null && Number.isFinite(explicitUser)
    ? Math.max(0, explicitUser)
    : null
  return {
    baseRate,
    userRate: normalizedUser,
    imageRateIndependent: source?.image_rate_independent === true,
    imageRateMultiplier: clampRate(source?.image_rate_multiplier, 1),
    videoRateIndependent: source?.video_rate_independent === true,
    videoRateMultiplier: clampRate(source?.video_rate_multiplier, 1),
  }
}

/**
 * 生效倍率：用户专属 ?? 分组默认；图片/视频开启独立倍率时使用各自独立倍率。
 * 与后端 image_billing_multiplier.go 的 resolveImageRateMultiplier / resolveVideoRateMultiplier 对齐。
 */
export function effectiveRateForMode(fields: RateFields, mode: string | null | undefined): number {
  const normalized = normalizePricingMode(mode)
  if (normalized === BILLING_MODE_IMAGE && fields.imageRateIndependent) {
    return fields.imageRateMultiplier
  }
  if (normalized === BILLING_MODE_VIDEO && fields.videoRateIndependent) {
    return fields.videoRateMultiplier
  }
  return fields.userRate ?? fields.baseRate
}

/**
 * billing_mode=per_request 的模型可能运行在图片/视频端点上；
 * 当分组开启图片/视频独立倍率时，现有 DTO 无法判定应按普通倍率还是媒体倍率，
 * 此时展示侧不能给出“当前价”。
 */
export function isMediaPerRequestAmbiguous(fields: RateFields, mode: string | null | undefined): boolean {
  return normalizePricingMode(mode) === BILLING_MODE_PER_REQUEST &&
    (fields.imageRateIndependent || fields.videoRateIndependent)
}

/** 分组是否配置了视频绝对价（video_price_* / video_model_prices）。 */
export function hasVideoAbsolutePricing(group: VideoPriceSource | null | undefined): boolean {
  if (!group) return false
  if (group.video_price_480p != null || group.video_price_720p != null || group.video_price_1080p != null) {
    return true
  }
  return Object.keys(group.video_model_prices ?? {}).length > 0
}

function multiply(base: number | null | undefined, multiplier: number | null | undefined): number | null {
  if (base == null || !Number.isFinite(base)) return null
  const factor = multiplier == null ? 1 : multiplier
  if (!Number.isFinite(factor)) return null
  return base * factor
}

/**
 * 解析单个上下文区间的价格，字段回退对齐后端 intervalToModelPricing：
 * - 绝对价优先，否则基准价 × 区间倍率；
 * - 区间写 cache_write_price 时 5m/1h 都取该绝对价、12h 清空（除非区间显式给 12h）；
 * - 未写 1h 时沿用基准显式配置的 1h 价（不自动回退 5m，避免误导展示）。
 */
export function resolveIntervalPricing(
  iv: UserPricingInterval,
  base: Pick<UserSupportedModelPricing,
    'input_price' | 'output_price' | 'cache_write_price' | 'cache_write_1h_price' |
    'cache_write_12h_price' | 'cache_read_price'>,
): UserPricingInterval {
  // 仅当基准显式提供 1h 价时才沿用；不把 5m 价自动抄成 1h 展示（避免不支持 1h 分档的模型多出误导行）。
  const base1h = base.cache_write_1h_price ?? null
  const base12h = base.cache_write_12h_price ?? null

  const input = iv.input_price ?? multiply(base.input_price, iv.input_multiplier)
  const output = iv.output_price ?? multiply(base.output_price, iv.output_multiplier)
  const cacheWrite = iv.cache_write_price ?? multiply(base.cache_write_price, iv.cache_write_multiplier)

  let cacheWrite1h: number | null
  if (iv.cache_write_1h_price != null) {
    cacheWrite1h = iv.cache_write_1h_price
  } else if (iv.cache_write_price != null) {
    cacheWrite1h = iv.cache_write_price
  } else {
    cacheWrite1h = multiply(base1h, iv.cache_write_multiplier)
  }

  let cacheWrite12h: number | null
  if (iv.cache_write_12h_price != null) {
    cacheWrite12h = iv.cache_write_12h_price
  } else if (iv.cache_write_price != null) {
    cacheWrite12h = null
  } else {
    cacheWrite12h = multiply(base12h, iv.cache_write_multiplier)
  }

  const cacheRead = iv.cache_read_price ?? multiply(base.cache_read_price, iv.cache_read_multiplier)

  return {
    ...iv,
    input_price: input,
    output_price: output,
    cache_write_price: cacheWrite,
    cache_write_1h_price: cacheWrite1h,
    cache_write_12h_price: cacheWrite12h,
    cache_read_price: cacheRead,
  }
}

export function tierLabelOfInterval(iv: Pick<UserPricingInterval, 'tier_label' | 'min_tokens' | 'max_tokens'>): string {
  if (iv.tier_label) return iv.tier_label
  if (iv.min_tokens === 0 && iv.max_tokens == null) return ''
  const format = (n: number): string => {
    if (n >= 1_000_000) return `${Math.round((n / 1_000_000) * 100) / 100}M`
    if (n >= 1_000) return `${Math.round((n / 1_000) * 100) / 100}K`
    return String(n)
  }
  return iv.max_tokens == null ? `>${format(iv.min_tokens)}` : `≤${format(iv.max_tokens)}`
}

function pushTokenLine(
  lines: PriceLine[],
  field: DisplayPriceField,
  value: number | null | undefined,
  tierLabel: string | undefined,
  index: number,
): void {
  if (value == null || !Number.isFinite(value)) return
  lines.push({
    key: `${tierLabel || 'base'}:${field}:${index}`,
    field,
    base: value,
    kind: 'token',
    tierLabel: tierLabel || undefined,
  })
}

/**
 * 按展示口径生成价格行：
 * - token：有 intervals 时展开每一档（含各档缓存价）；否则展示顶层价格；
 * - image/request/video：只读取 per_request_price 与带 per_request_price 的 intervals 档位；
 *   图片只认按张价，绝不把 image_output_price（图片 token 价）当按张价。
 */
export function buildPriceLines(
  pricing: UserSupportedModelPricing,
  mode?: string | null,
): PriceLine[] {
  const normalized = normalizePricingMode(mode ?? pricing.billing_mode)
  const lines: PriceLine[] = []

  if (normalized === BILLING_MODE_TOKEN) {
    const intervals = [...(pricing.intervals ?? [])].sort((a, b) => a.min_tokens - b.min_tokens)
    if (intervals.length > 0) {
      intervals.forEach((iv, index) => {
        const resolved = resolveIntervalPricing(iv, pricing)
        const tier = tierLabelOfInterval(iv) || undefined
        pushTokenLine(lines, 'input', resolved.input_price, tier, index)
        pushTokenLine(lines, 'output', resolved.output_price, tier, index)
        pushTokenLine(lines, 'cacheWrite5m', resolved.cache_write_price, tier, index)
        pushTokenLine(lines, 'cacheWrite1h', resolved.cache_write_1h_price, tier, index)
        pushTokenLine(lines, 'cacheWrite12h', resolved.cache_write_12h_price, tier, index)
        pushTokenLine(lines, 'cacheRead', resolved.cache_read_price, tier, index)
      })
    } else {
      pushTokenLine(lines, 'input', pricing.input_price, undefined, 0)
      pushTokenLine(lines, 'output', pricing.output_price, undefined, 0)
      pushTokenLine(lines, 'cacheWrite5m', pricing.cache_write_price, undefined, 0)
      pushTokenLine(lines, 'cacheWrite1h', pricing.cache_write_1h_price, undefined, 0)
      pushTokenLine(lines, 'cacheWrite12h', pricing.cache_write_12h_price, undefined, 0)
      pushTokenLine(lines, 'cacheRead', pricing.cache_read_price, undefined, 0)
    }

    if (pricing.image_input_price != null && pricing.image_input_price > 0) {
      pushTokenLine(lines, 'imageInput', pricing.image_input_price, undefined, lines.length)
    }
    if (pricing.image_output_price != null && pricing.image_output_price > 0) {
      pushTokenLine(lines, 'imageOutput', pricing.image_output_price, undefined, lines.length)
    }
    return lines
  }

  const field: DisplayPriceField = normalized === BILLING_MODE_IMAGE
    ? 'image'
    : normalized === BILLING_MODE_VIDEO
      ? 'video'
      : 'request'

  const tiered = [...(pricing.intervals ?? [])]
    .sort((a, b) => a.min_tokens - b.min_tokens)
    .filter(iv => iv.per_request_price != null)
  if (tiered.length > 0) {
    tiered.forEach((iv, index) => {
      const label = tierLabelOfInterval(iv) || (tiered.length > 1 ? `#${index + 1}` : '')
      lines.push({
        key: `${label || 'base'}:${field}:${index}`,
        field,
        base: iv.per_request_price as number,
        kind: 'request',
        tierLabel: label || undefined,
      })
    })
    return lines
  }

  if (pricing.per_request_price != null) {
    lines.push({
      key: `base:${field}`,
      field,
      base: pricing.per_request_price,
      kind: 'request',
    })
  }
  return lines
}

export interface PriceTierGroup {
  key: string
  label: string
  lines: PriceLine[]
}

/** 把展开后的价格行按区间/质量档位分组；无档位标签的行留在 base。 */
export function splitPriceLinesByTier(lines: PriceLine[]): { tiers: PriceTierGroup[]; base: PriceLine[] } {
  const tiers = new Map<string, PriceTierGroup>()
  const base: PriceLine[] = []
  for (const line of lines) {
    if (!line.tierLabel) {
      base.push(line)
      continue
    }
    let group = tiers.get(line.tierLabel)
    if (!group) {
      group = { key: line.tierLabel, label: line.tierLabel, lines: [] }
      tiers.set(line.tierLabel, group)
    }
    group.lines.push(line)
  }
  return { tiers: [...tiers.values()], base }
}

/** 推理强度默认选中倍率为 1 的档位；没有则取第一个已配置档位。 */
export function defaultReasoningEffort(entries: Array<[string, number]>): string | null {
  if (!entries.length) return null
  return (entries.find(([, multiplier]) => multiplier === 1) ?? entries[0])[0]
}

/** 按档位标签选择区间；标签不匹配时按索引回退，再回退首档。 */
export function pickIntervalByTier<T extends Pick<UserPricingInterval, 'tier_label' | 'min_tokens' | 'max_tokens'>>(
  intervals: T[],
  tierKey: string | null | undefined,
  fallbackIndex?: number | null,
): T | null {
  if (!intervals.length) return null
  if (!tierKey) return intervals[0]
  const byLabel = intervals.find((iv) => tierLabelOfInterval(iv) === tierKey)
  if (byLabel) return byLabel
  if (fallbackIndex != null && fallbackIndex >= 0 && fallbackIndex < intervals.length) return intervals[fallbackIndex]
  return intervals[0]
}

export type PriceUnitType = 'perMillion' | 'perImage' | 'perSecond' | 'perRequest'

export function priceUnitType(line: Pick<PriceLine, 'kind' | 'field'>): PriceUnitType {
  if (line.kind === 'token') return 'perMillion'
  if (line.field === 'image') return 'perImage'
  if (line.field === 'video') return 'perSecond'
  return 'perRequest'
}

/** 分时倍率展示倍率：保留三位小数，仅用于展示 pill；价格数值用原始倍率相乘。 */
export function displayPeriodRate(effectiveRate: number, periodMultiplier: number): number {
  return Math.round(effectiveRate * periodMultiplier * 1000) / 1000
}

export function formatTimePeriodWindow(start: string, end: string): string {
  const clock = (value: string): string => value.replace(/^(\d{2}:\d{2}):00$/, '$1')
  return `${clock(start)}–${clock(end)}`
}
