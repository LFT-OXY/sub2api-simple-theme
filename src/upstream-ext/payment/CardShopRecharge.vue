<script setup lang="ts">
import { computed, ref, useTemplateRef } from 'vue'
import { useI18n } from 'vue-i18n'
import { useEventListener, useMediaQuery, useTimeoutFn } from '@vueuse/core'
import { useBillingCopy } from '@/composables/copy/billing'
import { useAuthStore } from '@/stores/auth'
import Icon from '@/theme/components/icons/Icon.vue'
import { formatCardShopCredit, formatCardShopPrice, type CardShopTier } from '@/utils/cardShop'
import { isMobileDevice } from '@/utils/device'
import { formatCurrency } from '@/utils/format'
import CardShopDialog from './CardShopDialog.vue'
import CardShopRedeemPanel from './CardShopRedeemPanel.vue'
import { provideCardShopRedeem } from './useCardShopRedeem'

defineProps<{ tiers: readonly CardShopTier[] }>()

const { t } = useI18n()
const { c, cf } = useBillingCopy()
const authStore = useAuthStore()
provideCardShopRedeem()

const dialog = useTemplateRef('dialog')
const panel = useTemplateRef('panel')
const steps = computed(() => [c('cardShop.step.pay'), c('cardShop.step.copy'), c('cardShop.step.redeem')])

/*
 * 9.PLUS 的手机版下单后会让当前页面跳去支付宝，嵌进来会把用户带走；
 * 电脑版最窄 780px，窗口放不下时也不嵌。这两种情况都在新标签页打开，本页留在原处等用户回来兑换。
 */
const mobile = isMobileDevice()
const wideEnough = useMediaQuery('(min-width: 1180px)')
const embeddable = computed(() => !mobile && wideEnough.value)

// 停留一小会儿才算想点这一档，鼠标只是路过时不加载
const { start: startPreload, stop: cancelPreload } = useTimeoutFn(
  (tier: CardShopTier) => dialog.value?.preload(tier), 100, { immediate: false },
)
function onTierIntent(tier: CardShopTier) {
  if (embeddable.value) startPreload(tier)
}

const prompt = ref('')
let leftForPayment = false

function onTierClick(tier: CardShopTier) {
  prompt.value = ''
  if (embeddable.value) dialog.value?.open(tier)
  // 链接由浏览器在新标签页打开，这里只记下用户去付款了
  else leftForPayment = true
}

useEventListener(document, 'visibilitychange', () => {
  if (document.visibilityState !== 'visible' || !leftForPayment) return
  leftForPayment = false
  prompt.value = c('cardShop.returned')
  panel.value?.reveal()
})
</script>

<template>
  <div class="card-recharge">
    <section class="st-card st-card--pad card-recharge__main">
      <div class="card-recharge__balance">
        <span class="card-recharge__caption">{{ t('payment.currentBalance') }}</span>
        <strong class="st-num">{{ formatCurrency(authStore.user?.balance) }}</strong>
      </div>
      <h2 class="st-display-4 card-recharge__title">{{ c('cardShop.choose') }}</h2>
      <div class="card-recharge__tiers">
        <component
          :is="embeddable ? 'button' : 'a'"
          v-for="tier in tiers"
          :key="tier.id"
          v-bind="embeddable
            ? { type: 'button', 'aria-haspopup': 'dialog' }
            : { href: tier.url, target: '_blank', rel: 'noopener noreferrer' }"
          class="card-recharge__tier"
          @pointerenter="onTierIntent(tier)"
          @pointerleave="cancelPreload"
          @focus="onTierIntent(tier)"
          @blur="cancelPreload"
          @click="onTierClick(tier)"
        >
          <template v-if="tier.amount">
            <span class="card-recharge__caption">{{ c('result.credited') }}</span>
            <span class="card-recharge__credit st-num">{{ formatCardShopCredit(tier.amount) }}</span>
            <span class="card-recharge__caption">{{ cf('cardShop.price', { price: formatCardShopPrice(tier.amount) }) }}</span>
          </template>
          <span v-else class="card-recharge__label">{{ tier.label }}</span>
          <Icon v-if="!embeddable" name="externalLink" size="xs" class="card-recharge__external" aria-hidden="true" />
        </component>
      </div>
      <p class="card-recharge__note">{{ c('cardShop.note') }}</p>
    </section>

    <div class="st-card st-card--pad">
      <CardShopRedeemPanel ref="panel" :steps="steps" :prompt="prompt" @done="panel?.focus()" />
    </div>

    <CardShopDialog ref="dialog" />
  </div>
</template>

<style scoped>
.card-recharge { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--pay-gap); align-items: start; }
.card-recharge__main { display: grid; gap: var(--pay-gap); min-width: 0; }

.card-recharge__balance { display: grid; gap: 4px; padding-bottom: var(--pay-gap); border-bottom: 1px solid var(--st-line); }
.card-recharge__balance strong {
  font-family: var(--st-font-display);
  font-size: clamp(1.7rem, 3.4vw, 2.1rem);
  font-weight: 600;
  line-height: 1.15;
  color: var(--st-ink);
  overflow-wrap: anywhere;
}
.card-recharge__title { margin: 0; }

.card-recharge__tiers { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
.card-recharge__tier {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  justify-content: center;
  gap: 4px;
  min-width: 0;
  min-height: 112px;
  padding: 14px 16px;
  border: 1px solid var(--st-line-2);
  border-radius: var(--st-r-md);
  background: var(--st-bg);
  color: var(--st-ink);
  font-family: inherit;
  text-align: left;
  cursor: pointer;
  transition: border-color var(--st-t) var(--st-ease), background-color var(--st-t) var(--st-ease);
}
.card-recharge__tier:hover { border-color: var(--st-brand-text); background: var(--st-brand-soft); }
.card-recharge__tier:focus-visible { outline: 2px solid var(--st-brand); outline-offset: 2px; }
.card-recharge__caption { font-size: 0.78rem; line-height: 1.4; color: var(--st-ink-2); }
.card-recharge__credit { font-family: var(--st-font-display); font-size: 1.7rem; font-weight: 600; line-height: 1.1; letter-spacing: -0.03em; }
.card-recharge__label { font-weight: 600; line-height: 1.4; overflow-wrap: anywhere; }
.card-recharge__external { position: absolute; top: 12px; right: 12px; color: var(--st-ink-3); }
.card-recharge__note { font-size: 0.82rem; line-height: 1.6; color: var(--st-ink-2); }

@media (min-width: 900px) {
  .card-recharge { grid-template-columns: minmax(0, 1.2fr) minmax(0, 1fr); }
}
</style>
