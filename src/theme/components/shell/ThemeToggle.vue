<template>
  <!-- tab 模式：三段式分段控件，整块可点（手写 radiogroup，避免为 3 个按钮引入整套浮层运行时） -->
  <div
    v-if="variant === 'tabs'"
    ref="tabsEl"
    class="ttg-tabs"
    :class="{ 'ttg-tabs--ready': indicatorVisible, 'ttg-tabs--motion': indicatorMoving }"
    data-theme-group
    role="radiogroup"
    aria-label="主题"
  >
    <!-- 滑块指示器：随当前主题档位平移，切换时是滑过去而不是瞬间跳 -->
    <span class="ttg-tabs__indicator" :style="indicatorStyle" aria-hidden="true"></span>
    <button
      v-for="(item, index) in OPTIONS"
      :key="item.value"
      type="button"
      role="radio"
      :aria-checked="preference === item.value"
      :tabindex="preference === item.value ? 0 : -1"
      class="ttg-tabs__seg"
      :class="{ 'ttg-tabs__seg--on': preference === item.value }"
      data-theme-control
      :title="item.label"
      @click="select(item.value, $event)"
      @keydown="onSegKeydown($event, index)"
    >
      <svg class="ttg-tabs__ico" viewBox="0 0 20 20" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true">
        <path v-for="(d, i) in item.paths" :key="i" :d="d" stroke-linecap="round" stroke-linejoin="round" />
      </svg>
      <span class="ttg-tabs__label">{{ item.label }}</span>
    </button>
  </div>

  <!-- 独立节点模式：圆形图标按钮，点击循环 -->
  <button
    v-else
    type="button"
    class="ttg"
    :aria-label="label"
    :title="label"
    @click="cycle"
  >
    <svg v-if="preference === 'system'" class="ttg__ico" viewBox="0 0 20 20" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true">
      <rect x="2.6" y="3.8" width="14.8" height="9.8" rx="1.6" />
      <path d="M7 16.8h6M10 13.6v3.2" stroke-linecap="round" stroke-linejoin="round" />
    </svg>
    <svg v-else-if="preference === 'light'" class="ttg__ico" viewBox="0 0 20 20" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true">
      <circle cx="10" cy="10" r="3.4" />
      <path d="M10 2.4v1.8M10 15.8v1.8M2.4 10h1.8M15.8 10h1.8M4.6 4.6l1.3 1.3M14.1 14.1l1.3 1.3M15.4 4.6l-1.3 1.3M5.9 14.1l-1.3 1.3" stroke-linecap="round" stroke-linejoin="round" />
    </svg>
    <svg v-else class="ttg__ico" viewBox="0 0 20 20" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true">
      <path d="M16.2 12.4A6.6 6.6 0 017.6 3.8 6.8 6.8 0 1016.2 12.4z" stroke-linecap="round" stroke-linejoin="round" />
    </svg>
  </button>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, useTemplateRef, watch } from 'vue'
import { getRequestedThemePreference, setThemePreference, themePreference as preference, themeUpdating, type ThemePreference } from '@/utils/theme-transition'
import { useSimpleCopy } from '@/composables/useSimpleCopy'
import { useSlidingIndicator } from '@/theme/composables/useSlidingIndicator'

/**
 * 主题切换的两种形态：
 * - icon（默认）：导航栏里的独立圆形按钮，点击按 系统 → 亮色 → 暗色 循环
 * - tabs：菜单/设置页里的三段式分段控件，整块可点，直接选档
 *
 * tabs 用 reka-ui 的 ToggleGroup：单选语义、方向键漫游焦点由组件负责。
 * 圆点揭示动效不在这里，由 utils/theme-transition 的 View Transitions 接管，
 * 组件只负责把点击位置传下去。
 */
withDefaults(defineProps<{ variant?: 'icon' | 'tabs' }>(), { variant: 'icon' })

const emit = defineEmits<{ change: [preference: ThemePreference] }>()

