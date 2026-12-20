<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import PlatformIcon from '@/theme/components/common/PlatformIcon.vue'
import { platformAccentColor } from '@/utils/platformColors'
import { formatRate } from '@/theme/utils/availableChannelPlatform'
import type { GroupPlatform } from '@/types'

interface GroupPricingGroupOption {
  id: number
  name: string
  platform: string
  rate: number
  /** 该分组内命中搜索的模型数 */
  count: number
}

interface GroupPricingPlatformOption {
  value: string
  label: string
  icon: GroupPlatform | null
  count: number
}

const props = defineProps<{
  groups: GroupPricingGroupOption[]
  groupId: number | null
  /** 少于两个时不渲染平台块 */
  platforms: GroupPricingPlatformOption[]
  platform: string
  platformAllCount: number
}>()

const emit = defineEmits<{
  (e: 'update:groupId', value: number): void
  (e: 'update:platform', value: string): void
}>()

const { locale } = useI18n()
const isZh = computed(() => String((locale as unknown as { value?: unknown })?.value ?? locale ?? '').toLowerCase().startsWith('zh'))
function lc(zh: string, en: string): string {
  return isZh.value ? zh : en
}
</script>

<template>
  <div class="chf">
    <div class="chf__block">
      <span class="chf__label">{{ lc('分组', 'Group') }}</span>
      <div class="chf__options chf__options--stack">
        <button
          v-for="option in props.groups"
          :key="`group-${option.id}`"
          type="button"
          class="chf__chip chf__chip--wide"
          :class="{ 'is-on': props.groupId === option.id, 'is-empty': option.count === 0 }"
          :style="{ '--chip-accent': platformAccentColor(option.platform) }"
          :aria-pressed="props.groupId === option.id"
          :title="option.name"
          @click="emit('update:groupId', option.id)"
        >
          <span class="chf__dot" aria-hidden="true"></span>
          <span class="chf__name">{{ option.name }}</span>
          <span class="chf__rate st-num">×{{ formatRate(option.rate) }}</span>
          <b class="st-num">{{ option.count }}</b>
        </button>
      </div>
    </div>

    <div v-if="props.platforms.length > 1" class="chf__block">
      <span class="chf__label">{{ lc('平台', 'Platform') }}</span>
      <div class="chf__options">
        <button
          type="button"
          class="chf__chip"
          :class="{ 'is-on': props.platform === 'all' }"
          :aria-pressed="props.platform === 'all'"
          @click="emit('update:platform', 'all')"
        >
          {{ lc('全部', 'All') }}
          <b class="st-num">{{ props.platformAllCount }}</b>
        </button>
        <button
          v-for="option in props.platforms"
          :key="`platform-${option.value}`"
          type="button"
          class="chf__chip"
          :class="{ 'is-on': props.platform === option.value }"
          :aria-pressed="props.platform === option.value"
          @click="emit('update:platform', option.value)"
        >
          <span v-if="option.value === 'domestic'" class="chf__glyph" aria-hidden="true">国</span>
          <PlatformIcon v-else-if="option.icon" :platform="option.icon" size="xs" />
          {{ option.label }}
          <b class="st-num">{{ option.count }}</b>
        </button>
      </div>
    </div>
  </div>
</template>

<style scoped>
/* 筛选项样式沿用 ChannelFilterFields */
.chf { display: flex; flex-direction: column; gap: 17px; min-height: 0; }
.chf__block { display: flex; flex-direction: column; gap: 8px; min-height: 0; }
.chf__label {
  color: var(--st-ink-2);
  font-size: 0.66rem;
  font-weight: 600;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}
.chf__options { display: flex; flex-wrap: wrap; gap: 5px; }
.chf__options--stack { flex-direction: column; flex-wrap: nowrap; }
.chf__chip {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  max-width: 100%;
  min-height: 28px;
  padding: 4px 8px;
  border: 1px solid var(--st-line);
  border-radius: 8px;
  background: var(--st-bg);
  color: var(--st-ink-2);
  font-family: inherit;
  font-size: 0.74rem;
  line-height: 1.2;
  text-align: left;
  cursor: pointer;
  transition: border-color var(--st-t-fast) var(--st-ease), background-color var(--st-t-fast) var(--st-ease), color var(--st-t-fast) var(--st-ease);
}
.chf__chip b { color: var(--st-ink-3); font-size: 0.66rem; font-weight: 600; }
.chf__chip:hover { border-color: var(--st-line-2); background: var(--st-bg-soft); }
.chf__chip.is-on {
  border-color: color-mix(in srgb, var(--st-brand) 52%, var(--st-line));
  background: var(--st-brand-soft);
  color: var(--st-brand-text);
}
.chf__chip.is-on b { color: var(--st-brand-text); }
/* 搜索后没有命中模型的分组弱化，但仍可点选 */
.chf__chip.is-empty:not(.is-on) { color: var(--st-ink-3); }
.chf__glyph {
  display: grid;
  place-items: center;
  width: 18px;
  height: 18px;
  border-radius: 5px;
  background: color-mix(in srgb, var(--st-brand) 24%, transparent);
  color: var(--st-brand-text);
  font-size: 10px;
  font-weight: 700;
  line-height: 1;
}
.chf__chip--wide { justify-content: flex-start; width: 100%; }
.chf__chip--wide b { margin-inline-start: auto; }
.chf__dot {
  flex: none;
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: var(--chip-accent, var(--st-brand));
  box-shadow: 0 0 0 3px color-mix(in srgb, var(--chip-accent, var(--st-brand)) 16%, transparent);
}
.chf__name { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; text-align: left; }
.chf__rate {
  flex: none;
  padding: 0 5px;
  border-radius: 5px;
  background: color-mix(in srgb, var(--chip-accent, var(--st-brand)) 14%, transparent);
  color: var(--chip-accent, var(--st-brand));
  font-size: 0.66rem;
  font-weight: 700;
  line-height: 1.6;
}
.chf__chip.is-on .chf__rate { background: color-mix(in srgb, var(--st-brand) 18%, transparent); color: var(--st-brand-text); }
</style>
