<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue'
import Icon from '@/theme/components/icons/Icon.vue'

export interface ContextMenuItem {
  key: string
  label: string
  /** 图标名（Icon 组件），可选 */
  icon?: string
  danger?: boolean
  disabled?: boolean
  /** 在这一项之前画一条分组分隔线 */
  separated?: boolean
}

type IconName = InstanceType<typeof Icon>['$props']['name']
const iconOf = (item: ContextMenuItem) => (item.icon ?? '') as IconName

const props = defineProps<{
  open: boolean
  x: number
  y: number
  items: ContextMenuItem[]
}>()
const emit = defineEmits<{ (e: 'select', key: string): void; (e: 'close'): void }>()

const panelRef = ref<HTMLElement | null>(null)
const position = ref({ left: 0, top: 0 })

/** 按视口边界收拢菜单坐标（与浮层库一致的 8px 安全边距），右侧/底部空间不足时向内翻。 */
function place() {
  const el = panelRef.value
  if (!el) return
  const rect = el.getBoundingClientRect()
  const pad = 8
  const maxLeft = Math.max(pad, window.innerWidth - rect.width - pad)
  const maxTop = Math.max(pad, window.innerHeight - rect.height - pad)
  position.value = {
    left: Math.max(pad, Math.min(props.x, maxLeft)),
    top: Math.max(pad, Math.min(props.y, maxTop)),
  }
}

function close() {
  emit('close')
}

function select(key: string, item: ContextMenuItem) {
  if (item.disabled) return
  emit('select', key)
}

function onDocumentPointerDown(event: Event) {
  const target = event.target as Node | null
  if (target && panelRef.value?.contains(target)) return
  close()
}

function onDocumentKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape') {
    event.preventDefault()
    close()
    return
  }
  if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp' && event.key !== 'Home' && event.key !== 'End') return
  const buttons = Array.from(panelRef.value?.querySelectorAll<HTMLButtonElement>('.ctx__item:not(:disabled)') ?? [])
  if (!buttons.length) return
  event.preventDefault()
  const current = buttons.indexOf(document.activeElement as HTMLButtonElement)
  let next = 0
  if (event.key === 'ArrowDown') next = current < 0 ? 0 : (current + 1) % buttons.length
  else if (event.key === 'ArrowUp') next = current <= 0 ? buttons.length - 1 : current - 1
  else if (event.key === 'End') next = buttons.length - 1
  buttons[next]?.focus({ preventScroll: true })
}

function bindListeners() {
  document.addEventListener('pointerdown', onDocumentPointerDown, true)
  document.addEventListener('keydown', onDocumentKeydown, true)
}
function unbindListeners() {
  document.removeEventListener('pointerdown', onDocumentPointerDown, true)
  document.removeEventListener('keydown', onDocumentKeydown, true)
}

watch(() => props.open, (open) => {
  if (!open) {
    unbindListeners()
    return
  }
  position.value = { left: props.x, top: props.y }
  bindListeners()
  void nextTick(() => {
    place()
    const first = panelRef.value?.querySelector<HTMLButtonElement>('.ctx__item:not(:disabled)')
    ;(first ?? panelRef.value)?.focus({ preventScroll: true })
  })
}, { immediate: true })

watch(() => [props.x, props.y], () => {
  if (!props.open) return
  position.value = { left: props.x, top: props.y }
  void nextTick(place)
})

onBeforeUnmount(unbindListeners)

const style = computed(() => ({ left: position.value.left + 'px', top: position.value.top + 'px' }))
</script>

<template>
  <Teleport to="body">
    <div
      v-if="open"
      ref="panelRef"
      class="ctx"
      role="menu"
      tabindex="-1"
      :style="style"
      @contextmenu.prevent
    >
      <template v-for="(item, index) in items" :key="item.key">
        <div v-if="item.separated && index > 0" class="ctx__sep" role="separator"></div>
        <button
          type="button"
          role="menuitem"
          class="ctx__item"
          :class="{ 'ctx__item--danger': item.danger, 'ctx__item--disabled': item.disabled }"
          :disabled="item.disabled"
          @click="select(item.key, item)"
        >
          <Icon v-if="item.icon" :name="iconOf(item)" size="xs" class="ctx__ico" aria-hidden="true" />
          <span class="ctx__label">{{ item.label }}</span>
        </button>
      </template>
    </div>
  </Teleport>
</template>

<style scoped>
:global(.ctx) {
  position: fixed;
  z-index: 200;
  min-width: 176px;
  padding: 6px;
  border: 1px solid var(--st-line);
  border-radius: 12px;
  background: var(--st-bg);
  box-shadow: var(--st-shadow-3);
  transform-origin: top left;
  outline: none;
  animation: ctx-enter 140ms var(--st-ease) both;
}
.ctx__item {
  display: flex; align-items: center; gap: 8px; width: 100%; min-height: 34px;
  padding: 7px 10px; border: 0; border-radius: 8px; background: none;
  font-family: inherit; font-size: 0.84rem; color: var(--st-ink-2);
  text-align: left; cursor: pointer;
  transition: background-color var(--st-t-fast) var(--st-ease), color var(--st-t-fast) var(--st-ease);
}
.ctx__item:hover:not(:disabled), .ctx__item:focus-visible:not(:disabled) { background: var(--st-bg-soft); color: var(--st-ink); }
.ctx__item:focus { outline: none; }
.ctx__item:focus-visible { outline: 2px solid var(--st-brand); outline-offset: -2px; }
.ctx__item--danger { color: var(--st-danger); }
.ctx__item--danger:hover:not(:disabled), .ctx__item--danger:focus-visible:not(:disabled) { background: var(--st-danger-soft); }
.ctx__item--disabled { opacity: 0.45; cursor: not-allowed; }
.ctx__label { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ctx__ico { flex: none; color: var(--st-ink-3); }
.ctx__item:hover:not(:disabled) .ctx__ico { color: var(--st-ink-2); }
.ctx__sep { height: 1px; margin: 4px 6px; background: var(--st-line); }

@keyframes ctx-enter { from { opacity: 0; transform: scale(0.97); } to { opacity: 1; transform: scale(1); } }
@media (prefers-reduced-motion: reduce) { .ctx { animation: none; } }
</style>
