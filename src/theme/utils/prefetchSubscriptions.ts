import type { UserSubscription } from '@/types'
import { prefetchedOr } from '@/utils/apiPrefetch'

function loadFromApi(): Promise<UserSubscription[]> {
  return import('@/api/subscriptions').then((mod) => mod.default.getMySubscriptions())
}

const load = () => prefetchedOr<UserSubscription[]>('/subscriptions', loadFromApi) ?? loadFromApi()

let initial: Promise<UserSubscription[]> | null = load()
if (initial) void initial.catch(() => {})

export function takeInitialSubscriptions(): Promise<UserSubscription[]> {
  const request = initial ?? load()
  initial = null
  return request
}
