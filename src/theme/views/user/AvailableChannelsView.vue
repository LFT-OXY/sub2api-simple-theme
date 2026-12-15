<template>
  <UserShell>
    <section class="st-section--tight ch">
      <div class="st-shell ch__layout">
        <aside class="ch__filters st-card">
          <div class="flex items-start justify-between gap-2.5">
            <div class="ch__filters-copy">
              <span class="ch__filters-title">{{ lc('筛选', 'Filters') }}</span>
              <span class="ch__filters-sub">{{ lc('按平台和分组筛选渠道', 'Narrow channels by platform and group') }}</span>
            </div>
            <button v-if="hasActiveFilters" type="button" class="ch__reset" @click="resetFilters">
              <Icon name="refresh" size="xs" aria-hidden="true" />
              {{ lc('重置', 'Reset') }}
            </button>
          </div>

          <ChannelFilterFields
            :platform-filter="platformFilter"
            :group-filter="groupFilter"
            class="ch__filters-body"
            @update:platform-filter="selectPlatform"
            @update:group-filter="selectGroup"
            :platform-all-count="platformAllCount"
            :group-all-count="groupAllCount"
            :platform-options="platformOptions"
            :group-options="groupOptions"
          />
        </aside>

        <div class="ch__main">
          <header class="ch__toolbar">
            <div class="flex flex-col gap-0.5">
              <span class="ch__count st-num" aria-live="polite">
                {{ filteredCards.length === 1
                  ? lc('1 个结果', '1 result')
                  : lc(`${filteredCards.length} 个结果`, `${filteredCards.length} results`) }}
              </span>
              <span class="ch__hint">{{ lc('悬停或点击模型，查看原价与分组价', 'Hover or click a model to compare list price with your group price') }}</span>
            </div>
            <div class="ch__tools">
              <label class="ch__search">
                <Icon name="search" size="sm" aria-hidden="true" />
                <input
                  v-model="searchQuery"
                  type="search"
                  :aria-label="t('availableChannels.searchPlaceholder')"
                  :placeholder="t('availableChannels.searchPlaceholder')"
                />
              </label>
              <button
                type="button"
                class="st-btn st-btn--quiet ch__refresh"
                :disabled="loading"
                :aria-label="c('ch.refresh')"
                :title="c('ch.refresh')"
                @click="loadChannels"
              >
                <Icon name="refresh" size="sm" :class="{ 'ch__spin': loading }" aria-hidden="true" />
              </button>
              <PopoverRoot v-model:open="filtersOpen">
                <PopoverTrigger as-child>
                  <button type="button" class="st-btn st-btn--quiet ch__filters-toggle">
                    <Icon name="filter" size="sm" aria-hidden="true" />
                    {{ lc('筛选', 'Filters') }}
                  </button>
                </PopoverTrigger>
                <PopoverPortal>
                  <PopoverContent class="ch-filter-popover" align="end" :side-offset="8" :collision-padding="12">
                    <div class="flex items-start justify-between gap-2.5">
                      <div class="ch-filter-popover__copy">
                        <span class="ch-filter-popover__title">{{ lc('筛选', 'Filters') }}</span>
                        <span class="ch-filter-popover__sub">{{ lc('按平台和分组筛选渠道', 'Narrow channels by platform and group') }}</span>
                      </div>
                      <PopoverClose as-child>
                        <button type="button" class="ch-filter-popover__close" :aria-label="lc('关闭筛选', 'Close filters')">
                          <Icon name="x" size="sm" aria-hidden="true" />
                        </button>
                      </PopoverClose>
                    </div>
                    <div class="ch-filter-popover__body">
                      <ChannelFilterFields
                        :platform-filter="platformFilter"
                        :group-filter="groupFilter"
                        @update:platform-filter="selectPlatform"
                        @update:group-filter="selectGroup"
                        :platform-all-count="platformAllCount"
                        :group-all-count="groupAllCount"
                        :platform-options="platformOptions"
                        :group-options="groupOptions"
                      />
                    </div>
                    <div v-if="hasActiveFilters" class="flex items-center justify-end gap-2 pt-0.5">
                      <button type="button" class="st-btn st-btn--quiet st-btn--sm" @click="resetFilters">
                        <Icon name="refresh" size="xs" aria-hidden="true" />
                        {{ lc('重置', 'Reset') }}
                      </button>
                    </div>
                  </PopoverContent>
                </PopoverPortal>
              </PopoverRoot>
            </div>
          </header>

          <div v-if="loadError" class="ch__state st-card st-card--pad" role="alert">
            <Icon name="exclamationCircle" size="lg" aria-hidden="true" />
            <p>{{ c('ch.loadFailed') }}</p>
            <button type="button" class="st-btn st-btn--primary st-btn--sm" @click="loadChannels">
              {{ c('action.retry') }}
            </button>
          </div>

          <div v-else-if="showSkeleton" class="ch__grid" aria-busy="true">
            <article v-for="i in 6" :key="`ch-skeleton-${i}`" class="st-card ch-card ch-card--sk st-skeleton-delay" aria-hidden="true">
              <span class="ch-card__head">
                <span class="st-skeleton ch-card__icon"></span>
                <span class="ch-card__title">
                  <span class="st-skeleton ch__skel ch__skel--title"></span>
                  <span class="st-skeleton ch__skel ch__skel--desc"></span>
                </span>
                <span class="st-skeleton ch__skel ch__skel--badge"></span>
              </span>
              <span class="st-skeleton ch__skel w-full h-7"></span>
              <span class="st-skeleton ch__skel w-full h-16"></span>
            </article>
          </div>

          <div v-else-if="filteredCards.length" class="ch__grid">
            <article v-for="card in filteredCards" :key="card.key" class="st-card ch-card">
              <header class="ch-card__head">
                <span class="ch-card__icon" :style="{ '--accent': platformAccentColor(displayPlatform(card.section)) }">
                  <span v-if="displayPlatform(card.section) === 'domestic'" class="ch-card__domestic-mark" aria-hidden="true">国</span>
                  <PlatformIcon v-else :platform="displayPlatform(card.section) as GroupPlatform" size="sm" />
                </span>
                <div class="ch-card__title">
                  <span class="ch-card__name-line">
                    <h2 :title="card.channel.name">{{ card.channel.name }}</h2>
                    <span
                      class="ch-card__platform"
                      :style="{ '--accent': platformAccentColor(displayPlatform(card.section)) }"
                    >
                      {{ displayPlatformLabel(card.section) }}
                    </span>
                  </span>
                  <p v-if="card.channel.description" class="ch-card__desc" :title="card.channel.description">
                    {{ card.channel.description }}
                  </p>
                </div>
              </header>

              <div class="ch-card__section">
                <div class="ch-card__section-head">
                  <span class="ch-card__section-label">{{ lc('我可访问的分组', 'Groups I can use') }}</span>
                  <span class="ch-card__section-count st-num">{{ card.section.groups.length }}</span>
                </div>
                <div v-if="card.section.groups.length" class="ch-card__groups">
                  <button
                    v-for="group in sortedGroups(card.section.groups)"
                    :key="group.id"
                    type="button"
                    class="ch-group"
                    :class="{
                      'ch-group--open': isGroupTipOpen(card, group),
                      'ch-group--pinned': groupTipPinned && isGroupTipOpen(card, group),
                    }"
                    :style="{ '--accent': platformAccentColor(displayPlatform(card.section)) }"
                    :aria-expanded="isGroupTipOpen(card, group)"
                    aria-controls="ch-group-tip"
                    :aria-describedby="isGroupTipOpen(card, group) ? 'ch-group-tip' : undefined"
                    @click="onGroupClick($event, card, group)"
                    @mouseenter="onGroupEnter($event, card, group)"
                    @mouseleave="onGroupLeave"
                    @focus="onGroupFocus($event, card, group)"
                    @blur="onGroupLeave"
                  >
                    <i class="ch-group__dot" aria-hidden="true"></i>
                    <span class="ch-group__name">{{ group.name }}</span>
                    <span v-if="group.is_exclusive" class="ch-group__tag ch-group__tag--exclusive">{{ lc('专属', 'Exclusive') }}</span>
                    <span v-if="group.subscription_type === 'subscription'" class="ch-group__tag ch-group__tag--sub">{{ lc('订阅', 'Subscription') }}</span>
                    <span v-if="groupHasPeakRate(group)" class="ch-group__tag ch-group__tag--peak">{{ lc('峰值', 'Peak') }} ×{{ formatRate(group.peak_rate_multiplier) }}</span>
                    <b class="ch-group__rate st-num">{{ formatRate(rateOf(group.id, group.rate_multiplier)) }}x</b>
                  </button>
                </div>
                <p v-else class="ch-card__muted">{{ lc('暂无可用分组', 'No groups') }}</p>
              </div>

              <div class="ch-card__section ch-card__section--models">
                <div class="ch-card__section-head">
                  <span class="ch-card__section-label">{{ lc('支持模型', 'Supported models') }}</span>
                  <span class="ch-card__section-count st-num">{{ card.section.supported_models.length }}</span>
                </div>
                <div v-if="card.section.supported_models.length" class="ch-card__models">
                  <button
                    v-for="model in visibleModels(card)"
                    :key="model.name"
                    type="button"
                    class="ch-model"
                    :class="{
                      'ch-model--active': isPricingOpen(card, model),
                      'ch-model--pinned': pricingPinned && isPricingOpen(card, model),
                    }"
                    :style="{ '--accent': platformAccentColor(displayPlatform(card.section)) }"
                    :title="pricingPinned && isPricingOpen(card, model) ? lc('已固定，点击取消固定', 'Pinned, click to unpin') : undefined"
                    :aria-expanded="isPricingOpen(card, model)"
                    aria-controls="ch-model-pricing"
                    :aria-describedby="isPricingOpen(card, model) ? 'ch-model-pricing' : undefined"
                    @click="onModelClick($event, card, model)"
                    @mouseenter="onModelEnter($event, card, model)"
                    @mouseleave="onModelLeave"
                    @focus="onModelFocus($event, card, model)"
                    @blur="onModelLeave"
                  >
                    <ModelIcon :model="model.name" size="14px" />
                    <span class="ch-model__name">{{ model.name }}</span>
                    <span
                      v-if="pricingPinned && isPricingOpen(card, model)"
                      class="ch-model__pinbadge"
                      aria-hidden="true"
                    >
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
                  <button
                    v-if="card.section.supported_models.length > MODEL_FOLD_LIMIT"
                    type="button"
                    class="ch-model ch-model--more"
                    @click="toggleModels(card)"
                  >
                    {{ isExpanded(card)
                      ? lc('收起', 'Show less')
                      : lc(`展开全部 ${card.section.supported_models.length} 个`, `Show all ${card.section.supported_models.length}`) }}
                  </button>
                </div>
                <p v-else class="ch-card__muted">{{ t('availableChannels.noModels') }}</p>
              </div>
            </article>
          </div>

          <EmptyState
            v-else
            class="st-card st-card--pad"
            size="inline"
            :title="hasActiveFilters ? lc('没有符合筛选条件的渠道', 'No channels match these filters') : t('availableChannels.empty')"
            :secondary-action-text="hasActiveFilters ? lc('清除筛选', 'Clear filters') : ''"
            @secondary-action="resetFilters"
          />
        </div>
      </div>
    </section>

    <!-- 模型价格：hover / focus 预览，点击固定；Teleport 避免被卡片裁切 -->
    <Teleport to="body">
      <div
        v-show="pricingModel"
        id="ch-model-pricing"
        ref="pricingEl"
        class="ch__pricing"
        :class="{ 'is-pinned': pricingPinned }"
        :style="pricingStyle"
        role="tooltip"
        @mouseenter="onPricingEnter"
        @mouseleave="onPricingLeave"
      >
        <template v-if="pricingModel">
          <div class="ch__pricing-head">
            <span
              class="ch__pricing-mark"
              :style="{ '--accent': platformAccentColor(displayPlatform(pricingModel.section)) }"
              aria-hidden="true"
            >
              <ModelIcon :model="pricingModel.model.name" size="22px" />
            </span>
            <div class="ch__pricing-title">
              <div class="ch__pricing-name-row">
                <h3 class="ch__pricing-name" :title="pricingModel.model.name">{{ pricingModel.model.name }}</h3>
                <button
                  type="button"
                  class="ch__pricing-copy-btn"
                  :class="{ 'is-done': pricingCopied }"
                  :title="pricingCopied ? lc('已复制', 'Copied') : lc('复制模型 ID', 'Copy model ID')"
                  :aria-label="pricingCopied ? lc('已复制', 'Copied') : lc('复制模型 ID ' + pricingModel.model.name, 'Copy model ID ' + pricingModel.model.name)"
                  @click.stop="copyPricingName"
                >
                  <Icon :name="pricingCopied ? 'check' : 'copy'" size="xs" aria-hidden="true" />
                  <span>{{ pricingCopied ? lc('已复制', 'Copied') : lc('复制 ID', 'Copy ID') }}</span>
                </button>
              </div>
              <div class="ch__pricing-tags">
                <span
                  class="ch__pricing-chip ch__pricing-chip--vendor"
                  :style="{ '--chip-accent': platformAccentColor(displayPlatform(pricingModel.section)) }"
                >
                  <ProviderIcon
                    v-if="displayPlatform(pricingModel.section) !== 'domestic'"
                    :provider="displayPlatform(pricingModel.section)"
                    :size="13"
                    aria-hidden="true"
                  />
                  <span v-else class="ch__pricing-chip-glyph" aria-hidden="true">国</span>
                  {{ displayPlatformLabel(pricingModel.section) }}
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
                  {{ lc(`${pricingGroups.length} 个分组`, `${pricingGroups.length} groups`) }}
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

            <template v-if="pricingModel.model.pricing && pricingItems.length">
              <section class="ch__pricing-panel" :aria-label="lc('价格明细', 'Price breakdown')">
                <div class="ch__pricing-panel-head">
                  <span class="ch__pricing-panel-title">
                    <Icon name="grid" size="xs" class="ch__pricing-panel-icon" aria-hidden="true" />
                    {{ lc('价格明细', 'Price breakdown') }}
                  </span>
                  <span class="ch__pricing-rate st-num" :class="rateToneClass">×{{ formatRate(activeRate) }}</span>
                </div>
                <div class="ch__pricing-panel-body">
                  <table class="ch__pricing-prices">
                    <thead>
                      <tr>
                        <th scope="col">{{ lc('类型', 'Type') }}</th>
                        <th scope="col">{{ t('availableChannels.pricing.originalPrice') }}</th>
                        <th scope="col">{{ t('availableChannels.pricing.currentPrice') }}</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr v-for="item in pricingItems" :key="item.key">
                        <th scope="row" class="ch__pricing-price-k">{{ item.label }}</th>
                        <td class="ch__pricing-price-original st-num" :class="{ 'is-marked': activeRate !== 1 }">
                          {{ formatPricingLine(item, 1) }}<span v-if="pricingUnitSuffix" class="ch__pricing-price-unit">{{ pricingUnitSuffix }}</span>
                        </td>
                        <td class="ch__pricing-price-current st-num">
                          {{ formatPricingLine(item, activeRate) }}<span v-if="pricingUnitSuffix" class="ch__pricing-price-unit">{{ pricingUnitSuffix }}</span>
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </section>

              <p v-if="groupRatesFailed" class="ch__pricing-warn">
                {{ lc('未能读取你的专属倍率，当前价按分组默认倍率计算', 'Could not load your rates; current price uses the group default') }}
              </p>
              <p class="ch__pricing-note">
                {{ pricingGroups.length > 1
                  ? lc('当前价 = 原价 × 所选分组倍率；Token 价格展示基础档。', 'Your price = list price × selected group multiplier; token prices use the base tier.')
                  : pricingGroups.length === 1
                    ? lc('当前价 = 原价 × 分组倍率；Token 价格展示基础档。', 'Your price = list price × group multiplier; token prices use the base tier.')
                    : lc('当前价 = 原价；未绑定可用分组时按默认倍率计算。', 'Your price = list price; the default multiplier applies when no group is bound.') }}
              </p>
              <p class="ch__pricing-pin" :class="{ 'is-pinned': pricingPinned }">
                {{ pricingPinned
                  ? lc('已固定 · 点击空白处或按 Esc 关闭', 'Pinned · click outside or press Esc')
                  : lc('点击「复制 ID」复制模型名；点击模型固定', 'Use Copy ID to copy the model name; click the model to pin') }}
              </p>
            </template>
            <div v-else class="ch__pricing-empty">
              <Icon name="exclamationCircle" size="sm" aria-hidden="true" />
              <span>{{ lc('该模型暂无定价信息', 'No pricing info for this model') }}</span>
            </div>
          </div>
        </template>
      </div>

      <!-- 分组描述：hover / focus 预览，点击固定；Teleport 避免被卡片裁切 -->
      <div
        v-show="groupTipState"
        id="ch-group-tip"
        ref="groupTipEl"
        class="ch__group-tip"
        :class="{ 'is-pinned': groupTipPinned }"
        :style="groupTipStyle"
        role="tooltip"
        @mouseenter="onGroupTipEnter"
        @mouseleave="onGroupTipLeave"
      >
        <template v-if="groupTipState">
          <div class="ch__group-tip-head">
            <div class="ch__group-tip-title">
              <span class="ch__group-tip-dot" :style="{ '--accent': groupTipAccent }" aria-hidden="true"></span>
              <span class="ch__group-tip-name">{{ groupTipState.group.name }}</span>
              <span v-if="groupTipState.group.is_exclusive" class="ch-group__tag ch-group__tag--exclusive">
                {{ lc('专属', 'Exclusive') }}
              </span>
              <span v-if="groupTipState.group.subscription_type === 'subscription'" class="ch-group__tag">
                {{ lc('订阅', 'Subscription') }}
              </span>
              <span v-if="groupHasPeakRate(groupTipState.group)" class="ch-group__tag ch-group__tag--peak">
                {{ lc('峰值', 'Peak') }} ×{{ formatRate(groupTipState.group.peak_rate_multiplier) }}
              </span>
            </div>
            <span class="ch__pricing-rate st-num" :class="rateTone(groupTipRate)">
              ×{{ formatRate(groupTipRate) }}
            </span>
          </div>
          <div class="ch__group-tip-body">
            <p class="ch__group-tip-desc" :class="{ 'is-empty': !groupTipState.group.description?.trim() }">
              {{ groupTipState.group.description?.trim() || lc('暂无分组描述', 'No group description') }}
            </p>
            <p v-if="groupHasPeakRate(groupTipState.group)" class="ch__group-tip-peak">
              {{ lc('峰值时段', 'Peak window') }}：{{ peakRateTitle(groupTipState.group) }}
            </p>
            <p v-if="groupTipPinned" class="ch__group-tip-hint">
              {{ lc('已固定 · 点击空白处或按 Esc 关闭', 'Pinned · click outside or press Esc') }}
            </p>
          </div>
        </template>
      </div>
    </Teleport>
  </UserShell>
