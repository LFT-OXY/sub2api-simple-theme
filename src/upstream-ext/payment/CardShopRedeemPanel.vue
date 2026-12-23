<script setup lang="ts">
import { computed, useId, useTemplateRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useBillingCopy } from '@/composables/copy/billing'
import Icon from '@/theme/components/icons/Icon.vue'
import { CARD_SHOP_ORDER_URL } from '@/utils/cardShop'
import { formatCurrency } from '@/utils/format'
import { useCardShopRedeem } from './useCardShopRedeem'

defineProps<{
  steps: readonly string[]
  /** 用户从付款页切回来时的提示 */
  prompt?: string
}>()
const emit = defineEmits<{ done: [] }>()

const { t } = useI18n()
const { c, cf } = useBillingCopy()
const { code, unfilledCodes, fillFromCopied, status, submit, dismiss } = useCardShopRedeem()

const id = useId()
const root = useTemplateRef('root')
const form = useTemplateRef('form')
const input = useTemplateRef('input')
const doneButton = useTemplateRef('doneButton')

const submitting = computed(() => status.value.phase === 'submitting')
const errorMessage = computed(() => status.value.phase === 'failed' ? status.value.message : '')

// 非 HTTPS 或旧浏览器没有读剪贴板的能力，此时不显示按钮，用户照常手动粘贴
const canPaste = typeof navigator !== 'undefined' && typeof navigator.clipboard?.readText === 'function'

async function paste() {
  try {
    const text = (await navigator.clipboard.readText()).trim()
    if (text && !fillFromCopied(text)) {
      code.value = text
      unfilledCodes.value = 0
    }
  } catch {
    // 用户拒绝授权：把焦点交给输入框，手动粘贴
  }
  input.value?.focus()
}

/** 单行输入框会去掉换行，「一键复制」的内容要在粘贴进去之前取出兑换码 */
function onPaste(event: ClipboardEvent) {
  if (submitting.value) return
  if (fillFromCopied(event.clipboardData?.getData('text/plain') ?? '')) event.preventDefault()
}

// 状态两处共用，只有发起提交的这一处接管焦点
let submittedHere = false
function onSubmit() {
  submittedHere = true
  void submit()
}
watch(status, ({ phase }, previous) => {
  if (!submittedHere || previous.phase !== 'submitting') return
  submittedHere = false
  if (phase === 'done') doneButton.value?.focus()
  else input.value?.focus()
}, { flush: 'post' })

function finish() {
  dismiss()
  emit('done')
}

defineExpose({
  focus: () => root.value?.focus({ preventScroll: true }),
  reveal: () => form.value?.scrollIntoView({
    block: 'center',
    behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
  }),
})
</script>

<template>
  <section ref="root" class="card-redeem" tabindex="-1" :aria-labelledby="`${id}-title`">
    <h2 :id="`${id}-title`" class="st-display-4 card-redeem__title">{{ c('cardShop.redeemTitle') }}</h2>
    <ol class="card-redeem__steps">
      <li v-for="(step, index) in steps" :key="index">{{ step }}</li>
    </ol>

    <form ref="form" class="card-redeem__form" @submit.prevent="onSubmit">
      <div role="status">
        <p v-if="prompt && status.phase !== 'done'" class="card-redeem__prompt">
          <Icon name="clipboard" size="sm" aria-hidden="true" />
          {{ prompt }}
        </p>
      </div>
      <div>
        <label class="st-label" :for="`${id}-code`">{{ t('redeem.redeemCodeLabel') }}</label>
        <div class="card-redeem__field">
          <input
            :id="`${id}-code`"
            ref="input"
            v-model="code"
            type="text"
            autocomplete="off"
            autocapitalize="none"
            spellcheck="false"
            enterkeyhint="go"
            class="st-input card-redeem__input"
            :class="{ 'st-input--error': errorMessage, 'card-redeem__input--paste': canPaste }"
            :placeholder="t('redeem.redeemCodePlaceholder')"
            :readonly="submitting"
            :aria-invalid="Boolean(errorMessage)"
            :aria-describedby="errorMessage ? `${id}-error` : undefined"
            @paste="onPaste"
            @input="unfilledCodes = 0"
          />
          <button v-if="canPaste" type="button" class="st-btn st-btn--quiet st-btn--sm card-redeem__paste"
            :disabled="submitting" @click="paste">
            {{ c('cardShop.paste') }}
          </button>
        </div>
        <p v-if="errorMessage" :id="`${id}-error`" role="alert" class="card-redeem__error">{{ errorMessage }}</p>
        <div role="status">
          <p v-if="unfilledCodes" class="card-redeem__prompt card-redeem__more">
            <Icon name="infoCircle" size="sm" aria-hidden="true" />
            {{ cf('cardShop.moreCodes', { count: unfilledCodes }) }}
          </p>
        </div>
      </div>
      <button type="submit" class="st-btn st-btn--primary st-btn--lg" :disabled="!code.trim() || submitting">
        {{ submitting ? t('redeem.redeeming') : t('redeem.redeemButton') }}
      </button>
    </form>

    <div v-if="status.phase === 'done'" class="card-redeem__result">
      <div :id="`${id}-result`">
        <p class="card-redeem__result-title">
          <Icon name="checkCircle" size="md" aria-hidden="true" />
          {{ t('redeem.redeemSuccess') }}
        </p>
        <dl class="card-redeem__rows">
          <div v-if="status.code.type === 'subscription'">
            <dt>{{ t('redeem.subscriptionAssigned') }}</dt>
            <dd>
              {{ status.code.group?.name }}
              <template v-if="status.code.validity_days">{{ t('redeem.subscriptionDays', { days: status.code.validity_days }) }}</template>
            </dd>
          </div>
          <div v-else-if="status.code.type === 'concurrency'">
            <dt>{{ t('redeem.added') }}</dt>
            <dd>{{ status.code.value }} {{ t('redeem.concurrentRequests') }}</dd>
          </div>
          <template v-else>
            <div>
              <dt>{{ c('result.credited') }}</dt>
              <dd class="card-redeem__credited">{{ formatCurrency(status.code.value) }}</dd>
            </div>
            <div v-if="status.newBalance !== null">
              <dt>{{ t('redeem.newBalance') }}</dt>
              <dd>{{ formatCurrency(status.newBalance) }}</dd>
            </div>
          </template>
        </dl>
      </div>
      <button ref="doneButton" type="button" class="st-btn st-btn--primary" :aria-describedby="`${id}-result`" @click="finish">
        {{ c('cardShop.done') }}
      </button>
    </div>

    <a :href="CARD_SHOP_ORDER_URL" target="_blank" rel="noopener noreferrer" class="card-redeem__order">
      {{ c('cardShop.findOrder') }}
      <Icon name="externalLink" size="xs" aria-hidden="true" />
    </a>
  </section>
