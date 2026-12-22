/**
 * src/upstream-ext/demo/tourSandbox.ts —— 新手引导的数据沙箱
 * ==========================================================
 * 引导运行在真实页面上，但进入引导时会临时切换为一个独立的假数据适配器：
 *   - 只接管用户数据相关接口（/auth/me、/keys、/groups/available、/usage/** 等）；
 *   - 其他接口（公开配置等）继续走原有适配器（真实后端或演示站 adapter）；
 *   - 沙箱按「第一次进入的新用户」初始化：余额 0、没有密钥、没有用量与订阅；
 *   - /v1/models 返回假模型列表，快捷导入弹窗不会用到真实密钥；
 *   - 退出引导后由宿主清理 sessionStorage 并刷新，恢复真实数据。
 */
import { apiClient } from '@/api/client'
import type { ApiKey, Group } from '@/types'
import { createDemoAdapter, resolveDemoPath, type DemoRequest } from './adapter'
import { handleDemoRequest } from './handlers'
import { DEMO_GROUPS, buildUsageStats, makeKeys, makeUser, ymd } from './data'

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

// 假用户：第一次来的新用户（余额 0，无密钥、无用量）
const tourUser = {
  ...makeUser(),
  balance: 0,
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

// 新建演示密钥的字段模板（取自演示站的密钥结构；本身不进入初始列表）
const keyTemplate = makeKeys()[0]

let tourKeys: ApiKey[] = []
let lastCreatedKey: ApiKey | null = null
let nextTourKeyId = 201

/** 沙箱初始状态：新用户，没有任何 API 密钥（每次进入引导、或回退到创建前时恢复） */
function resetTourData(): void {
  tourKeys = []
  lastCreatedKey = null
  nextTourKeyId = 201
  tourUser.balance = 0
}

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

function emptyDashboardStats(): Record<string, unknown> {
  return {
    total_api_keys: tourKeys.length,
    active_api_keys: tourKeys.filter((key) => key.status === 'active').length,
    total_requests: 0,
    total_input_tokens: 0,
    total_output_tokens: 0,
    total_cache_creation_tokens: 0,
    total_cache_read_tokens: 0,
    total_tokens: 0,
    total_cost: 0,
    total_actual_cost: 0,
    today_requests: 0,
    today_input_tokens: 0,
    today_output_tokens: 0,
    today_cache_creation_tokens: 0,
    today_cache_read_tokens: 0,
    today_tokens: 0,
    today_cost: 0,
    today_actual_cost: 0,
    average_duration_ms: 0,
    rpm: 0,
    tpm: 0,
    by_platform: [],
  }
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
    path === '/usage/dashboard/stats' ||
    path === '/usage/dashboard/trend' ||
    path === '/usage/dashboard/models' ||
    path === '/usage/dashboard/snapshot-v2' ||
    path === '/usage/dashboard/api-keys-usage' ||
    path === '/user/aff' ||
    path === '/user/aff/transfer' ||
    path === '/user/platform-quotas' ||
    path === '/payment/orders/my' ||
    path === '/redeem/history' ||
    path === '/channel-monitors' ||
    path.startsWith('/channel-monitor-v2/')
  )
}

function resolveTourRequest(request: DemoRequest): unknown {
  const { method, path, params } = request
  const page = Math.max(1, num(params.page, 1))
  const pageSize = Math.max(1, num(params.page_size, 20))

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
      ...clone(keyTemplate),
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
      window_5h_start: null,
      window_1d_start: null,
      window_7d_start: null,
      reset_5h_at: null,
      reset_1d_at: null,
      reset_7d_at: null,
    }
    tourKeys.unshift(created)
    lastCreatedKey = clone(created)
    return clone(created)
  }

  // ---- 用量：新用户空态 ----
  if (path === '/usage' && method === 'GET') {
    return paginate([], page, pageSize)
  }
  if (path === '/usage/stats') {
    return buildUsageStats([])
  }
  if (path === '/usage/dashboard/stats') {
    return emptyDashboardStats()
  }
  if (path === '/usage/dashboard/trend') {
    return {
      trend: [],
      start_date: str(params.start_date, ymd(6)),
      end_date: str(params.end_date, ymd(0)),
      granularity: str(params.granularity, 'day'),
    }
  }
  if (path === '/usage/dashboard/models') {
    return {
      models: [],
      start_date: str(params.start_date, ymd(6)),
      end_date: str(params.end_date, ymd(0)),
    }
  }
  if (path === '/usage/dashboard/snapshot-v2') {
    return {
      generated_at: new Date().toISOString(),
      start_date: str(params.start_date, ymd(6)),
      end_date: str(params.end_date, ymd(0)),
      granularity: str(params.granularity, 'day'),
      trend: [],
      models: [],
      groups: [],
    }
  }
  if (path === '/usage/dashboard/api-keys-usage') {
    const input = request.body && typeof request.body === 'object' ? request.body as Record<string, unknown> : {}
    const ids = Array.isArray(input.api_key_ids) ? input.api_key_ids.map((value) => num(value)) : []
    const stats: Record<string, unknown> = {}
    for (const id of ids) {
      stats[String(id)] = { api_key_id: id, today_actual_cost: 0, total_actual_cost: 0 }
    }
    return { stats }
  }
  if (path === '/usage/errors' && method === 'GET') {
    return paginate([], page, pageSize)
  }

  // ---- 订阅 / 邀请 / 兑换 / 订单：新用户空态 ----
  if (path === '/subscriptions' || path === '/subscriptions/active' || path === '/subscriptions/progress') {
    return []
  }
  if (path === '/subscriptions/summary') {
    return { active_count: 0, total_used_usd: 0, subscriptions: [] }
  }
  if (path === '/user/aff') {
    return {
      user_id: 2,
      aff_code: 'DEMO2026',
      inviter_id: null,
      aff_count: 0,
      aff_quota: 0,
      aff_frozen_quota: 0,
      aff_history_quota: 0,
      effective_rebate_rate_percent: 10,
      invitees: [],
    }
  }
  if (path === '/user/aff/transfer') {
    return { transferred_quota: 0, balance: tourUser.balance }
  }
  if (path === '/user/platform-quotas') {
    return { platform_quotas: [] }
  }
  if (path === '/redeem/history' || path === '/payment/orders/my') {
    return paginate([], page, pageSize)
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
  resetTourData()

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

/**
 * 按引导步骤同步沙箱数据状态：
 *   - 进入创建完成及之后的步骤：保留已创建的演示密钥；
 *   - 回退到创建之前的步骤：撤销本次演示创建的密钥，回到「新用户无密钥」状态。
 */
export function syncTourSandboxState(hasCreatedKey: boolean): void {
  if (!active) return
  if (hasCreatedKey) {
    if (tourKeys.length === 0 && lastCreatedKey) {
      tourKeys = [clone(lastCreatedKey)]
      nextTourKeyId = Math.max(201, lastCreatedKey.id + 1)
    }
    return
  }
  tourKeys = []
  nextTourKeyId = 201
}
