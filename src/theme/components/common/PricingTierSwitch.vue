<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, useTemplateRef, watch } from 'vue'
import { useSlidingIndicator } from '@/theme/composables/useSlidingIndicator'

interface TierSwitchOption {
  value: string
  label: string
  meta?: string
  hint?: string
}

const props = withDefaults(defineProps<{
  modelValue: string
  options: TierSwitchOption[]
  label: string
  caption?: string
  size?: 'sm' | 'md'
  stretch?: boolean
}>(), {
  caption: '',
  size: 'sm',
  stretch: false,
})
const emit = defineEmits<{ 'update:modelValue': [value: string] }>()

const track = useTemplateRef<HTMLDivElement>('track')
const selected = computed(() => props.options.find(option => option.value === props.modelValue)?.value ?? '')

const {
  style: indicatorStyle,
  moving: indicatorMoving,
  visible: indicatorVisible,
  place: placeIndicator,
} = useSlidingIndicator({ axis: 'both', radius: true })

let observer: ResizeObserver | undefined
let pendingFrame = 0
let pendingLayout = false
let observedButtons: HTMLButtonElement[] = []

function buttons(): HTMLButtonElement[] {
  return track.value ? Array.from(track.value.querySelectorAll<HTMLButtonElement>('.st-tier-switch__item')) : []
}

function measure(layoutChanged = false): void {
  const active = buttons().find(button => button.getAttribute('aria-pressed') === 'true')
  if (!track.value?.offsetWidth || !active?.offsetWidth) {
    placeIndicator(null)
    return
  }
  placeIndicator(active, { layout: layoutChanged })
}

function syncObserver(): boolean {
  const ro = observer
  const el = track.value
  if (!ro || !el) return false
  const next = buttons()
  if (next.length === observedButtons.length && next.every((button, index) => button === observedButtons[index])) return false
  ro.disconnect()
  observedButtons = next
  ro.observe(el)
  next.forEach(button => ro.observe(button))
  return true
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

watch(() => props.modelValue, () => scheduleMeasure(false), { flush: 'post' })
watch(() => props.options, () => scheduleMeasure(syncObserver()), { deep: true, flush: 'post' })
onMounted(() => {
  observer = new ResizeObserver(() => measure(true))
  syncObserver()
})
onBeforeUnmount(() => {
  observer?.disconnect()
  cancelAnimationFrame(pendingFrame)
})

function choose(value: string) {
  if (value !== props.modelValue) emit('update:modelValue', value)
}
</script>

<template>
  <div class="st-tier-switch" :class="[`st-tier-switch--${size}`, { 'st-tier-switch--stretch': stretch }]">
    <span v-if="caption" class="st-tier-switch__caption">{{ caption }}</span>
    <div
      ref="track"
      class="st-tier-switch__track"
      :class="{ 'st-tier-switch--ready': indicatorVisible, 'st-tier-switch--motion': indicatorMoving }"
      role="group"
      :aria-label="label"
    >
      <span class="st-tier-switch__indicator" :style="indicatorStyle" aria-hidden="true"></span>
      <button
        v-for="option in options"
        :key="option.value"
        type="button"
        class="st-tier-switch__item"
        :class="{ 'is-active': option.value === selected }"
        :aria-pressed="option.value === selected"
        :title="option.hint"
        @click="choose(option.value)"
      >
        <span class="st-tier-switch__content">
          <span class="st-tier-switch__label">{{ option.label }}</span>
          <span v-if="option.meta" class="st-tier-switch__meta">{{ option.meta }}</span>
        </span>
      </button>
    </div>
  </div>
</template>

<style scoped>
.st-tier-switch {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
  min-width: 0;
  max-width: 100%;
}
.st-tier-switch__caption {
  flex: none;
  color: var(--st-ink-3);
  font-size: 0.64rem;
  font-weight: 600;
  letter-spacing: 0.04em;
  white-space: nowrap;
}
.st-tier-switch__track {
  position: relative;
  isolation: isolate;
  display: inline-flex;
  flex-wrap: wrap;
  gap: 2px;
  min-width: 0;
  max-width: 100%;
  padding: 2px;
  border: 1px solid color-mix(in srgb, var(--st-line) 80%, transparent);
  border-radius: 10px;
  background: var(--st-bg-sink);
}
.st-tier-switch__indicator {
  position: absolute;
  top: 0;
  left: 0;
  z-index: 0;
  box-sizing: border-box;
  border: 1px solid var(--st-line);
  border-radius: 8px;
  background: var(--st-bg);
  box-shadow: var(--st-shadow-1);
  pointer-events: none;
  opacity: 0;
}
.st-tier-switch--motion .st-tier-switch__indicator {
  transition:
    transform var(--st-slide-duration) var(--st-slide-ease),
    width var(--st-slide-duration) var(--st-slide-ease),
    height var(--st-slide-duration) var(--st-slide-ease);
}
.st-tier-switch__item {
  position: relative;
  z-index: 1;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  margin: 0;
  border: 0;
  background: transparent;
  color: var(--st-ink-3);
  font-family: inherit;
  font-weight: 550;
  line-height: 1.35;
  white-space: nowrap;
  cursor: pointer;
  transition: color var(--st-t-fast) var(--st-ease);
}
.st-tier-switch--sm .st-tier-switch__item {
  min-height: 24px;
  padding: 2px 8px;
  border-radius: 8px;
  font-size: 0.68rem;
}
.st-tier-switch--md .st-tier-switch__item {
  min-height: 28px;
  padding: 3px 10px;
  border-radius: 9px;
  font-size: 0.74rem;
}
.st-tier-switch__content {
  display: inline-flex;
  align-items: baseline;
  gap: 3px;
  min-width: 0;
}
.st-tier-switch__item:hover { color: var(--st-ink-2); }
.st-tier-switch__item.is-active {
  background: var(--st-bg);
  color: var(--st-ink);
  box-shadow: var(--st-shadow-1);
}
.st-tier-switch--ready .st-tier-switch__item.is-active,
.st-tier-switch--ready .st-tier-switch__item.is-active:hover {
  background: transparent;
  box-shadow: none;
}
.st-tier-switch__item:focus-visible {
  outline: 2px solid var(--st-brand);
  outline-offset: 1px;
}
.st-tier-switch__meta {
  color: var(--st-ink-3);
  font-size: 0.82em;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
}
.st-tier-switch__item.is-active .st-tier-switch__meta { color: var(--st-brand-text); }
.st-tier-switch--stretch .st-tier-switch__track { width: 100%; }
.st-tier-switch--stretch .st-tier-switch__item { flex: 1 1 auto; }
@media (prefers-reduced-motion: reduce) {
  .st-tier-switch--motion .st-tier-switch__indicator { transition: none; }
}
</style>
