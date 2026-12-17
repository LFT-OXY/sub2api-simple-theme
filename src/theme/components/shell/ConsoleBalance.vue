<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import Icon from '@/theme/components/icons/Icon.vue'
import { formatCurrency } from '@/utils/format'

const props = defineProps<{ available?: number; frozen?: number }>()
const { t } = useI18n()
const open = ref(false)
const rootRef = ref<HTMLElement | null>(null)
const triggerRef = ref<HTMLButtonElement | null>(null)

const isAmount = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value)

/** 登录态恢复阶段 user.balance 可能尚未就绪：用占位符，不显示错误的 $0.00 */
const availableText = computed(() => (isAmount(props.available) ? formatCurrency(props.available) : '—'))
const frozenText = computed(() => (isAmount(props.frozen) ? formatCurrency(props.frozen) : '—'))
const totalText = computed(() => {
  if (!isAmount(props.available)) {
    return '—'
  }
  return formatCurrency(props.available + (isAmount(props.frozen) ? props.frozen : 0))
})

function closeOnOutside(event: MouseEvent) {
  if (!open.value) return
  const target = event.target as Node | null
  if (target && rootRef.value?.contains(target)) return
  open.value = false
}

function onKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape' && open.value) {
    open.value = false
    triggerRef.value?.focus({ preventScroll: true })
  }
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
  <div ref="rootRef" class="cb" @click.stop>
    <button
      ref="triggerRef"
      type="button"
      class="cb__trigger"
      :class="{ 'cb__trigger--open': open }"
      :aria-label="t('common.availableBalance') + ' ' + availableText"
      aria-haspopup="true"
      :aria-expanded="open"
      @click="open = !open"
    >
      <Icon class="cb__icon" name="creditCard" size="sm" aria-hidden="true" />
      <span class="cb__label">{{ t('common.balance') }}</span>
      <span class="cb__amount st-num">{{ availableText }}</span>
      <Icon class="cb__chevron" name="chevronDown" size="xs" aria-hidden="true" />
    </button>

    <dl v-if="open" class="cb__details" :aria-label="t('common.balance')">
      <div class="cb__row">
        <dt>{{ t('common.availableBalance') }}</dt>
        <dd class="st-num">{{ availableText }}</dd>
      </div>
      <div class="cb__row">
        <dt>{{ t('common.frozenBalance') }}</dt>
        <dd class="st-num">{{ frozenText }}</dd>
      </div>
      <div class="cb__row cb__row--total">
        <dt>{{ t('common.totalBalance') }}</dt>
        <dd class="st-num">{{ totalText }}</dd>
      </div>
    </dl>
  </div>
</template>

<style scoped>
.cb {
  position: relative;
  display: inline-flex;
  align-items: center;
}
.cb__trigger {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
  max-width: 196px;
  height: var(--cc-top-block-height);
  padding: 0 12px;
  border: 1px solid var(--st-line);
  border-radius: var(--st-r-md);
  background: var(--st-bg);
  box-shadow: var(--st-shadow-1);
  color: var(--st-ink);
  font-family: inherit;
  font-size: 0.82rem;
  cursor: pointer;
  white-space: nowrap;
}
.cb__trigger:hover,
.cb__trigger--open { border-color: var(--st-line-2); background: var(--st-bg-soft); }
.cb__trigger:focus-visible { outline: 2px solid var(--st-brand); outline-offset: 2px; }
.cb__icon { flex: none; color: var(--st-brand-text); }
.cb__label, .cb__chevron { flex: none; color: var(--st-ink-2); }
.cb__chevron { transition: transform var(--st-t-fast) var(--st-ease); }
.cb__trigger--open .cb__chevron { transform: rotate(180deg); }
.cb__amount { overflow: hidden; font-weight: 650; text-overflow: ellipsis; }

.cb__details {
  position: absolute;
  top: calc(100% + 8px);
  right: 0;
  z-index: 95;
  display: grid;
  gap: 10px;
  width: min(240px, calc(100vw - 32px));
  margin: 0;
  padding: 14px;
  border: 1px solid var(--st-line);
  border-radius: var(--st-r-md);
  background: var(--st-bg);
  box-shadow: var(--st-shadow-3);
  font-size: 0.82rem;
  transform-origin: top right;
  animation: cb-pop-in 140ms var(--st-ease);
}
@keyframes cb-pop-in {
  from { opacity: 0; transform: translateY(-4px) scale(0.98); }
  to { opacity: 1; transform: none; }
}
@media (prefers-reduced-motion: reduce) {
  .cb__details { animation: none; }
  .cb__chevron { transition: none; }
}
.cb__row {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  color: var(--st-ink-2);
}
.cb__row dd { margin: 0; color: var(--st-ink); font-weight: 600; text-align: end; overflow-wrap: anywhere; }
.cb__row dt { flex-shrink: 0; }
.cb__row--total { padding-top: 10px; border-top: 1px solid var(--st-line); }
</style>
