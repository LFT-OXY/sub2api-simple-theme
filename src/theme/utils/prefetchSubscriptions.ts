import subscriptionsAPI from '@/api/subscriptions'
import type { UserSubscription } from '@/types'
import { prefetchedOr } from './apiPrefetch'

const load = () => prefetchedOr<UserSubscription[]>('/subscriptions', () => subscriptionsAPI.getMySubscriptions()) ?? subscriptionsAPI.getMySubscriptions()

let initial: Promise<UserSubscription[]> | null = load()
if (initial) void initial.catch(() => {})

export function takeInitialSubscriptions(): Promise<UserSubscription[]> {
  const request = initial ?? load()
  initial = null
  return request
}