</template>

<script setup lang="ts">
import { useSkeleton } from '@/composables/useSkeleton'
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { PopoverClose, PopoverContent, PopoverPortal, PopoverRoot, PopoverTrigger } from 'reka-ui'
import UserShell from '@/theme/components/shell/UserShell.vue'
import ChannelFilterFields from '@/theme/components/user/channels/ChannelFilterFields.vue'
import Icon from '@/theme/components/icons/Icon.vue'
import EmptyState from '@/theme/components/common/EmptyState.vue'
import PlatformIcon from '@/theme/components/common/PlatformIcon.vue'
import ProviderIcon from '@/theme/components/icons/ProviderIcon.vue'
import ModelIcon from '@/theme/components/common/ModelIcon.vue'
import userChannelsAPI, {
  type UserAvailableChannel,
  type UserAvailableGroup,
  type UserChannelPlatformSection,
  type UserSupportedModel,
  type UserSupportedModelPricing,
} from '@/api/channels'
import { useBoundaryFloating } from '@/composables/useBoundaryFloating'
import userGroupsAPI from '@/api/groups'
import { useAppStore } from '@/stores/app'
import { extractApiErrorMessage } from '@/utils/apiError'
import { platformLabel, platformAccentColor } from '@/utils/platformColors'
import { formatScaled, resolveIntervalPrices } from '@/utils/pricing'
import { getPlatformSpec } from '@/constants/platformCatalog'
import { hasPeakRate as groupHasPeakRate, formatPeakRateWindow, serverTimezoneLabel } from '@/utils/peak-rate'
import { useMiscCopy } from '@/composables/copy/misc'
import { useClipboard } from '@/composables/useClipboard'
import type { GroupPlatform } from '@/types'

