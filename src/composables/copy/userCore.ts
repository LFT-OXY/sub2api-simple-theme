/**
 * UserCore 页面文案
 * 只改这个文件里的内容；不要动 src/i18n/locales 下的既有 key。
 */
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'

type Dict = Record<string, string>

const zh: Dict = {
  // 通用
  'usercore.loading': '正在加载',
  'profile.title': '这是你的账户',
  'profile.balance': '可用余额',
  'profile.concurrency': '并发上限',
  'usercore.errorTitle': '这页没能加载出来',
  'usercore.errorBody': '网络或服务暂时不可用，稍后再试一次。',
  'usercore.retry': '重试',
  'usercore.viewAll': '查看全部',
  'usercore.standard': '标准价',
  'usercore.actual': '实付',

  // 仪表盘
  'usercore.dash.todayTokens': '今日 Token',
  'usercore.dash.more': '关键指标',
  'usercore.dash.totalTokens': '累计 Token',
  'usercore.dash.recentTitle': '最近调用',
  'usercore.dash.recentEmpty': '还没有调用记录',
  'usercore.dash.recentEmptyHint': '创建一个 API 密钥，用你的第一行代码发一次请求。',
  'usercore.dash.quickEyebrow': '常用入口',
  'usercore.dash.quickTitle': '快速开始',
  'usercore.dash.quickKeyTitle': '创建 API 密钥',
  'usercore.dash.quickUsageTitle': '使用记录',
  'usercore.dash.quickChannelsTitle': '可用渠道',
  'usercore.dash.quickBatchTitle': '批量出图',

  // 通行证页
  'usercore.keys.create': '创建 API 密钥',
  'usercore.keys.search': '搜索名称或密钥',
  'usercore.keys.sort': '排序',
  'usercore.keys.sortNewest': '最近创建',
  'usercore.keys.sortOldest': '最早创建',
  'usercore.keys.sortConcurrency': '并发最高',
  'usercore.keys.columnSettings': '显示哪些字段',
  'usercore.keys.todaySpend': '今日消耗',
  'usercore.keys.expires': '到期',
  'usercore.keys.noExpiry': '不过期',
  'usercore.keys.emptyTitle': '还没有 API 密钥',
  'usercore.keys.emptyBody': '创建第一个 API 密钥，把它贴进你的代码里就能开始调用。',
  'usercore.keys.emptyCta': '创建第一张',
  'usercore.keys.emptyFilteredTitle': '没有符合条件的 API 密钥',
  'usercore.keys.emptyFilteredBody': '换个关键词或者清空筛选再看看。',
  'usercore.keys.emptyFilteredCta': '清空筛选',
  'usercore.keys.countLabel': '共 {count} 个',
  'usercore.keys.selected': '已选 {count} 张',

  // 个人资料页
}

const en: Dict = {
  // Common
  'usercore.loading': 'Loading',
  'profile.title': 'This is your account',
  'profile.balance': 'Balance',
  'profile.concurrency': 'Concurrency',
  'usercore.errorTitle': 'This page did not load',
  'usercore.errorBody': 'The network or the service is unavailable right now. Try again in a moment.',
  'usercore.retry': 'Try again',
  'usercore.viewAll': 'View all',
  'usercore.standard': 'Standard',
  'usercore.actual': 'Actual',

  // Dashboard
  'usercore.dash.todayTokens': 'Tokens today',
  'usercore.dash.more': 'Key metrics',
  'usercore.dash.totalTokens': 'Tokens all time',
  'usercore.dash.recentTitle': 'Recent calls',
  'usercore.dash.recentEmpty': 'No calls yet',
  'usercore.dash.recentEmptyHint': 'Create an API key and send your first request.',
  'usercore.dash.quickEyebrow': 'Shortcuts',
  'usercore.dash.quickTitle': 'Quick start',
  'usercore.dash.quickKeyTitle': 'Create API key',
  'usercore.dash.quickUsageTitle': 'Usage records',
  'usercore.dash.quickChannelsTitle': 'Available channels',
  'usercore.dash.quickBatchTitle': 'Batch images',

  // Keys
  'usercore.keys.create': 'Create API key',
  'usercore.keys.search': 'Search name or key',
  'usercore.keys.sort': 'Sort',
  'usercore.keys.sortNewest': 'Newest first',
  'usercore.keys.sortOldest': 'Oldest first',
  'usercore.keys.sortConcurrency': 'Busiest first',
  'usercore.keys.columnSettings': 'Fields shown',
  'usercore.keys.todaySpend': 'Spent today',
  'usercore.keys.expires': 'Expires',
  'usercore.keys.noExpiry': 'No expiry',
  'usercore.keys.emptyTitle': 'No API keys yet',
  'usercore.keys.emptyBody': 'Create your first API key, paste it into your code and start calling.',
  'usercore.keys.emptyCta': 'Create the first one',
  'usercore.keys.emptyFilteredTitle': 'No API keys match that',
  'usercore.keys.emptyFilteredBody': 'Try another keyword or clear the filters.',
  'usercore.keys.emptyFilteredCta': 'Clear filters',
  'usercore.keys.countLabel': '{count} in total',
  'usercore.keys.selected': '{count} selected',

  // Profile
}

export function useUserCoreCopy() {
  const i18n = useI18n() as unknown as { locale?: unknown }
  const dict = computed<Dict>(() => {
    let code = ''
    try {
      const raw = i18n?.locale
      code = typeof raw === 'string' ? raw : String((raw as { value?: unknown } | null)?.value ?? '')
    } catch {
      code = ''
    }
    return code.toLowerCase().startsWith('zh') ? zh : en
  })
  const c = (key: string, params?: Record<string, string | number>) => {
    const raw = dict.value[key] ?? zh[key] ?? key
    if (!params) return raw
    return raw.replace(/\{(\w+)\}/g, (match, name: string) => (params[name] !== undefined ? String(params[name]) : match))
  }
  return { c }
}

