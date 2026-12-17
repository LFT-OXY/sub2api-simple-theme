<template>
  <section
    v-if="tourEntryState.visible"
    class="st-card tour-entry"
    role="region"
    :aria-labelledby="titleId"
    @keydown.esc.stop.prevent="declineTourEntry"
  >
    <div class="tour-entry__inner">
      <header class="tour-entry__head">
        <span class="tour-entry__spark" aria-hidden="true">
          <svg viewBox="0 0 24 24" width="19" height="19">
            <path
              d="M12 2.5c.7 4.4 2.6 6.3 7 7-4.4.7-6.3 2.6-7 7-.7-4.4-2.6-6.3-7-7 4.4-.7 6.3-2.6 7-7Z"
              fill="currentColor"
            />
            <path
              d="M19 15.5c.3 2 1.2 2.9 3.2 3.2-2 .3-2.9 1.2-3.2 3.2-.3-2-1.2-2.9-3.2-3.2 2-.3 2.9-1.2 3.2-3.2Z"
              fill="currentColor"
              opacity=".75"
            />
          </svg>
        </span>
        <span class="tour-entry__meta">
          <span class="tour-entry__eyebrow">{{ c('tour.eyebrow') }}</span>
          <span class="tour-entry__count st-num" aria-hidden="true">{{ countdownLabel }}</span>
        </span>
        <button
          type="button"
          class="tour-entry__close"
          :aria-label="c('tour.prompt.decline')"
          :title="c('tour.prompt.decline')"
          @click="declineTourEntry"
        >
          <svg viewBox="0 0 20 20" width="14" height="14" aria-hidden="true">
            <path
              d="M5 5l10 10M15 5 5 15"
              fill="none"
              stroke="currentColor"
              stroke-width="1.6"
              stroke-linecap="round"
            />
          </svg>
        </button>
      </header>

      <h2 :id="titleId" class="tour-entry__title">{{ c('tour.prompt.title') }}</h2>
      <p class="tour-entry__body">{{ c('tour.prompt.body') }}</p>

      <footer class="tour-entry__actions">
        <button type="button" class="tour-entry__later" @click="declineTourEntry">
          {{ c('tour.prompt.decline') }}
        </button>
        <button
          type="button"
          class="st-btn st-btn--primary st-btn--sm tour-entry__start"
          data-tour-prompt-start
          @click="acceptTourEntry"
        >
          {{ c('tour.prompt.accept') }}
        </button>
      </footer>
    </div>

    <div class="tour-entry__timer" aria-hidden="true">
      <span class="tour-entry__timer-fill" :style="{ width: tourEntryState.progress + '%' }"></span>
    </div>
  </section>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useConsoleTourCopy } from '@/composables/copy/consoleTour'
import { acceptTourEntry, declineTourEntry, tourEntryState } from './tourEntry'

const { c } = useConsoleTourCopy()
const titleId = 'tour-entry-title-' + Math.random().toString(36).slice(2, 8)
const countdownLabel = computed(() =>
  c('tour.prompt.countdown').replace('{n}', String(tourEntryState.secondsLeft)),
)
</script>

<style scoped>
.tour-entry {
  position: relative;
  display: flex;
  flex-direction: column;
  min-width: 0;
  padding: 0;
  overflow: hidden;
  border-color: var(--st-brand-line);
  background:
    radial-gradient(circle at 12% 0%, color-mix(in srgb, var(--st-brand) 16%, transparent), transparent 46%),
    linear-gradient(
      135deg,
      color-mix(in srgb, var(--st-brand) 9%, var(--st-bg)) 0%,
      var(--st-bg) 52%,
      color-mix(in srgb, var(--st-brand) 7%, var(--st-bg)) 100%
    );
  box-shadow:
    0 0 0 1px color-mix(in srgb, var(--st-brand) 18%, transparent),
    0 12px 30px -16px color-mix(in srgb, var(--st-brand) 55%, transparent),
    var(--st-shadow-2);
  animation: tour-entry-in 300ms var(--st-ease) both;
}

.tour-entry::before {
  content: '';
  position: absolute;
  inset: 0 0 auto;
  height: 2px;
  background: linear-gradient(
    90deg,
    transparent 0%,
    transparent 35%,
    var(--st-brand) 47%,
    var(--st-brand-text) 50%,
    var(--st-brand) 53%,
    transparent 65%,
    transparent 100%
  );
  background-size: 220% 100%;
  pointer-events: none;
  animation: tour-entry-sheen 3.4s linear infinite;
}

@keyframes tour-entry-in {
  from {
    opacity: 0;
    transform: translate3d(0, -6px, 0) scale(0.99);
  }
  to {
    opacity: 1;
    transform: translate3d(0, 0, 0) scale(1);
  }
}

@keyframes tour-entry-sheen {
  from { background-position: 140% 0; }
  to { background-position: -40% 0; }
}