const { t, locale } = useI18n()
const { c } = useMiscCopy()
const { copyToClipboard } = useClipboard()
const appStore = useAppStore()

const isZh = computed(() => {
  const raw = (locale as unknown as { value?: unknown })?.value ?? locale
  return String(raw ?? '').toLowerCase().startsWith('zh')
})
function lc(zh: string, en: string): string {
  return isZh.value ? zh : en
}

/* ---- 模型价格：hover / focus 预览，点击固定 ---- */
/** 可用渠道分组会附带展示用 description；API 类型尚未登记该可选字段 */
type AvailableGroup = UserAvailableGroup & { description?: string }

interface PricingGroupOption extends AvailableGroup {
  rate: number
}

interface PricingItem {
  key: string
  label: string
  value: number
  kind: 'token' | 'request'
}

interface PricingSource {
  input_price: number | null
  output_price: number | null
  cache_write_price: number | null
  cache_write_1h_price?: number | null
  cache_write_12h_price?: number | null
  cache_read_price: number | null
  image_input_price?: number | null
  image_output_price?: number | null
  per_request_price: number | null
}

interface GroupTipState {
  group: AvailableGroup
  card: CardEntry
}

const pricingModel = ref<{ model: UserSupportedModel; section: UserChannelPlatformSection } | null>(null)
const pricingTrigger = ref<HTMLElement | null>(null)
const pricingPinned = ref(false)
const pricingOpenKey = ref('')
const pricingHovered = ref(false)
const pricingCopied = ref(false)
/** 浮层里选中的分组；null 表示默认展示最低倍率的分组 */
const pricingGroupId = ref<number | null>(null)
let pricingHideTimer: ReturnType<typeof setTimeout> | null = null
let pricingCopiedTimer: ReturnType<typeof setTimeout> | null = null

