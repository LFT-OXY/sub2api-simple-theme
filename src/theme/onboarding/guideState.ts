export type TourStatus = 'started' | 'completed' | 'skipped'

const PREFIX = 'st-console-tour-demo-v1'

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
