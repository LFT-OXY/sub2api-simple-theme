<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
import Icon from '@/theme/components/icons/Icon.vue'
import { useSimpleCopy } from '@/composables/useSimpleCopy'
import { paletteOptions, useUserPalette } from './userPalette'

const { c } = useSimpleCopy()
const palette = useUserPalette()
const open = ref(false)
const rootRef = ref<HTMLElement | null>(null)
const triggerRef = ref<HTMLButtonElement | null>(null)
const label = computed(() => c('console.palette.label') + ' · ' + c('console.palette.' + palette.value))

function toggleOpen() {
  open.value = !open.value
  if (open.value) {
    void nextTick(() => {
      rootRef.value?.querySelector<HTMLElement>('[aria-checked="true"]')?.focus({ preventScroll: true })
    })
  }
}

function choose(option: typeof paletteOptions[number]) {
  palette.value = option
  open.value = false
  triggerRef.value?.focus({ preventScroll: true })
}

function closeOnOutside(event: MouseEvent) {
  if (!open.value) return
  const target = event.target as Node | null
  if (target && rootRef.value?.contains(target)) return
  open.value = false
}

function onKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape' && open.value) {
    event.preventDefault()
    open.value = false
    triggerRef.value?.focus({ preventScroll: true })
  }
}

function onMenuKeydown(event: KeyboardEvent) {
  if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return
  event.preventDefault()
  const options = Array.from(rootRef.value?.querySelectorAll<HTMLButtonElement>('.palette-option') ?? [])
  if (!options.length) return
  const current = options.indexOf(document.activeElement as HTMLButtonElement)
  const delta = event.key === 'ArrowDown' ? 1 : -1
  options[(current + delta + options.length) % options.length]?.focus({ preventScroll: true })
}

onMounted(() => {
  document.addEventListener('click', closeOnOutside)
  document.addEventListener('keydown', onKeydown)
})
onBeforeUnmount(() => {
  document.removeEventListener('click', closeOnOutside)
  document.removeEventListener('keydown', onKeydown)
})
</script>

<template>
  <div ref="rootRef" class="palette-switcher" @click.stop>
    <button
      ref="triggerRef"
      type="button"
      class="palette-trigger"
      :aria-label="label"
      :title="label"
      aria-haspopup="menu"
      :aria-expanded="open"
      @click="toggleOpen"
    >
      <span class="palette-dot palette-dot--current" aria-hidden="true"></span>
      <span class="palette-trigger__label">{{ c('console.palette.label') }}</span>
      <Icon class="palette-trigger__chevron" name="chevronDown" size="xs" aria-hidden="true" />
    </button>
    <div v-if="open" class="palette-menu" role="menu" :aria-label="c('console.palette.label')" @keydown="onMenuKeydown">
      <div class="grid gap-0.5" role="group">
        <button
          v-for="option in paletteOptions"
          :key="option"
          type="button"
          role="menuitemradio"
          class="palette-option"
          :aria-checked="option === palette"
          @click="choose(option)"
        >
          <span class="palette-dot" :style="{ backgroundColor: 'var(--st-palette-' + option + ')' }" aria-hidden="true"></span>
          <span>{{ c('console.palette.' + option) }}</span>
          <Icon v-if="option === palette" name="check" size="sm" class="palette-option__check" aria-hidden="true" />
        </button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.palette-switcher {
  position: relative;
  display: inline-flex;
  align-items: center;
}
.palette-trigger {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  height: 34px;
  padding-inline: 7px;
  border-radius: 999px;
  color: var(--st-ink-2);
  font-size: 0.78rem;
  white-space: nowrap;
}
.palette-trigger:hover, .palette-trigger[aria-expanded='true'] { background: var(--st-bg-soft); color: var(--st-ink); }
.palette-trigger:focus-visible, .palette-option:focus-visible { outline: 2px solid var(--st-brand-text); outline-offset: -2px; }
.palette-dot { flex: none; width: 14px; height: 14px; border-radius: 50%; border: 1px solid var(--st-line-2); }
.palette-dot--current { background: var(--st-brand); box-shadow: 0 0 0 3px var(--st-brand-soft); }
.palette-menu {
  position: absolute;
  top: calc(100% + 8px);
  right: 0;
  z-index: 90;
  width: 176px;
  max-height: min(70dvh, 320px);
  overflow-y: auto;
  outline: none;
  padding: 4px;
  border: 1px solid var(--st-line);
  border-radius: var(--st-r-sm);
  background: var(--st-bg);
  color: var(--st-ink);
  font: 0.82rem var(--st-font-body);
  box-shadow: var(--st-shadow-3);
  animation: palette-open 150ms var(--st-ease);
}
@keyframes palette-open { from { opacity: 0; transform: translateY(-4px) scale(0.98); } }

.palette-option { display: flex; align-items: center; gap: 9px; width: 100%; min-height: 38px; padding: 6px 8px; border-radius: var(--st-r-xs); text-align: start; background: none; border: 0; color: inherit; cursor: pointer; }
.palette-option:hover, .palette-option:focus-visible, .palette-option[aria-checked='true'] { background: var(--st-bg-soft); }
.palette-option__check { margin-inline-start: auto; color: var(--st-brand-text); }
@media (max-width: 767px) {
  .palette-trigger { width: 34px; padding-inline: 0; }
  .palette-trigger__label, .palette-trigger__chevron { display: none; }
  .palette-option { min-height: 44px; }
}
@media (prefers-reduced-motion: reduce) {
  .palette-menu { animation: none; }
}
</style>