const {
  floatingRef: pricingEl,
  position: pricingPosition,
  maxHeight: pricingMaxHeight,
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
  overflowY: pricingMaxHeight.value ? 'auto' : '',
}))

/* ---- 分组描述：hover / focus 预览，点击固定 ---- */
const groupTipState = ref<GroupTipState | null>(null)
const groupTipTrigger = ref<HTMLElement | null>(null)
const groupTipPinned = ref(false)
const groupTipHovered = ref(false)
const groupTipOpenKey = ref('')
let groupTipHideTimer: ReturnType<typeof setTimeout> | null = null

const {
  floatingRef: groupTipEl,
  position: groupTipPosition,
} = useBoundaryFloating(groupTipTrigger, {
  placement: 'bottom-start',
  offsetPx: 8,
})

const groupTipStyle = computed<Record<string, string>>(() => ({
  position: 'fixed',
  top: groupTipPosition.value.y + 'px',
  left: groupTipPosition.value.x + 'px',
}))

const groupTipAccent = computed(() => (
  groupTipState.value
    ? platformAccentColor(displayPlatform(groupTipState.value.card.section))
    : 'var(--st-brand)'
))

const groupTipRate = computed(() => {
  const state = groupTipState.value
  return state ? rateOf(state.group.id, state.group.rate_multiplier) : 1
})

function pricingKey(card: CardEntry, model: UserSupportedModel): string {
  return card.key + '::' + model.name
}

function isPricingOpen(card: CardEntry, model: UserSupportedModel): boolean {
  return pricingOpenKey.value === pricingKey(card, model)
}

function showPricing(event: Event, card: CardEntry, model: UserSupportedModel) {
  if (groupTipState.value) hideGroupTip()
  cancelScheduledHide()
  pricingTrigger.value = event.currentTarget as HTMLElement | null
  pricingModel.value = { model, section: card.section }
  pricingOpenKey.value = pricingKey(card, model)
  pricingGroupId.value = null
  pricingCopied.value = false
  if (pricingCopiedTimer) {
    clearTimeout(pricingCopiedTimer)
    pricingCopiedTimer = null
  }
}

function hidePricing() {
  cancelScheduledHide()
  pricingHovered.value = false
  pricingModel.value = null
  pricingTrigger.value = null
  pricingPinned.value = false
  pricingOpenKey.value = ''
  pricingGroupId.value = null
  pricingCopied.value = false
  if (pricingCopiedTimer) {
    clearTimeout(pricingCopiedTimer)
    pricingCopiedTimer = null
  }
}

function cancelScheduledHide() {
  if (!pricingHideTimer) return
  clearTimeout(pricingHideTimer)
  pricingHideTimer = null
}

/** 给鼠标留一点时间从标签移入浮层（两者之间有 8px 间距）。 */
function scheduleHide() {
  if (pricingPinned.value || pricingHovered.value) return
  cancelScheduledHide()
  pricingHideTimer = setTimeout(() => {
    pricingHideTimer = null
    if (!pricingPinned.value && !pricingHovered.value) hidePricing()
  }, 160)
}

function onModelEnter(event: Event, card: CardEntry, model: UserSupportedModel) {
  if (pricingPinned.value) return
  showPricing(event, card, model)
}

function onModelFocus(event: Event, card: CardEntry, model: UserSupportedModel) {
  showPricing(event, card, model)
}

function onModelLeave() {
  scheduleHide()
}

function onPricingEnter() {
  pricingHovered.value = true
  cancelScheduledHide()
}

function onPricingLeave() {
  pricingHovered.value = false
  scheduleHide()
}

async function copyPricingName() {
  const name = pricingModel.value?.model.name
  if (!name) return
  const ok = await copyToClipboard(name, lc('已复制', 'Copied'), { silent: true })
  if (!ok) return
  pricingCopied.value = true
  if (pricingCopiedTimer) clearTimeout(pricingCopiedTimer)
  pricingCopiedTimer = setTimeout(() => {
    pricingCopied.value = false
    pricingCopiedTimer = null
  }, 1800)
}

function onModelClick(event: Event, card: CardEntry, model: UserSupportedModel) {
  if (pricingPinned.value && isPricingOpen(card, model)) {
    hidePricing()
    return
  }
  showPricing(event, card, model)
  pricingPinned.value = true
}

function groupTipKey(card: CardEntry, group: AvailableGroup): string {
  return card.key + '::group::' + group.id
}

function isGroupTipOpen(card: CardEntry, group: AvailableGroup): boolean {
  return groupTipOpenKey.value === groupTipKey(card, group)
}

function showGroupTip(event: Event, card: CardEntry, group: AvailableGroup) {
  if (pricingModel.value) hidePricing()
  cancelGroupTipHide()
  groupTipTrigger.value = event.currentTarget as HTMLElement | null
  groupTipState.value = { group, card }
  groupTipOpenKey.value = groupTipKey(card, group)
}

function hideGroupTip() {
  cancelGroupTipHide()
  groupTipHovered.value = false
  groupTipState.value = null
  groupTipTrigger.value = null
  groupTipPinned.value = false
  groupTipOpenKey.value = ''
}

function cancelGroupTipHide() {
  if (!groupTipHideTimer) return
  clearTimeout(groupTipHideTimer)
  groupTipHideTimer = null
}

/** 给鼠标留一点时间从分组标签移入浮层（两者之间有 8px 间距）。 */
function scheduleGroupTipHide() {
  if (groupTipPinned.value || groupTipHovered.value) return
  cancelGroupTipHide()
  groupTipHideTimer = setTimeout(() => {
    groupTipHideTimer = null
    if (!groupTipPinned.value && !groupTipHovered.value) hideGroupTip()
  }, 160)
}

function onGroupEnter(event: Event, card: CardEntry, group: AvailableGroup) {
  if (groupTipPinned.value) return
  showGroupTip(event, card, group)
}

function onGroupFocus(event: Event, card: CardEntry, group: AvailableGroup) {
  showGroupTip(event, card, group)
}

function onGroupLeave() {
  scheduleGroupTipHide()
}

function onGroupTipEnter() {
  groupTipHovered.value = true
  cancelGroupTipHide()
}

function onGroupTipLeave() {
  groupTipHovered.value = false
  scheduleGroupTipHide()
}

function onGroupClick(event: Event, card: CardEntry, group: AvailableGroup) {
  if (groupTipPinned.value && isGroupTipOpen(card, group)) {
    hideGroupTip()
    return
  }
  showGroupTip(event, card, group)
  groupTipPinned.value = true
}

function onDocumentPointerDown(event: PointerEvent) {
  const target = event.target as Node | null
  if (!target) return
  if (pricingPinned.value && !pricingEl.value?.contains(target) && !pricingTrigger.value?.contains(target)) {
    hidePricing()
  }
  if (groupTipPinned.value && !groupTipEl.value?.contains(target) && !groupTipTrigger.value?.contains(target)) {
    hideGroupTip()
  }
}

function onDocumentKeydown(event: KeyboardEvent) {
  if (event.key !== 'Escape') return
  if (groupTipState.value) {
    const trigger = groupTipTrigger.value
    hideGroupTip()
    // 关闭后把焦点还给页面，避免标签保留 :focus-visible 的强调描边。
    if (trigger && document.activeElement === trigger) trigger.blur()
  }
  if (pricingModel.value) {
    const trigger = pricingTrigger.value
    hidePricing()
    if (trigger && document.activeElement === trigger) trigger.blur()
  }
}

