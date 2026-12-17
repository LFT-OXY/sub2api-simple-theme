import { reactive } from 'vue'

/** 引导入口倒计时时长（毫秒）。 */
export const TOUR_ENTRY_DURATION_MS = 15_000

/** 用户端引导入口共享状态：常用入口卡片（PC）与首屏引导卡（移动端）共用。 */
export const tourEntryState = reactive({
  visible: false,
  progress: 100,
  secondsLeft: Math.ceil(TOUR_ENTRY_DURATION_MS / 1000),
})

let acceptHandler: (() => void) | null = null
let declineHandler: (() => void) | null = null

export function registerTourEntryHandlers(handlers: {
  accept: () => void
  decline: () => void
}): () => void {
  acceptHandler = handlers.accept
  declineHandler = handlers.decline
  return () => {
    if (acceptHandler === handlers.accept) acceptHandler = null
    if (declineHandler === handlers.decline) declineHandler = null
  }
}

export function acceptTourEntry(): void {
  acceptHandler?.()
}

export function declineTourEntry(): void {
  declineHandler?.()
}