const { c } = useSimpleCopy()
const ORDER: ThemePreference[] = ['system', 'light', 'dark']
const OPTIONS = computed<Array<{ value: ThemePreference; label: string; paths: string[] }>>(() => [
  { value: 'system', label: c('theme.system'), paths: ['M2.6 3.8h14.8v9.8H2.6z', 'M7 16.8h6M10 13.6v3.2'] },
  {
    value: 'light',
    label: c('theme.light'),
    paths: [
      'M10 6.6a3.4 3.4 0 100 6.8 3.4 3.4 0 000-6.8z',
      'M10 2.4v1.8M10 15.8v1.8M2.4 10h1.8M15.8 10h1.8M4.6 4.6l1.3 1.3M14.1 14.1l1.3 1.3M15.4 4.6l-1.3 1.3M5.9 14.1l-1.3 1.3',
    ],
  },
  { value: 'dark', label: c('theme.dark'), paths: ['M16.2 12.4A6.6 6.6 0 017.6 3.8 6.8 6.8 0 1016.2 12.4z'] },
])

const tabsEl = useTemplateRef<HTMLDivElement>('tabsEl')
// 位移轴取 both：容器带内边距，滑块要同时带上 offsetTop 才能垂直居中
const {
  style: indicatorStyle,
  moving: indicatorMoving,
  visible: indicatorVisible,
  place: placeIndicator,
} = useSlidingIndicator({ axis: 'both', radius: true })

let observer: ResizeObserver | undefined
let pendingFrame = 0
let pendingLayout = false
// 主题切换期间全局会禁用 transition；等 View Transition 结束再滑动滑块，避免被冻结成瞬移
let pendingSlide = false

function buttons(): HTMLButtonElement[] {
  return tabsEl.value ? Array.from(tabsEl.value.querySelectorAll<HTMLButtonElement>('.ttg-tabs__seg')) : []
}

function measure(layoutChanged = false): void {
  if (pendingSlide && themeUpdating.value) return
  const selected = buttons().find(button => button.classList.contains('ttg-tabs__seg--on'))
  if (!tabsEl.value?.offsetWidth || !selected?.offsetWidth) {
    placeIndicator(null)
    return
  }
  placeIndicator(selected, { layout: layoutChanged })
}

function scheduleMeasure(layoutChanged: boolean): void {
  if (layoutChanged) pendingLayout = true
  if (pendingFrame) return
  pendingFrame = requestAnimationFrame(() => {
    pendingFrame = 0
    const changed = pendingLayout
    pendingLayout = false
    measure(changed)
  })
}

function observeLayout(): void {
  const ro = observer
  if (!ro) return
  ro.disconnect()
  if (!tabsEl.value) return
  ro.observe(tabsEl.value)
  buttons().forEach(button => ro.observe(button))
}

watch(tabsEl, (el) => {
  if (!el) {
    observer?.disconnect()
    placeIndicator(null)
    return
  }
  observeLayout()
  scheduleMeasure(true)
}, { flush: 'post' })

watch(() => preference.value, () => {
  if (!tabsEl.value) return
  if (themeUpdating.value) {
    pendingSlide = true
    return
  }
  scheduleMeasure(false)
}, { flush: 'post' })

watch(themeUpdating, (updatingNow) => {
  if (!updatingNow && pendingSlide) {
    pendingSlide = false
    scheduleMeasure(false)
  }
}, { flush: 'post' })

onMounted(() => {
  observer = new ResizeObserver(() => {
    if (pendingSlide && themeUpdating.value) return
    scheduleMeasure(true)
  })
  observeLayout()
})

onBeforeUnmount(() => {
  observer?.disconnect()
  cancelAnimationFrame(pendingFrame)
})

const label = computed(() => {
  const current = OPTIONS.value.find((item) => item.value === preference.value)?.label ?? ''
  return c('nav.theme') + ' · ' + current
})

function select(next: ThemePreference, event: MouseEvent) {
  if (next === getRequestedThemePreference()) return
  setThemePreference(next, event)
  emit('change', next)
}

