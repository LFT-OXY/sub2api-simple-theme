import { computed, nextTick, reactive, ref, shallowRef } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useConsoleTourCopy } from '@/composables/copy/consoleTour'

export interface TourRect {
  x: number
  y: number
  width: number
  height: number
}

export type TourPlacement = 'top' | 'bottom' | 'left' | 'right'

export type TourActionType =
  | 'point-overview'
  | 'point-quick-keys'
  | 'navigate-keys'
  | 'copy-endpoint'
  | 'type-search'
  | 'point-create'

export interface TourStep {
  id: string
  route?: string
  target?: string
  placement?: TourPlacement
  title: string
  body: string
  action?: TourActionType
  nextAction?: TourActionType
}

export interface CursorState {
  visible: boolean
  x: number
  y: number
  pressing: boolean
}

export interface RippleState {
  id: number
  x: number
  y: number
}

export interface ActionHintState {
  id: number
  x: number
  y: number
  text: string
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2
}

function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && typeof window.matchMedia === 'function'
    && window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

function isVisible(el: Element | null): el is HTMLElement {
  if (!el || !(el instanceof HTMLElement)) return false
  const rect = el.getBoundingClientRect()
  if (rect.width <= 0 || rect.height <= 0) return false
  const style = window.getComputedStyle(el)
  return style.visibility !== 'hidden' && style.display !== 'none'
}

function queryVisible(selector: string): HTMLElement | null {
  const nodes = Array.from(document.querySelectorAll<HTMLElement>(selector))
  return nodes.find((node) => isVisible(node)) ?? null
}

function rectOf(el: Element): TourRect {
  const r = el.getBoundingClientRect()
  return { x: r.left, y: r.top, width: r.width, height: r.height }
}

function centerOf(el: Element): { x: number; y: number } {
  const r = el.getBoundingClientRect()
  return { x: r.left + r.width / 2, y: r.top + r.height / 2 }
}

function setInputValue(input: HTMLInputElement, value: string): void {
  input.value = value
  input.dispatchEvent(new Event('input', { bubbles: true }))
}

