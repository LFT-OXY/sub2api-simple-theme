<template>
  <div class="pv" :class="'pv--' + kind" aria-hidden="true">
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
              <strong class="pv-amount">$888.50</strong>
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
            <span></span><span></span><span></span><span></span><span></span>
          </div>
        </div>

        <div v-if="showKeys" class="pv-keys">
          <div class="pv-toolbar">
            <span class="pv-search" :class="{ 'pv-search--active': kind === 'search' }">
              <svg viewBox="0 0 16 16" width="9" height="9" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true">
                <circle cx="7" cy="7" r="4.2" />
                <path d="M10.2 10.2 13.5 13.5" stroke-linecap="round" />
              </svg>
              <span v-if="kind === 'search'" class="pv-search-text">{{ c('tour.searchFallback') }}</span>
              <span v-else class="pv-search-placeholder">{{ c('tour.previewSearch') }}</span>
            </span>
            <span class="pv-create-btn">{{ c('tour.previewCreate') }}</span>
          </div>

          <div v-if="kind === 'endpoint'" class="pv-endpoint">
            <span class="pv-endpoint-label">{{ c('tour.previewEndpoint') }}</span>
            <code>http://localhost:3000</code>
            <span class="pv-copy">
              <svg class="pv-copy-copy" viewBox="0 0 16 16" width="9" height="9" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true">
                <rect x="5" y="5" width="8" height="8" rx="1.6" />
                <path d="M3 10.5V4.6C3 3.7 3.7 3 4.6 3h5.9" stroke-linecap="round" />
              </svg>
              <svg class="pv-copy-check" viewBox="0 0 16 16" width="9" height="9" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
                <path d="M3 8.5l3.2 3.2L13 5" stroke-linecap="round" stroke-linejoin="round" />
              </svg>
            </span>
            <span class="pv-copied">{{ c('tour.copiedHint') }}</span>
          </div>

          <div class="pv-cards">
            <div class="pv-key-card">
              <span class="pv-key-name"></span>
              <span class="pv-key-bar"></span>
              <span class="pv-key-bar pv-key-bar--short"></span>
            </div>
            <div class="pv-key-card pv-key-card--second">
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

        <div v-if="showGeneric" class="pv-generic">
          <template v-if="kind === 'range'">
            <div class="pv-pills"><span>24h</span><span>7d</span><span>30d</span></div>
            <div class="pv-chart pv-chart--tall"><span v-for="n in 6" :key="n"></span></div>
          </template>
          <template v-else-if="kind === 'stats'">
            <div class="pv-statgrid">
              <div v-for="n in 4" :key="n" class="pv-statmini"><i></i><b></b></div>
            </div>
            <div class="pv-rows"><span v-for="n in 3" :key="n"></span></div>
          </template>
          <template v-else-if="kind === 'chart'">
            <div class="pv-chartsolo"><span v-for="n in 6" :key="n"></span></div>
            <div class="pv-rows"><span v-for="n in 2" :key="n"></span></div>
          </template>
          <template v-else-if="kind === 'filters'">
            <div class="pv-filters"><span v-for="n in 3" :key="n"></span></div>
            <div class="pv-rows"><span v-for="n in 3" :key="n"></span></div>
          </template>
          <template v-else-if="kind === 'table'">
            <div class="pv-table">
              <span v-for="n in 5" :key="n" class="pv-tr"><i></i><i></i><i></i></span>
            </div>
          </template>
          <template v-else-if="kind === 'cards'">
            <div class="pv-cards">
              <div v-for="n in 2" :key="n" class="pv-key-card">
                <span class="pv-key-name"></span>
                <span class="pv-key-bar"></span>
                <span class="pv-key-bar pv-key-bar--short"></span>
              </div>
            </div>
            <div class="pv-rows"><span v-for="n in 2" :key="n"></span></div>
          </template>
          <template v-else-if="kind === 'toggle'">
            <div class="pv-toolbar">
              <span class="pv-seg"><i class="pv-seg-thumb"></i><span></span><span></span></span>
              <span class="pv-mini-add">+</span>
            </div>
            <div class="pv-cards">
              <div v-for="n in 2" :key="n" class="pv-key-card">
                <span class="pv-key-name"></span>
                <span class="pv-key-bar"></span>
                <span class="pv-key-bar pv-key-bar--short"></span>
              </div>
            </div>
          </template>
          <template v-else-if="kind === 'click'">
            <div class="pv-clickcard">
              <span class="pv-clickline"></span>
              <span class="pv-clickline pv-clickline--short"></span>
              <span class="pv-action pv-action--primary">{{ c('tour.previewCreate') }}</span>
            </div>
          </template>
        </div>
      </div>
    </div>

    <svg class="pv-cursor" viewBox="0 0 24 24" width="18" height="18">
      <path d="M4.5 3.2 19 11.2l-6.4 1.6-3.1 6.1z" fill="var(--st-ink)" stroke="var(--st-ink-inv)" stroke-width="1.5" stroke-linejoin="round" />
    </svg>
    <span class="pv-ripple"></span>
    <div class="pv-progress"><span></span></div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useConsoleTourCopy } from '@/composables/copy/consoleTour'
