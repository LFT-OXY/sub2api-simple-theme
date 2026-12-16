/**
 * src/upstream-ext/demo/tourSandbox.ts —— 新手引导的数据沙箱
 * ==========================================================
 * 引导运行在真实页面上，但进入引导时会临时切换为一个独立的假数据适配器：
 *   - 只接管用户数据相关接口（/auth/me、/keys、/groups/available、/usage/** 等）；
 *   - 其他接口（公开配置等）继续走原有适配器（真实后端或演示站 adapter）；
 *   - /v1/models 返回假模型列表，快捷导入弹窗不会用到真实密钥；
 *   - 退出引导后由宿主清理 sessionStorage 并刷新，恢复真实数据。
 */
import { apiClient } from '@/api/client'
import type { ApiKey, Group } from '@/types'
import { createDemoAdapter, resolveDemoPath, type DemoRequest } from './adapter'
import { handleDemoRequest } from './handlers'
import { DEMO_GROUPS, makeKeys, makeUser } from './data'

const TOUR_MODELS = ['gpt-4o', 'gpt-4.1', 'claude-sonnet-4-5', 'gemini-2.5-pro', 'o3-mini']

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T
}

function num(value: unknown, fallback = 0): number {
  const n = Number(value)
  return Number.isFinite(n) ? n : fallback
}

function str(value: unknown, fallback = ''): string {
  return typeof value === 'string' ? value : fallback
}

function paginate<T>(items: T[], page: number, pageSize: number) {
  const total = items.length
  const pages = pageSize > 0 ? Math.max(1, Math.ceil(total / pageSize)) : 1
  const start = (page - 1) * pageSize
  return {
    items: items.slice(start, start + pageSize),
    total,
    page,
    page_size: pageSize,
    pages,
  }
}

// 假用户：与真实账号区分（固定余额与演示身份）
const tourUser = {
  ...makeUser(),
  balance: 1280,
  username: 'demo',
  email: 'demo@local.com',
}

// 假分组：在演示分组基础上改名，避免与真实后台分组混淆
const SOURCE_GROUPS = DEMO_GROUPS.slice(0, 3)
const tourGroups: Group[] = SOURCE_GROUPS.map((group, index) => ({
  ...clone(group),
  name: '演示分组 ' + String.fromCharCode(65 + index),
  description: '新手引导示例分组',
}))
function groupOf(id: number): Group | undefined {
  return tourGroups.find((group) => group.id === id)
}

const baseKeys = makeKeys()
const tourKeys: ApiKey[] = [
  {
    ...clone(baseKeys[0]),
    id: 101,
    name: '示例生产密钥',
    key: 'sk-demo-0001',
    group_id: 2,
    group: groupOf(2),
    status: 'active',
    quota: 0,
    quota_used: 36.2,
    last_used_ip: '203.0.113.10',
  },
  {
    ...clone(baseKeys[1]),
    id: 102,
    name: '示例测试密钥',
    key: 'sk-demo-0002',
    group_id: 1,
    group: groupOf(1),
    status: 'active',
    quota: 20,
    quota_used: 8.4,
    last_used_ip: '203.0.113.10',
  },
]

let nextTourKeyId = 201

const now = new Date().toISOString()
const tourAnnouncement = {
  id: 9101,
  title: '新手引导演示',
  content: '当前页面使用示例数据，仅用于演示操作步骤，不会影响你的账号。',
  notify_mode: 'silent',
  starts_at: now,
  created_at: now,
  updated_at: now,
  read_at: now,
}

function shouldMock(path: string): boolean {
  return (
    path === '/auth/me' ||
    path === '/announcements' ||
    path === '/subscriptions' ||
    path.startsWith('/subscriptions/') ||
    path === '/keys' ||
    path.startsWith('/keys/') ||
    path === '/groups/available' ||
    path === '/groups/rates' ||
    path === '/channels/available' ||
    path === '/usage' ||
    path.startsWith('/usage/') ||
    path === '/user/platform-quotas' ||
    path === '/channel-monitors' ||
    path.startsWith('/channel-monitor-v2/')
  )
}

