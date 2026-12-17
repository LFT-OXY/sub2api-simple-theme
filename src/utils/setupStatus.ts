import { buildGatewayUrl } from '@/api/url'

export interface SetupStatus {
  needs_setup: boolean
  step: string
}

interface SetupStatusWindow extends Window {
  __SETUP_STATUS_PREFETCH__?: Promise<SetupStatus | null>
}

interface SetupStatusEnvelope {
  code?: number
  data?: SetupStatus
}

/**
 * 读取安装状态（/setup/status）。
 *
 * 入口 HTML 已用原生 fetch 提前发起，这里直接复用；预取缺失/失败时再用原生 fetch 回退。
 * 不走 axios，避免仅为了启动检查就把整个 HTTP 客户端拉进首屏。
 */
export async function getSetupStatus(): Promise<SetupStatus> {
  const prefetched = typeof window !== 'undefined'
    ? (window as SetupStatusWindow).__SETUP_STATUS_PREFETCH__
    : undefined
  if (prefetched) {
    try {
      const data = await prefetched
      if (data) return data
    } catch {
      // 回退到直接请求
    }
  }
  const response = await fetch(buildGatewayUrl('/setup/status'), {
    headers: { Accept: 'application/json' },
  })
  if (!response.ok) {
    throw new Error('Failed to load setup status: HTTP ' + response.status)
  }
  const payload = (await response.json()) as SetupStatusEnvelope
  if (!payload || payload.code !== 0 || !payload.data) {
    throw new Error('Invalid setup status response')
  }
  return payload.data
}
