export type GuideStatus = 'started' | 'completed' | 'skipped'

const PREFIX = 'st-console-tour-demo-v1'

export function guideStatusKey(userId: number | string, guideId: string): string {
  return PREFIX + ':' + String(userId) + ':' + guideId
}

export function readGuideStatus(userId: number | string, guideId: string): GuideStatus | null {
  try {
    const value = localStorage.getItem(guideStatusKey(userId, guideId))
    if (value === 'started' || value === 'completed' || value === 'skipped') return value
    return null
  } catch {
    return null
  }
}

export function writeGuideStatus(userId: number | string, guideId: string, status: GuideStatus): void {
  try {
    localStorage.setItem(guideStatusKey(userId, guideId), status)
  } catch {
    /* localStorage 不可用时忽略 */
  }
}
