<script setup lang="ts">
import { computed, defineAsyncComponent, onBeforeUnmount, onMounted, ref, shallowRef, type CSSProperties } from 'vue'
import { useI18n } from 'vue-i18n'
import Icon from '@/theme/components/icons/Icon.vue'
import type { UsageDateRange } from './usageDateRange'

const props = defineProps<UsageDateRange & { active: boolean }>()
const emit = defineEmits<{ change: [range: UsageDateRange] }>()

const { locale } = useI18n()
const isZh = computed(() => locale.value.toLowerCase().startsWith('zh'))
function lc(zh: string, en: string): string {
  return isZh.value ? zh : en
}

const displayValue = computed(() => props.startDate === props.endDate
  ? props.startDate
  : props.startDate + ' – ' + props.endDate)

// 日历本体（reka RangeCalendar + @internationalized/date）体积很大，只在用户真正打开时按需加载。
const DateRangePanel = defineAsyncComponent(() => import('./UserDateRangePickerPanel.vue'))
let panelImport: Promise<unknown> | null = null
function prefetchPanel() {
  if (!panelImport) panelImport = import('./UserDateRangePickerPanel.vue')
  return panelImport
}

const triggerRef = ref<HTMLButtonElement | null>(null)
const open = ref(false)
const panelMounted = ref(false)
const panelStyle = shallowRef<CSSProperties>({})

function placePanel() {
  const el = triggerRef.value
  if (!el) return
  const rect = el.getBoundingClientRect()
  const width = Math.min(320, window.innerWidth - 24)
  const left = Math.max(12, Math.min(rect.left, window.innerWidth - width - 12))
  const top = Math.max(12, Math.min(rect.bottom + 8, window.innerHeight - 160))
  const maxHeight = Math.max(140, window.innerHeight - top - 12)
  panelStyle.value = { top: `${top}px`, left: `${left}px`, width: `${width}px`, maxHeight: `${maxHeight}px` }
}

function openPanel() {
  placePanel()
  panelMounted.value = true
  open.value = true
}

function closePanel() {
  open.value = false
}

function toggle() {
  if (open.value) closePanel()
  else openPanel()
}

function onApply(range: UsageDateRange) {
  emit('change', range)
  closePanel()
}

function onDocPointerDown(event: PointerEvent) {
  if (!open.value) return
  const target = event.target as Node | null
  if (!target) return
  if (triggerRef.value?.contains(target)) return
  if (target instanceof Element && target.closest('[data-udr-panel]')) return
  closePanel()
}

function onDocKeydown(event: KeyboardEvent) {
  if (event.key !== 'Escape' || !open.value) return
  closePanel()
  triggerRef.value?.focus()
}

function onViewportChange() {
  if (open.value) placePanel()
}

onMounted(() => {
  document.addEventListener('pointerdown', onDocPointerDown, true)
  document.addEventListener('keydown', onDocKeydown)
  window.addEventListener('resize', onViewportChange)
  window.addEventListener('scroll', onViewportChange, true)
})
onBeforeUnmount(() => {
  document.removeEventListener('pointerdown', onDocPointerDown, true)
  document.removeEventListener('keydown', onDocKeydown)
  window.removeEventListener('resize', onViewportChange)
  window.removeEventListener('scroll', onViewportChange, true)
})
</script>

<template>
  <div class="udr">
    <button
      ref="triggerRef"
      type="button"
      class="st-btn udr__trigger"
      :data-active="active || undefined"
      :data-open="open || undefined"
      :aria-expanded="open"
      aria-haspopup="dialog"
      :aria-label="lc('自定义日期范围', 'Custom date range') + ' ' + displayValue"
      @click="toggle"
      @pointerenter="prefetchPanel"
      @focus="prefetchPanel"
    >
      <Icon name="calendar" size="sm" class="udr__icon" aria-hidden="true" />
      <span class="udr__value">{{ displayValue }}</span>
      <Icon name="chevronDown" size="xs" class="udr__chevron" aria-hidden="true" />
    </button>
    <Teleport to="body">
      <DateRangePanel
        v-if="panelMounted && open"
        :start-date="startDate"
        :end-date="endDate"
        :current-locale="locale"
        :panel-style="panelStyle"
        @apply="onApply"
        @close="closePanel"
      />
    </Teleport>
  </div>
</template>

<style scoped>
.udr { display: flex; }
.udr__trigger { height: 36px; padding-inline: 11px; gap: 7px; font-size: 0.78rem; }
.udr__trigger[data-active], .udr__trigger[data-open] {
  border-color: var(--st-brand-line);
  background: var(--st-brand-soft);
  color: var(--st-brand-text);
}
.udr__icon, .udr__chevron { flex: none; }
.udr__chevron { color: var(--st-ink-3); }
.udr__trigger[data-open] .udr__chevron { transform: rotate(180deg); }
.udr__value { font-variant-numeric: tabular-nums; }

@media (max-width: 639px) {
  .udr__trigger { width: 100%; justify-content: flex-start; min-height: 44px; }
  .udr__chevron { margin-inline-start: auto; }
}
</style>
