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
          <span class="tour-entry__count st-num" aria-hidden="true">
            <span class="tour-entry__count-dot"></span>
            {{ countdownLabel }}
          </span>
        </span>
      </header>

      <h2 :id="titleId" class="tour-entry__title">{{ c('tour.prompt.title') }}</h2>
      <p class="tour-entry__body">{{ c('tour.prompt.body') }}</p>

      <footer class="tour-entry__actions">
        <button type="button" class="st-btn st-btn--quiet tour-entry__later" @click="declineTourEntry">
          {{ c('tour.prompt.decline') }}
        </button>
        <button
          type="button"
          class="st-btn st-btn--primary tour-entry__start"
          data-tour-prompt-start
          @click="acceptTourEntry"
        >
          <span>{{ c('tour.prompt.accept') }}</span>
          <svg class="tour-entry__start-arrow" viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">
            <path
              d="M3.5 8h8.5M8.5 4.5 12 8l-3.5 3.5"
              fill="none"
              stroke="currentColor"
              stroke-width="1.6"
              stroke-linecap="round"
              stroke-linejoin="round"
            />
          </svg>
        </button>
      </footer>
    </div>

    <span class="tour-entry__beam" aria-hidden="true"></span>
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

/* 流光沿着卡片边框绕行：蒙版只保留 1.5px 边圈 */
.tour-entry__beam {
  position: absolute;
  inset: 0;
  z-index: 1;
  padding: 1.5px;
  border-radius: inherit;
  overflow: hidden;
  pointer-events: none;
  -webkit-mask: linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0);
  -webkit-mask-composite: xor;
  mask: linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0);
  mask-composite: exclude;
}

.tour-entry__beam::before {
  content: '';
  position: absolute;
  left: 50%;
  top: 50%;
  width: max(220%, 720px);
  aspect-ratio: 1;
  background: conic-gradient(
    from 0deg,
    transparent 0deg,
    transparent 252deg,
    color-mix(in srgb, var(--st-brand) 32%, transparent) 302deg,
    var(--st-brand) 334deg,
    var(--st-brand-text) 345deg,
    transparent 360deg
  );
  transform: translate(-50%, -50%) rotate(0deg);
  animation: tour-entry-orbit 3.6s linear infinite;
}

.tour-entry__inner {
  position: relative;
  z-index: 2;
}

@keyframes tour-entry-in {
  /* 首帧保持不透明，避免引导卡入场动画推迟 LCP。 */
  from {
    opacity: 1;
    transform: translate3d(0, -6px, 0) scale(0.99);
  }
  to {
    opacity: 1;
    transform: translate3d(0, 0, 0) scale(1);
  }
}

@keyframes tour-entry-orbit {
  to { transform: translate(-50%, -50%) rotate(360deg); }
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
  align-items: center;
  justify-content: space-between;
  gap: 4px 8px;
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
  display: inline-flex;
  align-items: center;
  gap: 6px;
  flex: none;
  padding: 2px 9px 2px 7px;
  border: 1px solid color-mix(in srgb, var(--st-brand-line) 70%, transparent);
  border-radius: 999px;
  background: color-mix(in srgb, var(--st-brand) 9%, var(--st-bg));
  color: var(--st-ink-2);
  font-size: 0.68rem;
  line-height: 1.45;
  white-space: nowrap;
}

.tour-entry__count-dot {
  width: 5px;
  height: 5px;
  border-radius: 50%;
  background: var(--st-brand);
  box-shadow: 0 0 0 2px color-mix(in srgb, var(--st-brand) 18%, transparent);
  animation: tour-entry-pulse 2s ease-in-out infinite;
}

@keyframes tour-entry-pulse {
  0%,
  100% {
    opacity: 0.55;
    transform: scale(0.9);
  }
  50% {
    opacity: 1;
    transform: scale(1.08);
  }
}

.tour-entry__title {
  margin: 10px 0 0;
  color: var(--st-ink);
  font-family: var(--st-font-display);
  font-size: 1.06rem;
  font-weight: 650;
  line-height: 1.28;
  letter-spacing: -0.02em;
}

.tour-entry__body {
  margin: 5px 0 0;
  color: var(--st-ink-2);
  font-size: 0.84rem;
  line-height: 1.55;
  text-wrap: balance;
}

.tour-entry__actions {
  display: grid;
  grid-template-columns: minmax(0, 0.82fr) minmax(0, 1.18fr);
  gap: 8px;
  margin-top: auto;
  padding-top: 12px;
}

.tour-entry__later,
.tour-entry__start {
  width: 100%;
  height: 38px;
  padding-inline: 10px;
  font-size: 0.84rem;
}

.tour-entry__later {
  min-width: 0;
}

.tour-entry__start {
  min-width: 0;
  font-weight: 600;
  box-shadow: 0 8px 18px -10px color-mix(in srgb, var(--st-brand) 72%, transparent);
}

.tour-entry__start-arrow {
  flex: none;
  transition: transform var(--st-t-fast) var(--st-ease);
}

.tour-entry__start:hover .tour-entry__start-arrow {
  transform: translateX(2px);
}

@media (max-width: 639px) {
  .tour-entry__inner {
    padding: 13px 14px 16px;
  }

  .tour-entry__later,
  .tour-entry__start {
    height: 40px;
    font-size: 0.86rem;
  }
}

@media (prefers-reduced-motion: reduce) {
  .tour-entry,
  .tour-entry__beam::before,
  .tour-entry__spark::after,
  .tour-entry__spark svg,
  .tour-entry__count-dot {
    animation: none;
  }
}
</style>
