import { computed, nextTick, reactive, ref, shallowRef } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useConsoleTourCopy } from '@/composables/copy/consoleTour'
import { syncTourSandboxState } from '@/composables/tourSandboxBridge'
import { createQuickTourSteps } from './guides'
import { tourSandboxEpoch } from './guideState'
import type {
  CursorState,
  RippleState,
  TourActionType,
  TourRect,
  TourStep,
} from './types'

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

/**
 * 窄屏 / 触摸设备聚焦文本输入框会立刻弹出系统输入法。
 * 引导里的自动填写是直接写值并派发 input 事件，不依赖焦点，移动端不抢焦点即可完成演示。
 */
function isTouchLikeViewport(): boolean {
  if (typeof window === 'undefined') return true
  if (window.innerWidth < 640) return true
  return typeof window.matchMedia === 'function' && window.matchMedia('(any-pointer: coarse)').matches
}

function nextFrame(): Promise<void> {
  return new Promise((resolve) => requestAnimationFrame(() => resolve()))
}

function elementAnimations(el: Element): Animation[] {
  try {
    return el.getAnimations().filter((animation) => animation.playState === 'running')
  } catch {
    return []
  }
}

function runningAnimationsIn(selector: string): Animation[] {
  const running: Animation[] = []
  for (const el of Array.from(document.querySelectorAll<HTMLElement>(selector))) {
    running.push(...elementAnimations(el))
  }
  return running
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

function selectorForStep(step: TourStep): string | undefined {
  return window.innerWidth < 640 && step.targetMobile ? step.targetMobile : step.target
}

/** 这些步骤的时间线里已经创建了演示密钥；回退到更早步骤时要撤销创建 */
const CREATED_KEY_STEP_IDS = new Set(['key-secret', 'keys-quick-import', 'quick-import'])

export interface UseConsoleTourOptions {
  onClose?: (result: { completed: boolean }) => void
}

export function useConsoleTour(options: UseConsoleTourOptions = {}) {
  const route = useRoute()
  const router = useRouter()
  const { c } = useConsoleTourCopy()
  const steps = computed<TourStep[]>(() => createQuickTourSteps(c))

  const active = ref(false)
  const index = ref(0)
  const ready = ref(false)
  const busy = ref(false)
  const targetRect = ref<TourRect | null>(null)
  const targetKind = ref<'page' | 'modal' | null>(null)
  const targetEl = shallowRef<HTMLElement | null>(null)
  const cursor = reactive<CursorState>({ visible: false, x: 0, y: 0, pressing: false })
  const ripple = ref<RippleState | null>(null)

  let actionToken = 0
  let rippleSeq = 0
  let previousFocus: HTMLElement | null = null
  type TourPhase = 'idle' | 'activating' | 'acting' | 'nextAction'
  let phase: TourPhase = 'idle'
  let activationStartedAt = 0
  // 当前激活/已提交到的步骤下标：卡片内容延迟提交，但上一步/下一步始终按它判断目标
  let requestedIndex = 0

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
      await sleep(20)
    }
    return null
  }

  function waitForRoute(path: string, timeout = 8000): Promise<boolean> {
    if (route.path === path) return Promise.resolve(true)
    return new Promise<boolean>((resolve) => {
      let stop: (() => void) | null = null
      const timer = setTimeout(() => {
        stop?.()
        resolve(false)
      }, timeout)
      stop = router.afterEach((to) => {
        if (to.path !== path) return
        clearTimeout(timer)
        stop?.()
        resolve(true)
      })
    })
  }

  /**
   * 等到条件连续安静一小段时间：用于把页面/菜单/抽屉/弹窗的过渡动画完整看完再切步。
   * 过渡可能比检测晚一两帧才启动，所以 quietMs 留出余量，不能偶发误判为已结束。
   */
  async function waitUntilQuiet(
    isBusy: () => boolean,
    token: number,
    options: { timeout?: number; quietMs?: number; pollMs?: number } = {},
  ): Promise<void> {
    const timeout = options.timeout ?? 1400
    const quietMs = options.quietMs ?? 48
    const pollMs = options.pollMs ?? 24
    const startedAt = Date.now()
    let quietSince = 0
    await nextFrame()
    while (Date.now() - startedAt < timeout) {
      if (!isCurrent(token)) return
      const now = Date.now()
      if (isBusy()) {
        quietSince = 0
      } else {
        if (!quietSince) quietSince = now
        if (now - quietSince >= quietMs) return
      }
      await sleep(pollMs)
    }
  }

  /** 等目标自身的开场过渡结束（例如弹窗淡入缩放），再对齐高亮与自动演示 */
  async function waitForTargetAnimations(el: Element, token: number, timeout = 600): Promise<void> {
    await waitUntilQuiet(() => elementAnimations(el).length > 0, token, { timeout, quietMs: 48, pollMs: 24 })
  }

  /**
   * 从功能菜单点进 API 密钥后，等侧栏/抽屉高亮滑块滑到目标项、
   * 移动端抽屉按自己的节奏收起并退场完毕，再切到下一步。
   */
  async function waitForNavTransition(token: number): Promise<void> {
    await nextTick()
    await waitUntilQuiet(() => {
      if (queryVisible('[data-tour="drawer-nav"]')) return true
      return runningAnimationsIn('.cc__rail-slider, .cc__drawer-slider').length > 0
    }, token, { timeout: 1600, quietMs: 64, pollMs: 24 })
  }

  async function ensureInView(el: HTMLElement): Promise<void> {
    // 弹窗本身固定居中，内部滚动由弹窗负责；这里滚动页面只会延迟切步并让遮罩停在旧位置
    if (el.closest('.modal-content')) return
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
    await sleep(45)
    cursor.pressing = false
    await sleep(35)
    if (!isCurrent(token)) return
  }

  function isQuickImportOpen(): boolean {
    return !!queryVisible('[data-tour="quick-import-options"]')
  }

  function isModalOpen(): boolean {
    return !!queryVisible('.modal-content')
  }

  async function closeOpenModal(timeout = 1200): Promise<void> {
    const closer = queryVisible('.modal-content .modal-close')
    if (closer) closer.click()
    const startedAt = Date.now()
    while (Date.now() - startedAt < timeout) {
      if (!queryVisible('.modal-content')) return
      await sleep(60)
    }
  }

  async function openCreateModal(): Promise<void> {
    const btn = queryVisible('[data-tour="keys-create-btn"]')
    if (!btn) return
    btn.click()
    await nextTick()
    await sleep(40)
  }

  async function openQuickImportModal(): Promise<void> {
    const btn = queryVisible('[data-tour="keys-list"] .keys__quick-import')
    if (!btn) return
    btn.click()
    await nextTick()
    await sleep(40)
  }

  function setInputValue(input: HTMLInputElement, value: string): void {
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set
    if (setter) setter.call(input, value)
    else input.value = value
    input.dispatchEvent(new Event('input', { bubbles: true }))
  }

  async function fillKeyName(token: number, animate = true): Promise<void> {
    const input = queryVisible('[data-tour="key-form-name"]') as HTMLInputElement | null
    if (!input) return
    const r = input.getBoundingClientRect()
    const p = { x: r.left + Math.min(r.width * 0.55, 220), y: r.top + r.height / 2 }
    if (animate) {
      await moveCursorTo(p.x, p.y, token)
      if (!isCurrent(token)) return
      await pressAt(p.x, p.y, token)
      if (!isCurrent(token)) return
    }
    // 移动端/触摸屏不聚焦输入框，避免自动演示填写时弹出软键盘；桌面保留光标与聚焦提示
    if (!isTouchLikeViewport()) input.focus({ preventScroll: true })
    const value = c('tour.exampleKeyName')
    setInputValue(input, '')
    await sleep(animate ? 120 : 40)
    for (const ch of value) {
      if (!isCurrent(token)) return
      setInputValue(input, input.value + ch)
      await sleep(animate ? 55 : 15)
    }
    await sleep(animate ? 150 : 60)
  }

  async function selectKeyGroup(token: number, animate = true): Promise<void> {
    let trigger = queryVisible('#key-form-group') ?? queryVisible('[data-tour="key-form-group"] button')
    if (!trigger) trigger = await waitForElement('#key-form-group', 1500)
    if (!trigger) return
    let option = queryVisible('[role="option"]')
    if (!option) {
      if (animate) {
        const p = centerOf(trigger)
        await moveCursorTo(p.x, p.y, token)
        if (!isCurrent(token)) return
        await pressAt(p.x, p.y, token)
        if (!isCurrent(token)) return
      }
      trigger.click()
      option = await waitForElement('[role="option"]', 3000)
      if (!option) {
        trigger.click()
        return
      }
    }
    if (!isCurrent(token)) return
    if (animate) {
      // 等分组下拉展开动画播完再移动光标；选完后也等收合过渡结束
      await waitUntilQuiet(
        () => runningAnimationsIn('.select-dropdown-portal').length > 0,
        token,
        { timeout: 400, quietMs: 48, pollMs: 24 },
      )
      if (!isCurrent(token)) return
      const op = centerOf(option)
      await moveCursorTo(op.x, op.y, token)
      if (!isCurrent(token)) return
      await pressAt(op.x, op.y, token)
      if (!isCurrent(token)) return
      option.click()
      await waitUntilQuiet(
        () => !!queryVisible('[role="option"]') || runningAnimationsIn('.select-dropdown-portal').length > 0,
        token,
        { timeout: 400, quietMs: 32, pollMs: 24 },
      )
    } else {
      await sleep(40)
      option.click()
      await sleep(80)
    }
  }

  async function ensureStepContext(step: TourStep, token: number): Promise<{ reopenedCreateModal: boolean }> {
    const needsImportDialog = step.id === 'quick-import'
    const needsCreateForm = step.id === 'keys-fill' || step.id === 'keys-submit'
    let reopenedCreateModal = false
    if (step.id === 'sidebar-menu') {
      // 移动端/平板侧栏收在顶栏抽屉里：先打开抽屉，等抽屉展开动画播完再定位高亮
      if (!queryVisible('[data-tour="rail-nav"]') && !queryVisible('[data-tour="drawer-nav"]')) {
        const burger = queryVisible('.cc__burger')
        if (burger) {
          burger.click()
          const drawerNav = await waitForElement('[data-tour="drawer-nav"]', 1500)
          const drawerEl = drawerNav?.closest<HTMLElement>('.cc__drawer')
          if (drawerEl) {
            await waitForTargetAnimations(drawerEl, token, 500)
          } else {
            await sleep(180)
          }
        }
      }
    }
    if (step.id === 'keys-endpoint') {
      // 移动端从抽屉点进密钥页后，等抽屉退场再把高亮定位到 API 端点
      const startedAt = Date.now()
      while (Date.now() - startedAt < 700 && queryVisible('[data-tour="drawer-nav"]')) {
        await sleep(40)
      }
    }
    if (needsImportDialog) {
      if (isModalOpen() && !isQuickImportOpen()) await closeOpenModal()
      if (!isQuickImportOpen()) await openQuickImportModal()
    } else if (needsCreateForm) {
      if (isQuickImportOpen()) await closeOpenModal()
      if (!isModalOpen()) {
        reopenedCreateModal = true
        await openCreateModal()
      }
    } else if (isModalOpen()) {
      await closeOpenModal()
    }
    if (!isCurrent(token)) return { reopenedCreateModal }
    return { reopenedCreateModal }
  }

  async function runAction(action: TourActionType, token: number): Promise<void> {
    await nextTick()
    if (!isCurrent(token)) return

    if (action === 'navigate-keys') {
      const el = queryVisible('[data-tour="rail-keys"], [data-tour="drawer-keys"]')
        ?? queryVisible('[data-tour="dash-quick-keys"]')
      if (!el) return
      const p = centerOf(el)
      await moveCursorTo(p.x, p.y, token)
      if (!isCurrent(token)) return
      await pressAt(p.x, p.y, token)
      if (!isCurrent(token)) return
      el.click()
      await nextTick()
      return
    }

    if (action === 'open-create-modal') {
      const el = queryVisible('[data-tour="keys-create-btn"]')
      if (!el) return
      const p = centerOf(el)
      await moveCursorTo(p.x, p.y, token)
      if (!isCurrent(token)) return
      await pressAt(p.x, p.y, token)
      if (!isCurrent(token)) return
      el.click()
      await nextTick()
      await sleep(30)
      return
    }

    if (action === 'fill-key-form') {
      await fillKeyName(token, true)
      if (!isCurrent(token)) return
      await selectKeyGroup(token)
      return
    }

    if (action === 'submit-create-key') {
      const expected = c('tour.exampleKeyName')
      const nameInput = queryVisible('[data-tour="key-form-name"]') as HTMLInputElement | null
      if (nameInput && nameInput.value.trim() !== expected) {
        await fillKeyName(token, false)
        if (!isCurrent(token)) return
      }
      const groupTrigger = queryVisible('#key-form-group')
      const needsGroup = !groupTrigger || !!groupTrigger.querySelector('.keys-hint')
      if (needsGroup) {
        await selectKeyGroup(token, false)
        if (!isCurrent(token)) return
      }
      const el = queryVisible('[data-tour="key-form-submit"]')
      if (!el) return
      const p = centerOf(el)
      await moveCursorTo(p.x, p.y, token)
      if (!isCurrent(token)) return
      await pressAt(p.x, p.y, token)
      if (!isCurrent(token)) return
      el.click()
      const deadline = Date.now() + 8000
      while (Date.now() < deadline) {
        if (!isCurrent(token)) return
        if (!isModalOpen()) {
          const firstName = document.querySelector<HTMLElement>('.keys__name')?.textContent?.trim()
          if (firstName === expected) break
        }
        await sleep(16)
      }
      return
    }

    if (action === 'open-quick-import') {
      const el = queryVisible('[data-tour="keys-list"] .keys__quick-import')
      if (!el) return
      const p = centerOf(el)
      await moveCursorTo(p.x, p.y, token)
      if (!isCurrent(token)) return
      await pressAt(p.x, p.y, token)
      if (!isCurrent(token)) return
      el.click()
      await nextTick()
      await sleep(30)
    }
  }

  async function activateStep(targetIndex: number): Promise<void> {
    const token = ++actionToken
    requestedIndex = targetIndex
    busy.value = true
    phase = 'activating'
    activationStartedAt = Date.now()
    // 卡片与高亮保持上一帧的内容与位置，等新目标及其沿途过渡就绪后再一起切换

    const step = steps.value[targetIndex]
    if (!step) {
      phase = 'idle'
      busy.value = false
      requestedIndex = index.value
      return
    }

    try {
      const willChangeRoute = !!step.route && route.path !== step.route
      // 状态机：按目标步骤同步沙箱数据；回退到创建之前时撤销演示创建的密钥
      const wasCreated = CREATED_KEY_STEP_IDS.has(steps.value[index.value]?.id ?? '')
      const isCreated = CREATED_KEY_STEP_IDS.has(step.id)
      syncTourSandboxState(isCreated)
      if (wasCreated && !isCreated && !willChangeRoute) {
        // 已展示的密钥列表还留在页面里：重挂当前页让它回到空态，后续再按步骤打开弹窗
        tourSandboxEpoch.value += 1
        await nextTick()
        if (!isCurrent(token)) return
      }

      if (step.route && route.path !== step.route) {
        await router.replace(step.route)
        if (!isCurrent(token)) return
        await nextTick()
        await sleep(80)
      }

      const context = await ensureStepContext(step, token)
      if (!isCurrent(token)) return

      const selector = selectorForStep(step)
      if (step.target && selector) {
        const el = await waitForElement(selector, 8000)
        if (!isCurrent(token)) return
        if (!el) {
          if (targetIndex + 1 < steps.value.length) {
            busy.value = false
            await activateStep(targetIndex + 1)
            return
          }
          closeTour(true)
          return
        }
        await ensureInView(el)
        if (!isCurrent(token)) return
        const liveEl = queryVisible(selector) ?? el
        const kind = liveEl.closest('.modal-content') ? 'modal' : 'page'
        // 同一拍切换卡片内容与聚光位置，避免卡片先跳、高亮后追
        index.value = targetIndex
        targetEl.value = liveEl
        targetKind.value = kind
        targetRect.value = rectOf(liveEl)
        ready.value = true
        focusCardPrimary()
        await nextTick()
        // 等目标自身（如弹窗淡入展开）的过渡完整播完，再对齐高亮与开始自动演示
        await waitForTargetAnimations(liveEl, token)
        if (!isCurrent(token)) return
        if (targetEl.value && targetEl.value.isConnected) targetRect.value = rectOf(targetEl.value)
        if (context.reopenedCreateModal && step.id === 'keys-submit') {
          // 回退到「完成创建」步：弹窗重新打开后恢复当时的填写状态（名称 + 分组）
          const nameInput = queryVisible('[data-tour="key-form-name"]') as HTMLInputElement | null
          if (nameInput) setInputValue(nameInput, c('tour.exampleKeyName'))
          await selectKeyGroup(token, false)
          if (!isCurrent(token)) return
        }
        if (!step.action) {
          const cursorSelector = step.cursorTarget ?? (kind !== 'modal' ? selector : undefined)
          const cursorEl = cursorSelector
            ? (queryVisible(cursorSelector) ?? (cursorSelector === selector ? liveEl : null))
            : null
          if (cursorEl) {
            const p = centerOf(cursorEl)
            await moveCursorTo(p.x, p.y, token)
            if (isCurrent(token)) await sleep(80)
          }
        }
        if (isCurrent(token) && step.action) {
          phase = 'acting'
          await runAction(step.action, token)
          if (token === actionToken) phase = 'activating'
          if (isCurrent(token)) {
            focusCardPrimary()
            await nextTick()
            if (targetEl.value && targetEl.value.isConnected) targetRect.value = rectOf(targetEl.value)
          }
        }
      } else {
        index.value = targetIndex
        cursor.visible = false
        cursor.pressing = false
        ripple.value = null
        targetEl.value = null
        targetKind.value = null
        targetRect.value = null
        ready.value = true
        focusCardPrimary()
        await sleep(120)
      }
    } finally {
      if (token === actionToken) {
        phase = 'idle'
        busy.value = false
      }
    }
  }

  function closeTour(completed: boolean, restoreFocus = true, notify = true): void {
    if (!active.value) return
    active.value = false
    document.body.classList.remove('st-tour-active')
    // 移动端在功能菜单步骤直接跳过/关闭时，收起为引导展开的抽屉，避免把抽屉留给真实页面
    if (queryVisible('[data-tour="drawer-nav"]')) {
      const burger = queryVisible('.cc__burger')
      if (burger) burger.click()
    }
    actionToken += 1
    phase = 'idle'
    activationStartedAt = 0
    requestedIndex = 0
    busy.value = false
    ready.value = false
    targetRect.value = null
    targetKind.value = null
    targetEl.value = null
    cursor.visible = false
    cursor.pressing = false
    ripple.value = null
    removeGlobalListeners()
    const modalOpen = isModalOpen()
    const fallback = modalOpen ? null : previousFocus && previousFocus.isConnected ? previousFocus : null
    previousFocus = null
    if (restoreFocus && fallback) {
      void nextTick().then(() => fallback.focus?.({ preventScroll: true }))
    }
    if (notify) options.onClose?.({ completed })
  }

  async function start(): Promise<void> {
    if (active.value) return
    previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null
    active.value = true
    document.body.classList.add('st-tour-active')
    index.value = 0
    requestedIndex = 0
    ready.value = false
    busy.value = false
    targetRect.value = null
    targetKind.value = null
    targetEl.value = null
    cursor.visible = false
    cursor.pressing = false
    ripple.value = null
    phase = 'idle'
    activationStartedAt = 0
    actionToken += 1
    addGlobalListeners()
    await activateStep(0)
  }

  async function proceedNext(step: TourStep, fromIndex: number): Promise<void> {
    if (step.nextAction) {
      const token = ++actionToken
      busy.value = true
      phase = 'nextAction'
      activationStartedAt = Date.now()
      try {
        await runAction(step.nextAction, token)
        if (!isCurrent(token)) return
        if (step.nextAction === 'navigate-keys') {
          await waitForRoute('/keys', 7000)
          if (!isCurrent(token)) return
          // 让侧栏/抽屉高亮滑块滑到 API 密钥，移动端等抽屉收起退场完毕，再进入下一步
          await waitForNavTransition(token)
          if (!isCurrent(token)) return
        }
      } finally {
        if (token === actionToken) {
          phase = 'idle'
          busy.value = false
        }
      }
      if (token !== actionToken || !active.value) return
      await activateStep(fromIndex + 1)
      return
    }
    await activateStep(fromIndex + 1)
  }

  async function next(): Promise<void> {
    if (!active.value) return
    const at = requestedIndex
    const step = steps.value[at]
    if (!step) return
    if (at >= steps.value.length - 1) {
      if (!busy.value) closeTour(true)
      return
    }
    if (busy.value) {
      // 自动演示（打字 / 选分组）期间允许直接打断进入下一步；
      // 切步动画刚开始的 180ms 防抖，避免双击直接跨两步。
      if (phase === 'acting') {
        await proceedNext(step, at)
        return
      }
      if (phase === 'activating' && Date.now() - activationStartedAt >= 180) {
        await proceedNext(step, at)
      }
      return
    }
    await proceedNext(step, at)
  }

  async function prev(): Promise<void> {
    if (!active.value || requestedIndex === 0) return
    if (busy.value) {
      if (phase === 'acting' || (phase === 'activating' && Date.now() - activationStartedAt >= 180)) {
        await activateStep(requestedIndex - 1)
      }
      return
    }
    await activateStep(requestedIndex - 1)
  }

  function skip(): void {
    closeTour(false)
  }

  function finish(): void {
    closeTour(true)
  }

  function stopSilently(): void {
    closeTour(false, false, false)
  }

  return {
    active,
    index,
    total,
    ready,
    busy,
    targetRect,
    targetKind,
    cursor,
    ripple,
    currentStep,
    start,
    next,
    prev,
    skip,
    finish,
    stopSilently,
  }
}
