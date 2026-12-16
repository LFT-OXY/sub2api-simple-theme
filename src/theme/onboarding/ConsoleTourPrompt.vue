<template>
  <Teleport to="body">
    <div class="st-tour-prompt-layer" @click.self="emit('decline')">
      <section
        ref="cardRef"
        class="st-tour-prompt"
        role="dialog"
        aria-modal="true"
        aria-labelledby="st-tour-prompt-title"
        aria-describedby="st-tour-prompt-body"
        tabindex="-1"
      >
        <header class="st-tour-prompt__head">
          <span class="st-tour-prompt__eyebrow">{{ c('tour.eyebrow') }}</span>
          <button
            type="button"
            class="st-tour-prompt__close"
            :aria-label="c('tour.prompt.decline')"
            :title="c('tour.prompt.decline')"
            @click="emit('decline')"
          >
            <svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true">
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

        <h2 id="st-tour-prompt-title" class="st-tour-prompt__title">{{ c('tour.prompt.title') }}</h2>
        <p id="st-tour-prompt-body" class="st-tour-prompt__body">{{ c('tour.prompt.body') }}</p>

        <footer class="st-tour-prompt__foot">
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
        </footer>
      </section>
    </div>
  </Teleport>
</template>

<script setup lang="ts">
import { nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
import { useConsoleTourCopy } from '@/composables/copy/consoleTour'

const emit = defineEmits<{
  (e: 'accept'): void
  (e: 'decline'): void
}>()

const { c } = useConsoleTourCopy()
const cardRef = ref<HTMLElement | null>(null)

function onKeydown(event: KeyboardEvent): void {
  if (event.key === 'Escape') {
    event.preventDefault()
    event.stopPropagation()
    emit('decline')
    return
  }
  if (event.key !== 'Tab') return
  const card = cardRef.value
  if (!card) return
  const focusables = Array.from(card.querySelectorAll<HTMLElement>('button:not([disabled])'))
  if (focusables.length === 0) {
    event.preventDefault()
    card.focus({ preventScroll: true })
    return
  }
  const first = focusables[0]
  const last = focusables[focusables.length - 1]
  const current = document.activeElement
  if (event.shiftKey) {
    if (!card.contains(current) || current === first) {
      event.preventDefault()
      last.focus({ preventScroll: true })
    }
  } else if (!card.contains(current) || current === last) {
    event.preventDefault()
    first.focus({ preventScroll: true })
  }
}

onMounted(() => {
  void nextTick(() => cardRef.value?.focus({ preventScroll: true }))
  window.addEventListener('keydown', onKeydown, true)
})

onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKeydown, true)
})
</script>

<style scoped>
.st-tour-prompt-layer {
  position: fixed;
  inset: 0;
  z-index: 100000050;
  display: grid;
  place-items: center;
  padding: 16px;
  pointer-events: auto;
  font-family: var(--st-font-body);
  font-size: 14px;
  line-height: 1.58;
  color: var(--st-ink);
}

.st-tour-prompt {
  width: 392px;
  max-width: 100%;
  padding: 16px 18px 14px;
  border: 1px solid var(--st-line);
  border-radius: var(--st-r-lg);
  background: var(--st-bg);
  color: var(--st-ink);
  box-shadow: var(--st-shadow-3);
  outline: none;
  animation: st-tour-prompt-in 200ms var(--st-ease) both;
}

@keyframes st-tour-prompt-in {
  from {
    opacity: 0;
    scale: 0.985;
  }
  to {
    opacity: 1;
    scale: 1;
  }
}

.st-tour-prompt__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}

.st-tour-prompt__eyebrow {
  color: var(--st-brand-text);
  font-size: 0.72rem;
  font-weight: 650;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  white-space: nowrap;
}

.st-tour-prompt__close {
  display: grid;
  place-items: center;
  flex: none;
  width: 28px;
  height: 28px;
  margin: -4px -6px -4px 0;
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

.st-tour-prompt__close:focus-visible,
.st-tour-prompt__later:focus-visible {
  outline: 2px solid var(--st-brand);
  outline-offset: 1px;
}

.st-tour-prompt__title {
  margin: 10px 0 0;
  color: var(--st-ink);
  font-family: var(--st-font-display);
  font-size: 1.16rem;
  font-weight: 650;
  line-height: 1.28;
  letter-spacing: -0.02em;
}

.st-tour-prompt__body {
  margin: 6px 0 0;
  color: var(--st-ink-2);
  font-size: 0.92rem;
  line-height: 1.62;
  text-wrap: balance;
}

.st-tour-prompt__foot {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 8px;
  margin-top: 16px;
}

.st-tour-prompt__later {
  padding: 8px 10px;
  border: 0;
  border-radius: 8px;
  background: none;
  color: var(--st-ink-2);
  font-family: inherit;
  font-size: 0.86rem;
  cursor: pointer;
  transition: color var(--st-t-fast) var(--st-ease), background-color var(--st-t-fast) var(--st-ease);
}

.st-tour-prompt__later:hover {
  background: var(--st-bg-soft);
  color: var(--st-ink);
}

.st-tour-prompt__start {
  min-width: 92px;
  height: 38px;
  padding-inline: 16px;
  font-size: 0.86rem;
}

@media (max-width: 639px) {
  .st-tour-prompt {
    width: 100%;
    padding: 14px 15px 13px;
  }

  .st-tour-prompt__title {
    font-size: 1.08rem;
  }

  .st-tour-prompt__body {
    font-size: 0.9rem;
  }

  .st-tour-prompt__later,
  .st-tour-prompt__start {
    min-height: 42px;
    font-size: 0.9rem;
  }

  .st-tour-prompt__start {
    padding-inline: 18px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .st-tour-prompt {
    animation: none;
  }
}
</style>
