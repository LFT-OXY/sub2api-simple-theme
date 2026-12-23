/**
 * C 端文案字典（用户端专用，基础部分：外壳 / 控制台 / 通用动作）。
 * 首页落地页的大段文案见 ./copy/simpleHome.ts，只在首页加载。
 */
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'

type Dict = Record<string, string>

export const simpleCopyZh: Dict = {
  // 导航
  'nav.overview': '仪表盘',
  'nav.passes': 'API 密钥',
  'nav.usage': '用量',
  'nav.plans': '套餐',
  'nav.models': '模型',
  'nav.channels': '可用渠道',
  'nav.docs': '文档',
  'nav.authEntry': '开始使用',
  'nav.backHome': '返回首页',
  'nav.menu': '菜单',
  'nav.theme': '切换主题',
  'theme.system': '跟随系统',
  'theme.light': '亮色',
  'theme.dark': '暗色',
  'console.navigation': '控制台导航',
  'console.groups.workspace': '工作台',
  'console.groups.models': '模型与渠道',
  'console.groups.account': '我的账户',
  'console.groups.admin': '管理',
  'console.theme': '主题',
  'console.palette.label': '配色',
  'console.palette.blue': '默认蓝',
  'console.palette.lime': '柠檬绿',
  'console.palette.iris': '鸢尾紫',
  'console.language': '语言',
  'console.collapse': '收起侧栏',
  'console.expand': '展开侧栏',
  'nav.balance': '余额',
  'nav.recharge': '充值中心',
  // 与 i18n 的 nav.mySubscriptions 同名同文：入口用这里，页签标题用 i18n
  'nav.mySubscriptions': '我的订阅',
  // 用户卡片余额旁的快捷入口：只保留「充值」二字，仍然跳 /topup 充值中心页
  'nav.rechargeShort': '充值',
  'recharge.subscription': '订阅',
  'recharge.plans': '购买套餐',
  'nav.account': '我的',
  // 账户菜单
  'nav.profile': '个人资料',
  'nav.usageRecords': '使用记录',
  'account.profile': '账户设置',
  'account.redeem': '兑换额度',
  'account.affiliate': '邀请返利',
  'account.admin': '管理后台',
  'account.logout': '退出登录',
  // 通用动作
  'action.retry': '重试',
  // 页脚
  // 首页
  // 首页 v4
  // 概览页
  'dash.todayTokens': '今日 Token',
  'dash.recent': '最近调用',
  // 通行证页
  'keys.title': 'API 密钥',
  'keys.create': '新建 API 密钥',
  'keys.empty': '还没有 API 密钥',
  'keys.emptyBody': '创建第一张，就能立刻开始调用模型。',
  'keys.lastUsed': '最近使用',
  // 用量页
  'usage.title': '用量',
  // 套餐页
}

export const simpleCopyEn: Dict = {
  'nav.overview': 'Overview',
  'nav.passes': 'API keys',
  'nav.usage': 'Usage',
  'nav.plans': 'Plans',
  'nav.models': 'Models',
  'nav.channels': 'Available Channels',
  'nav.docs': 'Docs',
  'nav.authEntry': 'Get started',
  'nav.backHome': 'Back to home',
  'nav.menu': 'Menu',
  'nav.theme': 'Toggle theme',
  'theme.system': 'System',
  'theme.light': 'Light',
  'theme.dark': 'Dark',
  'console.navigation': 'Console navigation',
  'console.groups.workspace': 'Workspace',
  'console.groups.models': 'Models & channels',
  'console.groups.account': 'My account',
  'console.groups.admin': 'Management',
  'console.theme': 'Theme',
  'console.palette.label': 'Color scheme',
  'console.palette.blue': 'Default blue',
  'console.palette.lime': 'Lime green',
  'console.palette.iris': 'Iris purple',
  'console.language': 'Language',
  'console.collapse': 'Collapse sidebar',
  'console.expand': 'Expand sidebar',
  'nav.balance': 'Balance',
  'nav.recharge': 'Top Up Center',
  'nav.mySubscriptions': 'My Subscriptions',
  'nav.rechargeShort': 'Top Up',
  'recharge.subscription': 'Subscriptions',
  'recharge.plans': 'Buy a plan',
  'nav.account': 'Account',
  'nav.profile': 'Profile',
  'nav.usageRecords': 'Usage records',
  'account.profile': 'Account',
  'account.redeem': 'Redeem Credits',
  'account.affiliate': 'Referrals',
  'account.admin': 'Admin',
  'account.logout': 'Sign out',
  'action.retry': 'Retry',
  // Home
  'dash.todayTokens': 'Tokens today',
  'dash.recent': 'Recent calls',
  'keys.title': 'API key',
  'keys.create': 'New key',
  'keys.empty': 'No keys yet',
  'keys.emptyBody': 'Create your first key to start calling models.',
  'keys.lastUsed': 'Last used',
  'usage.title': 'Usage',
}

export function useSimpleCopy() {
  let locale: unknown = 'zh'
  try {
    locale = (useI18n() as unknown as { locale?: unknown })?.locale
  } catch {
    locale = 'zh'
  }
  const readLocale = () => {
    const raw = locale
    return typeof raw === 'string' ? raw : String((raw as { value?: unknown } | null)?.value ?? 'zh')
  }
  const dict = computed<Dict>(() => (readLocale().toLowerCase().startsWith('zh') ? simpleCopyZh : simpleCopyEn))
  const c = (key: string) => dict.value[key] ?? simpleCopyZh[key] ?? key
  return { c, dict }
}
