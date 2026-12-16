export type TourStatus = 'started' | 'completed' | 'skipped'

const PREFIX = 'st-console-tour-demo-v1'
const SANDBOX_KEY = 'st-console-tour-sandbox-v1'
const PENDING_KEY = 'st-console-tour-pending-v1'
const ORIG_USER_KEY = 'st-console-tour-orig-user-v1'
const ORIG_AUTH_KEY = 'st-console-tour-orig-auth-v1'
const ORIG_KEYS_VIEW_KEY = '{{SECRET_7g7d3ibc}}'
const KEYS_VIEW_KEY = 'st-keys-view'

export function tourStatusKey(userId: number | string): string {
  return PREFIX + ':' + String(userId)
}

export function readTourStatus(userId: number | string): TourStatus | null {
  try {
    const value = localStorage.getItem(tourStatusKey(userId))
    if (value === 'started' || value === 'completed' || value === 'skipped') return value
    return null
  } catch {
    return null
  }
}

export function writeTourStatus(userId: number | string, status: TourStatus): void {
  try {
    localStorage.setItem(tourStatusKey(userId), status)
  } catch {
    /* localStorage 不可用时忽略 */
  }
}

/** 引导沙箱是否开启：开启后页面使用假数据，退出时恢复真实数据。 */
export function isTourSandboxActive(): boolean {
  try {
    return sessionStorage.getItem(SANDBOX_KEY) === '1'
  } catch {
    return false
  }
}

/** 进入引导沙箱：记录原用户信息并安排刷新后自动开始引导。 */
export function enterTourSandbox(userId: number | string): void {
  try {
    if (sessionStorage.getItem(SANDBOX_KEY) === '1') return
    const authRaw = localStorage.getItem('auth_user')
    sessionStorage.setItem(ORIG_AUTH_KEY, JSON.stringify({ present: authRaw !== null, value: authRaw ?? '' }))
    sessionStorage.setItem(ORIG_USER_KEY, String(userId))
    // 沙箱内固定用卡片视图，确保引导能高亮卡片上的「快捷导入」；退出时恢复用户偏好
    const keysView = localStorage.getItem(KEYS_VIEW_KEY)
    sessionStorage.setItem(ORIG_KEYS_VIEW_KEY, JSON.stringify({ present: keysView !== null, value: keysView ?? '' }))
    localStorage.removeItem(KEYS_VIEW_KEY)
    sessionStorage.setItem(SANDBOX_KEY, '1')
    sessionStorage.setItem(PENDING_KEY, '1')
  } catch {
    /* sessionStorage 不可用时忽略 */
  }
}

export function hasPendingTourStart(): boolean {
  try {
    return sessionStorage.getItem(PENDING_KEY) === '1'
  } catch {
    return false
  }
}

export function consumePendingTourStart(): boolean {
  try {
    if (sessionStorage.getItem(PENDING_KEY) !== '1') return false
    sessionStorage.removeItem(PENDING_KEY)
    return true
  } catch {
    return false
  }
}

/** 沙箱期间记录的真实用户 id（沙箱里的假用户 id 不参与引导进度存储）。 */
export function tourOwnerUserId(): number | null {
  try {
    const raw = sessionStorage.getItem(ORIG_USER_KEY)
    if (!raw) return null
    const id = Number(raw)
    return Number.isFinite(id) ? id : null
  } catch {
    return null
  }
}

/** 退出引导沙箱并恢复进入前的 auth_user 缓存。 */
export function exitTourSandbox(): void {
  try {
    const raw = sessionStorage.getItem(ORIG_AUTH_KEY)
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
    const rawView = sessionStorage.getItem(ORIG_KEYS_VIEW_KEY)
    if (rawView) {
      const parsedView = JSON.parse(rawView) as { present?: boolean; value?: string }
      if (parsedView.present && typeof parsedView.value === 'string') {
        localStorage.setItem(KEYS_VIEW_KEY, parsedView.value)
      } else {
        localStorage.removeItem(KEYS_VIEW_KEY)
      }
    }
  } catch {
    /* ignore */
  }
  try {
    sessionStorage.removeItem(ORIG_AUTH_KEY)
    sessionStorage.removeItem(ORIG_USER_KEY)
    sessionStorage.removeItem(ORIG_KEYS_VIEW_KEY)
    sessionStorage.removeItem(SANDBOX_KEY)
    sessionStorage.removeItem(PENDING_KEY)
  } catch {
    /* ignore */
  }
}