/** 标准 radiogroup 键盘操作：方向键/Home/End 移动并切换档位。 */
function onSegKeydown(event: KeyboardEvent, index: number) {
  const last = OPTIONS.value.length - 1
  let nextIndex: number | null = null
  if (event.key === 'ArrowRight' || event.key === 'ArrowDown') nextIndex = index === last ? 0 : index + 1
  else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') nextIndex = index === 0 ? last : index - 1
  else if (event.key === 'Home') nextIndex = 0
  else if (event.key === 'End') nextIndex = last
  if (nextIndex === null) return
  event.preventDefault()
  const next = OPTIONS.value[nextIndex]
  if (!next) return
  buttons()[nextIndex]?.focus()
  if (next.value !== preference.value) select(next.value, event as unknown as MouseEvent)
}

function cycle(event: MouseEvent) {
  const index = ORDER.indexOf(getRequestedThemePreference())
  select(ORDER[(index + 1) % ORDER.length], event)
}
</script>

<style scoped>
/* ===== 独立节点模式：圆形图标按钮 ===== */
.ttg {
  position: relative;
  display: inline-grid;
  place-items: center;
  width: 34px;
  height: 34px;
  padding: 0;
  border: 1px solid transparent;
  border-radius: 50%;
  background: transparent;
  color: var(--st-ink-2);
  cursor: pointer;
  transition: color var(--st-t-fast) var(--st-ease), background-color var(--st-t-fast) var(--st-ease),
    border-color var(--st-t-fast) var(--st-ease), transform var(--st-t-fast) var(--st-ease);
}
.ttg:hover { color: var(--st-ink); background: var(--st-bg-soft); border-color: var(--st-line); }
.ttg:active { transform: scale(0.92); }
.ttg:focus-visible { outline: 2px solid var(--st-brand); outline-offset: 2px; }
.ttg__ico { display: block; }

/* ===== tab 模式：三段式分段控件，整块可点 ===== */
.ttg-tabs {
  position: relative;
  isolation: isolate;
  display: flex;
  width: 100%;
  gap: 2px;
  padding: 3px;
  border: 1px solid var(--st-line);
  border-radius: 12px;
  background: var(--st-bg-sink);
}
.ttg-tabs__indicator {
  position: absolute;
  top: 0;
  left: 0;
  z-index: 0;
  border-radius: 9px;
  pointer-events: none;
  background: var(--st-bg);
  box-shadow: var(--st-shadow-1);
  will-change: transform;
}
.ttg-tabs--motion > .ttg-tabs__indicator {
  transition: transform var(--st-slide-duration) var(--st-slide-ease);
}
.ttg-tabs__seg {
  position: relative;
  z-index: 1;
  display: flex;
  flex: 1 1 0;
  align-items: center;
  justify-content: center;
  gap: 6px;
  min-width: 0;
  height: 34px;
  padding: 0 6px;
  border: 0;
  border-radius: 9px;
  background: transparent;
  color: var(--st-ink-2);
  font-family: inherit;
  font-size: 0.8rem;
  font-weight: 500;
  white-space: nowrap;
  cursor: pointer;
  transition: background-color var(--st-t-fast) var(--st-ease), color var(--st-t-fast) var(--st-ease);
}
.ttg-tabs__seg:hover { color: var(--st-ink); background: var(--st-bg-soft); }
.ttg-tabs__seg:focus-visible { outline: 2px solid var(--st-brand); outline-offset: 1px; }
.ttg-tabs__seg--on {
  background: var(--st-bg);
  color: var(--st-brand-text);
  font-weight: 600;
  box-shadow: var(--st-shadow-1);
}
/* 滑块就位后由指示器负责底色，当前档位不再重复铺背景 */
.ttg-tabs--ready > .ttg-tabs__seg--on,
.ttg-tabs--ready > .ttg-tabs__seg--on:hover {
  background: transparent;
  box-shadow: none;
}
.ttg-tabs__ico { flex: none; }
.ttg-tabs__label { overflow: hidden; text-overflow: ellipsis; }

@media (prefers-reduced-motion: reduce) {
  .ttg, .ttg-tabs__seg, .ttg-tabs--motion > .ttg-tabs__indicator { transition: none; }
}
</style>
