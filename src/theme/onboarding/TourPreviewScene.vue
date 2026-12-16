<template>
  <div ref="fitRef" class="pv-fit" :style="{ height: fitHeight + 'px' }" aria-hidden="true">
    <div class="pv" :class="'pv--' + kind" :style="{ transform: 'scale(' + scale + ')' }">
      <div class="pv-window">
      <aside class="pv-side">
        <span class="pv-logo"></span>
        <span class="pv-nav pv-nav--on"></span>
        <span class="pv-nav"></span>
        <span class="pv-nav"></span>
        <span class="pv-nav pv-nav--short"></span>
      </aside>
      <div class="pv-main">
        <div class="pv-top">
          <span class="pv-top-title"></span>
          <span class="pv-top-pill"></span>
        </div>

        <div v-if="showDash" class="pv-dash">
          <div class="pv-stats">
            <div class="pv-stats-copy">
              <span class="pv-label">{{ c('tour.previewBalance') }}</span>
              <strong class="pv-amount">$1,280.00</strong>
            </div>
            <div class="pv-bars">
              <span></span><span></span><span></span>
            </div>
          </div>
          <div class="pv-actions">
            <span class="pv-action pv-action--primary">{{ c('tour.previewCreate') }}</span>
            <span class="pv-action"></span>
            <span class="pv-action"></span>
          </div>
          <div class="pv-chart">
            <span v-for="n in 5" :key="n"></span>
          </div>
        </div>

        <div v-if="showKeys" class="pv-keys">
          <div class="pv-keys-toolbar">
            <span class="pv-search"></span>
            <span class="pv-create-btn">{{ c('tour.previewCreate') }}</span>
          </div>
          <div class="pv-cards">
            <div class="pv-key-card">
              <span class="pv-key-name"></span>
              <span class="pv-key-bar"></span>
              <span class="pv-key-bar pv-key-bar--short"></span>
            </div>
            <div class="pv-key-card">
              <span class="pv-key-name"></span>
              <span class="pv-key-bar"></span>
              <span class="pv-key-bar pv-key-bar--short"></span>
            </div>
          </div>
          <div v-if="kind === 'create'" class="pv-modal">
            <span class="pv-modal-title"></span>
            <span class="pv-input"></span>
            <span class="pv-input pv-input--short"></span>
            <span class="pv-modal-btn">{{ c('tour.previewCreate') }}</span>
          </div>
        </div>

        <div v-if="kind === 'input' || kind === 'provider' || kind === 'select' || kind === 'submit'" class="pv-generic">
          <div v-if="kind === 'input'" class="pv-form">
            <span class="pv-form__title"></span>
            <div class="pv-field pv-field--active">
              <i class="pv-field__label"></i>
              <span class="pv-field__box">
                <b class="pv-type-text">{{ c('tour.previewKeyName') }}</b>
              </span>
            </div>
            <div class="pv-field">
              <i class="pv-field__label"></i>
              <span class="pv-field__box pv-field__box--muted"></span>
            </div>
            <div class="pv-form__foot">
              <span class="pv-btn-ghost"></span>
              <span class="pv-btn-main"></span>
            </div>
          </div>

          <div v-else-if="kind === 'provider'" class="pv-form">
            <span class="pv-form__title"></span>
            <i class="pv-field__label"></i>
            <div class="pv-providers">
              <span class="pv-provider"></span>
              <span class="pv-provider pv-provider--pick"><i></i></span>
              <span class="pv-provider"></span>
            </div>
            <div class="pv-form__foot">
              <span class="pv-btn-ghost"></span>
              <span class="pv-btn-main"></span>
            </div>
          </div>

          <div v-else-if="kind === 'select'" class="pv-form">
            <span class="pv-form__title"></span>
            <i class="pv-field__label"></i>
            <span class="pv-field__box pv-field__box--active">
              <b class="pv-field__value">{{ c('tour.previewGroup') }}</b>
              <i class="pv-field__caret"></i>
            </span>
            <div class="pv-options">
              <span class="pv-option"></span>
              <span class="pv-option pv-option--pick"></span>
              <span class="pv-option"></span>
            </div>
          </div>

          <div v-else class="pv-form pv-form--submit">
            <span class="pv-form__title"></span>
            <span class="pv-summary"></span>
            <span class="pv-summary pv-summary--short"></span>
            <div class="pv-form__foot">
              <span class="pv-btn-ghost"></span>
              <span class="pv-btn-main pv-btn-main--text">{{ c('tour.previewSubmit') }}</span>
            </div>
          </div>
        </div>

        <div v-if="kind === 'import-card'" class="pv-generic">
          <div class="pv-impcard">
            <div class="pv-impcard__top">
              <span class="pv-impcard__dot"></span>
              <span class="pv-impcard__name"></span>
              <span class="pv-impcard__status"></span>
            </div>
            <div class="pv-impcard__key"><i></i></div>
            <div class="pv-impcard__foot">
              <span class="pv-import-btn">
                <svg viewBox="0 0 16 16" width="8" height="8" fill="none" stroke="currentColor" stroke-width="1.4" aria-hidden="true">
                  <path d="M8 2.2l1.4 3.4 3.4 1.4-3.4 1.4L8 11.8 6.6 8.4 3.2 7l3.4-1.4z" stroke-linejoin="round" />
                </svg>
                {{ c('tour.previewQuickImport') }}
              </span>
              <span class="pv-impcard__icons"><i></i><i></i><i></i></span>
            </div>
          </div>
        </div>

        <div v-if="kind === 'import-pick'" class="pv-generic">
          <div class="pv-picker">
            <span class="pv-form__title"></span>
            <div class="pv-pick-row pv-pick-row--pick">
              <span class="pv-pick-ico"></span>
              <span class="pv-pick-copy"><b>Magpie</b><i></i></span>
              <span class="pv-pick-chev"></span>
            </div>
            <div class="pv-pick-row">
              <span class="pv-pick-ico"></span>
              <span class="pv-pick-copy"><b>CC Switch</b><i></i></span>
              <span class="pv-pick-chev"></span>
            </div>
          </div>
        </div>
      </div>
    </div>

      <svg class="pv-cursor" viewBox="0 0 24 24" width="18" height="18">
        <path d="M4.5 3.2 19 11.2l-6.4 1.6-3.1 6.1z" fill="var(--st-ink)" stroke="var(--st-ink-inv)" stroke-width="1.5" stroke-linejoin="round" />
      </svg>
      <span class="pv-ripple"></span>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { useConsoleTourCopy } from '@/composables/copy/consoleTour'