import type { TourPreviewKind } from './types'

const props = defineProps<{ kind: TourPreviewKind }>()
const { c } = useConsoleTourCopy()

const BASIC_KINDS: TourPreviewKind[] = ['welcome', 'overview', 'goto-keys', 'endpoint', 'search', 'create']
const showDash = computed(() => ['welcome', 'overview', 'goto-keys'].includes(props.kind))
const showKeys = computed(() => ['goto-keys', 'endpoint', 'search', 'create'].includes(props.kind))
const showGeneric = computed(() => !BASIC_KINDS.includes(props.kind))
</script>

<style scoped>
.pv {
  position: relative;
  height: 152px;
  overflow: hidden;
  border: 1px solid var(--st-line);
  border-radius: var(--st-r-sm);
  background: var(--st-bg-soft);
  color: var(--st-ink);
  font-family: var(--st-font-body);
}

.pv--welcome { --pv-dur: 2s; }
.pv--overview { --pv-dur: 2.2s; }
.pv--goto-keys { --pv-dur: 3s; }
.pv--endpoint { --pv-dur: 2.4s; }
.pv--search { --pv-dur: 2.8s; }
.pv--create { --pv-dur: 2.6s; }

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

.pv-nav--on {
  background: var(--st-brand-soft);
}

.pv-nav--short {
  width: 64%;
}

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
.pv-keys {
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

.pv--welcome .pv-stats,
.pv--overview .pv-stats {
  animation: pv-stat-glow var(--pv-dur) var(--st-ease) both;
}

.pv-stats-copy {
  display: flex;
  flex-direction: column;
  gap: 1px;
}

.pv-label {
  color: var(--st-ink-3);
  font-size: 0.5rem;
  line-height: 1.1;
}

.pv-amount {
  font-family: var(--st-font-display);
  font-size: 0.92rem;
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
  font-size: 0.52rem;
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

/* keys page mock */
.pv-toolbar {
  display: flex;
  align-items: center;
  gap: 5px;
  height: 18px;
}

.pv-search {
  display: flex;
  flex: 1;
  align-items: center;
  gap: 4px;
  min-width: 0;
  height: 18px;
  padding: 0 5px;
  overflow: hidden;
  border: 1px solid var(--st-line);
  border-radius: 5px;
  background: var(--st-bg-soft);
  color: var(--st-ink-3);
  font-size: 0.52rem;
  white-space: nowrap;
}

.pv-search svg {
  flex: none;
  opacity: 0.65;
}

.pv-search-placeholder,
.pv-search-text {
  overflow: hidden;
  text-overflow: ellipsis;
}

.pv-search-text {
  display: inline-block;
  color: var(--st-ink);
  clip-path: inset(0 100% 0 0);
}

.pv--search .pv-search {
  animation: pv-search-glow var(--pv-dur) var(--st-ease) both;
}

.pv--search .pv-search-text {
  animation: pv-type var(--pv-dur) steps(4, end) both;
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
  font-size: 0.52rem;
  font-weight: 650;
  white-space: nowrap;
}

.pv--create .pv-create-btn {
  animation: pv-btn-press var(--pv-dur) var(--st-ease) both;
}

.pv-endpoint {
  position: relative;
  display: flex;
  align-items: center;
  gap: 5px;
  height: 24px;
  margin-top: 6px;
  padding: 0 5px 0 6px;
  border: 1px solid var(--st-brand-line);
  border-radius: 6px;
  background: var(--st-brand-soft);
  font-size: 0.52rem;
}

.pv--endpoint .pv-endpoint {
  animation: pv-target-glow var(--pv-dur) var(--st-ease) both;
}

.pv-endpoint-label {
  color: var(--st-brand-text);
  font-weight: 600;
  white-space: nowrap;
}

.pv-endpoint code {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  padding: 0;
  border: 0;
  background: none;
  color: var(--st-ink);
  font-family: var(--st-font-mono);
  font-size: 0.48rem;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.pv-copy {
  position: relative;
  display: grid;
  place-items: center;
  flex: none;
  width: 16px;
  height: 16px;
  border: 1px solid var(--st-line);
  border-radius: 4px;
  background: var(--st-bg);
  color: var(--st-ink-2);
}

.pv-copy svg {
  position: absolute;
  display: block;
}

.pv-copy-check {
  color: var(--st-ok);
  opacity: 0;
}

.pv--endpoint .pv-copy-copy {
  animation: pv-fade-out var(--pv-dur) var(--st-ease) both;
}

.pv--endpoint .pv-copy-check {
  animation: pv-fade-in var(--pv-dur) var(--st-ease) both;
}

.pv-copied {
  position: absolute;
  top: -10px;
  right: 4px;
  padding: 1px 6px;
  border: 1px solid var(--st-line);
  border-radius: 999px;
  background: var(--st-bg);
  color: var(--st-ink);
  font-size: 0.48rem;
  line-height: 1.4;
  opacity: 0;
  white-space: nowrap;
  box-shadow: var(--st-shadow-1);
}

.pv--endpoint .pv-copied {
  animation: pv-copied-in var(--pv-dur) var(--st-ease) both;
}

.pv-cards {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 6px;
  margin-top: 7px;
}

.pv--endpoint .pv-cards {
  margin-top: 15px;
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

.pv-key-bar--short {
  width: 52%;
}

.pv--search .pv-key-card--second {
  animation: pv-card-away var(--pv-dur) var(--st-ease) both;
}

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
  opacity: 0;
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

.pv-input--short {
  width: 72%;
}

.pv-modal-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  height: 14px;
  margin-top: 1px;
  border-radius: 4px;
  background: var(--st-brand);
  color: var(--st-brand-ink);
  font-size: 0.46rem;
  font-weight: 650;
  white-space: nowrap;
}

/* transitions between mock pages */
.pv--goto-keys .pv-dash {
  animation: pv-dash-out var(--pv-dur) var(--st-ease) both;
}

.pv--goto-keys .pv-keys {
  opacity: 0;
  animation: pv-keys-in var(--pv-dur) var(--st-ease) both;
}

/* cursor and ripple */
.pv-cursor {
  position: absolute;
  top: 0;
  left: 0;
  z-index: 4;
  filter: drop-shadow(0 1px 2px color-mix(in srgb, var(--st-ink) 30%, transparent));
  pointer-events: none;
  transform: translate(-4px, -3px);
  animation-duration: var(--pv-dur);
  animation-timing-function: var(--st-ease);
  animation-fill-mode: both;
}

.pv--welcome .pv-cursor {
  animation-name: pv-c-welcome;
}

.pv--overview .pv-cursor {
  animation-name: pv-c-overview;
}

.pv--goto-keys .pv-cursor {
  animation-name: pv-c-goto-keys;
}

.pv--endpoint .pv-cursor {
  animation-name: pv-c-endpoint;
}

.pv--search .pv-cursor {
  animation-name: pv-c-search;
}

.pv--create .pv-cursor {
  animation-name: pv-c-create;
}

.pv-ripple {
  position: absolute;
  z-index: 3;
  width: 16px;
  height: 16px;
  margin: -8px 0 0 -8px;
  border: 2px solid var(--st-brand);
  border-radius: 50%;
  background: color-mix(in srgb, var(--st-brand) 16%, transparent);
  opacity: 0;
  pointer-events: none;
  animation-duration: var(--pv-dur);
  animation-timing-function: var(--st-ease);
  animation-fill-mode: both;
}

.pv--welcome .pv-ripple,
.pv--overview .pv-ripple {
  display: none;
}

.pv--goto-keys .pv-ripple {
  left: 30%;
  top: 57%;
  animation-name: pv-r-goto;
}

.pv--endpoint .pv-ripple {
  left: 89%;
  top: 47%;
  animation-name: pv-r-endpoint;
}

.pv--search .pv-ripple {
  left: 46%;
  top: 28%;
  animation-name: pv-r-search;
}

.pv--create .pv-ripple {
  left: 83%;
  top: 28%;
  animation-name: pv-r-create;
}

.pv-progress {
  position: absolute;
  right: 0;
  bottom: 0;
  left: 0;
  z-index: 6;
  height: 2px;
  overflow: hidden;
  background: color-mix(in srgb, var(--st-line) 45%, transparent);
}

.pv-progress span {
  display: block;
  width: 100%;
  height: 100%;
  background: var(--st-brand);
  transform-origin: left center;
  animation: pv-progress var(--pv-dur) linear both;
}

@keyframes pv-progress {
  from { transform: scaleX(0); }
  to { transform: scaleX(1); }
}

@keyframes pv-stat-glow {
  0%, 18% { border-color: var(--st-line); box-shadow: 0 0 0 0 transparent; }
  34%, 82% { border-color: var(--st-brand); box-shadow: 0 0 0 3px var(--st-brand-soft); }
  100% { border-color: var(--st-brand); box-shadow: 0 0 0 3px var(--st-brand-soft); }
}

@keyframes pv-c-welcome {
  0% { left: 88%; top: 94%; opacity: 0; }
  10% { opacity: 1; }
  48% { left: 57%; top: 36%; opacity: 1; }
  100% { left: 57%; top: 36%; opacity: 1; }
}

@keyframes pv-c-overview {
  0% { left: 88%; top: 94%; opacity: 0; }
  10% { opacity: 1; }
  46% { left: 57%; top: 36%; opacity: 1; }
  100% { left: 57%; top: 36%; opacity: 1; }
}

@keyframes pv-c-goto-keys {
  0% { left: 88%; top: 94%; opacity: 0; }
  8% { opacity: 1; }
  24% { left: 88%; top: 94%; }
  40% { left: 30%; top: 57%; }
  46% { left: 30%; top: 57%; }
  68% { left: 83%; top: 28%; }
  100% { left: 83%; top: 28%; opacity: 1; }
}

@keyframes pv-c-endpoint {
  0% { left: 88%; top: 94%; opacity: 0; }
  10% { opacity: 1; }
  42% { left: 89%; top: 47%; }
  100% { left: 89%; top: 47%; opacity: 1; }
}

@keyframes pv-c-search {
  0% { left: 88%; top: 94%; opacity: 0; }
  8% { opacity: 1; }
  28% { left: 46%; top: 28%; }
  100% { left: 46%; top: 28%; opacity: 1; }
}

@keyframes pv-c-create {
  0% { left: 88%; top: 94%; opacity: 0; }
  8% { opacity: 1; }
  34% { left: 83%; top: 28%; }
  100% { left: 83%; top: 28%; opacity: 1; }
}

@keyframes pv-r-goto {
  0%, 38% { opacity: 0; transform: scale(0.4); }
  43% { opacity: 0.9; transform: scale(0.65); }
  56%, 100% { opacity: 0; transform: scale(2.1); }
}

@keyframes pv-r-endpoint {
  0%, 40% { opacity: 0; transform: scale(0.4); }
  46% { opacity: 0.9; transform: scale(0.65); }
  60%, 100% { opacity: 0; transform: scale(2.1); }
}

@keyframes pv-r-search {
  0%, 25% { opacity: 0; transform: scale(0.4); }
  31% { opacity: 0.9; transform: scale(0.65); }
  45%, 100% { opacity: 0; transform: scale(2.1); }
}

@keyframes pv-r-create {
  0%, 31% { opacity: 0; transform: scale(0.4); }
  37% { opacity: 0.9; transform: scale(0.65); }
  51%, 100% { opacity: 0; transform: scale(2.1); }
}

@keyframes pv-btn-press {
  0%, 30% { transform: scale(1); box-shadow: 0 0 0 0 transparent; }
  38% { transform: scale(0.95); box-shadow: 0 0 0 3px var(--st-brand-soft); }
  48%, 100% { transform: scale(1); box-shadow: 0 0 0 0 transparent; }
}

@keyframes pv-dash-out {
  0%, 38% { opacity: 1; transform: translateX(0); }
  54%, 100% { opacity: 0; transform: translateX(-14px); }
}

@keyframes pv-keys-in {
  0%, 50% { opacity: 0; transform: translateX(14px); }
  66%, 100% { opacity: 1; transform: translateX(0); }
}

@keyframes pv-search-glow {
  0%, 24% { border-color: var(--st-line); box-shadow: 0 0 0 0 transparent; }
  32%, 90% { border-color: var(--st-brand); box-shadow: 0 0 0 2px var(--st-brand-soft); }
  100% { border-color: var(--st-brand); box-shadow: 0 0 0 2px var(--st-brand-soft); }
}

@keyframes pv-type {
  0%, 24% { clip-path: inset(0 100% 0 0); }
  52%, 100% { clip-path: inset(0 0 0 0); }
}

@keyframes pv-card-away {
  0%, 48% { opacity: 1; transform: scale(1); }
  70%, 100% { opacity: 0.25; transform: scale(0.94); }
}

@keyframes pv-target-glow {
  0%, 30% { box-shadow: 0 0 0 0 transparent; }
  42%, 100% { box-shadow: 0 0 0 3px var(--st-brand-soft); }
}

@keyframes pv-fade-out {
  0%, 50% { opacity: 1; }
  58%, 100% { opacity: 0; }
}

@keyframes pv-fade-in {
  0%, 50% { opacity: 0; }
  58%, 100% { opacity: 1; }
}

@keyframes pv-copied-in {
  0%, 50% { opacity: 0; transform: translateY(3px); }
  62%, 100% { opacity: 1; transform: translateY(0); }
}

@keyframes pv-modal-in {
  0%, 46% { opacity: 0; transform: translateY(5px) scale(0.95); }
  66%, 100% { opacity: 1; transform: translateY(0) scale(1); }
}


/* 通用动画模板：模块引导的迷你演示 */
.pv--range { --pv-dur: 2.4s; --to-x: 57%; --to-y: 28%; }
.pv--stats { --pv-dur: 2.1s; --to-x: 29%; --to-y: 34%; }
.pv--chart { --pv-dur: 2.3s; --to-x: 57%; --to-y: 48%; }
.pv--filters { --pv-dur: 2.2s; --to-x: 32%; --to-y: 28%; }
.pv--table { --pv-dur: 2.2s; --to-x: 57%; --to-y: 27%; }
.pv--cards { --pv-dur: 2s; --to-x: 38%; --to-y: 42%; }
.pv--toggle { --pv-dur: 2.3s; --to-x: 41%; --to-y: 28%; }
.pv--click { --pv-dur: 2.1s; --to-x: 33%; --to-y: 48%; }

.pv-generic {
  position: absolute;
  top: 24px;
  left: 10px;
  right: 10px;
  bottom: 8px;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.pv-pills {
  display: flex;
  gap: 4px;
}

.pv-pills span {
  display: flex;
  flex: 1;
  align-items: center;
  justify-content: center;
  height: 16px;
  border: 1px solid var(--st-line);
  border-radius: 999px;
  background: var(--st-bg-soft);
  color: var(--st-ink-3);
  font-size: 0.48rem;
  line-height: 1;
}

.pv--range .pv-pills span:nth-child(2) {
  animation: pv-pill-on var(--pv-dur) var(--st-ease) both;
}

.pv-chart--tall {
  flex: 1;
  height: auto;
}

.pv--range .pv-chart--tall span {
  transform-origin: bottom;
  animation: pv-bar-rise var(--pv-dur) var(--st-ease) both;
}

.pv-statgrid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 4px;
}

.pv-statmini {
  display: flex;
  flex-direction: column;
  gap: 4px;
  height: 36px;
  padding: 5px 4px;
  border: 1px solid var(--st-line);
  border-radius: 5px;
  background: var(--st-bg);
}

.pv-statmini i {
  width: 60%;
  height: 4px;
  border-radius: 999px;
  background: var(--st-bg-sink);
}

.pv-statmini b {
  width: 78%;
  height: 7px;
  border-radius: 3px;
  background: color-mix(in srgb, var(--st-brand) 60%, var(--st-bg));
}

.pv--stats .pv-statmini:first-child {
  animation: pv-box-glow var(--pv-dur) var(--st-ease) both;
}

.pv-rows {
  display: flex;
  flex: 1;
  flex-direction: column;
  justify-content: center;
  gap: 5px;
}

.pv-rows span {
  height: 5px;
  border-radius: 999px;
  background: var(--st-bg-sink);
}

.pv-rows span:nth-child(2) { width: 82%; }
.pv-rows span:nth-child(3) { width: 64%; }

.pv-chartsolo {
  display: flex;
  flex: 1;
  align-items: flex-end;
  gap: 5px;
  padding: 6px 8px;
  border: 1px solid var(--st-line);
  border-radius: 6px;
  background: var(--st-bg-soft);
}

.pv-chartsolo span {
  flex: 1;
  border-radius: 3px 3px 0 0;
  background: color-mix(in srgb, var(--st-brand) 46%, var(--st-bg));
}

.pv-chartsolo span:nth-child(1) { height: 34%; }
.pv-chartsolo span:nth-child(2) { height: 58%; }
.pv-chartsolo span:nth-child(3) { height: 46%; }
.pv-chartsolo span:nth-child(4) { height: 78%; }
.pv-chartsolo span:nth-child(5) { height: 62%; }
.pv-chartsolo span:nth-child(6) { height: 90%; }

.pv--chart .pv-chartsolo {
  animation: pv-box-glow var(--pv-dur) var(--st-ease) both;
}

.pv-filters {
  display: flex;
  gap: 4px;
}

.pv-filters span {
  display: flex;
  flex: 1;
  align-items: center;
  height: 16px;
  padding: 0 5px;
  border: 1px solid var(--st-line);
  border-radius: 5px;
  background: var(--st-bg-soft);
}

.pv-filters span i {
  width: 58%;
  height: 4px;
  border-radius: 999px;
  background: var(--st-bg-sink);
}

.pv--filters .pv-filters span:first-child {
  animation: pv-box-glow var(--pv-dur) var(--st-ease) both;
}

.pv-table {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.pv-tr {
  display: flex;
  align-items: center;
  gap: 4px;
  height: 13px;
  padding: 0 5px;
  border: 1px solid var(--st-line);
  border-radius: 4px;
  background: var(--st-bg);
}

.pv-tr i {
  flex: 1;
  height: 4px;
  border-radius: 999px;
  background: var(--st-bg-sink);
}

.pv-tr i:first-child { flex: 0.7; }
.pv-tr i:last-child { flex: 0.5; }

.pv--table .pv-tr:first-child {
  animation: pv-row-glow var(--pv-dur) var(--st-ease) both;
}

.pv--cards .pv-cards {
  margin-top: 0;
}

.pv--cards .pv-key-card:first-child {
  animation: pv-box-glow var(--pv-dur) var(--st-ease) both;
}

.pv-seg {
  position: relative;
  display: flex;
  flex: none;
  width: 86px;
  height: 18px;
  padding: 2px;
  border: 1px solid var(--st-line);
  border-radius: 999px;
  background: var(--st-bg-sink);
}

.pv-seg > span {
  position: relative;
  z-index: 1;
  flex: 1;
}

.pv-seg-thumb {
  position: absolute;
  top: 2px;
  bottom: 2px;
  left: 2px;
  width: calc(50% - 2px);
  border-radius: 999px;
  background: var(--st-brand-soft);
  animation: pv-thumb var(--pv-dur) var(--st-ease) both;
}

.pv-mini-add {
  display: grid;
  place-items: center;
  width: 24px;
  height: 18px;
  margin-left: auto;
  border-radius: 5px;
  background: var(--st-brand);
  color: var(--st-brand-ink);
  font-size: 0.68rem;
  line-height: 1;
}

.pv--toggle .pv-cards {
  margin-top: 7px;
}

.pv-clickcard {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 8px;
  border: 1px solid var(--st-line);
  border-radius: 6px;
  background: var(--st-bg);
}

.pv-clickline {
  width: 62%;
  height: 5px;
  border-radius: 999px;
  background: var(--st-bg-sink);
}

.pv-clickline--short {
  width: 42%;
}

.pv-clickcard .pv-action--primary {
  align-self: flex-start;
  margin-top: 2px;
}

.pv--click .pv-clickcard .pv-action--primary {
  animation: pv-btn-press var(--pv-dur) var(--st-ease) both;
}

.pv--range .pv-cursor,
.pv--stats .pv-cursor,
.pv--chart .pv-cursor,
.pv--filters .pv-cursor,
.pv--table .pv-cursor,
.pv--cards .pv-cursor,
.pv--toggle .pv-cursor,
.pv--click .pv-cursor {
  animation-name: pv-cursor-generic;
}

@keyframes pv-cursor-generic {
  0% { left: 88%; top: 94%; opacity: 0; }
  10% { opacity: 1; }
  52% { left: var(--to-x); top: var(--to-y); }
  100% { left: var(--to-x); top: var(--to-y); opacity: 1; }
}

.pv--range .pv-ripple,
.pv--filters .pv-ripple,
.pv--toggle .pv-ripple,
.pv--click .pv-ripple {
  left: var(--to-x);
  top: var(--to-y);
  animation-name: pv-r-generic;
}

@keyframes pv-r-generic {
  0%, 42% { opacity: 0; transform: scale(0.4); }
  48% { opacity: 0.9; transform: scale(0.65); }
  62%, 100% { opacity: 0; transform: scale(2.1); }
}

@keyframes pv-pill-on {
  0%, 48% { border-color: var(--st-line); background: var(--st-bg-soft); color: var(--st-ink-3); }
  56%, 100% { border-color: var(--st-brand); background: var(--st-brand); color: var(--st-brand-ink); }
}

@keyframes pv-box-glow {
  0%, 46% { border-color: var(--st-line); box-shadow: 0 0 0 0 transparent; }
  54%, 100% { border-color: var(--st-brand); box-shadow: 0 0 0 2px var(--st-brand-soft); }
}

@keyframes pv-bar-rise {
  0%, 40% { transform: scaleY(0.35); }
  72%, 100% { transform: scaleY(1); }
}

@keyframes pv-row-glow {
  0%, 46% { border-color: var(--st-line); background: var(--st-bg); }
  54%, 100% { border-color: var(--st-brand-line); background: var(--st-brand-soft); }
}

@keyframes pv-thumb {
  0%, 46% { transform: translateX(0); }
  58%, 100% { transform: translateX(100%); }
}

@media (prefers-reduced-motion: reduce) {
  .pv * {
    animation: none !important;
  }

  .pv-cursor,
  .pv-ripple {
    display: none;
  }

  .pv-progress span {
    transform: scaleX(1);
  }
}
</style>
