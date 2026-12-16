<template>
  <Teleport to="body">
    <div class="st-tour-layer">
      <div
        class="st-tour-blocker"
        :class="{ 'is-clear': !!targetRect }"
        aria-hidden="true"
        @pointerdown.prevent.stop
        @click.prevent.stop
      ></div>

      <div v-if="targetRect" class="st-tour-hole" :style="holeStyle" aria-hidden="true"></div>

      <div
        v-if="cursor.visible"
        class="st-tour-cursor"
        :class="{ 'is-pressing': cursor.pressing }"
        :style="cursorStyle"
        aria-hidden="true"
      >
        <svg viewBox="0 0 24 24" width="24" height="24">
          <path
            d="M4.5 3.2 19 11.2l-6.4 1.6-3.1 6.1z"
            fill="var(--st-ink)"
            stroke="var(--st-ink-inv)"
            stroke-width="1.5"
            stroke-linejoin="round"
          />
        </svg>
      </div>

      <span
        v-if="ripple"
        :key="ripple.id"
        class="st-tour-ripple"
        :style="{ left: ripple.x + 'px', top: ripple.y + 'px' }"
        aria-hidden="true"
      ></span>

      <span
        v-if="actionHint"
        :key="actionHint.id"
        class="st-tour-hint"
        :style="{ left: actionHint.x + 'px', top: actionHint.y + 'px' }"
        aria-hidden="true"
      >
        <svg viewBox="0 0 16 16" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
          <path d="M3 8.5l3.2 3.2L13 5" stroke-linecap="round" stroke-linejoin="round" />
        </svg>
        {{ actionHint.text }}
      </span>

      <section
        v-if="ready"
        ref="cardRef"
        class="st-tour-card"
        :data-step="step.id"
        :class="{ 'st-tour-card--center': !targetRect, 'st-tour-card--m-top': mobileAtTop }"
        :style="cardStyle"
        role="dialog"
        aria-modal="true"
        aria-labelledby="st-tour-title"
        aria-describedby="st-tour-body"
        tabindex="-1"
      >
        <header class="st-tour-head">
          <div class="st-tour-heading">
            <span class="st-tour-eyebrow">{{ c('tour.eyebrow') }}</span>
            <span class="st-tour-badge">
              <span class="st-tour-badge-dot" aria-hidden="true"></span>
              {{ c('tour.demoBadge') }}
            </span>
          </div>
          <span class="st-tour-count st-num">{{ index + 1 }} / {{ total }}</span>
        </header>

        <div class="st-tour-bars" aria-hidden="true">
          <span v-for="n in total" :key="n" :class="{ 'is-on': n <= index + 1 }"></span>
        </div>

        <div class="st-tour-preview">
          <TourPreviewScene :key="'preview-' + step.preview + '-' + replayKey" :kind="step.preview" />
          <button
            type="button"
            class="st-tour-replay"
            :aria-label="c('tour.replay')"
            :title="c('tour.replay')"
            @click="replayPreview"
          >
            <svg viewBox="0 0 20 20" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true">
              <path d="M15.5 10a5.5 5.5 0 1 1-1.7-4" stroke-linecap="round" />
              <path d="M14 3.5v3h-3" stroke-linecap="round" stroke-linejoin="round" />
            </svg>
          </button>
        </div>

        <h2 id="st-tour-title" class="st-tour-title">{{ step.title }}</h2>
        <p id="st-tour-body" class="st-tour-body">{{ step.body }}</p>

        <footer class="st-tour-foot">
          <button type="button" class="st-tour-skip" @click="emit('skip')">
            {{ c('tour.skip') }}
          </button>
          <div class="st-tour-actions">
            <button
              v-if="index > 0"
              type="button"
              class="st-btn st-btn--quiet st-btn--sm"
              :disabled="busy"
              @click="emit('prev')"
            >
              {{ c('tour.prev') }}
            </button>
            <button
              type="button"
              class="st-btn st-btn--primary st-btn--sm"
              data-tour-primary
              :disabled="busy"
              @click="emit('next')"
            >
              {{ primaryLabel }}
            </button>
          </div>
        </footer>
      </section>
    </div>
  </Teleport>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useConsoleTourCopy } from '@/composables/copy/consoleTour'
import TourPreviewScene from './TourPreviewScene.vue'
import type { ActionHintState, CursorState, RippleState, TourPlacement, TourRect, TourStep } from './types'

const props = defineProps<{
  step: TourStep
  index: number
  total: number
  ready: boolean
  busy: boolean
  targetRect: TourRect | null
  cursor: CursorState
  ripple: RippleState | null
  actionHint: ActionHintState | null
}>()

const emit = defineEmits<{
  (e: 'next'): void
  (e: 'prev'): void
  (e: 'skip'): void
}>()

const { c } = useConsoleTourCopy()
const cardRef = ref<HTMLElement | null>(null)
const replayKey = ref(0)
const isMobile = ref(false)
const mobileAtTop = ref(false)
const cardStyle = ref<Record<string, string>>({})

const holeStyle = computed<Record<string, string>>((): Record<string, string> => {
  const rect = props.targetRect
  if (!rect) return {}
  const pad = 6
  return {
    left: rect.x - pad + 'px',
    top: rect.y - pad + 'px',
    width: rect.width + pad * 2 + 'px',
    height: rect.height + pad * 2 + 'px',
  }
})

const cursorStyle = computed<Record<string, string>>(() => ({
  transform: `translate3d(${props.cursor.x}px, ${props.cursor.y}px, 0)`,
}))

const primaryLabel = computed(() => {
  if (props.index === 0) return c('tour.start')
  if (props.index >= props.total - 1) return c('tour.done')
  return c('tour.next')
})

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max)
}

