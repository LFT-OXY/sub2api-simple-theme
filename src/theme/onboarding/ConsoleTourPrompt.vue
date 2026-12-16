<template>
  <Teleport to="body">
    <div class="st-tour-prompt-wrap">
      <section
        class="st-tour-prompt"
        role="region"
        aria-labelledby="st-tour-prompt-title"
        aria-describedby="st-tour-prompt-body"
        @keydown.esc.stop.prevent="emit('decline')"
      >
        <span class="st-tour-prompt__spark" aria-hidden="true">
          <svg viewBox="0 0 24 24" width="22" height="22">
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

        <div class="st-tour-prompt__copy">
          <div class="st-tour-prompt__meta">
            <span class="st-tour-prompt__eyebrow">{{ c('tour.eyebrow') }}</span>
            <span class="st-tour-prompt__count st-num" aria-hidden="true">{{ countdownLabel }}</span>
          </div>
          <h2 id="st-tour-prompt-title" class="st-tour-prompt__title">{{ c('tour.prompt.title') }}</h2>
          <p id="st-tour-prompt-body" class="st-tour-prompt__body">{{ c('tour.prompt.body') }}</p>
        </div>

        <div class="st-tour-prompt__actions">
          <button type="button" class="st-tour-prompt__later" @click="emit('decline')">
            {{ c('tour.prompt.decline') }}
          </button>
          <button
            type="button"
            class="st-btn st-btn--primary st-btn--sm st-tour-prompt__start"
            data-tour-prompt-start
            @click="emit('accept')"
          >
            {{ c('tour.prompt.accept') }}
          </button>
        </div>

        <button
          type="button"
          class="st-tour-prompt__close"
          :aria-label="c('tour.prompt.decline')"
          :title="c('tour.prompt.decline')"
          @click="emit('decline')"
        >
          <svg viewBox="0 0 20 20" width="15" height="15" aria-hidden="true">
            <path
              d="M5 5l10 10M15 5 5 15"
              fill="none"
              stroke="currentColor"
              stroke-width="1.6"
              stroke-linecap="round"
            />
          </svg>
        </button>

        <div class="st-tour-prompt__timer" aria-hidden="true">
          <span class="st-tour-prompt__timer-fill" :style="{ width: progress + '%' }"></span>
        </div>
      </section>
    </div>
  </Teleport>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { useConsoleTourCopy } from '@/composables/copy/consoleTour'

const props = defineProps<{
  durationMs: number
}>()

const emit = defineEmits<{
  (e: 'accept'): void
  (e: 'decline'): void
  (e: 'expire'): void
}>()

const { c } = useConsoleTourCopy()
const progress = ref(100)
const secondsLeft = ref(Math.max(1, Math.ceil(props.durationMs / 1000)))
const countdownLabel = computed(() => c('tour.prompt.countdown').replace('{n}', String(secondsLeft.value)))

let raf = 0
let expireTimer: number | null = null
let finished = false

function finish(): void {
  if (finished) return
  finished = true
  emit('expire')
}

onMounted(() => {
  const startedAt = performance.now()
  expireTimer = window.setTimeout(finish, props.durationMs)
  const tick = (now: number) => {
    const left = Math.max(0, props.durationMs - (now - startedAt))
    progress.value = props.durationMs > 0 ? (left / props.durationMs) * 100 : 0
    secondsLeft.value = Math.max(1, Math.ceil(left / 1000))
    if (left <= 0) {
      finish()
      return
    }
    raf = requestAnimationFrame(tick)
  }
  raf = requestAnimationFrame(tick)
})

onBeforeUnmount(() => {
  cancelAnimationFrame(raf)
  if (expireTimer !== null) window.clearTimeout(expireTimer)
})
</script>

<style scoped>
.st-tour-prompt-wrap {
  position: fixed;
  /* 黄金分割点：卡片中心放在视口高度约 37% 处，略高于中线 */
  top: clamp(calc(var(--cc-top-safe, 72px) + 80px), 37vh, calc(100vh - 140px));
  left: 50%;
  z-index: 46;
  width: min(640px, calc(100vw - 32px));
  transform: translate(-50%, -50%);
  pointer-events: none;
  font-family: var(--st-font-body);
  font-size: 14px;
  line-height: 1.55;
  color: var(--st-ink);
}

.st-tour-prompt {
  position: relative;
  display: flex;
  align-items: center;
  gap: 14px;
  width: 100%;
  padding: 15px 46px 17px 15px;
  overflow: hidden;
  border: 1px solid var(--st-brand-line);
  border-radius: var(--st-r-lg);
  background:
    radial-gradient(circle at 10% 0%, color-mix(in srgb, var(--st-brand) 16%, transparent), transparent 46%),
    linear-gradient(135deg, color-mix(in srgb, var(--st-brand) 9%, var(--st-bg)) 0%, var(--st-bg) 52%, color-mix(in srgb, var(--st-brand) 7%, var(--st-bg)) 100%);
  box-shadow:
    0 0 0 1px color-mix(in srgb, var(--st-brand) 18%, transparent),
    0 14px 36px -18px color-mix(in srgb, var(--st-brand) 55%, transparent),
    var(--st-shadow-2);
  pointer-events: auto;
  animation: st-tour-prompt-in 320ms var(--st-ease) both;
}

/* 顶部流光高亮 */
.st-tour-prompt::before {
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
  animation: st-tour-prompt-sheen 3.4s linear infinite;
}

@keyframes st-tour-prompt-in {
  from {
    opacity: 0;
    transform: translate3d(0, -14px, 0) scale(0.97);
  }
  to {
    opacity: 1;
    transform: translate3d(0, 0, 0) scale(1);
  }
}