</template>

<style scoped>
.card-redeem { display: flex; flex-direction: column; gap: 18px; min-width: 0; outline: none; }
.card-redeem__title { margin: 0; }

.card-redeem__steps { display: grid; gap: 10px; margin: 0; padding: 0; list-style: none; counter-reset: step; }
.card-redeem__steps li {
  display: grid;
  grid-template-columns: 22px minmax(0, 1fr);
  gap: 10px;
  font-size: 0.86rem;
  line-height: 22px;
  color: var(--st-ink-2);
  counter-increment: step;
}
.card-redeem__steps li::before {
  content: counter(step);
  display: grid;
  place-items: center;
  height: 22px;
  border-radius: 50%;
  background: var(--st-brand-soft);
  color: var(--st-brand-text);
  font-size: 0.75rem;
  font-weight: 600;
}

.card-redeem__form { display: flex; flex-direction: column; gap: 12px; }
.card-redeem__prompt {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  padding: 10px 12px;
  border: 1px solid var(--st-brand-line);
  border-radius: var(--st-r-sm);
  background: var(--st-brand-soft);
  color: var(--st-ink);
  font-size: 0.86rem;
  line-height: 1.5;
}
.card-redeem__more { margin-top: 10px; }
.card-redeem__prompt > svg { flex: none; margin-top: 3px; color: var(--st-brand-text); }

.card-redeem__field { position: relative; }
/* 16px：iOS 聚焦更小的输入框会放大整页 */
.card-redeem__input { height: 48px; font-family: var(--st-font-mono); font-size: 1rem; }
.card-redeem__input--paste { padding-right: 80px; }
.card-redeem .card-redeem__paste { position: absolute; top: 6px; right: 6px; height: 36px; min-height: 0; }
.card-redeem__error { margin-top: 6px; font-size: 0.82rem; line-height: 1.5; color: var(--st-danger); }

.card-redeem__result {
  display: flex;
  flex-direction: column;
  gap: 14px;
  padding: 14px 16px;
  border: 1px solid var(--st-brand-line);
  border-radius: var(--st-r-md);
  background: var(--st-brand-soft);
}
.card-redeem__result-title { display: flex; align-items: center; gap: 8px; font-weight: 600; color: var(--st-ink); }
.card-redeem__result-title > svg { color: var(--st-ok); }
.card-redeem__rows { display: grid; gap: 6px; margin: 10px 0 0; font-size: 0.86rem; }
.card-redeem__rows > div { display: flex; align-items: baseline; justify-content: space-between; gap: 12px; }
.card-redeem__rows dt { color: var(--st-ink-2); }
.card-redeem__rows dd { margin: 0; font-weight: 600; color: var(--st-ink); text-align: right; font-variant-numeric: tabular-nums; overflow-wrap: anywhere; }
.card-redeem__rows .card-redeem__credited { font-family: var(--st-font-display); font-size: 1.4rem; }

.card-redeem__order {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  align-self: flex-start;
  min-height: 32px;
  font-size: 0.84rem;
  color: var(--st-ink-2);
  text-decoration: underline;
  text-underline-offset: 3px;
}
.card-redeem__order:hover { color: var(--st-ink); }
.card-redeem__order:focus-visible { outline: 2px solid var(--st-brand); outline-offset: 2px; border-radius: 4px; }
</style>