const pricingModeLabel = computed(() => {
  const pricing = pricingModel.value?.model.pricing
  return pricing ? billingModeText(pricing.billing_mode) : ''
})

const billingModeIcon = computed(() => {
  switch (pricingModel.value?.model.pricing?.billing_mode) {
    case 'image': return 'sparkles'
    case 'video': return 'play'
    case 'per_request': return 'calculator'
    default: return 'cpu'
  }
})

const pricingUnitSuffix = computed(() => (
  pricingModel.value?.model.pricing?.billing_mode === 'token' ? '/1M' : ''
))

function rateTone(rate: number): string {
  if (rate > 1) return 'is-up'
  if (rate < 1) return 'is-down'
  return ''
}

const rateToneClass = computed(() => rateTone(activeRate.value))

const pricingGroups = computed<PricingGroupOption[]>(() => {
  const section = pricingModel.value?.section
  if (!section) return []
  return [...section.groups]
    .map(group => ({ ...group, rate: rateOf(group.id, group.rate_multiplier) }))
    .sort((a, b) => a.rate - b.rate || a.name.localeCompare(b.name, isZh.value ? 'zh-CN' : 'en'))
})

const activeGroup = computed<PricingGroupOption | null>(() => (
  pricingGroups.value.find(group => group.id === pricingGroupId.value) ?? pricingGroups.value[0] ?? null
))

const activeRate = computed(() => activeGroup.value?.rate ?? 1)

function selectPricingGroup(id: number) {
  pricingGroupId.value = id
}

function groupOptionTitle(group: PricingGroupOption): string {
  const parts = [`${group.name} · ×${formatRate(group.rate)}`]
  if (group.is_exclusive) parts.push(lc('专属分组', 'Exclusive group'))
  if (group.subscription_type === 'subscription') parts.push(lc('订阅分组', 'Subscription group'))
  if (groupHasPeakRate(group)) {
    parts.push(`${lc('峰值', 'Peak')} ×${formatRate(group.peak_rate_multiplier)} · ${peakRateTitle(group)}`)
  }
  return parts.join(' · ')
}

function buildPricingItems(pricing: UserSupportedModelPricing, source: PricingSource): PricingItem[] {
  const items: PricingItem[] = []
  const push = (key: string, label: string, value: number | null | undefined, kind: PricingItem['kind']) => {
    if (value == null || !Number.isFinite(value)) return
    items.push({ key, label, value, kind })
  }
  const mode = pricing.billing_mode
  if (mode === 'image') {
    push('imageOutput', t('availableChannels.pricing.imageOutputPrice'), source.image_output_price ?? source.per_request_price, 'request')
    return items
  }
  if (mode === 'video') {
    push('video', t('availableChannels.pricing.videoPrice'), source.per_request_price, 'request')
    return items
  }
  if (mode === 'per_request') {
    push('request', t('availableChannels.pricing.perRequestPrice'), source.per_request_price, 'request')
    return items
  }
  push('input', t('availableChannels.pricing.inputPrice'), source.input_price, 'token')
  push('output', t('availableChannels.pricing.outputPrice'), source.output_price, 'token')
  push('cacheWrite5m', t('availableChannels.pricing.cacheWrite5mPrice'), source.cache_write_price, 'token')
  push('cacheWrite1h', t('availableChannels.pricing.cacheWrite1hPrice'), source.cache_write_1h_price, 'token')
  push('cacheWrite12h', t('availableChannels.pricing.cacheWrite12hPrice'), source.cache_write_12h_price, 'token')
  push('cacheRead', t('availableChannels.pricing.cacheReadPrice'), source.cache_read_price, 'token')
  if (source.image_input_price != null && source.image_input_price > 0) {
    push('imageInput', t('availableChannels.pricing.imageInputPrice'), source.image_input_price, 'token')
  }
  if (source.image_output_price != null && source.image_output_price > 0) {
    push('imageOutput', t('availableChannels.pricing.imageOutputPrice'), source.image_output_price, 'token')
  }
  return items
}

const pricingItems = computed<PricingItem[]>(() => {
  const pricing = pricingModel.value?.model.pricing
  if (!pricing) return []
  if (pricing.billing_mode !== 'token') return buildPricingItems(pricing, pricing)
  // 与模型详情页一致：Token 价格展示基础档
  const baseTier = [...(pricing.intervals ?? [])].sort((a, b) => a.min_tokens - b.min_tokens)[0]
  const source = baseTier ? { ...pricing, ...resolveIntervalPrices(baseTier, pricing) } : pricing
  return buildPricingItems(pricing, source)
})

function formatPricingLine(item: Pick<PricingItem, 'value' | 'kind'>, rate: number): string {
  return item.kind === 'token'
    ? formatScaled(item.value * rate, 1_000_000, 2)
    : formatScaled(item.value * rate, 1, 2)
}

function billingModeText(mode: string | null | undefined): string {
  switch (mode) {
    case 'per_request':
      return t('availableChannels.pricing.billingModePerRequest')
    case 'image':
      return t('availableChannels.pricing.billingModeImage')
    case 'video':
      return t('availableChannels.pricing.billingModeVideo')
    default:
      return t('availableChannels.pricing.billingModeToken')
  }
}

const channels = ref<UserAvailableChannel[]>([])
const userGroupRates = ref<Record<number, number>>({})
const groupRatesFailed = ref(false)
const loading = ref(false)
const loadError = ref(false)
const searchQuery = ref('')
const filtersOpen = ref(false)

const { showSkeleton } = useSkeleton(computed(() => loading.value && channels.value.length === 0))

interface CardEntry {
  key: string
  channel: UserAvailableChannel
  section: UserChannelPlatformSection
}

/**
 * 搜索过滤（沿用原规则）：
 * - 命中渠道名/描述 → 保留整个渠道的所有平台
 * - 否则按 platform/group/model 匹配，只保留命中的平台子视图
 */
const searchedCards = computed<CardEntry[]>(() => {
  const q = searchQuery.value.trim().toLowerCase()
  const cards: CardEntry[] = []
  for (const channel of channels.value) {
    const channelHit = channel.name.toLowerCase().includes(q) || (channel.description || '').toLowerCase().includes(q)
    for (const section of channel.platforms) {
      const sectionHit = !q
        || channelHit
        || section.platform.toLowerCase().includes(q)
        || section.groups.some(group => group.name.toLowerCase().includes(q))
        || section.supported_models.some(model => model.name.toLowerCase().includes(q))
      if (!sectionHit) continue
      cards.push({ key: channel.name + '::' + section.platform, channel, section })
    }
  }
  return cards
})

const platformFilter = ref<string>('all')
const groupFilter = ref<number | 'all'>('all')

/**
 * 后端部分国模分组（如 GM1/GM2/GM3）把 platform 配成了 openai。
 * 这类分组只能按实际支持的模型名识别，并归入“国模”筛选。
 */
const DOMESTIC_MODEL_PATTERN = /^(deepseek|kimi|moonshot|glm|zhipu|minimax|qwen|hunyuan|doubao|ernie|baichuan|step[-_]|spark|yi[-_])/i

function isDomesticModelName(name: string): boolean {
  return DOMESTIC_MODEL_PATTERN.test(name.trim().replace(/^(?:\[[^\]]*]\s*)+/, ''))
}

