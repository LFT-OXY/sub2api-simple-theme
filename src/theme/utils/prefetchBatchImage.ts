import { keysAPI } from '@/api'

type KeysResponse = Awaited<ReturnType<typeof keysAPI.list>>

let initial: Promise<KeysResponse> | null = keysAPI.list(1, 100, { status: 'active', sort_by: 'created_at', sort_order: 'desc' })
if (initial) void initial.catch(() => {})

export function takeInitialBatchKeys(): Promise<KeysResponse> {
  const request = initial ?? keysAPI.list(1, 100, { status: 'active', sort_by: 'created_at', sort_order: 'desc' })
  initial = null
  return request
}
