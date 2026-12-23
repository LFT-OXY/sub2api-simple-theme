/**
 * 路由级语言包映射
 * ------------------------------------------------------------------
 * 用户端基础语言包只带所有页面共用/外壳用到的命名空间；
 * 各路由专属的大命名空间（keys / usage / profile / payment…）拆成独立 pack，
 * 与路由 chunk 并行下载后合并。Vite 构建插件也会读取此映射，把当前路由的
 * pack chunk 直接写进 HTML 的 modulepreload 列表，避免额外串行往返。
 */
export const LOCALE_PACKS = [
  'account',
  'profile',
  'admin-base',
  'keys',
  'usage',
  'dashboard',
  'monitor',
  'payment',
  'batch-image',
  'mcp',
  'key-usage',
  'setup',
  'affiliate',
  'redeem',
  'legal',
  'custom-page',
  'plaza',
] as const

export type LocalePack = typeof LOCALE_PACKS[number]

const EXACT_PACKS: Record<string, readonly LocalePack[]> = {
  '/login': ['account'],
  '/register': ['account'],
  '/email-verify': ['account'],
  '/profile': ['account', 'profile'],
  '/keys': ['keys', 'admin-base'],
  '/usage': ['usage', 'admin-base'],
  '/dashboard': ['dashboard', 'admin-base'],
  '/available-channels': ['admin-base', 'plaza'],
  '/model-plaza': ['admin-base', 'plaza'],
  '/monitor': ['monitor'],
  '/batch-image': ['batch-image'],
  '/docs/batch-image': ['batch-image'],
  '/settings/mcp': ['mcp'],
  '/oauth/mcp/authorize': ['mcp'],
  '/orders': ['payment'],
  // redeem：卡网充值的兑换框就在充值中心里
  '/topup': ['payment', 'redeem'],
  '/topup/balance': ['payment', 'redeem'],
  '/subscriptions': ['payment', 'redeem'],
  '/purchase': ['payment', 'redeem'],
  '/key-usage': ['key-usage', 'usage'],
  '/setup': ['setup'],
  '/affiliate': ['affiliate'],
  '/redeem': ['redeem'],
}

export function localePacksForPath(path: string): readonly LocalePack[] {
  const raw = (path || '/').split('?')[0].split('#')[0]
  const normalized = raw.replace(/\/+$/, '') || '/'
  const exact = EXACT_PACKS[normalized]
  if (exact) return exact
  // 找回密码/重置密码路径带后缀，避免在源码里重复写完整路由。
  if (normalized.startsWith('/forgot-') || normalized.startsWith('/reset-')) return ['account']
  if (normalized.startsWith('/auth/')) return ['account']
  if (normalized.startsWith('/legal/')) return ['legal']
  if (normalized.startsWith('/custom/')) return ['custom-page']
  if (normalized.startsWith('/payment/')) return ['payment']
  return []
}
