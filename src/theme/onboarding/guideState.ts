import { ref } from 'vue'
import { STORAGE_KEYS } from '@/theme/utils/storageKeys'

export type TourStatus = 'started' | 'completed' | 'skipped'

/** 页面视图重挂载信号：沙箱进入/退出时递增，原地刷新数据而不整页刷新。 */
export const tourSandboxEpoch = ref(0)

/** 引导进度按浏览器维度记录：同一浏览器切换账号也不会重复询问或自动进入。 */
export function readTourStatus(): TourStatus | null {
  try {
    const value = localStorage.getItem(STORAGE_KEYS.tourStatus)
    if (value === 'started' || value === 'completed' || value === 'skipped') return value
    return null
  } catch {
    return null
  }
}

export function writeTourStatus(status: TourStatus): void {
  try {
    localStorage.setItem(STORAGE_KEYS.tourStatus, status)
  } catch {
    /* localStorage 不可用时忽略 */
  }
}

/** 引导沙箱是否开启：开启后页面使用假数据，退出时恢复真实数据。 */
export function isTourSandboxActive(): boolean {
  try {
    return sessionStorage.getItem(STORAGE_KEYS.tourSandbox) === '1'
  } catch {
    return false
  }
}

/** 进入引导沙箱：记录原始 auth_user 与页面偏好，不刷新页面。 */
export function enterTourSandbox(): void {
  try {
    if (sessionStorage.getItem(STORAGE_KEYS.tourSandbox) === '1') return
    const authRaw = localStorage.getItem('auth_user')
    sessionStorage.setItem(STORAGE_KEYS.tourOrigAuth, JSON.stringify({ present: authRaw !== null, value: authRaw ?? '' }))
    // 沙箱内固定用卡片视图，确保引导能高亮卡片上的「快捷导入」；退出时恢复用户偏好
    const keysView = localStorage.getItem(STORAGE_KEYS.keysView)
    sessionStorage.setItem(STORAGE_KEYS.tourOrigKeysView, JSON.stringify({ present: keysView !== null, value: keysView ?? '' }))
    localStorage.removeItem(STORAGE_KEYS.keysView)
    sessionStorage.setItem(STORAGE_KEYS.tourSandbox, '1')
  } catch {
    /* sessionStorage 不可用时忽略 */
  }
}

/** 退出引导沙箱并恢复进入前的 auth_user 缓存与页面偏好。 */
export function exitTourSandbox(): void {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEYS.tourOrigAuth)
    if (raw) {
      const parsed = JSON.parse(raw) as { present?: boolean; value?: string }
      if (parsed.present && typeof parsed.value === 'string') {
        localStorage.setItem('auth_user', parsed.value)
      } else if (parsed.present === false) {
        localStorage.removeItem('auth_user')
      }
    }
  } catch {
    /* ignore */
  }
  try {
    const rawView = sessionStorage.getItem(STORAGE_KEYS.tourOrigKeysView)
    if (rawView) {
      const parsedView = JSON.parse(rawView) as { present?: boolean; value?: string }
      if (parsedView.present && typeof parsedView.value === 'string') {
        localStorage.setItem(STORAGE_KEYS.keysView, parsedView.value)
      } else {
        localStorage.removeItem(STORAGE_KEYS.keysView)
      }
    }
  } catch {
    /* ignore */
  }
  try {
    sessionStorage.removeItem(STORAGE_KEYS.tourOrigAuth)
    sessionStorage.removeItem(STORAGE_KEYS.tourOrigKeysView)
    sessionStorage.removeItem(STORAGE_KEYS.tourSandbox)
  } catch {
    /* ignore */
  }
}