import type { TourPreviewKind } from './types'

const props = defineProps<{ kind: TourPreviewKind }>()
const { c } = useConsoleTourCopy()

const showDash = computed(() => props.kind === 'welcome' || props.kind === 'goto-keys')
const showKeys = computed(() => props.kind === 'goto-keys' || props.kind === 'create')

// 预览按原稿尺寸绘制，再随卡片宽度整体放大，保证桌面端与移动端都清晰可读。
const DESIGN_WIDTH = 288
const DESIGN_HEIGHT = 164
const fitRef = ref<HTMLElement | null>(null)
const scale = ref(1)
const fitHeight = computed(() => Math.round(DESIGN_HEIGHT * scale.value))
let resizeObserver: ResizeObserver | null = null

function measurePreview(): void {
  const width = fitRef.value?.clientWidth ?? 0
  if (width > 0) scale.value = width / DESIGN_WIDTH
}

onMounted(() => {
  measurePreview()
  if (typeof ResizeObserver !== 'undefined' && fitRef.value) {
    resizeObserver = new ResizeObserver(() => measurePreview())
    resizeObserver.observe(fitRef.value)
  } else {
    window.addEventListener('resize', measurePreview)
  }
})

onBeforeUnmount(() => {
  resizeObserver?.disconnect()
  resizeObserver = null
  window.removeEventListener('resize', measurePreview)
})
</script>

<style scoped>
.pv-fit {
  position: relative;
  width: 100%;
}