.tour-entry__inner {
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  min-width: 0;
  padding: 13px 15px 16px;
}

.tour-entry__head {
  display: flex;
  align-items: center;
  gap: 9px;
  min-width: 0;
}

.tour-entry__spark {
  position: relative;
  display: grid;
  place-items: center;
  flex: none;
  width: 36px;
  height: 36px;
  border-radius: 11px;
  background: linear-gradient(145deg, var(--st-brand), color-mix(in srgb, var(--st-brand) 55%, var(--st-brand-text)));
  color: var(--st-brand-ink);
  box-shadow:
    0 7px 16px -7px color-mix(in srgb, var(--st-brand) 70%, transparent),
    inset 0 1px 0 color-mix(in srgb, white 28%, transparent);
}

.tour-entry__spark::after {
  content: '';
  position: absolute;
  inset: -3px;
  border: 1px solid var(--st-brand-line);
  border-radius: 14px;
  pointer-events: none;
  animation: tour-entry-ping 2.6s var(--st-ease) infinite;
}

.tour-entry__spark svg {
  display: block;
  animation: tour-entry-spark 3.2s ease-in-out infinite;
}

@keyframes tour-entry-ping {
  0% {
    opacity: 0.7;
    transform: scale(1);
  }
  70%,
  100% {
    opacity: 0;
    transform: scale(1.22);
  }
}

@keyframes tour-entry-spark {
  0%,
  100% { transform: rotate(0deg) scale(1); }
  50% { transform: rotate(8deg) scale(1.06); }
}

.tour-entry__meta {
  display: flex;
  flex: 1 1 auto;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 2px 8px;
  min-width: 0;
}

.tour-entry__eyebrow {
  color: var(--st-brand-text);
  font-size: 0.7rem;
  font-weight: 650;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  white-space: nowrap;
}

.tour-entry__count {
  flex: none;
  color: var(--st-ink-3);
  font-size: 0.72rem;
}

.tour-entry__close {
  display: grid;
  place-items: center;
  flex: none;
  width: 26px;
  height: 26px;
  margin: -4px -4px -4px 0;
  padding: 0;
  border: 0;
  border-radius: 7px;
  background: transparent;
  color: var(--st-ink-3);
  cursor: pointer;
  transition: color var(--st-t-fast) var(--st-ease), background-color var(--st-t-fast) var(--st-ease);
}

.tour-entry__close:hover {
  background: var(--st-bg-soft);
  color: var(--st-ink);
}

.tour-entry__close:focus-visible,
.tour-entry__later:focus-visible {
  outline: 2px solid var(--st-brand);
  outline-offset: 1px;
}

.tour-entry__title {
  margin: 9px 0 0;
  color: var(--st-ink);
  font-family: var(--st-font-display);
  font-size: 1.04rem;
  font-weight: 650;
  line-height: 1.26;
  letter-spacing: -0.02em;
}

.tour-entry__body {
  margin: 4px 0 0;
  color: var(--st-ink-2);
  font-size: 0.84rem;
  line-height: 1.5;
  text-wrap: pretty;
}

.tour-entry__actions {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 6px;
  margin-top: auto;
  padding-top: 10px;
}

.tour-entry__later {
  padding: 7px 9px;
  border: 0;
  border-radius: 8px;
  background: none;
  color: var(--st-ink-2);
  font-family: inherit;
  font-size: 0.83rem;
  cursor: pointer;
  transition: color var(--st-t-fast) var(--st-ease), background-color var(--st-t-fast) var(--st-ease);
}

.tour-entry__later:hover {
  background: var(--st-bg-soft);
  color: var(--st-ink);
}

.tour-entry__start {
  min-width: 88px;
  height: 36px;
  padding-inline: 14px;
  font-size: 0.84rem;
  box-shadow: 0 6px 16px -8px color-mix(in srgb, var(--st-brand) 65%, transparent);
}

.tour-entry__timer {
  position: absolute;
  inset: auto 0 0;
  height: 4px;
  background: color-mix(in srgb, var(--st-brand) 13%, transparent);
  pointer-events: none;
}

.tour-entry__timer-fill {
  display: block;
  height: 100%;
  border-radius: 0 999px 999px 0;
  background: linear-gradient(
    90deg,
    var(--st-brand),
    color-mix(in srgb, var(--st-brand) 55%, var(--st-brand-text))
  );
  box-shadow: 0 0 10px color-mix(in srgb, var(--st-brand) 45%, transparent);
}

@media (max-width: 639px) {
  .tour-entry__inner {
    padding: 13px 14px 16px;
  }

  .tour-entry__later,
  .tour-entry__start {
    min-height: 40px;
    font-size: 0.86rem;
  }

  .tour-entry__start {
    padding-inline: 16px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .tour-entry,
  .tour-entry::before,
  .tour-entry__spark::after,
  .tour-entry__spark svg {
    animation: none;
  }
}
</style>