function isDomesticSection(section: UserChannelPlatformSection): boolean {
  if (getPlatformSpec(section.platform)?.cn_provider) return true
  if (section.groups.some(group => /\bGM\d*\b|国模/i.test(group.name))) return true
  if (!section.supported_models.length) return false
  return section.supported_models.every(model => isDomesticModelName(model.name))
}

/** GM 国模分组在接口里是 openai 平台，展示与筛选时归并为“国模”。 */
function displayPlatform(section: UserChannelPlatformSection): string {
  return section.platform === 'openai' && isDomesticSection(section) ? 'domestic' : section.platform
}

function displayPlatformLabel(section: UserChannelPlatformSection): string {
  return displayPlatform(section) === 'domestic' ? lc('国模', 'Chinese AI') : platformLabel(section.platform)
}

function rateOf(groupId: number, fallback: number): number {
  const rate = userGroupRates.value[groupId]
  return typeof rate === 'number' ? rate : fallback
}

function formatRate(rate: number): string {
  return Number.isInteger(rate) ? String(rate) : String(Math.round(rate * 100) / 100)
}

type FilterKey = 'platform' | 'group'

function cardMatches(card: CardEntry, skip?: FilterKey): boolean {
  const groups = card.section.groups
  if (skip !== 'platform' && platformFilter.value !== 'all' && displayPlatform(card.section) !== platformFilter.value) return false
  if (skip !== 'group' && groupFilter.value !== 'all' && !groups.some(group => group.id === groupFilter.value)) return false
  return true
}

const filteredCards = computed(() => searchedCards.value.filter(card => cardMatches(card)))

/**
 * 计数 = 点击该选项后会看到的结果数：
 * 与另一个筛选组合为空时，点击会清空另一项，所以按「清空后」的数量算。
 */
function platformChipCount(value: string): number {
  const cards = searchedCards.value.filter(card => displayPlatform(card.section) === value)
  const groupId = groupFilter.value
  if (groupId === 'all') return cards.length
  const compatible = cards.some(card => card.section.groups.some(group => group.id === groupId))
  return compatible ? cards.filter(card => card.section.groups.some(group => group.id === groupId)).length : cards.length
}

function groupChipCount(groupId: number): number {
  const cards = searchedCards.value.filter(card => card.section.groups.some(group => group.id === groupId))
  const platform = platformFilter.value
  if (platform === 'all') return cards.length
  const compatible = cards.some(card => displayPlatform(card.section) === platform)
  return compatible ? cards.filter(card => displayPlatform(card.section) === platform).length : cards.length
}

const platformOptions = computed(() => {
  const buckets = new Map<string, { value: string; label: string; icon: GroupPlatform }>()
  for (const card of searchedCards.value) {
    const value = displayPlatform(card.section)
    if (buckets.has(value)) continue
    buckets.set(value, {
      value,
      label: value === 'domestic' ? lc('国模', 'Chinese AI') : platformLabel(value),
      icon: (value === 'domestic' ? 'deepseek' : value) as GroupPlatform,
    })
  }
  return [...buckets.values()]
    .sort((a, b) => a.label.localeCompare(b.label, isZh.value ? 'zh-CN' : 'en'))
    .map(option => ({
      ...option,
      count: platformChipCount(option.value),
    }))
})

const platformAllCount = computed(() => {
  const groupId = groupFilter.value
  return groupId === 'all'
    ? searchedCards.value.length
    : searchedCards.value.filter(card => card.section.groups.some(group => group.id === groupId)).length
})

const allGroupOptions = computed(() => {
  const map = new Map<number, UserAvailableGroup>()
  for (const card of searchedCards.value) {
    for (const group of card.section.groups) {
      if (!map.has(group.id)) map.set(group.id, group)
    }
  }
  return [...map.values()]
    .map(group => ({
      id: group.id,
      name: group.name,
      platform: group.platform,
      rate: rateOf(group.id, group.rate_multiplier),
    }))
    .sort((a, b) => a.name.localeCompare(b.name, isZh.value ? 'zh-CN' : 'en'))
})

const groupOptions = computed(() => allGroupOptions.value.map(option => ({
  ...option,
  count: groupChipCount(option.id),
})))

const groupAllCount = computed(() => (platformFilter.value === 'all'
  ? searchedCards.value.length
  : searchedCards.value.filter(card => displayPlatform(card.section) === platformFilter.value).length))

// 数据刷新或搜索词变化后，如果已选项已经不存在，回到"全部"，避免停在不可能命中的筛选状态。
watch(platformOptions, (options) => {
  if (platformFilter.value === 'all') return
  const current = options.find(option => option.value === platformFilter.value)
  if (!current || current.count === 0) platformFilter.value = 'all'
})

watch(groupOptions, (options) => {
  if (groupFilter.value === 'all') return
  const current = options.find(option => option.id === groupFilter.value)
  if (!current || current.count === 0) groupFilter.value = 'all'
})

const hasActiveFilters = computed(
  () => Boolean(searchQuery.value.trim()) || platformFilter.value !== 'all' || groupFilter.value !== 'all',
)

function resetFilters() {
  searchQuery.value = ''
  platformFilter.value = 'all'
  groupFilter.value = 'all'
}

/**
 * 平台与分组是两个独立筛选：切换其中一个时保留仍然成立的另一个；
 * 组合为空则把另一个回到「全部」，避免出现点了没反应的禁用按钮。
 */
function selectPlatform(value: string) {
  platformFilter.value = value
  if (groupFilter.value === 'all') return
  const groupId = groupFilter.value
  const stillVisible = searchedCards.value.some(card =>
    displayPlatform(card.section) === value && card.section.groups.some(group => group.id === groupId),
  )
  if (!stillVisible) groupFilter.value = 'all'
}

function selectGroup(value: number | 'all') {
  groupFilter.value = value
  if (value === 'all' || platformFilter.value === 'all') return
  const stillVisible = searchedCards.value.some(card =>
    displayPlatform(card.section) === platformFilter.value && card.section.groups.some(group => group.id === value),
  )
  if (!stillVisible) platformFilter.value = 'all'
}

function peakRateTitle(group: UserAvailableGroup): string {
  return formatPeakRateWindow(group, serverTimezoneLabel(appStore.cachedPublicSettings?.server_utc_offset))
}

function sortedGroups(groups: UserAvailableGroup[]): UserAvailableGroup[] {
  return [...groups].sort((a, b) => a.name.localeCompare(b.name, isZh.value ? 'zh-CN' : 'en'))
}

const MODEL_FOLD_LIMIT = 8
const expandedCards = ref<Set<string>>(new Set())

function isExpanded(card: CardEntry): boolean {
  return expandedCards.value.has(card.key)
}

function toggleModels(card: CardEntry) {
  const next = new Set(expandedCards.value)
  if (next.has(card.key)) next.delete(card.key)
  else next.add(card.key)
  expandedCards.value = next
}

function visibleModels(card: CardEntry): UserSupportedModel[] {
  if (isExpanded(card) || card.section.supported_models.length <= MODEL_FOLD_LIMIT) return card.section.supported_models
  return card.section.supported_models.slice(0, MODEL_FOLD_LIMIT)
}

async function loadChannels() {
  loading.value = true
  loadError.value = false
  try {
    const [list, rates] = await Promise.all([
      userChannelsAPI.getAvailable(),
      userGroupsAPI.getUserGroupRates().catch((err: unknown) => {
        console.error('Failed to load user group rates:', err)
        groupRatesFailed.value = true
        return {} as Record<number, number>
      }),
    ])
    channels.value = list
    userGroupRates.value = rates
    groupRatesFailed.value = false
  } catch (err: unknown) {
    loadError.value = true
    appStore.showError(extractApiErrorMessage(err, t('common.error')))
  } finally {
    loading.value = false
  }
}