.pv {
  position: absolute;
  top: 0;
  left: 0;
  width: 288px;
  height: 164px;
  overflow: hidden;
  border: 1px solid var(--st-line);
  border-radius: var(--st-r-sm);
  background: var(--st-bg-soft);
  color: var(--st-ink);
  font-family: var(--st-font-body);
  transform-origin: top left;
}

.pv--welcome { --pv-dur: 2.4s; --to-x: 32%; --to-y: 34%; }
.pv--goto-keys { --pv-dur: 3.2s; --to-x: 32%; --to-y: 54%; }
.pv--create { --pv-dur: 2.8s; --to-x: 83%; --to-y: 26%; }
.pv--input { --pv-dur: 2.6s; --to-x: 56%; --to-y: 42%; }
.pv--provider { --pv-dur: 2.4s; --to-x: 58%; --to-y: 43%; }
.pv--select { --pv-dur: 2.6s; --to-x: 56%; --to-y: 42%; }
.pv--submit { --pv-dur: 2.2s; --to-x: 81%; --to-y: 79%; }
.pv--import-card { --pv-dur: 2.5s; --to-x: 32%; --to-y: 78%; }
.pv--import-pick { --pv-dur: 2.4s; --to-x: 44%; --to-y: 42%; }

.pv-window {
  position: absolute;
  inset: 10px 10px 8px;
  display: grid;
  grid-template-columns: 42px minmax(0, 1fr);
  overflow: hidden;
  border: 1px solid var(--st-line);
  border-radius: 8px;
  background: var(--st-bg);
  box-shadow: var(--st-shadow-1);
}

.pv-side {
  display: flex;
  flex-direction: column;
  gap: 7px;
  padding: 10px 8px;
  border-right: 1px solid var(--st-line);
  background: var(--st-bg-soft);
}

.pv-logo {
  width: 14px;
  height: 14px;
  margin-bottom: 2px;
  border-radius: 4px;
  background: var(--st-brand);
}

.pv-nav {
  width: 100%;
  height: 5px;
  border-radius: 999px;
  background: var(--st-bg-sink);
}

.pv-nav--on { background: var(--st-brand-soft); }
.pv-nav--short { width: 64%; }

.pv-main {
  position: relative;
  min-width: 0;
}

