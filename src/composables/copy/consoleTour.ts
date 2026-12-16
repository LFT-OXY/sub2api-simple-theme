/**
 * 控制台引导文案（演示分支）
 * 只服务于用户端控制台新手引导，按现有 copy 字典模式维护中英文。
 */
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'

type Dict = Record<string, string>

const zh: Dict = {
  'tour.eyebrow': '控制台引导',
  'tour.demoBadge': '动画演示',
  'tour.replay': '重播本步动画',
  'tour.previewKeys': 'API 密钥',
  'tour.previewCreate': '创建 API 密钥',
  'tour.previewSearch': '搜索密钥',
  'tour.previewEndpoint': '接口地址',
  'tour.previewBalance': '可用余额',
  'tour.skip': '跳过引导',
  'tour.prev': '上一步',
  'tour.next': '下一步',
  'tour.start': '开始演示',
  'tour.done': '完成',
  'tour.menu': '新手引导',
  'tour.welcome.title': '30 秒熟悉控制台',
  'tour.welcome.body':
    '接下来用虚拟光标演示一遍真实操作：查看概览、进入 API 密钥、复制接口地址、搜索并创建密钥。随时可以跳过，之后在头像菜单里重新查看。',
  'tour.overview.title': '先看概览',
  'tour.overview.body':
    '余额、今日调用和 Token 都在这张卡片里。下一步，演示会点击快捷入口里的「创建 API 密钥」。',
  'tour.gotoKeys.title': '点一下快捷入口',
  'tour.gotoKeys.body': '虚拟光标会点击这里的「创建 API 密钥」并切换到密钥页。这是一次真实的路由跳转。',
  'tour.endpoint.title': '复制接口地址',
  'tour.endpoint.body':
    '演示会点一下接口地址旁的复制按钮。把接口地址和密钥填进你的工具或 SDK，就能开始调用。',
  'tour.search.title': '搜索与筛选',
  'tour.search.body': '演示会在搜索框里输入关键词，列表会实时过滤。按密钥名称、分组或状态都能快速定位。',
  'tour.create.title': '创建第一把密钥',
  'tour.create.body': '演示结束。点击「创建 API 密钥」，填个名称、选好分组就可以开始使用了。',
  'tour.searchFallback': '演示',
  'tour.copiedHint': '已复制',
}

const en: Dict = {
  'tour.eyebrow': 'Console tour',
  'tour.demoBadge': 'Animated demo',
  'tour.replay': 'Replay step animation',
  'tour.previewKeys': 'API keys',
  'tour.previewCreate': 'Create API key',
  'tour.previewSearch': 'Search keys',
  'tour.previewEndpoint': 'Endpoint',
  'tour.previewBalance': 'Balance',
  'tour.skip': 'Skip tour',
  'tour.prev': 'Back',
  'tour.next': 'Next',
  'tour.start': 'Start demo',
  'tour.done': 'Done',
  'tour.menu': 'Quick tour',
  'tour.welcome.title': 'Get around in 30 seconds',
  'tour.welcome.body':
    'A virtual cursor will demo real actions: review the overview, open API keys, copy the endpoint, search, and find the create button. Skip anytime — replay it from the account menu.',
  'tour.overview.title': 'Start with the overview',
  'tour.overview.body':
    'Balance, today\'s calls and tokens live in this card. Next, the demo clicks “Create API key” in the shortcuts.',
  'tour.gotoKeys.title': 'Click the shortcut',
  'tour.gotoKeys.body': 'The virtual cursor clicks “Create API key” here and navigates to the keys page for real.',
  'tour.endpoint.title': 'Copy the API endpoint',
  'tour.endpoint.body':
    'The demo clicks the copy button next to the endpoint. Put the endpoint and key into your tool or SDK and start calling.',
  'tour.search.title': 'Search and filter',
  'tour.search.body': 'The demo types in the search box and filters the list live. Narrow down by key name, group or status.',
  'tour.create.title': 'Create your first key',
  'tour.create.body': 'That is the tour. Click “Create API key”, give it a name, pick a group, and you are ready to go.',
  'tour.searchFallback': 'demo',
  'tour.copiedHint': 'Copied',
}

export function useConsoleTourCopy() {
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
  const c = (key: string) => dict.value[key] ?? zh[key] ?? key
  return { c }
}