onMounted(() => {
  loadChannels()
  document.addEventListener('pointerdown', onDocumentPointerDown, true)
  document.addEventListener('keydown', onDocumentKeydown)
})

onBeforeUnmount(() => {
  cancelScheduledHide()
  cancelGroupTipHide()
  if (pricingCopiedTimer) clearTimeout(pricingCopiedTimer)
  document.removeEventListener('pointerdown', onDocumentPointerDown, true)
  document.removeEventListener('keydown', onDocumentKeydown)
})
</script>

<style scoped>
.ch { padding-top: clamp(10px, 1.2vw, 16px); }
.ch__layout {
  display: grid;
  grid-template-columns: 268px minmax(0, 1fr);
  align-items: start;
  gap: 18px;
}

/* ---- 左侧筛选 ---- */
.ch__filters {
  --ch-filter-top: var(--cc-desktop-top, 14px);
  position: sticky;
  top: var(--ch-filter-top);
  display: flex;
  flex-direction: column;
  gap: 14px;
  /* 占满视口剩余高度，底边与左侧栏对齐；内容超出时整栏滚动。 */
  height: calc(100dvh - var(--ch-filter-top) - var(--cc-top-inset, 14px));
  padding: 16px;
  overflow-y: auto;
}

.ch__filters-copy { display: flex; flex-direction: column; gap: 3px; min-width: 0; }
.ch__filters-title { color: var(--st-ink); font-size: 0.92rem; font-weight: 700; letter-spacing: -0.01em; }
.ch__filters-sub { color: var(--st-ink-2); font-size: 0.75rem; line-height: 1.45; }
.ch__reset {
  display: inline-flex;
  flex: none;
  align-items: center;
  gap: 4px;
  padding: 4px 7px;
  border: 1px solid var(--st-line);
  border-radius: 8px;
  background: var(--st-bg-soft);
  color: var(--st-ink-2);
  font-size: 0.7rem;
  cursor: pointer;
}
.ch__reset:hover { color: var(--st-ink); border-color: var(--st-line-2); }
.ch__filters-body { display: flex; flex: 1 1 auto; flex-direction: column; gap: 17px; min-height: 0; }

/* 移动端筛选菜单：Reka Popover，锚定在「筛选」按钮上 */
.ch-filter-popover {
  z-index: 80;
  display: flex;
  flex-direction: column;
  gap: 15px;
  width: min(340px, calc(100vw - 24px));
  max-height: min(70dvh, 520px);
  overflow: hidden;
  padding: 14px;
  border: 1px solid var(--st-line);
  border-radius: var(--st-r-md);
  background: var(--st-bg);
  box-shadow: var(--st-shadow-3);
}
.ch-filter-popover:focus { outline: none; }

.ch-filter-popover__copy { display: flex; flex-direction: column; gap: 3px; min-width: 0; }
.ch-filter-popover__title { color: var(--st-ink); font-size: 0.92rem; font-weight: 700; }
.ch-filter-popover__sub { color: var(--st-ink-3); font-size: 0.72rem; line-height: 1.45; }
.ch-filter-popover__close {
  display: inline-grid;
  flex: none;
  place-items: center;
  width: 30px;
  height: 30px;
  border: 1px solid var(--st-line);
  border-radius: 8px;
  background: var(--st-bg-soft);
  color: var(--st-ink-2);
  cursor: pointer;
}
.ch-filter-popover__close:hover { color: var(--st-ink); border-color: var(--st-line-2); }
.ch-filter-popover__close:focus-visible { outline: 2px solid var(--st-brand); outline-offset: 2px; }

/* ---- 右侧主区 ---- */
.ch__main { min-width: 0; }
.ch__toolbar { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 10px 14px; margin-bottom: 14px; }

.ch__count { color: var(--st-ink); font-size: 0.9rem; font-weight: 650; }
.ch__hint { color: var(--st-ink-2); font-size: 0.74rem; }
.ch__tools { display: flex; align-items: center; gap: 8px; min-width: 0; }
.ch__search {
  display: flex;
  align-items: center;
  gap: 8px;
  width: min(34vw, 300px);
  min-width: 190px;
  min-height: 40px;
  padding-inline: 12px;
  border: 1px solid var(--st-line);
  border-radius: var(--st-r-sm);
  background: var(--st-bg);
  color: var(--st-ink-3);
}
.ch__search:focus-within { border-color: var(--st-brand); box-shadow: 0 0 0 3px var(--st-brand-soft); }
.ch__search input { flex: 1; min-width: 0; height: 100%; border: 0; outline: none; background: transparent; color: var(--st-ink); font-size: 0.84rem; }
.ch__search input::placeholder { color: var(--st-ink-3); }
.ch__refresh { flex: none; width: 40px; min-height: 40px; padding: 0; border-radius: var(--st-r-sm); }
.ch__filters-toggle { display: none; }
.ch__spin { animation: ch-spin 900ms linear infinite; }
@keyframes ch-spin { to { transform: rotate(360deg); } }

