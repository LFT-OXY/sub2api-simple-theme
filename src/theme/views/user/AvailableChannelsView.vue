<template>
  <UserShell>
    <section class="st-section--tight ch">
      <div class="st-shell ch__layout">
        <aside class="ch__filters st-card" data-tour="ch-filters">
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
          <header class="ch__toolbar" data-tour="ch-toolbar">
            <div class="flex flex-col gap-0.5">
              <span class="ch__count st-num" aria-live="polite">
                {{ filteredCards.length === 1
                  ? lc('1 个结果', '1 result')
                  : lc(`${filteredCards.length} 个结果`, `${filteredCards.length} results`) }}
              </span>
              <span class="ch__hint">{{ lc('悬停或点击模型，查看基准价与当前价', 'Hover or click a model to compare base price with your price') }}</span>
            </div>
            <div class="ch__tools">
              <label class="ch__search" data-tour="ch-search">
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
                  <button type="button" class="st-btn st-btn--quiet ch__filters-toggle" data-tour="ch-filters-toggle">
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

          <div v-else-if="filteredCards.length" class="ch__grid" data-tour="ch-cards">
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
                  <TooltipProvider :delay-duration="120" :skip-delay-duration="50" disable-hoverable-content>
                    <span
                      v-for="group in sortedGroups(card.section.groups)"
                      :key="group.id"
                      class="ch-group"
                      :style="{ '--accent': platformAccentColor(displayPlatform(card.section)) }"
                    >
                      <i class="ch-group__dot" aria-hidden="true"></i>
                      <span class="ch-group__name">{{ group.name }}</span>
                      <template v-for="badge in groupBadges(group)" :key="badge.key">
                        <TooltipRoot>
                          <TooltipTrigger as-child>
                            <span
                              :class="['ch-group__tag', badge.className]"
                              tabindex="0"
                            >{{ badge.label }}</span>
                          </TooltipTrigger>
                          <TooltipPortal>
                            <TooltipContent
                              class="ch__group-tip"
                              side="bottom"
                              :side-offset="5"
                              :collision-padding="12"
                            >
                              {{ badge.description }}
                              <TooltipArrow class="ch__group-tip-arrow" :width="10" :height="5" />
                            </TooltipContent>
                          </TooltipPortal>
                        </TooltipRoot>
                      </template>
                      <TooltipRoot>
                        <TooltipTrigger as-child>
                          <b class="ch-group__rate st-num" tabindex="0">{{ formatRate(rateOf(group.id, group.rate_multiplier)) }}x</b>
                        </TooltipTrigger>
                        <TooltipPortal>
                          <TooltipContent
                            class="ch__group-tip"
                            side="bottom"
                            :side-offset="5"
                            :collision-padding="12"
                          >
                            {{ groupRateDescription(group) }}
                            <TooltipArrow class="ch__group-tip-arrow" :width="10" :height="5" />
                          </TooltipContent>
                        </TooltipPortal>
                      </TooltipRoot>
                    </span>
                  </TooltipProvider>
                </div>
                <p v-else class="ch-card__muted">{{ lc('暂无可用分组', 'No groups') }}</p>
              </div>

              <div class="ch-card__section ch-card__section--models">
                <div class="ch-card__section-head">
                  <span class="ch-card__section-label">{{ lc('支持模型', 'Supported models') }}</span>
                  <span class="ch-card__section-count st-num">{{ card.section.supported_models.length }}</span>
                </div>
                <div v-if="card.section.supported_models.length" class="ch-card__models">
                  <ModelPricingChip
                    v-for="model in visibleModels(card)"
                    :key="model.name"
                    :model="model"
                    :section="card.section"
                    :group-rates="userGroupRates"
                    :groups-failed="groupRatesFailed"
                    :rich-groups="richGroups"
                    :plaza-groups="plazaGroups"
                  />
                  <button
                    v-if="card.section.supported_models.length > MODEL_FOLD_LIMIT"
                    type="button"
                    class="ch-model--more"
                    :style="{ '--accent': platformAccentColor(displayPlatform(card.section)) }"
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

  </UserShell>
</template>

