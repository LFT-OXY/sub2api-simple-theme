<script setup lang="ts">
import { computed, ref, shallowRef, useId, useTemplateRef } from 'vue'
import { useI18n } from 'vue-i18n'
import { useBodyScrollLock } from 'reka-ui'
import { useBillingCopy } from '@/composables/copy/billing'
import Icon from '@/theme/components/icons/Icon.vue'
import { formatCardShopCredit, type CardShopTier } from '@/utils/cardShop'
import CardShopRedeemPanel from './CardShopRedeemPanel.vue'

/*
 * 用原生 <dialog> 而不是 BaseDialog：BaseDialog 关闭时会把内容换成 HTML 快照再卸载，
 * 里面的 iframe 会重新加载，用户付到一半的进度就丢了。原生 dialog 关闭只是隐藏，
 * iframe 一直留在页面里；焦点限制、Esc 关闭、关闭后焦点归位也都由浏览器负责。
 */
const { t } = useI18n()
const { c, cf } = useBillingCopy()

const titleId = useId()
const dialog = useTemplateRef('dialog')
const tier = shallowRef<CardShopTier | null>(null)
const loaded = ref(false)
const reloads = ref(0)
const scrollLocked = useBodyScrollLock()

const title = computed(() => {
  if (!tier.value) return ''
  const { amount, label } = tier.value
  return amount ? cf('cardShop.dialogTitle', { amount: formatCardShopCredit(amount) }) : label
})
const steps = computed(() => [c('cardShop.dialogStep.pay'), c('cardShop.dialogStep.copy'), c('cardShop.dialogStep.redeem')])

/** 同一档位重复打开时保留原来的页面，换档位才重新加载 */
function open(next: CardShopTier) {
  if (next.url !== tier.value?.url) loaded.value = false
  tier.value = next
  dialog.value?.showModal()
  scrollLocked.value = true
}

function close() {
  dialog.value?.close()
}

function reload() {
  loaded.value = false
  reloads.value += 1
}

defineExpose({ open })
</script>

<template>
  <dialog ref="dialog" class="card-shop" :aria-labelledby="titleId" @close="scrollLocked = false">
    <header class="card-shop__head">
      <h2 :id="titleId" class="st-display-4 card-shop__title" tabindex="-1" autofocus>{{ title }}</h2>
      <button type="button" class="st-btn st-btn--ghost st-btn--sm" @click="reload">
        <Icon name="refresh" size="sm" aria-hidden="true" />
        {{ c('cardShop.reload') }}
      </button>
      <a :href="tier?.url" target="_blank" rel="noopener noreferrer" class="st-btn st-btn--ghost st-btn--sm">
        <Icon name="externalLink" size="sm" aria-hidden="true" />
        {{ c('cardShop.openNew') }}
      </a>
      <button type="button" class="st-icon-btn" :aria-label="t('common.close')" @click="close">
        <Icon name="x" size="md" aria-hidden="true" />
      </button>
    </header>
    <div class="card-shop__body">
      <div class="card-shop__frame">
        <iframe
          v-if="tier"
          :key="`${tier.url} ${reloads}`"
          :src="tier.url"
          :title="c('cardShop.frameTitle')"
          sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox"
          allow="payment; clipboard-write"
          referrerpolicy="no-referrer"
          @load="loaded = true"
        ></iframe>
        <div v-if="!loaded" class="card-shop__loading" role="status">
          <span class="card-shop__spin" aria-hidden="true"></span>
          <p>{{ c('cardShop.loading') }}</p>
          <p class="card-shop__loading-hint">{{ c('cardShop.loadingHint') }}</p>
        </div>
      </div>
      <CardShopRedeemPanel class="card-shop__side" :steps="steps" @done="close" />
    </div>
  </dialog>
</template>

<style scoped>
/* 9.PLUS 电脑版最窄 780px；弹窗只在视口 ≥1180px 时打开（见 CardShopRecharge），
   此时左侧至少有 810px，扣掉对方页面的滚动条仍放得下。 */
.card-shop {
  width: min(1280px, 100vw - 48px);
  max-width: none;
  height: min(860px, 100vh - 48px);
  height: min(860px, 100dvh - 48px);
  max-height: none;
  margin: auto;
  padding: 0;
  border: 1px solid var(--st-line);
  border-radius: 22px;
  background: var(--st-bg);
  color: var(--st-ink);
  box-shadow: var(--st-shadow-3);
  overflow: hidden;
  /* 滚动锁会给 body 加 pointer-events: none，这里要恢复 */
  pointer-events: auto;
}
.card-shop[open] { display: flex; flex-direction: column; }
.card-shop::backdrop { background: var(--st-overlay); }

.card-shop__head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px;
  padding: 12px 14px 12px 24px;
  border-bottom: 1px solid var(--st-line);
}
.card-shop__title { flex: 1 1 auto; margin: 0; min-width: 0; outline: none; overflow-wrap: anywhere; }
.card-shop__head .st-icon-btn:focus-visible { outline: 2px solid var(--st-brand); outline-offset: 2px; }

.card-shop__body { display: grid; grid-template-columns: minmax(0, 1fr) 320px; flex: 1; min-height: 0; }
.card-shop__frame { position: relative; min-width: 0; }
/* 对方页面只有浅色，暗色下也给白底，避免透明处透出深色 */
.card-shop__frame iframe { display: block; width: 100%; height: 100%; border: 0; background: #fff; color-scheme: light; }
.card-shop__loading {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 10px;
  background: var(--st-bg-soft);
  color: var(--st-ink-2);
  font-size: 0.9rem;
}
.card-shop__loading-hint { font-size: 0.8rem; color: var(--st-ink-3); }
.card-shop__spin {
  width: 24px;
  height: 24px;
  border: 2px solid var(--st-line-2);
  border-top-color: var(--st-brand);
  border-radius: 50%;
  animation: card-shop-spin 0.8s linear infinite;
}
@keyframes card-shop-spin { to { transform: rotate(360deg); } }
.card-shop__side { padding: 22px 24px; border-left: 1px solid var(--st-line); overflow-y: auto; overscroll-behavior: contain; }

/* 打开后又把窗口拖窄：上下排，进度不丢 */
@media (max-width: 860px) {
  .card-shop[open] { overflow-y: auto; }
  .card-shop__body { grid-template-columns: minmax(0, 1fr); flex: none; }
  .card-shop__frame { height: 60vh; height: 60dvh; }
  .card-shop__side { border-left: 0; border-top: 1px solid var(--st-line); }
}

@media (prefers-reduced-motion: no-preference) {
  .card-shop {
    opacity: 0;
    scale: 0.985;
    transition: opacity 180ms var(--st-ease), scale 180ms var(--st-ease),
      overlay 180ms allow-discrete, display 180ms allow-discrete;
  }
  .card-shop[open] { opacity: 1; scale: 1; }
  @starting-style { .card-shop[open] { opacity: 0; scale: 0.985; } }
}
</style>
