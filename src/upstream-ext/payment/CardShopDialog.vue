<script setup lang="ts">
import { computed, ref, shallowRef, useId, useTemplateRef } from 'vue'
import { useI18n } from 'vue-i18n'
import { useElementSize } from '@vueuse/core'
import { useBodyScrollLock } from 'reka-ui'
import { useBillingCopy } from '@/composables/copy/billing'
import Icon from '@/theme/components/icons/Icon.vue'
import { formatCardShopCredit, type CardShopTier } from '@/utils/cardShop'
import CardShopRedeemPanel from './CardShopRedeemPanel.vue'
import { useCardShopStage } from './useCardShopStage'

/*
 * 两种页面需要的宽度（已给滚动条留出余量）。
 * - 商品页：正文固定 780px，外侧还挂着一栏二维码，宽度超过 810px 就会露出半截，所以刚好给到 800px。
 * - 付款结果页：内容固定 1104px，「复制」在最右边，窄了会被裁掉。
 */
const ITEM_PAGE_WIDTH = 800
const RESULT_PAGE_WIDTH = 1124

/*
 * 用原生 <dialog> 而不是 BaseDialog：BaseDialog 关闭时会把内容换成 HTML 快照再卸载，
 * 里面的 iframe 会重新加载，用户付到一半的进度就丢了。原生 dialog 关闭只是隐藏，
 * iframe 一直留在页面里；焦点限制、Esc 关闭、关闭后焦点归位也都由浏览器负责。
 */
const { t } = useI18n()
const { c, cf } = useBillingCopy()

const titleId = useId()
const dialog = useTemplateRef('dialog')
const frameBox = useTemplateRef('frameBox')
const frame = useTemplateRef('frame')
const tier = shallowRef<CardShopTier | null>(null)
const reloads = ref(0)
const scrollLocked = useBodyScrollLock()
const { stage, restart, onLoad } = useCardShopStage(frame)

const leftItemPage = computed(() => stage.value === 'leaving' || stage.value === 'result')
const pageWidth = computed(() => leftItemPage.value ? RESULT_PAGE_WIDTH : ITEM_PAGE_WIDTH)
const { width: boxWidth } = useElementSize(frameBox)
/** 放不下时按页面需要的宽度排版，再整体缩小；只改样式，iframe 不会重新加载 */
const frameStyle = computed(() => {
  // 浏览器缩放时宽度可能是 799.99 这样的小数，向上取整后再比
  if (!boxWidth.value || Math.ceil(boxWidth.value) >= pageWidth.value) return undefined
  const scale = boxWidth.value / pageWidth.value
  return { width: `${pageWidth.value}px`, height: `${100 / scale}%`, transform: `scale(${scale})` }
})

const title = computed(() => {
  if (!tier.value) return ''
  const { amount, label } = tier.value
  return amount ? cf('cardShop.dialogTitle', { amount: formatCardShopCredit(amount) }) : label
})
const steps = computed(() => [c('cardShop.dialogStep.pay'), c('cardShop.dialogStep.copy'), c('cardShop.dialogStep.redeem')])

function load(next: CardShopTier) {
  tier.value = next
  restart()
}

/** 用户可能要点这一档，先在隐藏的弹窗里加载；已经有页面时不动它，里面可能有付款进度 */
function preload(next: CardShopTier) {
  if (!tier.value) load(next)
}

/** 同一档位重复打开时保留原来的页面，换档位才重新加载 */
function open(next: CardShopTier) {
  if (next.url !== tier.value?.url) load(next)
  dialog.value?.showModal()
  scrollLocked.value = true
}

function close() {
  dialog.value?.close()
}

function reload() {
  reloads.value += 1
  restart()
}

defineExpose({ open, preload })
</script>

<template>
  <dialog
    ref="dialog"
    class="card-shop"
    :data-stage="stage"
    :style="{ '--card-shop-page': `${pageWidth}px` }"
    :aria-labelledby="titleId"
    @close="scrollLocked = false"
  >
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
      <div ref="frameBox" class="card-shop__frame">
        <iframe
          v-if="tier"
          ref="frame"
          :key="`${tier.url} ${reloads}`"
          :style="frameStyle"
          :src="tier.url"
          :title="c('cardShop.frameTitle')"
          sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox"
          allow="payment; clipboard-write"
          referrerpolicy="no-referrer"
          @load="onLoad"
        ></iframe>
        <Transition name="card-shop-cover">
          <div v-if="stage === 'opening' || stage === 'leaving'" class="card-shop__loading" role="status">
            <span class="card-shop__spin" aria-hidden="true"></span>
            <p>{{ c(leftItemPage ? 'cardShop.loadingResult' : 'cardShop.loading') }}</p>
            <p class="card-shop__loading-hint">{{ c(leftItemPage ? 'cardShop.loadingResultHint' : 'cardShop.loadingHint') }}</p>
          </div>
        </Transition>
      </div>
      <CardShopRedeemPanel class="card-shop__side" :steps="steps" @done="close" />
    </div>
  </dialog>
</template>

<style scoped>
/* 页面宽度 + 兑换栏 320px + 左右边框。弹窗只在视口 ≥1180px 时打开（见 CardShopRecharge），商品页不用缩小 */
.card-shop {
  width: min(var(--card-shop-page) + 322px, 100vw - 48px);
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
.card-shop__frame { position: relative; min-width: 0; overflow: hidden; }
/* 对方页面只有浅色，暗色下也给白底，避免透明处透出深色 */
.card-shop__frame iframe {
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  border: 0;
  background: #fff;
  color-scheme: light;
  transform-origin: 0 0;
}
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
  .card-shop__spin { animation: card-shop-spin 0.8s linear infinite; }
  .card-shop-cover-leave-active { transition: opacity 220ms var(--st-ease); pointer-events: none; }
  .card-shop-cover-leave-to { opacity: 0; }
  .card-shop {
    opacity: 0;
    scale: 0.985;
    transition: opacity 180ms var(--st-ease), scale 180ms var(--st-ease),
      overlay 180ms allow-discrete, display 180ms allow-discrete, width var(--card-shop-resize, 0s) var(--st-ease);
  }
  /* 只在盖着加载提示时让宽度过渡，平时拖动窗口要立即跟随 */
  .card-shop[data-stage='opening'], .card-shop[data-stage='leaving'] { --card-shop-resize: 240ms; }
  .card-shop[open] { opacity: 1; scale: 1; }
  @starting-style { .card-shop[open] { opacity: 0; scale: 0.985; } }
}
</style>