@keyframes st-tour-prompt-sheen {
  from { background-position: 140% 0; }
  to { background-position: -40% 0; }
}

.st-tour-prompt__spark {
  position: relative;
  display: grid;
  place-items: center;
  flex: none;
  width: 42px;
  height: 42px;
  border-radius: 13px;
  background: linear-gradient(145deg, var(--st-brand), color-mix(in srgb, var(--st-brand) 55%, var(--st-brand-text)));
  color: var(--st-brand-ink);
  box-shadow:
    0 8px 20px -8px color-mix(in srgb, var(--st-brand) 70%, transparent),
    inset 0 1px 0 color-mix(in srgb, white 28%, transparent);
}

.st-tour-prompt__spark::after {
  content: '';
  position: absolute;
  inset: -4px;
  border: 1px solid var(--st-brand-line);
  border-radius: 16px;
  pointer-events: none;
  animation: st-tour-prompt-ping 2.6s var(--st-ease) infinite;
}

.st-tour-prompt__spark svg {
  display: block;
  animation: st-tour-prompt-spark 3.2s ease-in-out infinite;
}

@keyframes st-tour-prompt-ping {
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

@keyframes st-tour-prompt-spark {
  0%,
  100% { transform: rotate(0deg) scale(1); }
  50% { transform: rotate(8deg) scale(1.06); }
}

.st-tour-prompt__copy {
  flex: 1 1 auto;
  min-width: 0;
}

.st-tour-prompt__meta {
  display: flex;
  align-items: center;
  gap: 8px;
}

.st-tour-prompt__eyebrow {
  color: var(--st-brand-text);
  font-size: 0.7rem;
  font-weight: 650;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  white-space: nowrap;
}

.st-tour-prompt__count {
  flex: none;
  color: var(--st-ink-3);
  font-size: 0.72rem;
}

.st-tour-prompt__title {
  margin: 5px 0 0;
  color: var(--st-ink);
  font-family: var(--st-font-display);
  font-size: 1.08rem;
  font-weight: 650;
  line-height: 1.26;
  letter-spacing: -0.02em;
}

.st-tour-prompt__body {
  margin: 3px 0 0;
  color: var(--st-ink-2);
  font-size: 0.86rem;
  line-height: 1.5;
  text-wrap: balance;
}

.st-tour-prompt__actions {
  display: flex;
  align-items: center;
  flex: none;
  gap: 6px;
}

.st-tour-prompt__later {
  padding: 8px 10px;
  border: 0;
  border-radius: 8px;
  background: none;
  color: var(--st-ink-2);
  font-family: inherit;
  font-size: 0.84rem;
  cursor: pointer;
  transition: color var(--st-t-fast) var(--st-ease), background-color var(--st-t-fast) var(--st-ease);
}

.st-tour-prompt__later:hover {
  background: var(--st-bg-soft);
  color: var(--st-ink);
}

.st-tour-prompt__later:focus-visible,
.st-tour-prompt__close:focus-visible {
  outline: 2px solid var(--st-brand);
  outline-offset: 1px;
}

.st-tour-prompt__start {
  min-width: 92px;
  height: 38px;
  padding-inline: 16px;
  font-size: 0.86rem;
  box-shadow: 0 6px 16px -8px color-mix(in srgb, var(--st-brand) 65%, transparent);
}

.st-tour-prompt__close {
  position: absolute;
  top: 8px;
  right: 8px;
  display: grid;
  place-items: center;
  width: 28px;
  height: 28px;
  padding: 0;
  border: 0;
  border-radius: 7px;
  background: transparent;
  color: var(--st-ink-3);
  cursor: pointer;
  transition: color var(--st-t-fast) var(--st-ease), background-color var(--st-t-fast) var(--st-ease);
}

.st-tour-prompt__close:hover {
  background: var(--st-bg-soft);
  color: var(--st-ink);
}

.st-tour-prompt__timer {
  position: absolute;
  inset: auto 0 0;
  height: 4px;
  background: color-mix(in srgb, var(--st-brand) 13%, transparent);
  pointer-events: none;
}

.st-tour-prompt__timer-fill {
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
  .st-tour-prompt-wrap {
    top: clamp(calc(var(--cc-top-safe, 60px) + 92px), 37vh, calc(100vh - 140px));
    width: calc(100vw - 20px);
  }

  .st-tour-prompt {
    flex-wrap: wrap;
    align-items: flex-start;
    gap: 9px 10px;
    padding: 12px 12px 15px;
  }

  .st-tour-prompt__spark {
    width: 34px;
    height: 34px;
    border-radius: 10px;
  }

  .st-tour-prompt__spark svg {
    width: 18px;
    height: 18px;
  }

  .st-tour-prompt__spark::after {
    inset: -3px;
    border-radius: 13px;
  }

  .st-tour-prompt__copy {
    padding-right: 26px;
  }

  .st-tour-prompt__title {
    margin-top: 4px;
    font-size: 1.02rem;
  }

  .st-tour-prompt__body {
    margin-top: 2px;
    font-size: 0.82rem;
    line-height: 1.48;
  }

  .st-tour-prompt__actions {
    flex: 1 1 100%;
    justify-content: flex-end;
    margin-top: 1px;
  }

  .st-tour-prompt__later,
  .st-tour-prompt__start {
    min-height: 40px;
    font-size: 0.86rem;
  }

  .st-tour-prompt__start {
    padding-inline: 16px;
  }

  .st-tour-prompt__close {
    top: 8px;
    right: 8px;
    width: 28px;
    height: 28px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .st-tour-prompt,
  .st-tour-prompt::before,
  .st-tour-prompt__spark::after,
  .st-tour-prompt__spark svg {
    animation: none;
  }
}
</style>
