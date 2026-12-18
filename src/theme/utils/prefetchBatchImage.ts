import { prefetchedOr } from '@/utils/apiPrefetch'

type KeysApi = typeof import('@/api/keys')['keysAPI']
type KeysResponse = Awaited<ReturnType<KeysApi['list']>>

const PREFETCH_PATH = '/keys?page=1&page_size=100&status=active&sort_by=created_at&sort_order=desc'

let keysApiPromise: Promise<KeysApi> | null = null
function loadKeysAPI(): Promise<KeysApi> {
  if (!keysApiPromise) keysApiPromise = import('@/api/keys').then((mod) => mod.keysAPI)
  return keysApiPromise
}

function loadFromApi(): Promise<KeysResponse> {
  return loadKeysAPI().then((keysAPI) =>
    keysAPI.list(1, 100, { status: 'active', sort_by: 'created_at', sort_order: 'desc' }),
  )
}

const load = (): Promise<KeysResponse> =>
  prefetchedOr<KeysResponse>(PREFETCH_PATH, loadFromApi) ?? loadFromApi()

let initial: Promise<KeysResponse> | null = load()
if (initial) void initial.catch(() => {})

export function takeInitialBatchKeys(): Promise<KeysResponse> {
  const request = initial ?? load()
  initial = null
  return request
}