function updateMedia(): void {
  isMobile.value = window.innerWidth < 640
}

function updateCardPosition(): void {
  const card = cardRef.value
  const rect = props.targetRect
  if (isMobile.value) {
    const cardH = card?.offsetHeight || 420
    const bottomTop = window.innerHeight - 12 - cardH
    const topBottom = 12 + cardH
    const bottomOverlap = rect ? Math.max(0, rect.y + rect.height - bottomTop) : 0
    const topOverlap = rect ? Math.max(0, topBottom - rect.y) : 0
    mobileAtTop.value = bottomOverlap > 0 && (topOverlap <= 0 || topOverlap < bottomOverlap)
    cardStyle.value = {}
    return
  }
  mobileAtTop.value = false
  if (!card || !rect) {
    cardStyle.value = {}
    return
  }
  const vw = window.innerWidth
  const vh = window.innerHeight
  const cardW = card.offsetWidth || 456
  const cardH = card.offsetHeight || 430
  const gap = 18
  const margin = 12

  const candidates: TourPlacement[] = []
  const push = (value: TourPlacement | undefined) => {
    if (value && !candidates.includes(value)) candidates.push(value)
  }
  push(props.step.placement)
  push('right')
  push('left')
  push('bottom')
  push('top')

  const modalEl = Array.from(document.querySelectorAll<HTMLElement>('.modal-content')).find((el) => {
    const r = el.getBoundingClientRect()
    return r.width > 0 && r.height > 0
  })
  const modalRect = modalEl?.getBoundingClientRect()
  const inModal = !!modalRect
    && rect.x >= modalRect.left - 2 && rect.y >= modalRect.top - 2
    && rect.x + rect.width <= modalRect.right + 2 && rect.y + rect.height <= modalRect.bottom + 2
  const anchor = inModal && modalRect ? modalRect : rect

  const positions: Record<TourPlacement, { left: number; top: number }> = {
    right: { left: anchor.x + anchor.width + gap, top: rect.y + rect.height / 2 - cardH / 2 },
    left: { left: anchor.x - cardW - gap, top: rect.y + rect.height / 2 - cardH / 2 },
    bottom: { left: rect.x + rect.width / 2 - cardW / 2, top: anchor.y + anchor.height + gap },
    top: { left: rect.x + rect.width / 2 - cardW / 2, top: anchor.y - cardH - gap },
  }

  let chosen: { left: number; top: number } | null = null
  for (const side of candidates) {
    const pos = positions[side]
    if (pos.left >= margin && pos.left + cardW <= vw - margin && pos.top >= margin && pos.top + cardH <= vh - margin) {
      chosen = pos
      break
    }
  }
  if (!chosen) {
    // 第二优先：主轴方向能放到目标/弹窗旁边时，允许把另一轴夹到视口内
    for (const side of candidates) {
      const pos = positions[side]
      if (side === 'right' || side === 'left') {
        if (pos.left < margin || pos.left + cardW > vw - margin) continue
        const top = clamp(pos.top, margin, Math.max(margin, vh - cardH - margin))
        if (top + cardH <= vh - margin) {
          chosen = { left: pos.left, top }
          break
        }
      } else {
        if (pos.top < margin || pos.top + cardH > vh - margin) continue
        const left = clamp(pos.left, margin, Math.max(margin, vw - cardW - margin))
        if (left + cardW <= vw - margin) {
          chosen = { left, top: pos.top }
          break
        }
      }
    }
  }

  if (!chosen) {
    // 放不下时选一个离目标最近且尽量不遮住目标的视口内位置
    let best = positions.bottom
    let bestScore = -Infinity
    for (const side of candidates) {
      const pos = positions[side]
      const left = clamp(pos.left, margin, Math.max(margin, vw - cardW - margin))
      const top = clamp(pos.top, margin, Math.max(margin, vh - cardH - margin))
      const overlapX = Math.max(0, Math.min(left + cardW, rect.x + rect.width) - Math.max(left, rect.x))
      const overlapY = Math.max(0, Math.min(top + cardH, rect.y + rect.height) - Math.max(top, rect.y))
      const dist = Math.hypot(left + cardW / 2 - (rect.x + rect.width / 2), top + cardH / 2 - (rect.y + rect.height / 2))
      const score = -overlapX * overlapY - dist * 0.1
      if (score > bestScore) {
        bestScore = score
        best = { left, top }
      }
    }
    chosen = best
  }

  cardStyle.value = {
    left: clamp(chosen.left, margin, Math.max(margin, vw - cardW - margin)) + 'px',
    top: clamp(chosen.top, margin, Math.max(margin, vh - cardH - margin)) + 'px',
  }
}

function replayPreview(): void {
  replayKey.value += 1
}

function focusCard(): void {
  if (!props.ready) return
  void nextTick().then(() => {
    const card = cardRef.value
    const primary = card?.querySelector<HTMLElement>('[data-tour-primary]') ?? card
    primary?.focus({ preventScroll: true })
  })
}

function onResize(): void {
  updateMedia()
  updateCardPosition()
}

watch(
  [() => props.ready, () => props.step.id],
  async () => {
    replayKey.value += 1
    await nextTick()
    updateCardPosition()
    focusCard()
  },
  { immediate: true },
)

watch(
  [() => props.targetRect, isMobile],
  async () => {
    await nextTick()
    updateCardPosition()
  },
)

onMounted(() => {
  updateMedia()
  updateCardPosition()
  window.addEventListener('resize', onResize)
})

onBeforeUnmount(() => {
  window.removeEventListener('resize', onResize)
})
</script>

<style src="./consoleTour.css"></style>
