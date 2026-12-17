import { list, type UserMonitorListResponse } from '@/api/channelMonitor'
import { prefetchedOr } from './apiPrefetch'

const load = () => prefetchedOr<UserMonitorListResponse>('/channel-monitors', () => list()) ?? list()

let initial: Promise<UserMonitorListResponse> | null = load()
if (initial) void initial.catch(() => {})

export function takeInitialChannelMonitors(): Promise<UserMonitorListResponse> {
  const request = initial ?? load()
  initial = null
  return request
}