/* ---- 卡片瀑布流：列数随宽度自适应，卡片按列补位，不按行等高留空 ---- */
.ch__grid { column-width: 320px; column-gap: 14px; }
.ch-card {
  display: flex;
  flex-direction: column;
  gap: 14px;
  width: 100%;
  min-width: 0;
  margin-bottom: 14px;
  padding: 16px;
  break-inside: avoid;
  transition: border-color var(--st-t) var(--st-ease), box-shadow var(--st-t) var(--st-ease);
}
.ch-card:hover { border-color: var(--st-line-2); box-shadow: var(--st-shadow-2), var(--st-edge); }
.ch-card--sk { pointer-events: none; }
.ch-card__head { display: flex; align-items: flex-start; gap: 10px; min-width: 0; }
.ch-card__icon {
  display: grid;
  place-items: center;
  flex: none;
  width: 38px;
  height: 38px;
  border: 1px solid color-mix(in srgb, var(--accent) 26%, var(--st-line));
  border-radius: 11px;
  background: color-mix(in srgb, var(--accent) 10%, var(--st-bg-soft));
  color: var(--accent);
}
.ch-card__domestic-mark {
  font-size: 16px;
  font-weight: 700;
  line-height: 1;
}
.ch-card__title { display: flex; flex: 1 1 auto; flex-direction: column; gap: 4px; min-width: 0; }
.ch-card__name-line { display: flex; align-items: center; flex-wrap: wrap; gap: 6px 8px; min-width: 0; }
.ch-card__name-line h2 {
  min-width: 0;
  margin: 0;
  overflow: hidden;
  color: var(--st-ink);
  font-size: 1rem;
  font-weight: 650;
  letter-spacing: -0.015em;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.ch-card__platform {
  flex: none;
  padding: 2px 7px;
  border: 1px solid color-mix(in srgb, var(--accent) 30%, var(--st-line));
  border-radius: 6px;
  background: color-mix(in srgb, var(--accent) 8%, var(--st-bg));
  color: var(--st-ink-2);
  font-size: 0.66rem;
  font-weight: 600;
}
.ch-card__desc {
  display: -webkit-box;
  margin: 0;
  overflow: hidden;
  color: var(--st-ink-2);
  font-size: 0.78rem;
  line-height: 1.5;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  overflow-wrap: anywhere;
}
.ch-card__section { display: flex; flex-direction: column; gap: 7px; min-width: 0; }
.ch-card__section--models { padding-top: 12px; border-top: 1px solid var(--st-line); }
.ch-card__section-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
.ch-card__section-label { color: var(--st-ink-2); font-size: 0.66rem; font-weight: 600; letter-spacing: 0.08em; text-transform: uppercase; }
.ch-card__section-count { color: var(--st-ink-2); font-size: 0.72rem; }
.ch-card__groups { display: flex; flex-wrap: wrap; gap: 5px; min-width: 0; }
.ch-card__muted { margin: 0; color: var(--st-ink-2); font-size: 0.78rem; }

.ch-group {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  max-width: 100%;
  padding: 3px 5px 3px 7px;
  border: 1px solid color-mix(in srgb, var(--accent) 26%, var(--st-line));
  border-radius: 8px;
  background: color-mix(in srgb, var(--accent) 7%, var(--st-bg-soft));
  color: var(--st-ink-2);
  font-family: inherit;
  font-size: 0.75rem;
  line-height: 1.4;
  text-align: start;
  cursor: pointer;
  transition: border-color var(--st-t-fast) var(--st-ease), background-color var(--st-t-fast) var(--st-ease),
    color var(--st-t-fast) var(--st-ease), box-shadow var(--st-t-fast) var(--st-ease);
}
.ch-group:hover,
.ch-group:focus-visible,
.ch-group--open {
  border-color: color-mix(in srgb, var(--accent) 55%, var(--st-line));
  background: color-mix(in srgb, var(--accent) 12%, var(--st-bg-soft));
  color: var(--st-ink);
}
.ch-group:focus-visible {
  outline: 2px solid color-mix(in srgb, var(--accent) 55%, transparent);
  outline-offset: 2px;
}
.ch-group--pinned {
  border-color: color-mix(in srgb, var(--accent) 70%, var(--st-line));
  box-shadow: 0 0 0 2px color-mix(in srgb, var(--accent) 20%, transparent);
}
.ch-group__dot { flex: none; width: 5px; height: 5px; border-radius: 50%; background: var(--accent); }
.ch-group__name { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ch-group__tag {
  flex: none;
  padding: 0 4px;
  border: 1px solid var(--st-line);
  border-radius: 4px;
  color: var(--st-ink-2);
  font-size: 0.6rem;
  font-weight: 600;
  line-height: 1.6;
  white-space: nowrap;
}
.ch-group__tag--exclusive {
  border-color: color-mix(in srgb, var(--st-brand) 45%, var(--st-line));
  background: var(--st-brand-soft);
  color: var(--st-brand-text);
}
.ch-group__tag--peak {
  border-color: color-mix(in srgb, var(--st-warn) 45%, var(--st-line));
  background: var(--st-warn-soft);
  color: var(--st-warn);
}
.ch-group__rate {
  flex: none;
  padding: 0 5px;
  border-radius: 5px;
  background: color-mix(in srgb, var(--accent) 18%, transparent);
  color: var(--accent);
  font-size: 0.66rem;
  font-weight: 700;
}

/* ---- 分组描述浮层（hover / click） ---- */
.ch__group-tip {
  z-index: 100000029;
  width: 280px;
  max-width: calc(100vw - 24px);
  border: 1px solid var(--st-line);
  border-radius: var(--st-r-md);
  background: var(--st-bg);
  box-shadow: var(--st-shadow-3);
  overflow: hidden;
  pointer-events: auto;
}
.ch__group-tip-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 10px;
  padding: 11px 12px 10px;
  border-bottom: 1px solid var(--st-line);
  background: var(--st-bg-soft);
}
.ch__group-tip-title {
  display: flex;
  flex: 1 1 auto;
  align-items: center;
  flex-wrap: wrap;
  gap: 5px 6px;
  min-width: 0;
}
.ch__group-tip-dot {
  flex: none;
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: var(--accent);
  box-shadow: 0 0 0 3px color-mix(in srgb, var(--accent) 18%, transparent);
}
.ch__group-tip-name {
  min-width: 0;
  overflow: hidden;
  color: var(--st-ink);
  font-size: 0.84rem;
  font-weight: 650;
  line-height: 1.35;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.ch__group-tip-body { display: flex; flex-direction: column; gap: 7px; padding: 11px 12px 12px; }
.ch__group-tip-desc { margin: 0; color: var(--st-ink-2); font-size: 0.78rem; line-height: 1.55; overflow-wrap: anywhere; }
.ch__group-tip-desc.is-empty { color: var(--st-ink-3); }
.ch__group-tip-peak { margin: 0; color: var(--st-warn); font-size: 0.68rem; line-height: 1.45; }
.ch__group-tip-hint {
  margin: 0;
  padding-top: 7px;
  border-top: 1px dashed var(--st-line);
  color: var(--st-brand-text);
  font-size: 0.66rem;
  font-weight: 600;
  line-height: 1.4;
}

.ch-card__models { display: flex; flex-wrap: wrap; gap: 5px; min-width: 0; }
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
.ch-model--more {
  border-color: transparent;
  background: transparent;
  color: var(--accent);
  font-family: inherit;
  font-size: 0.72rem;
  padding-inline: 4px;
}
.ch-model--more:hover {
  border-color: transparent;
  background: transparent;
  text-decoration: underline;
}

.ch__state { display: grid; justify-items: center; gap: 10px; padding: 36px 16px; text-align: center; color: var(--st-ink-3); font-size: 0.88rem; }
.ch__skel { display: block; border-radius: 6px; }
.ch__skel--title { width: min(100%, 150px); height: 18px; }
.ch__skel--desc { width: min(100%, 220px); height: 13px; }
.ch__skel--badge { flex: none; width: 52px; height: 22px; border-radius: 6px; }



/* ---- 模型价格浮层（hover / click） ---- */
.ch__pricing {
  z-index: 100000030;
  width: 380px;
  max-width: calc(100vw - 24px);
  border: 1px solid var(--st-line);
  border-radius: var(--st-r-md);
  background: var(--st-bg);
  box-shadow: var(--st-shadow-3);
  overflow: hidden;
  overscroll-behavior: contain;
  pointer-events: auto;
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

/* 费用：与模型详情弹窗同一套表格（类型 / 原价 / 当前价） */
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

@media (max-width: 480px) {
  .ch__pricing-head { gap: 12px; padding: 12px 12px 10px; }
  .ch__pricing-name { font-size: 0.82rem; }
  .ch__pricing-body { padding: 10px 12px 11px; }
}

@media (max-width: 1100px) {
  .ch__layout { grid-template-columns: 238px minmax(0, 1fr); gap: 14px; }
}

@media (max-width: 900px) {
  .ch__layout { grid-template-columns: minmax(0, 1fr); }
  .ch__filters { display: none; }
  .ch__filters-toggle { display: inline-flex; align-items: center; gap: 6px; min-height: 40px; padding-inline: 12px; }

  .ch__search { flex: 1 1 200px; width: auto; }
  .ch__tools { flex: 1 1 100%; }
}

@media (max-width: 640px) {
  .ch__toolbar { align-items: stretch; }
  .ch__tools { flex-wrap: wrap; }
  .ch__search { order: -1; flex-basis: 100%; }
  .ch__refresh, .ch__filters-toggle { min-height: 44px; }
  .ch__refresh { width: 44px; }
  .ch__grid { column-gap: 10px; }
  .ch-card { margin-bottom: 10px; padding: 13px; }
}
</style>
