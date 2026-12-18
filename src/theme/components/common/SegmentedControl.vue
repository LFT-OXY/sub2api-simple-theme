<script setup lang="ts" generic="T extends string | number | boolean">
import { getCurrentInstance, onBeforeUnmount, onMounted, useTemplateRef, watch } from 'vue'
import { useSlidingIndicator } from '@/theme/composables/useSlidingIndicator'

const props = withDefaults(defineProps<{
  modelValue?: T
  options: readonly { value: T; label: string; disabled?: boolean }[]
  label: string
  size?: 'regular' | 'compact'
  layout?: 'wrap' | 'scroll' | 'mobile-stack'
}>(), { size: 'regular', layout: 'wrap' })
const emit = defineEmits<{ 'update:modelValue': [value: T] }>()

const root = useTemplateRef<HTMLDivElement>('root')
// 保留父级 scope id：按钮由本组件渲染，不需要 reka 的 as-child 作用域补丁。
const parentScopeId = getCurrentInstance()?.vnode.scopeId
const parentScopeAttrs = parentScopeId ? { [parentScopeId]: '' } : {}

const optionKey = (value: T) => `${typeof value}:${value}`

// 位移轴取 both：窄屏下分段控件会换行，胶囊要能同时横竖走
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
  return root.value ? Array.from(root.value.querySelectorAll<HTMLButtonElement>('.st-seg__item')) : []
}

function measure(layoutChanged = false): void {
  const selected = buttons().find(button => button.getAttribute('aria-pressed') === 'true')
  if (!root.value?.offsetWidth || !selected?.offsetWidth) {
    placeIndicator(null)
    return
  }
  placeIndicator(selected, { layout: layoutChanged })
}

function syncObserver(): boolean {
  const ro = observer
  const el = root.value
  if (!ro || !el) return false
  const next = buttons()
  if (next.length === observedButtons.length && next.every((button, index) => button === observedButtons[index])) return false
  ro.disconnect()
  observedButtons = next
  ro.observe(el)
  next.forEach(button => ro.observe(button))
  return true
}

function scheduleMeasure(layoutChanged: boolean) {
  if (layoutChanged) pendingLayout = true
  if (pendingFrame) return
  pendingFrame = requestAnimationFrame(() => {
    pendingFrame = 0
    const changed = pendingLayout
    pendingLayout = false
    measure(changed)
  })
}

function observeLayout() {
  scheduleMeasure(syncObserver())
}

function choose(option: { value: T; disabled?: boolean }) {
  if (option.disabled || option.value === props.modelValue) return
  emit('update:modelValue', option.value)
}

function onItemKeydown(event: KeyboardEvent, index: number) {
  const { key } = event
  if (key !== 'ArrowRight' && key !== 'ArrowDown' && key !== 'ArrowLeft' && key !== 'ArrowUp' && key !== 'Home' && key !== 'End') return
  const enabled = props.options
    .map((option, optionIndex) => ({ option, optionIndex }))
    .filter((item) => !item.option.disabled)
  if (!enabled.length) return
  const currentPos = enabled.findIndex((item) => item.optionIndex === index)
  let nextPos = currentPos
  if (key === 'Home') nextPos = 0
  else if (key === 'End') nextPos = enabled.length - 1
  else if (key === 'ArrowRight' || key === 'ArrowDown') nextPos = (currentPos + 1 + enabled.length) % enabled.length
  else nextPos = (currentPos - 1 + enabled.length) % enabled.length
  const target = enabled[nextPos]
  if (!target) return
  event.preventDefault()
  choose(target.option)
  requestAnimationFrame(() => {
    buttons()[target.optionIndex]?.focus({ preventScroll: true })
  })
}

watch(() => props.modelValue, () => scheduleMeasure(false), { flush: 'post' })
watch(() => props.options, observeLayout, { deep: true, flush: 'post' })
onMounted(() => {
  observer = new ResizeObserver(() => measure(true))
  syncObserver()
})
onBeforeUnmount(() => {
  observer?.disconnect()
  cancelAnimationFrame(pendingFrame)
})
</script>

<template>
  <div ref="root" v-bind="parentScopeAttrs" class="st-seg st-seg--control"
    :class="[`st-seg--${size}`, `st-seg--${layout}`, { 'st-seg--ready': indicatorVisible, 'st-seg--motion': indicatorMoving }]"
    role="group" :aria-label="label">
    <span class="st-seg__indicator" :style="indicatorStyle" aria-hidden="true"></span>
    <button
      v-for="(option, index) in options"
      :key="optionKey(option.value)"
      type="button"
      class="st-seg__item"
      :class="{ 'st-seg__item--active': modelValue === option.value }"
      :disabled="option.disabled"
      :aria-pressed="modelValue === option.value"
      @click="choose(option)"
      @keydown="onItemKeydown($event, index)"
    >
      <slot name="option" :option="option">{{ option.label }}</slot>
    </button>
  </div>
</template>