.pv-top {
  position: absolute;
  top: 9px;
  left: 10px;
  right: 10px;
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.pv-top-title {
  width: 46px;
  height: 7px;
  border-radius: 999px;
  background: var(--st-bg-sink);
}

.pv-top-pill {
  width: 34px;
  height: 10px;
  border-radius: 999px;
  border: 1px solid var(--st-brand-line);
  background: var(--st-brand-soft);
}

.pv-dash,
.pv-keys,
.pv-generic {
  position: absolute;
  top: 24px;
  left: 10px;
  right: 10px;
  bottom: 8px;
}

.pv-dash {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.pv-generic {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.pv--welcome .pv-stats {
  animation: pv-box-glow var(--pv-dur) var(--st-ease) both;
}

.pv-stats {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 6px 8px;
  border: 1px solid var(--st-line);
  border-radius: 7px;
  background: var(--st-bg);
}

.pv-stats-copy {
  display: flex;
  flex-direction: column;
  gap: 1px;
}

.pv-label {
  color: var(--st-ink-3);
  font-size: 0.6rem;
  line-height: 1.15;
}

.pv-amount {
  font-family: var(--st-font-display);
  font-size: 1.04rem;
  font-weight: 650;
  letter-spacing: -0.03em;
  line-height: 1.15;
  color: var(--st-ink);
}

.pv-bars {
  display: flex;
  flex-direction: column;
  gap: 4px;
  width: 48px;
}

.pv-bars span {
  height: 4px;
  border-radius: 999px;
  background: var(--st-bg-sink);
}

.pv-bars span:nth-child(1) { background: var(--st-brand); }
.pv-bars span:nth-child(2) { width: 72%; }
.pv-bars span:nth-child(3) { width: 46%; }

.pv-actions {
  display: flex;
  align-items: center;
  gap: 5px;
}

.pv-action {
  flex: 1;
  height: 16px;
  border: 1px solid var(--st-line);
  border-radius: 5px;
  background: var(--st-bg-soft);
}

.pv-action--primary {
  flex: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 0 7px;
  border-color: var(--st-brand);
  background: var(--st-brand);
  color: var(--st-brand-ink);
  font-size: 0.62rem;
  font-weight: 650;
  white-space: nowrap;
  transform-origin: center;
}

.pv--goto-keys .pv-action--primary {
  animation: pv-btn-press var(--pv-dur) var(--st-ease) both;
}

.pv-chart {
  display: flex;
  flex: 1;
  align-items: flex-end;
  gap: 4px;
  padding: 5px 7px;
  border: 1px solid var(--st-line);
  border-radius: 6px;
  background: var(--st-bg-soft);
}

.pv-chart span {
  width: 8px;
  border-radius: 2px 2px 0 0;
  background: color-mix(in srgb, var(--st-brand) 58%, var(--st-bg));
}

.pv-chart span:nth-child(1) { height: 38%; }
.pv-chart span:nth-child(2) { height: 66%; }
.pv-chart span:nth-child(3) { height: 48%; }
.pv-chart span:nth-child(4) { height: 84%; }
.pv-chart span:nth-child(5) { height: 62%; }

.pv-keys {
  display: flex;
  flex-direction: column;
}

.pv-keys-toolbar {
  display: flex;
  align-items: center;
  gap: 5px;
  height: 18px;
}

.pv-search {
  flex: 1;
  height: 18px;
  border: 1px solid var(--st-line);
  border-radius: 5px;
  background: var(--st-bg-soft);
}

.pv-create-btn {
  display: inline-flex;
  flex: none;
  align-items: center;
  justify-content: center;
  height: 18px;
  padding: 0 7px;
  border-radius: 5px;
  background: var(--st-brand);
  color: var(--st-brand-ink);
  font-size: 0.62rem;
  font-weight: 650;
  white-space: nowrap;
  transform-origin: center;
}

.pv--create .pv-create-btn {
  animation: pv-btn-press var(--pv-dur) var(--st-ease) both;
}

.pv-cards {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 6px;
  margin-top: 7px;
}

.pv-key-card {
  display: flex;
  flex-direction: column;
  gap: 5px;
  height: 54px;
  padding: 6px;
  border: 1px solid var(--st-line);
  border-radius: 6px;
  background: var(--st-bg);
}

.pv-key-name {
  width: 46%;
  height: 6px;
  border-radius: 999px;
  background: color-mix(in srgb, var(--st-ink) 26%, transparent);
}

.pv-key-bar {
  width: 82%;
  height: 4px;
  border-radius: 999px;
  background: var(--st-bg-sink);
}

.pv-key-bar--short { width: 52%; }

.pv-modal {
  position: absolute;
  top: 22px;
  right: 2px;
  display: flex;
  flex-direction: column;
  gap: 4px;
  width: 112px;
  padding: 7px;
  border: 1px solid var(--st-line);
  border-radius: 7px;
  background: var(--st-bg);
  box-shadow: var(--st-shadow-2);
}

.pv--create .pv-modal {
  animation: pv-modal-in var(--pv-dur) var(--st-ease) both;
}

.pv-modal-title {
  width: 48%;
  height: 5px;
  margin-bottom: 2px;
  border-radius: 999px;
  background: color-mix(in srgb, var(--st-ink) 26%, transparent);
}

.pv-input {
  height: 12px;
  border: 1px solid var(--st-line);
  border-radius: 3px;
  background: var(--st-bg-soft);
}

.pv-input--short { width: 72%; }

.pv-modal-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  height: 14px;
  margin-top: 1px;
  border-radius: 4px;
  background: var(--st-brand);
  color: var(--st-brand-ink);
  font-size: 0.56rem;
  font-weight: 650;
  white-space: nowrap;
}

.pv--goto-keys .pv-dash {
  animation: pv-dash-out var(--pv-dur) var(--st-ease) both;
}

.pv--goto-keys .pv-keys {
  animation: pv-keys-in var(--pv-dur) var(--st-ease) both;
}

/* 表单类动画模板 */
.pv-form {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 5px;
  min-height: 0;
  padding: 7px 8px;
  border: 1px solid var(--st-line);
  border-radius: 7px;
  background: var(--st-bg);
  box-shadow: var(--st-shadow-1);
}

.pv-form__title {
  width: 32%;
  height: 6px;
  border-radius: 999px;
  background: color-mix(in srgb, var(--st-ink) 28%, transparent);
}

.pv-field {
  display: flex;
  flex-direction: column;
  gap: 3px;
}

.pv-field__label {
  width: 20%;
  height: 3px;
  border-radius: 999px;
  background: var(--st-bg-sink);
}

.pv-field__box {
  display: flex;
  align-items: center;
  gap: 4px;
  height: 17px;
  padding: 0 5px;
  overflow: hidden;
  border: 1px solid var(--st-line);
  border-radius: 5px;
  background: var(--st-bg-soft);
  white-space: nowrap;
}

.pv-field__box--muted { height: 15px; }

.pv-field--active .pv-field__box,
.pv-field__box--active {
  animation: pv-form-focus var(--pv-dur) var(--st-ease) both;
}

.pv-type-text {
  display: inline-block;
  color: var(--st-ink);
  font-size: 0.62rem;
  font-weight: 550;
  line-height: 1;
  animation: pv-form-type var(--pv-dur) var(--st-ease) both;
}

.pv-form__foot {
  display: flex;
  justify-content: flex-end;
  gap: 4px;
  margin-top: auto;
}

.pv-btn-ghost {
  width: 24px;
  height: 14px;
  border: 1px solid var(--st-line);
  border-radius: 4px;
  background: var(--st-bg-soft);
}

.pv-btn-main {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 14px;
  border-radius: 4px;
  background: var(--st-brand);
  color: var(--st-brand-ink);
  font-size: 0.56rem;
  font-weight: 650;
  line-height: 1;
}

.pv-form--submit .pv-btn-main--text {
  transform-origin: center;
  animation: pv-btn-press var(--pv-dur) var(--st-ease) both;
}

.pv-providers {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 4px;
}

.pv-provider {
  display: grid;
  place-items: center;
  height: 18px;
  border: 1px solid var(--st-line);
  border-radius: 5px;
  background: var(--st-bg-soft);
}

.pv-provider i {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: var(--st-bg-sink);
}

.pv-provider--pick {
  animation: pv-provider-pick var(--pv-dur) var(--st-ease) both;
}

.pv-provider--pick i {
  animation: pv-provider-dot var(--pv-dur) var(--st-ease) both;
}

.pv-field__value {
  overflow: hidden;
  color: var(--st-ink);
  font-size: 0.62rem;
  font-weight: 550;
  line-height: 1;
  text-overflow: ellipsis;
}

.pv-field__caret {
  flex: none;
  width: 0;
  height: 0;
  margin-left: auto;
  border-left: 3px solid transparent;
  border-right: 3px solid transparent;
  border-top: 4px solid var(--st-ink-3);
}

.pv-options {
  display: flex;
  flex-direction: column;
  gap: 3px;
  padding: 4px;
  border: 1px solid var(--st-line);
  border-radius: 6px;
  background: var(--st-bg);
  box-shadow: var(--st-shadow-1);
  animation: pv-options-in var(--pv-dur) var(--st-ease) both;
}

.pv-option {
  height: 9px;
  border-radius: 3px;
  background: var(--st-bg-sink);
}

.pv-option--pick {
  animation: pv-option-pick var(--pv-dur) var(--st-ease) both;
}

.pv-summary {
  width: 72%;
  height: 5px;
  margin-top: 2px;
  border-radius: 999px;
  background: var(--st-bg-sink);
}

.pv-summary--short {
  width: 48%;
  margin-top: 0;
}

/* 密钥卡片上的快捷导入 */
.pv-impcard {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 6px;
  min-height: 0;
  padding: 8px;
  border: 1px solid var(--st-line);
  border-radius: 7px;
  background: var(--st-bg);
  box-shadow: var(--st-shadow-1);
}

.pv-impcard__top {
  display: flex;
  align-items: center;
  gap: 5px;
}

.pv-impcard__dot {
  width: 8px;
  height: 8px;
  border-radius: 3px;
  background: var(--st-brand-soft);
  border: 1px solid var(--st-brand-line);
}

.pv-impcard__name {
  width: 34%;
  height: 6px;
  border-radius: 999px;
  background: color-mix(in srgb, var(--st-ink) 28%, transparent);
}

.pv-impcard__status {
  width: 24px;
  height: 9px;
  margin-left: auto;
  border-radius: 999px;
  background: var(--st-ok-soft);
}

.pv-impcard__key {
  display: flex;
  align-items: center;
  height: 17px;
  padding: 0 6px;
  border: 1px solid var(--st-line);
  border-radius: 5px;
  background: var(--st-bg-soft);
}

.pv-impcard__key i {
  width: 62%;
  height: 4px;
  border-radius: 999px;
  background: var(--st-bg-sink);
}

.pv-impcard__foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-top: auto;
}

.pv-import-btn {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  height: 18px;
  padding: 0 7px;
  border: 1px solid var(--st-brand-line);
  border-radius: 5px;
  background: var(--st-brand-soft);
  color: var(--st-brand-text);
  font-size: 0.62rem;
  font-weight: 650;
  white-space: nowrap;
  transform-origin: center;
}

.pv--import-card .pv-import-btn {
  animation: pv-import-press var(--pv-dur) var(--st-ease) both;
}

.pv-impcard__icons {
  display: flex;
  gap: 3px;
}

.pv-impcard__icons i {
  width: 14px;
  height: 14px;
  border: 1px solid var(--st-line);
  border-radius: 4px;
  background: var(--st-bg-soft);
}

/* 导入目标选择 */
.pv-picker {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 5px;
  min-height: 0;
  padding: 7px 8px;
  border: 1px solid var(--st-line);
  border-radius: 7px;
  background: var(--st-bg);
  box-shadow: var(--st-shadow-2);
}

.pv-pick-row {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 5px 6px;
  border: 1px solid var(--st-line);
  border-radius: 6px;
  background: var(--st-bg-soft);
}

.pv-pick-row--pick {
  animation: pv-pick-on var(--pv-dur) var(--st-ease) both;
}

.pv-pick-ico {
  flex: none;
  width: 14px;
  height: 14px;
  border: 1px solid var(--st-brand-line);
  border-radius: 4px;
  background: var(--st-brand-soft);
}

.pv-pick-copy {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 3px;
  min-width: 0;
}

.pv-pick-copy b {
  color: var(--st-ink);
  font-size: 0.62rem;
  font-weight: 650;
  line-height: 1;
}

.pv-pick-copy i {
  width: 48px;
  height: 3px;
  border-radius: 999px;
  background: var(--st-bg-sink);
}

.pv-pick-chev {
  flex: none;
  width: 5px;
  height: 5px;
  border-top: 1px solid var(--st-ink-3);
  border-right: 1px solid var(--st-ink-3);
  transform: rotate(45deg);
}

/* 光标与点击波纹 */
.pv-cursor {
  position: absolute;
  top: 0;
  left: 0;
  z-index: 4;
  opacity: 0;
  filter: drop-shadow(0 1px 2px color-mix(in srgb, var(--st-ink) 30%, transparent));
  pointer-events: none;
  animation: pv-cursor-move var(--pv-dur) var(--st-ease) both;
}

.pv-ripple {
  position: absolute;
  top: var(--to-y);
  left: var(--to-x);
  z-index: 3;
  width: 16px;
  height: 16px;
  margin: -8px 0 0 -8px;
  border: 2px solid var(--st-brand);
  border-radius: 50%;
  background: color-mix(in srgb, var(--st-brand) 16%, transparent);
  opacity: 0;
  pointer-events: none;
  animation: pv-ripple var(--pv-dur) var(--st-ease) both;
}

.pv--welcome .pv-ripple,
.pv--input .pv-ripple {
  display: none;
}

@keyframes pv-cursor-move {
  0% { left: 88%; top: 94%; opacity: 0; }
  10% { opacity: 1; }
  46%, 100% { left: var(--to-x); top: var(--to-y); opacity: 1; }
}

@keyframes pv-ripple {
  0%, 40% { opacity: 0; transform: scale(0.4); }
  46% { opacity: 0.9; transform: scale(0.65); }
  60%, 100% { opacity: 0; transform: scale(2.1); }
}

@keyframes pv-btn-press {
  0%, 30% { transform: scale(1); box-shadow: 0 0 0 0 transparent; }
  38% { transform: scale(0.95); box-shadow: 0 0 0 3px var(--st-brand-soft); }
  48%, 100% { transform: scale(1); box-shadow: 0 0 0 0 transparent; }
}

@keyframes pv-import-press {
  0%, 32% { transform: scale(1); box-shadow: 0 0 0 0 transparent; }
  42% { transform: scale(0.95); box-shadow: 0 0 0 3px var(--st-brand-soft); }
  52%, 100% { transform: scale(1); box-shadow: 0 0 0 0 transparent; }
}

@keyframes pv-box-glow {
  0%, 46% { border-color: var(--st-line); box-shadow: 0 0 0 0 transparent; }
  54%, 100% { border-color: var(--st-brand); box-shadow: 0 0 0 2px var(--st-brand-soft); }
}

@keyframes pv-dash-out {
  0%, 38% { opacity: 1; transform: translateX(0); }
  54%, 100% { opacity: 0; transform: translateX(-14px); }
}

@keyframes pv-keys-in {
  0%, 50% { opacity: 0; transform: translateX(14px); }
  66%, 100% { opacity: 1; transform: translateX(0); }
}

@keyframes pv-modal-in {
  0%, 46% { opacity: 0; transform: translateY(5px) scale(0.95); }
  66%, 100% { opacity: 1; transform: translateY(0) scale(1); }
}

@keyframes pv-form-focus {
  0%, 28% { border-color: var(--st-line); box-shadow: 0 0 0 0 transparent; }
  40%, 100% { border-color: var(--st-brand); box-shadow: 0 0 0 2px var(--st-brand-soft); }
}

@keyframes pv-form-type {
  0%, 52% { clip-path: inset(0 100% 0 0); }
  90%, 100% { clip-path: inset(0 0 0 0); }
}

@keyframes pv-provider-pick {
  0%, 46% { border-color: var(--st-line); background: var(--st-bg-soft); box-shadow: 0 0 0 0 transparent; }
  58%, 100% { border-color: var(--st-brand); background: var(--st-brand-soft); box-shadow: 0 0 0 2px var(--st-brand-soft); }
}

@keyframes pv-provider-dot {
  0%, 46% { background: var(--st-bg-sink); }
  58%, 100% { background: var(--st-brand); }
}

@keyframes pv-options-in {
  0%, 44% { opacity: 0; transform: translateY(-3px) scale(0.98); }
  56%, 100% { opacity: 1; transform: translateY(0) scale(1); }
}

@keyframes pv-option-pick {
  0%, 58% { background: var(--st-bg-sink); box-shadow: inset 0 0 0 1px transparent; }
  70%, 100% { background: var(--st-brand-soft); box-shadow: inset 0 0 0 1px var(--st-brand-line); }
}

@keyframes pv-pick-on {
  0%, 42% { border-color: var(--st-line); background: var(--st-bg-soft); box-shadow: 0 0 0 0 transparent; }
  56%, 100% { border-color: var(--st-brand); background: var(--st-brand-soft); box-shadow: 0 0 0 2px var(--st-brand-soft); }
}

@media (prefers-reduced-motion: reduce) {
  .pv * {
    animation: none !important;
  }

  .pv-cursor,
  .pv-ripple {
    display: none;
  }
}
</style>