export function useConsoleTour() {
  const route = useRoute()
  const router = useRouter()
  const { c } = useConsoleTourCopy()

  const steps = computed<TourStep[]>(() => [
    {
      id: 'welcome',
      title: c('tour.welcome.title'),
      body: c('tour.welcome.body'),
    },
    {
      id: 'overview',
      route: '/dashboard',
      target: '[data-tour="dash-stats"]',
      placement: 'bottom',
      title: c('tour.overview.title'),
      body: c('tour.overview.body'),
      action: 'point-overview',
    },
    {
      id: 'goto-keys',
      route: '/dashboard',
      target: '[data-tour="dash-quick-keys"]',
      placement: 'top',
      title: c('tour.gotoKeys.title'),
      body: c('tour.gotoKeys.body'),
      action: 'point-quick-keys',
      nextAction: 'navigate-keys',
    },
    {
      id: 'endpoint',
      route: '/keys',
      target: '[data-tour="keys-endpoint"]',
      placement: 'bottom',
      title: c('tour.endpoint.title'),
      body: c('tour.endpoint.body'),
      action: 'copy-endpoint',
    },
    {
      id: 'search',
      route: '/keys',
      target: '[data-tour="keys-search"]',
      placement: 'bottom',
      title: c('tour.search.title'),
      body: c('tour.search.body'),
      action: 'type-search',
    },
    {
      id: 'create',
      route: '/keys',
      target: '[data-tour="keys-create-btn"]',
      placement: 'bottom',
      title: c('tour.create.title'),
      body: c('tour.create.body'),
      action: 'point-create',
    },
  ])

  const active = ref(false)
  const index = ref(0)
  const ready = ref(false)
  const busy = ref(false)
  const targetRect = ref<TourRect | null>(null)
  const targetEl = shallowRef<HTMLElement | null>(null)
  const cursor = reactive<CursorState>({ visible: false, x: 0, y: 0, pressing: false })
  const ripple = ref<RippleState | null>(null)
  const actionHint = ref<ActionHintState | null>(null)

  let actionToken = 0
  let rippleSeq = 0
  let previousFocus: HTMLElement | null = null
  let typedInput: { el: HTMLInputElement; previous: string } | null = null

  const currentStep = computed<TourStep | null>(() => steps.value[index.value] ?? null)
  const total = computed(() => steps.value.length)

  function isCurrent(token: number): boolean {
    return token === actionToken && active.value
  }

  async function waitForElement(selector: string, timeout = 8000): Promise<HTMLElement | null> {
    const startedAt = Date.now()
    while (Date.now() - startedAt < timeout) {
      const el = queryVisible(selector)
      if (el) return el
      await sleep(100)
    }
    return null
  }

  async function waitForRoute(path: string, timeout = 8000): Promise<boolean> {
    const startedAt = Date.now()
    while (Date.now() - startedAt < timeout) {
      if (route.path === path) return true
      await sleep(80)
    }
    return false
  }

  async function ensureInView(el: HTMLElement): Promise<void> {
    const r = el.getBoundingClientRect()
    const topLimit = 76
    const bottomLimit = window.innerWidth < 640 ? 260 : 76
    const needsScroll = r.top < topLimit || r.bottom > window.innerHeight - bottomLimit || r.left < 12 || r.right > window.innerWidth - 12
    if (!needsScroll) return
    const available = Math.max(120, window.innerHeight - topLimit - bottomLimit)
    const desiredTop = topLimit + Math.max(0, (available - Math.min(r.height, available)) / 2)
    const delta = r.top - desiredTop
    if (Math.abs(delta) > 2) {
      window.scrollBy({ top: delta, behavior: prefersReducedMotion() ? 'auto' : 'smooth' })
    }
    if (r.left < 12 || r.right > window.innerWidth - 12) {
      el.scrollIntoView({ block: 'nearest', inline: 'center', behavior: prefersReducedMotion() ? 'auto' : 'smooth' })
    }
    await sleep(prefersReducedMotion() ? 60 : 430)
  }

  function syncTargetRect(): void {
    if (!active.value || !targetEl.value || !targetEl.value.isConnected) return
    targetRect.value = rectOf(targetEl.value)
  }

  function restoreTypedInput(): void {
    if (!typedInput) return
    const { el, previous } = typedInput
    typedInput = null
    if (el.isConnected) {
      setInputValue(el, previous)
      el.blur()
    }
  }

  function focusCardPrimary(): void {
    void nextTick().then(() => {
      if (!active.value) return
      const card = document.querySelector<HTMLElement>('.st-tour-card')
      const primary = card?.querySelector<HTMLElement>('[data-tour-primary]') ?? card
      primary?.focus({ preventScroll: true })
    })
  }

  function onKeydown(e: KeyboardEvent): void {
    if (!active.value) return
    if (e.key === 'Escape') {
      e.preventDefault()
      e.stopPropagation()
      skip()
      return
    }
    if (e.key !== 'Tab') return
    const card = document.querySelector<HTMLElement>('.st-tour-card')
    if (!card) return
    const focusables = Array.from(
      card.querySelectorAll<HTMLElement>('button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'),
    ).filter((el) => isVisible(el))
    if (focusables.length === 0) {
      e.preventDefault()
      card.focus({ preventScroll: true })
      return
    }
    const first = focusables[0]
    const last = focusables[focusables.length - 1]
    const current = document.activeElement as HTMLElement | null
    if (e.shiftKey) {
      if (!card.contains(current) || current === first) {
        e.preventDefault()
        last.focus({ preventScroll: true })
      }
    } else if (!card.contains(current) || current === last) {
      e.preventDefault()
      first.focus({ preventScroll: true })
    }
  }

  function addGlobalListeners(): void {
    window.addEventListener('keydown', onKeydown, true)
    window.addEventListener('scroll', syncTargetRect, true)
    window.addEventListener('resize', syncTargetRect)
  }

  function removeGlobalListeners(): void {
    window.removeEventListener('keydown', onKeydown, true)
    window.removeEventListener('scroll', syncTargetRect, true)
    window.removeEventListener('resize', syncTargetRect)
  }

  function startCursorPosition(): { x: number; y: number } {
    return {
      x: Math.max(28, window.innerWidth - 110),
      y: Math.max(28, window.innerHeight - 96),
    }
  }

  async function moveCursorTo(x: number, y: number, token: number): Promise<void> {
    if (!isCurrent(token)) return
    if (!cursor.visible) {
      const start = startCursorPosition()
      cursor.x = start.x
      cursor.y = start.y
      cursor.visible = true
      await nextTick()
      await sleep(60)
    }
    if (prefersReducedMotion()) {
      cursor.x = x
      cursor.y = y
      await sleep(40)
      return
    }
    const startX = cursor.x
    const startY = cursor.y
    const dx = x - startX
    const dy = y - startY
    const dist = Math.hypot(dx, dy)
    if (dist < 2) return
    const duration = Math.min(820, Math.max(340, dist * 0.72))
    const curve = Math.min(150, Math.max(24, dist * 0.16))
    const nx = -dy / dist
    const ny = dx / dist
    const controlX = (startX + x) / 2 + nx * curve
    const controlY = (startY + y) / 2 + ny * curve
    const startedAt = performance.now()
    await new Promise<void>((resolve) => {
      const frame = (now: number) => {
        if (!isCurrent(token)) {
          resolve()
          return
        }
        const t = Math.min(1, (now - startedAt) / duration)
        const e = easeInOutCubic(t)
        const inv = 1 - e
        cursor.x = inv * inv * startX + 2 * inv * e * controlX + e * e * x
        cursor.y = inv * inv * startY + 2 * inv * e * controlY + e * e * y
        if (t < 1) requestAnimationFrame(frame)
        else resolve()
      }
      requestAnimationFrame(frame)
    })
  }

  function showRipple(x: number, y: number): void {
    ripple.value = { id: ++rippleSeq, x, y }
  }

  async function pressAt(x: number, y: number, token: number): Promise<void> {
    showRipple(x, y)
    cursor.pressing = true
    await sleep(90)
    cursor.pressing = false
    await sleep(110)
    if (!isCurrent(token)) return
  }

  function getSearchSample(): string {
    const name = document.querySelector<HTMLElement>('.keys__name')?.textContent?.trim() ?? ''
    const sample = name.replace(/[\s#-]+$/g, '').slice(-2)
    return sample.length > 0 ? sample : c('tour.searchFallback')
  }

  async function runAction(action: TourActionType, token: number): Promise<void> {
    await nextTick()
    if (!isCurrent(token)) return

    if (action === 'point-overview') {
      const el = queryVisible('[data-tour="dash-stats"]')
      if (!el) return
      const r = rectOf(el)
      await moveCursorTo(r.x + Math.min(r.width * 0.5, 420), r.y + Math.min(r.height * 0.55, 170), token)
      return
    }

    if (action === 'point-quick-keys') {
      const el = queryVisible('[data-tour="dash-quick-keys"]')
      if (!el) return
      const p = centerOf(el)
      await moveCursorTo(p.x, p.y, token)
      await sleep(120)
      return
    }

    if (action === 'navigate-keys') {
      const el = queryVisible('[data-tour="dash-quick-keys"]')
      if (!el) return
      const p = centerOf(el)
      await moveCursorTo(p.x, p.y, token)
      if (!isCurrent(token)) return
      await pressAt(p.x, p.y, token)
      if (!isCurrent(token)) return
      el.click()
      await sleep(140)
      return
    }

    if (action === 'copy-endpoint') {
      const el = queryVisible('[data-tour="keys-endpoint"] [data-testid="copy-api-endpoint"]')
      if (!el) return
      const p = centerOf(el)
      await moveCursorTo(p.x, p.y, token)
      if (!isCurrent(token)) return
      await pressAt(p.x, p.y, token)
      if (!isCurrent(token)) return
      // 演示分支只播放点击反馈，不真正写入剪贴板，避免没有用户手势时弹出复制失败提示。
      actionHint.value = { id: ++rippleSeq, x: p.x, y: p.y - 22, text: c('tour.copiedHint') }
      await sleep(720)
      return
    }

    if (action === 'type-search') {
      const input = queryVisible('[data-tour="keys-search"] input') as HTMLInputElement | null
      if (!input) return
      const r = input.getBoundingClientRect()
      const p = { x: r.left + Math.min(94, Math.max(30, r.width * 0.3)), y: r.top + r.height / 2 }
      await moveCursorTo(p.x, p.y, token)
      if (!isCurrent(token)) return
      await pressAt(p.x, p.y, token)
      if (!isCurrent(token)) return
      input.focus({ preventScroll: true })
      if (!typedInput) typedInput = { el: input, previous: input.value }
      setInputValue(input, '')
      await sleep(160)
      const sample = getSearchSample()
      for (const ch of sample) {
        if (!isCurrent(token)) return
        setInputValue(input, input.value + ch)
        await sleep(95)
      }
      await sleep(380)
      return
    }

    if (action === 'point-create') {
      const el = queryVisible('[data-tour="keys-create-btn"]')
      if (!el) return
      const p = centerOf(el)
      await moveCursorTo(p.x, p.y, token)
      await sleep(120)
    }
  }

  async function activateStep(targetIndex: number, opts: { runEnterAction?: boolean } = {}): Promise<void> {
    const token = ++actionToken
    busy.value = true
    ready.value = false
    targetRect.value = null
    targetEl.value = null
    actionHint.value = null
    index.value = targetIndex

    const step = steps.value[targetIndex]
    if (!step) {
      busy.value = false
      return
    }

    try {
      if (step.route && route.path !== step.route) {
        await router.replace(step.route)
        if (!isCurrent(token)) return
        await sleep(100)
      }

      if (step.target) {
        const el = await waitForElement(step.target, 8000)
        if (!isCurrent(token)) return
        if (!el) {
          if (targetIndex + 1 < steps.value.length) {
            busy.value = false
            await activateStep(targetIndex + 1, { runEnterAction: true })
            return
          }
          closeTour(true)
          return
        }
        await ensureInView(el)
        if (!isCurrent(token)) return
        const liveEl = queryVisible(step.target) ?? el
        targetEl.value = liveEl
        targetRect.value = rectOf(liveEl)
        ready.value = true
        focusCardPrimary()
        await nextTick()
        await sleep(240)
        if (opts.runEnterAction && step.action) {
          await runAction(step.action, token)
          if (isCurrent(token)) {
            focusCardPrimary()
            await nextTick()
            if (targetEl.value && targetEl.value.isConnected) targetRect.value = rectOf(targetEl.value)
          }
        }
      } else {
        ready.value = true
        focusCardPrimary()
        await sleep(120)
      }
    } finally {
      if (isCurrent(token)) busy.value = false
      else if (token === actionToken) busy.value = false
    }
  }

  function closeTour(completed: boolean, restoreFocus = true): void {
    if (!active.value) return
    active.value = false
    actionToken += 1
    busy.value = false
    ready.value = false
    targetRect.value = null
    targetEl.value = null
    cursor.visible = false
    cursor.pressing = false
    ripple.value = null
    actionHint.value = null
    removeGlobalListeners()
    restoreTypedInput()
    const fallback = completed && route.path === '/keys'
      ? queryVisible('[data-tour="keys-create-btn"]')
      : previousFocus && previousFocus.isConnected ? previousFocus : null
    previousFocus = null
    if (restoreFocus && fallback) {
      void nextTick().then(() => fallback.focus?.({ preventScroll: true }))
    }
  }

  async function start(): Promise<void> {
    if (active.value) return
    previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null
    active.value = true
    index.value = 0
    ready.value = false
    busy.value = false
    targetRect.value = null
    targetEl.value = null
    cursor.visible = false
    cursor.pressing = false
    ripple.value = null
    actionHint.value = null
    actionToken += 1
    addGlobalListeners()

    if (route.path !== '/dashboard') {
      await router.replace('/dashboard')
    }
    if (!active.value) return
    index.value = 0
    ready.value = true
    focusCardPrimary()
  }

  async function next(): Promise<void> {
    if (busy.value || !active.value) return
    const step = currentStep.value
    if (!step) return
    if (index.value >= steps.value.length - 1) {
      closeTour(true)
      return
    }
    if (step.nextAction) {
      const token = ++actionToken
      busy.value = true
      try {
        await runAction(step.nextAction, token)
        if (!isCurrent(token)) return
        if (step.nextAction === 'navigate-keys') {
          await waitForRoute('/keys', 7000)
          if (!isCurrent(token)) return
        }
      } finally {
        if (token === actionToken) busy.value = false
      }
      if (token !== actionToken || !active.value) return
      await activateStep(index.value + 1, { runEnterAction: true })
      return
    }
    await activateStep(index.value + 1, { runEnterAction: true })
  }

  async function prev(): Promise<void> {
    if (busy.value || !active.value || index.value === 0) return
    await activateStep(index.value - 1, { runEnterAction: false })
  }

  function skip(): void {
    closeTour(false)
  }

  function finish(): void {
    closeTour(true)
  }

  function stopSilently(): void {
    closeTour(false, false)
  }

  return {
    active,
    index,
    total,
    ready,
    busy,
    targetRect,
    cursor,
    ripple,
    actionHint,
    currentStep,
    start,
    next,
    prev,
    skip,
    finish,
    stopSilently,
  }
}