<script setup lang="ts">
import { useSkeleton } from '@/composables/useSkeleton'
import { computed, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import {
  PopoverClose, PopoverContent, PopoverPortal, PopoverRoot, PopoverTrigger,
  TooltipArrow, TooltipContent, TooltipPortal, TooltipProvider, TooltipRoot, TooltipTrigger,
} from 'reka-ui'
import UserShell from '@/theme/components/shell/UserShell.vue'
import ChannelFilterFields from '@/theme/components/user/channels/ChannelFilterFields.vue'
import ModelPricingChip from '@/theme/components/user/channels/ModelPricingChip.vue'
import Icon from '@/theme/components/icons/Icon.vue'
import EmptyState from '@/theme/components/common/EmptyState.vue'
import PlatformIcon from '@/theme/components/common/PlatformIcon.vue'
import userChannelsAPI, {
  type UserAvailableChannel,
  type UserAvailableGroup,
  type UserChannelPlatformSection,
  type UserSupportedModel,
} from '@/api/channels'
import userGroupsAPI from '@/api/groups'
import { getModelPlaza, type ModelPlazaGroup } from '@/api/modelPlaza'
import { useAppStore } from '@/stores/app'
import { extractApiErrorMessage } from '@/utils/apiError'
import { platformLabel, platformAccentColor } from '@/utils/platformColors'
import { hasPeakRate as groupHasPeakRate, formatPeakRateWindow, serverTimezoneLabel } from '@/utils/peak-rate'
import { useMiscCopy } from '@/composables/copy/misc'
import { displayPlatform, formatRate } from '@/theme/utils/availableChannelPlatform'
import type { Group, GroupPlatform } from '@/types'

const { t, locale } = useI18n()
const { c } = useMiscCopy()
const appStore = useAppStore()

const isZh = computed(() => {
  const raw = (locale as unknown as { value?: unknown })?.value ?? locale
  return String(raw ?? '').toLowerCase().startsWith('zh')
})
function lc(zh: string, en: string): string {
  return isZh.value ? zh : en
}

interface GroupBadgeItem {
  key: string
  label: string
  className: string
  description: string
}

function peakRateTooltip(group: UserAvailableGroup): string {
  const window = formatPeakRateWindow(group, serverTimezoneLabel(appStore.cachedPublicSettings?.server_utc_offset))
  return t('common.peakRateTooltip', { window })
}

function groupBadges(group: UserAvailableGroup): GroupBadgeItem[] {
  const badges: GroupBadgeItem[] = []
  if (group.is_exclusive) {
    badges.push({
      key: 'exclusive',
      label: lc('专属', 'Exclusive'),
      className: 'ch-group__tag--exclusive',
      description: t('availableChannels.exclusiveTooltip'),
    })
  }
  if (group.subscription_type === 'subscription') {
    badges.push({
      key: 'sub',
      label: lc('订阅', 'Subscription'),
      className: 'ch-group__tag--sub',
      description: lc(
        '按订阅套餐计费，可能受周期额度限制',
        'Billed by subscription plan, with periodic quota limits',
      ),
    })
  }
  if (groupHasPeakRate(group)) {
    badges.push({
      key: 'peak',
      label: lc('高峰', 'Peak') + ' ×' + formatRate(group.peak_rate_multiplier),
      className: 'ch-group__tag--peak',
      description: peakRateTooltip(group),
    })
  }
  return badges
}

function groupRateDescription(group: UserAvailableGroup): string {
  const rate = rateOf(group.id, group.rate_multiplier)
  const custom = rate !== group.rate_multiplier
  return lc(
    '生效倍率 ×' + formatRate(rate) + '：当前价 = 基准价 × 倍率' + (custom ? '（已应用你的专属倍率）' : ''),
    'Applied rate ×' + formatRate(rate) + ': your price = base price × multiplier' + (custom ? ' (your custom rate applied)' : ''),
  )
}

const channels = ref<UserAvailableChannel[]>([])
const userGroupRates = ref<Record<number, number>>({})
const groupRatesFailed = ref(false)
const richGroups = ref<Record<number, Group>>({})
const plazaGroups = ref<Record<number, ModelPlazaGroup>>({})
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

function displayPlatformLabel(section: UserChannelPlatformSection): string {
  return displayPlatform(section) === 'domestic' ? lc('国模', 'Chinese AI') : platformLabel(section.platform)
}

function rateOf(groupId: number, fallback: number): number {
  const rate = userGroupRates.value[groupId]
  if (typeof rate === 'number') return rate
  const plazaRate = plazaGroups.value[groupId]?.user_rate_multiplier
  return typeof plazaRate === 'number' ? plazaRate : fallback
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
  groupRatesFailed.value = false
  try {
    const [list, rates, groupList, plaza] = await Promise.all([
      userChannelsAPI.getAvailable(),
      userGroupsAPI.getUserGroupRates().catch((err: unknown) => {
        console.error('Failed to load user group rates:', err)
        groupRatesFailed.value = true
        return {} as Record<number, number>
      }),
      userGroupsAPI.getAvailable().catch((err: unknown) => {
        console.warn('Failed to load user group details:', err)
        return [] as Group[]
      }),
      getModelPlaza().catch(() => null),
    ])
    channels.value = list
    userGroupRates.value = rates
    richGroups.value = Object.fromEntries(groupList.map(group => [group.id, group]))
    plazaGroups.value = Object.fromEntries((plaza?.groups ?? []).map(group => [group.id, group]))
  } catch (err: unknown) {
    loadError.value = true
    appStore.showError(extractApiErrorMessage(err, t('common.error')))
  } finally {
    loading.value = false
  }
}

onMounted(() => {
  loadChannels()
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
  transition: border-color var(--st-t-fast) var(--st-ease), background-color var(--st-t-fast) var(--st-ease),
    color var(--st-t-fast) var(--st-ease);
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
  cursor: help;
  transition: box-shadow var(--st-t-fast) var(--st-ease);
}
.ch-group__tag--exclusive {
  border-color: color-mix(in srgb, var(--st-brand) 45%, var(--st-line));
  background: var(--st-brand-soft);
  color: var(--st-brand-text);
}
.ch-group__tag--sub {
  border-color: color-mix(in srgb, var(--st-ok) 45%, var(--st-line));
  background: var(--st-ok-soft);
  color: var(--st-ok);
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
  cursor: help;
  transition: box-shadow var(--st-t-fast) var(--st-ease);
}
.ch-group__tag:hover,
.ch-group__tag[data-state='delayed-open'],
.ch-group__tag[data-state='instant-open'],
.ch-group__rate:hover,
.ch-group__rate[data-state='delayed-open'],
.ch-group__rate[data-state='instant-open'] {
  box-shadow: 0 0 0 2px color-mix(in srgb, var(--accent) 24%, transparent);
}
.ch-group__tag:focus-visible,
.ch-group__rate:focus-visible {
  outline: 2px solid color-mix(in srgb, var(--accent) 55%, transparent);
  outline-offset: 1px;
}

/* ---- 分组描述 Tooltip（Reka UI，内容由组件渲染，需用全局类名穿透作用域） ---- */
:global(.ch__group-tip) {
  z-index: 100000029;
  width: max-content;
  max-width: min(260px, calc(100vw - 24px));
  padding: 8px 10px;
  border: 1px solid var(--st-line);
  border-radius: var(--st-r-sm);
  background: var(--st-bg);
  box-shadow: var(--st-shadow-2);
  color: var(--st-ink-2);
  font-size: 0.74rem;
  line-height: 1.5;
  overflow-wrap: anywhere;
  pointer-events: none;
}
:global(.ch__group-tip-arrow) { fill: var(--st-bg); stroke: var(--st-line); stroke-width: 1px; }
.ch-card__models { display: flex; flex-wrap: wrap; gap: 5px; min-width: 0; }
.ch-model--more {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  max-width: 100%;
  padding: 3px 7px;
  border: 1px solid transparent;
  border-radius: 7px;
  background: transparent;
  color: var(--accent);
  font-family: inherit;
  font-size: 0.72rem;
  line-height: 1.45;
  cursor: pointer;
}
.ch-model--more:hover { text-decoration: underline; }

.ch__state { display: grid; justify-items: center; gap: 10px; padding: 36px 16px; text-align: center; color: var(--st-ink-3); font-size: 0.88rem; }
.ch__skel { display: block; border-radius: 6px; }
.ch__skel--title { width: min(100%, 150px); height: 18px; }
.ch__skel--desc { width: min(100%, 220px); height: 13px; }
.ch__skel--badge { flex: none; width: 52px; height: 22px; border-radius: 6px; }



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
