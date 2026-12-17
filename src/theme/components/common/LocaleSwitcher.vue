<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, shallowRef } from 'vue'
import { useI18n } from 'vue-i18n'
import { setLocale, availableLocales } from '@/i18n'

withDefaults(defineProps<{ block?: boolean }>(), { block: false })

const { locale } = useI18n()
const switching = shallowRef(false)
const open = shallowRef(false)
const rootRef = ref<HTMLElement | null>(null)
const triggerRef = ref<HTMLButtonElement | null>(null)
const currentLocaleCode = computed(() => locale.value || 'zh')
const currentName = computed(() => availableLocales.find(item => item.code === currentLocaleCode.value)?.name ?? '中文')
const label = computed(() => (currentLocaleCode.value === 'zh' ? '切换语言' : 'Switch language'))

async function select(code: string) {
  if (switching.value) return
  if (code === currentLocaleCode.value) {
    open.value = false
    return
  }
  switching.value = true
  try {
    await setLocale(code)
  } finally {
    switching.value = false
    open.value = false
  }
}

function toggleOpen() {
  if (switching.value) return
  open.value = !open.value
  if (open.value) {
    void nextTick(() => {
      rootRef.value?.querySelector<HTMLElement>('.ls__opt--on')?.focus({ preventScroll: true })
    })
  }
}

function closeOnOutside(event: MouseEvent) {
  if (!open.value) return
  const target = event.target as Node | null
  if (target && rootRef.value?.contains(target)) return
  open.value = false
}

function onKeydown(event: KeyboardEvent) {
  if (!open.value) return
  if (event.key === 'Escape') {
    event.preventDefault()
    open.value = false
    triggerRef.value?.focus({ preventScroll: true })
  }
}

function onTriggerKeydown(event: KeyboardEvent) {
  if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
    event.preventDefault()
    if (!open.value) toggleOpen()
  }
}

function onMenuKeydown(event: KeyboardEvent) {
  if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return
  event.preventDefault()
  const options = Array.from(rootRef.value?.querySelectorAll<HTMLButtonElement>('.ls__opt') ?? [])
  if (!options.length) return
  const current = options.indexOf(document.activeElement as HTMLButtonElement)
  const delta = event.key === 'ArrowDown' ? 1 : -1
  const next = options[(current + delta + options.length) % options.length]
  next?.focus({ preventScroll: true })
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
  <div ref="rootRef" class="ls" :class="{ 'ls--open': open, 'ls--block': block }" @click.stop>
    <button
      ref="triggerRef"
      type="button"
      class="ls__trigger"
      :aria-label="label"
      :title="label"
      aria-haspopup="menu"
      :aria-expanded="open"
      :disabled="switching"
      @click="toggleOpen"
      @keydown="onTriggerKeydown"
    >
      <svg class="ls__ico" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <path d="M4 5.5h8" />
        <path d="M8 3.5v2" />
        <path d="M5.5 5.5c.6 3.2 2.8 5.9 5.8 7.4" />
        <path d="M10.5 5.5c-.6 3.2-2.8 5.9-5.8 7.4" />
        <path d="M12.5 20.5l3.8-9.5 3.8 9.5" />
        <path d="M13.8 17.2h5.6" />
      </svg>
      <span class="ls__cur">{{ currentName }}</span>
      <svg class="ls__chev" viewBox="0 0 20 20" width="12" height="12" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <path d="M5.5 7.5l4.5 4.5 4.5-4.5" />
      </svg>
    </button>

    <div
      v-if="open"
      class="ls__menu"
      role="menu"
      :aria-label="label"
      @keydown="onMenuKeydown"
    >
      <button
        v-for="item in availableLocales"
        :key="item.code"
        type="button"
        role="menuitemradio"
        class="ls__opt"
        :class="{ 'ls__opt--on': item.code === currentLocaleCode }"
        :aria-checked="item.code === currentLocaleCode"
        :disabled="switching"
        @click="select(item.code)"
      >
        <span class="ls__opt-name">{{ item.name }}</span>
        <svg v-if="item.code === currentLocaleCode" class="ls__check" viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="M3 8.5l3.2 3L13 4.5" />
        </svg>
      </button>
    </div>
  </div>
</template>

<style scoped>
.ls { position: relative; display: inline-flex; }

/* ---- 触发按钮：图标 + 当前语言 + 小箭头，胶囊形态 ---- */
.ls__trigger {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 30px;
  padding: 0 9px 0 8px;
  border: 1px solid var(--st-line);
  border-radius: 999px;
  background: var(--st-bg-sink);
  color: var(--st-ink-2);
  font-family: inherit;
  font-size: 0.76rem;
  font-weight: 500;
  cursor: pointer;
  white-space: nowrap;
  transition: color var(--st-t-fast) var(--st-ease), border-color var(--st-t-fast) var(--st-ease), background-color var(--st-t-fast) var(--st-ease);
}
.ls__trigger:hover { color: var(--st-ink); border-color: var(--st-line-2); }
.ls__trigger:disabled { opacity: 0.6; cursor: default; }
.ls__trigger:focus-visible { outline: 2px solid var(--st-brand); outline-offset: 2px; }
.ls--open .ls__trigger { color: var(--st-ink); border-color: var(--st-line-2); background: var(--st-bg); }
.ls--open .ls__chev { transform: rotate(180deg); }
.ls__ico { flex: none; }
.ls__cur { line-height: 1; }
.ls__chev { flex: none; color: var(--st-ink-3); transition: transform var(--st-t) var(--st-ease); }

/* 块级形态：撑满一行，下拉与触发器同宽，避免错位与溢出 */
.ls--block { display: flex; width: 100%; }
.ls--block .ls__trigger { flex: 1 1 auto; width: 100%; height: 40px; justify-content: space-between; padding-inline: 12px; border-radius: 10px; font-size: 0.86rem; }

/* ---- 下拉菜单 ---- */
.ls__menu {
  position: absolute;
  top: calc(100% + 8px);
  right: 0;
  z-index: 70;
  min-width: 148px;
  max-height: min(70dvh, 320px);
  overflow-y: auto;
  outline: none;
  user-select: none;
  margin: 0;
  padding: 5px;
  list-style: none;
  border: 1px solid var(--st-line);
  border-radius: 12px;
  background: var(--st-bg);
  box-shadow: var(--st-shadow-3);
  animation: ls-open 180ms cubic-bezier(0.16, 1, 0.3, 1);
}
.ls--block .ls__menu {
  left: 0;
  right: auto;
  width: 100%;
  min-width: 0;
}
.ls__opt {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  width: 100%;
  min-height: 34px;
  padding: 7px 10px;
  border: 0;
  border-radius: 8px;
  background: none;
  color: var(--st-ink-2);
  font-family: inherit;
  font-size: 0.84rem;
  text-align: left;
  cursor: pointer;
  transition: background-color var(--st-t-fast) var(--st-ease), color var(--st-t-fast) var(--st-ease);
}
.ls__opt:hover, .ls__opt:focus-visible { background: var(--st-bg-soft); color: var(--st-ink); }
.ls__opt:focus-visible { outline: 2px solid var(--st-brand); outline-offset: -2px; }
.ls__opt:disabled { opacity: 0.6; cursor: default; }
.ls__opt--on { color: var(--st-ink); font-weight: 600; }
.ls__check { flex: none; color: var(--st-brand-text); }

@keyframes ls-open { from { opacity: 0; transform: translateY(-4px) scale(0.98); } }

@media (prefers-reduced-motion: reduce) {
  .ls__menu { animation: none; }
  .ls__chev { transition: none; }
}
</style>
