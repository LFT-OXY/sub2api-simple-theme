/**
 * 等待首屏第一帧绘制完成（再加一小段余量）后再执行。
 *
 * 用于把非首屏必需的动态 import / 请求推迟到 FCP 之后：否则它们会作为二级
 * 脚本进入 FCP 水线，反而拉高首屏模拟耗时。
 */
let ready = false
let waiters: Array<() => void> = []

export function afterFirstPaint(delay = 250): Promise<void> {
  if (ready || typeof window === 'undefined') return Promise.resolve()
  return new Promise((resolve) => {
    waiters.push(resolve)
    if (waiters.length > 1) return
    window.requestAnimationFrame(() => {
      window.setTimeout(() => {
        ready = true
        const pending = waiters
        waiters = []
        for (const fn of pending) fn()
      }, delay)
    })
  })
}
