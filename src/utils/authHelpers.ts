/**
 * 登录/注册页面用到的纯认证辅助函数（不依赖 axios）。
 * 与 src/api/auth.ts 中实现保持一致，避免首屏仅为几个纯函数加载 API 客户端。
 */
import type { LoginResponse, OAuthLoginStart } from '@/api/auth'
import type { TotpLoginResponse } from '@/types'

export { isWeChatWebOAuthEnabled } from './wechatOAuth'

export function buildOAuthLoginStartURL(request: OAuthLoginStart): string {
  const apiBase = (import.meta.env.VITE_API_BASE_URL as string | undefined) || '/api/v1'
  const normalized = apiBase.replace(/\/$/, '')
  const query = new URLSearchParams(request.params).toString()
  const path = `${normalized}/auth/oauth/${request.provider}/start`
  return query ? `${path}?${query}` : path
}

export function isTotp2FARequired(response: LoginResponse): response is TotpLoginResponse {
  return 'requires_2fa' in response && response.requires_2fa === true
}