function resolveTourRequest(request: DemoRequest): unknown {
  const { method, path, params } = request
  if (path === '/auth/me') {
    return { ...clone(tourUser), run_mode: 'standard' }
  }
  if (path === '/announcements') {
    return [clone(tourAnnouncement)]
  }
  if (path === '/groups/available') {
    return clone(tourGroups)
  }
  if (path === '/groups/rates') {
    return { 1: 1, 2: 1.2, 4: 1 }
  }
  if (path === '/channels/available') {
    return []
  }
  if (path === '/keys' && method === 'GET') {
    const page = Math.max(1, num(params.page, 1))
    const pageSize = Math.max(1, num(params.page_size, 20))
    const search = str(params.search).toLowerCase()
    const status = str(params.status)
    const filtered = tourKeys.filter((key) => {
      if (search && !key.name.toLowerCase().includes(search) && !key.key.toLowerCase().includes(search)) return false
      if (status && key.status !== status) return false
      return true
    })
    return paginate(clone(filtered), page, pageSize)
  }
  if (path === '/keys' && method === 'POST') {
    const input = request.body && typeof request.body === 'object' ? request.body as Record<string, unknown> : {}
    const groupId = input.group_id === undefined || input.group_id === null ? null : num(input.group_id, 0)
    const group = groupId != null ? groupOf(groupId) : undefined
    const createdAt = new Date().toISOString()
    const id = nextTourKeyId++
    const created: ApiKey = {
      ...clone(baseKeys[0]),
      id,
      user_id: 2,
      key: 'sk-demo-' + String(id),
      name: str(input.name, '示例密钥') || '示例密钥',
      group_id: groupId,
      group,
      status: 'active',
      ip_whitelist: Array.isArray(input.ip_whitelist) ? input.ip_whitelist as string[] : [],
      ip_blacklist: Array.isArray(input.ip_blacklist) ? input.ip_blacklist as string[] : [],
      last_used_at: null,
      last_used_ip: null,
      quota: num(input.quota, 0),
      quota_used: 0,
      expires_at: null,
      created_at: createdAt,
      updated_at: createdAt,
      current_concurrency: 0,
      rate_limit_5h: num(input.rate_limit_5h, 0),
      rate_limit_1d: num(input.rate_limit_1d, 0),
      rate_limit_7d: num(input.rate_limit_7d, 0),
      usage_5h: 0,
      usage_1d: 0,
      usage_7d: 0,
    }
    tourKeys.unshift(created)
    return clone(created)
  }
  if (path === '/usage/dashboard/stats') {
    const base = handleDemoRequest(request)
    if (base && typeof base === 'object') {
      return {
        ...(base as Record<string, unknown>),
        total_api_keys: tourKeys.length,
        active_api_keys: tourKeys.filter((key) => key.status === 'active').length,
      }
    }
  }
  const result = handleDemoRequest(request)
  if (result !== null) return result
  const isCollection = method === 'GET' && /(^|\/)s$/.test(path)
  return isCollection ? { items: [], total: 0, page: 1, page_size: 20, pages: 1 } : {}
}

let active = false
let interceptorId: number | null = null
let previousFetch: typeof window.fetch | null = null

/** 安装引导沙箱：只接管用户数据接口，其他请求走原适配器。 */
export function installTourSandbox(): void {
  if (active || typeof window === 'undefined') return
  active = true

  // 沙箱立即切换为假用户缓存，避免界面先闪现真实账号数据
  try {
    localStorage.setItem('auth_user', JSON.stringify(tourUser))
  } catch {
    /* ignore */
  }

  const adapter = createDemoAdapter(resolveTourRequest)
  interceptorId = apiClient.interceptors.request.use((config) => {
    const { path } = resolveDemoPath(config)
    if (shouldMock(path)) {
      config.adapter = adapter
    }
    return config
  })

  const baseFetch = window.fetch.bind(window)
  previousFetch = window.fetch
  window.fetch = (input: RequestInfo | URL, init?: RequestInit) => {
    try {
      const raw = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url
      const url = new URL(raw, window.location.origin)
      if (url.pathname.replace(/\/+$/, '').endsWith('/v1/models')) {
        const body = JSON.stringify({
          object: 'list',
          data: TOUR_MODELS.map((id) => ({ id, object: 'model' })),
        })
        return Promise.resolve(
          new Response(body, { status: 200, headers: { 'content-type': 'application/json' } }),
        )
      }
    } catch {
      /* fall through */
    }
    return baseFetch(input as RequestInfo, init)
  }
}

/** 卸载引导沙箱：恢复拦截器与原 fetch，之后页面重新取数即回到真实数据。 */
export function uninstallTourSandbox(): void {
  if (!active) return
  active = false
  if (interceptorId !== null) {
    apiClient.interceptors.request.eject(interceptorId)
    interceptorId = null
  }
  if (previousFetch) {
    window.fetch = previousFetch
    previousFetch = null
  }
}
