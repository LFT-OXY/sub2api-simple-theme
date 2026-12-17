import type { UserMonitorListResponse } from '@/api/channelMonitor'
import { prefetchedOr } from '@/utils/apiPrefetch'

function loadFromApi(): Promise<UserMonitorListResponse> {
  return import('@/api/channelMonitor').then((mod) => mod.list())
}

const load = () => prefetchedOr<UserMonitorListResponse>('/channel-monitors', loadFromApi) ?? loadFromApi()

let initial: Promise<UserMonitorListResponse> | null = load()
if (initial) void initial.catch(() => {})

export function takeInitialChannelMonitors(): Promise<UserMonitorListResponse> {
  const request = initial ?? load()
  initial = null
  return request
}
