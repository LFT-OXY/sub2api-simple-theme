<template>
  <UserShell>
    <section class="st-section--tight ch">
      <div class="st-shell ch__layout">
        <aside class="ch__filters st-card">
          <div class="ch__filters-copy">
            <span class="ch__filters-title">{{ lc('筛选', 'Filters') }}</span>
            <span class="ch__filters-sub">{{ filterHint }}</span>
          </div>
          <GroupPricingFilter
            class="ch__filters-body"
            :groups="groupOptions"
            :group-id="selectedGroup?.id ?? null"
            :platforms="platformOptions"
            :platform="activePlatform"
            :platform-all-count="selectedGroup?.matchCount ?? 0"
            @update:group-id="selectGroup"
            @update:platform="platformFilter = $event"
          />
        </aside>

        <div class="ch__main">
          <header class="ch__toolbar">
            <div v-if="selectedGroup" class="gp__head">
              <div class="gp__title-line">
                <h2 class="gp__title" :title="selectedGroup.group.name">{{ selectedGroup.group.name }}</h2>
                <TooltipProvider :delay-duration="120" :skip-delay-duration="50" disable-hoverable-content>
                  <TooltipRoot>
                    <TooltipTrigger as-child>
                      <b
                        class="gp__rate st-num"
                        :style="{ '--accent': platformAccentColor(selectedGroup.group.platform) }"
                        tabindex="0"
                      >×{{ formatRate(selectedGroup.rate) }}</b>
                    </TooltipTrigger>
                    <TooltipPortal>
                      <TooltipContent class="ch__group-tip" side="bottom" :side-offset="5" :collision-padding="12">
                        {{ groupRateDescription(selectedGroup) }}
                        <TooltipArrow class="ch__group-tip-arrow" :width="10" :height="5" />
                      </TooltipContent>
                    </TooltipPortal>
                  </TooltipRoot>
                  <TooltipRoot v-for="badge in groupBadges(selectedGroup.group)" :key="badge.key">
                    <TooltipTrigger as-child>
                      <span :class="['ch-group__tag', badge.className]" tabindex="0">{{ badge.label }}</span>
                    </TooltipTrigger>
                    <TooltipPortal>
                      <TooltipContent class="ch__group-tip" side="bottom" :side-offset="5" :collision-padding="12">
                        {{ badge.description }}
                        <TooltipArrow class="ch__group-tip-arrow" :width="10" :height="5" />
                      </TooltipContent>
                    </TooltipPortal>
                  </TooltipRoot>
                </TooltipProvider>
                <span class="gp__count st-num" aria-live="polite">
                  {{ modelEntries.length === 1
                    ? lc('1 个模型', '1 model')
                    : lc(`${modelEntries.length} 个模型`, `${modelEntries.length} models`) }}
                </span>
              </div>
              <p class="gp__channel">
                <span class="gp__channel-name">{{ selectedGroup.channel.name }}</span>
                <span v-if="selectedGroup.channel.description" class="gp__channel-desc" :title="selectedGroup.channel.description">
                  {{ selectedGroup.channel.description }}
                </span>
              </p>
            </div>
            <div class="ch__tools">
              <label class="ch__search">
                <Icon name="search" size="sm" aria-hidden="true" />
                <input
                  v-model="searchQuery"
                  type="search"
                  :aria-label="searchPlaceholder"
                  :placeholder="searchPlaceholder"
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
                        <span class="ch-filter-popover__sub">{{ filterHint }}</span>
                      </div>
                      <PopoverClose as-child>
                        <button type="button" class="ch-filter-popover__close" :aria-label="lc('关闭筛选', 'Close filters')">
                          <Icon name="x" size="sm" aria-hidden="true" />
                        </button>
                      </PopoverClose>
                    </div>
                    <div class="ch-filter-popover__body">
                      <GroupPricingFilter
                        :groups="groupOptions"
                        :group-id="selectedGroup?.id ?? null"
                        :platforms="platformOptions"
                        :platform="activePlatform"
                        :platform-all-count="selectedGroup?.matchCount ?? 0"
                        @update:group-id="selectGroup"
                        @update:platform="platformFilter = $event"
                      />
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

          <div v-else-if="showSkeleton" class="gp__grid" aria-busy="true">
            <article v-for="i in 6" :key="`gp-skeleton-${i}`" class="st-card gp__skel-card st-skeleton-delay" aria-hidden="true">
              <span class="gp__skel-head">
                <span class="st-skeleton gp__skel-mark"></span>
                <span class="gp__skel-title">
                  <span class="st-skeleton ch__skel ch__skel--title"></span>
                  <span class="st-skeleton ch__skel ch__skel--badge"></span>
                </span>
              </span>
              <span class="st-skeleton ch__skel w-full h-32"></span>
            </article>
          </div>

          <EmptyState
            v-else-if="!selectedGroup"
            class="st-card st-card--pad"
            size="inline"
            :title="t('availableChannels.empty')"
          />

          <EmptyState
            v-else-if="!selectedGroupHasModels"
            class="st-card st-card--pad"
            size="inline"
            :title="t('availableChannels.noModels')"
          />

          <EmptyState
            v-else-if="!modelEntries.length"
            class="st-card st-card--pad"
            size="inline"
            :title="lc('当前分组没有匹配的模型', 'No models in this group match your search')"
            :secondary-action-text="c('action.clearSearch')"
            @secondary-action="searchQuery = ''"
          />

          <div v-else class="gp__grid">
            <ModelPriceCard
              v-for="entry in modelEntries"
              :key="entry.key"
              :model="entry.model"
              :section="entry.section"
              :group="selectedGroup.group"
              :user-rate="userGroupRates[selectedGroup.id]"
              :rich-group="richGroups[selectedGroup.id] ?? null"
              :plaza-group="plazaGroups[selectedGroup.id] ?? null"
              :rates-failed="groupRatesFailed"
            />
          </div>
        </div>
      </div>
    </section>
  </UserShell>
</template>

<script setup lang="ts">
import { useSkeleton } from '@/composables/useSkeleton'
import { computed, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import {
  PopoverClose, PopoverContent, PopoverPortal, PopoverRoot, PopoverTrigger,
  TooltipArrow, TooltipContent, TooltipPortal, TooltipProvider, TooltipRoot, TooltipTrigger,
} from 'reka-ui'
import UserShell from '@/theme/components/shell/UserShell.vue'
import GroupPricingFilter from '@/theme/components/user/channels/GroupPricingFilter.vue'
import ModelPriceCard from '@/theme/components/user/channels/ModelPriceCard.vue'
import Icon from '@/theme/components/icons/Icon.vue'
import EmptyState from '@/theme/components/common/EmptyState.vue'
import {
  type UserAvailableChannel,
  type UserAvailableGroup,
  type UserChannelPlatformSection,
  type UserSupportedModel,
} from '@/api/channels'
import type { ModelPlazaGroup } from '@/api/modelPlaza'
import { takeInitialChannelsLoad } from '@/theme/utils/prefetchChannels'
import { useAppStore } from '@/stores/app'
import { extractApiErrorMessage } from '@/utils/apiError'
import { platformLabel, platformAccentColor } from '@/utils/platformColors'
import { hasPeakRate as groupHasPeakRate, formatPeakRateWindow, serverTimezoneLabel } from '@/utils/peak-rate'
import { useMiscCopy } from '@/composables/copy/miscChannels'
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

const filterHint = computed(() => lc('选择分组，查看每个模型在该分组的价格', 'Pick a group to see what each model costs in it'))
const searchPlaceholder = computed(() => lc('搜索当前分组的模型', 'Search models in this group'))

/** 一个分组及其所在的平台子视图；分组最多属于一个渠道（channel_groups.group_id 唯一），组合分组会跨多个平台子视图。 */
interface GroupEntry {
  id: number
  group: UserAvailableGroup
  channel: UserAvailableChannel
  sections: UserChannelPlatformSection[]
  /** 生效倍率：专属倍率 → 模型广场专属倍率 → 分组默认倍率 */
  rate: number
  /** 命中搜索的模型数 */
  matchCount: number
}

interface ModelEntry {
  key: string
  model: UserSupportedModel
  section: UserChannelPlatformSection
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
const selectedGroupId = ref<number | null>(null)
const platformFilter = ref<string>('all')

const { showSkeleton } = useSkeleton(computed(() => loading.value && channels.value.length === 0))

function rateOf(group: UserAvailableGroup): number {
  const rate = userGroupRates.value[group.id]
  if (typeof rate === 'number') return rate
  const plazaRate = plazaGroups.value[group.id]?.user_rate_multiplier
  return typeof plazaRate === 'number' ? plazaRate : group.rate_multiplier
}

const modelQuery = computed(() => searchQuery.value.trim().toLowerCase())

function modelMatches(model: UserSupportedModel): boolean {
  return !modelQuery.value || model.name.toLowerCase().includes(modelQuery.value)
}

function countMatches(section: UserChannelPlatformSection): number {
  return section.supported_models.filter(modelMatches).length
}

/** 按生效倍率升序、同倍率按名称排序；首项即默认选中的分组。 */
const groups = computed<GroupEntry[]>(() => {
  const byId = new Map<number, GroupEntry>()
  for (const channel of channels.value) {
    for (const section of channel.platforms) {
      const matches = countMatches(section)
      for (const group of section.groups) {
        let entry = byId.get(group.id)
        if (!entry) {
          entry = { id: group.id, group, channel, sections: [], rate: rateOf(group), matchCount: 0 }
          byId.set(group.id, entry)
        }
        entry.sections.push(section)
        entry.matchCount += matches
      }
    }
  }
  const collator = isZh.value ? 'zh-CN' : 'en'
  return [...byId.values()].sort((a, b) => a.rate - b.rate || a.group.name.localeCompare(b.group.name, collator))
})

// 选中项不在列表里（首次加载、刷新后分组消失）时回到倍率最低的分组；搜索不改变选中分组。
const selectedGroup = computed<GroupEntry | null>(() => (
  groups.value.find(entry => entry.id === selectedGroupId.value) ?? groups.value[0] ?? null
))

const groupOptions = computed(() => groups.value.map(entry => ({
  id: entry.id,
  name: entry.group.name,
  platform: entry.group.platform,
  rate: entry.rate,
  count: entry.matchCount,
})))

const selectedGroupHasModels = computed(() => (
  selectedGroup.value?.sections.some(section => section.supported_models.length > 0) ?? false
))

const platformOptions = computed(() => {
  const buckets = new Map<string, { value: string; label: string; icon: GroupPlatform | null; count: number }>()
  for (const section of selectedGroup.value?.sections ?? []) {
    const value = displayPlatform(section)
    const bucket = buckets.get(value) ?? {
      value,
      label: value === 'domestic' ? lc('国模', 'Chinese AI') : platformLabel(value),
      icon: value === 'domestic' ? null : value as GroupPlatform,
      count: 0,
    }
    bucket.count += countMatches(section)
    buckets.set(value, bucket)
  }
  return [...buckets.values()].sort((a, b) => a.label.localeCompare(b.label, isZh.value ? 'zh-CN' : 'en'))
})

// 平台只在组合分组里有多个选项；当前分组没有所选平台时按「全部」展示。
const activePlatform = computed(() => (
  platformOptions.value.some(option => option.value === platformFilter.value) ? platformFilter.value : 'all'
))

const modelEntries = computed<ModelEntry[]>(() => {
  const entries: ModelEntry[] = []
  for (const section of selectedGroup.value?.sections ?? []) {
    if (activePlatform.value !== 'all' && displayPlatform(section) !== activePlatform.value) continue
    for (const model of section.supported_models) {
      if (!modelMatches(model)) continue
      entries.push({ key: section.platform + '::' + model.name, model, section })
    }
  }
  return entries
})

function selectGroup(id: number) {
  if (id === selectedGroup.value?.id) return
  selectedGroupId.value = id
  platformFilter.value = 'all'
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

function groupRateDescription(entry: GroupEntry): string {
  const custom = entry.rate !== entry.group.rate_multiplier
  const ratesMissing = groupRatesFailed.value && plazaGroups.value[entry.id]?.user_rate_multiplier == null
  return lc(
    '生效倍率 ×' + formatRate(entry.rate) + '：当前价 = 基准价 × 倍率'
      + (custom ? '（已应用你的专属倍率）' : '')
      + (ratesMissing ? '（专属倍率加载失败，按分组默认倍率）' : ''),
    'Applied rate ×' + formatRate(entry.rate) + ': your price = base price × multiplier'
      + (custom ? ' (your custom rate applied)' : '')
      + (ratesMissing ? ' (could not load your rate; using the group default)' : ''),
  )
}

async function loadChannels() {
  loading.value = true
  loadError.value = false
  groupRatesFailed.value = false
  try {
    const initial = takeInitialChannelsLoad()
    const [list, rates, groupList, plaza] = await Promise.all([
      initial.list,
      initial.rates.catch((err: unknown) => {
        console.error('Failed to load user group rates:', err)
        groupRatesFailed.value = true
        return {} as Record<number, number>
      }),
      initial.groups.catch((err: unknown) => {
        console.warn('Failed to load user group details:', err)
        return [] as Group[]
      }),
      initial.plaza.catch(() => null),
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
/* 分组多时列表在浮层内滚动，标题与关闭按钮保持可见 */
.ch-filter-popover__body { min-height: 0; overflow-y: auto; }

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

.ch__tools { display: flex; align-items: center; gap: 8px; min-width: 0; margin-inline-start: auto; }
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

/* ---- 选中分组的标题区 ---- */
.gp__head { display: flex; flex: 1 1 320px; flex-direction: column; gap: 4px; min-width: 0; }
.gp__title-line { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 8px; min-width: 0; }
.gp__title {
  min-width: 0;
  margin: 0;
  overflow: hidden;
  color: var(--st-ink);
  font-size: 1.05rem;
  font-weight: 650;
  letter-spacing: -0.015em;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.gp__rate {
  flex: none;
  padding: 1px 7px;
  border-radius: 6px;
  background: color-mix(in srgb, var(--accent) 18%, transparent);
  color: var(--accent);
  font-size: 0.74rem;
  font-weight: 700;
  line-height: 1.6;
  cursor: help;
}
.gp__count { color: var(--st-ink-3); font-size: 0.74rem; }
.gp__channel { display: flex; align-items: baseline; gap: 8px; min-width: 0; margin: 0; font-size: 0.76rem; line-height: 1.5; }
.gp__channel-name { flex: none; color: var(--st-ink-2); font-weight: 600; }
.gp__channel-desc { min-width: 0; overflow: hidden; color: var(--st-ink-3); text-overflow: ellipsis; white-space: nowrap; }

.ch-group__tag {
  flex: none;
  padding: 0 5px;
  border: 1px solid var(--st-line);
  border-radius: 5px;
  color: var(--st-ink-2);
  font-size: 0.66rem;
  font-weight: 600;
  line-height: 1.6;
  white-space: nowrap;
  cursor: help;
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
.gp__rate:focus-visible,
.ch-group__tag:focus-visible { outline: 2px solid var(--st-brand); outline-offset: 1px; }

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

/* ---- 价格卡栅格：卡片按内容自适应高度 ---- */
.gp__grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(100%, 340px), 1fr));
  align-items: start;
  gap: 14px;
}

.ch__state { display: grid; justify-items: center; gap: 10px; padding: 36px 16px; text-align: center; color: var(--st-ink-3); font-size: 0.88rem; }
.ch__skel { display: block; border-radius: 6px; }
.ch__skel--title { width: min(100%, 150px); height: 18px; }
.ch__skel--badge { flex: none; width: 90px; height: 20px; border-radius: 999px; }
.gp__skel-card { display: flex; flex-direction: column; gap: 14px; padding: 14px; pointer-events: none; }
.gp__skel-head { display: flex; align-items: center; gap: 14px; }
.gp__skel-mark { flex: none; width: 42px; height: 42px; border-radius: var(--st-r-sm); }
.gp__skel-title { display: flex; flex-direction: column; gap: 8px; min-width: 0; flex: 1; }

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
  .gp__grid { gap: 10px; }
}
</style>
