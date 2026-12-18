import { computed } from 'vue'
import { useI18n } from 'vue-i18n'

type Dict = Record<string, string>

// 首屏只保留主视觉用到的文案：下方区块文案在 HomeBelowFold 异步 chunk 里按需加载。
const heroZh: Dict = {
  'home.heroKicker': '多模型 AI 网关',
  'home.heroSubtitle': '一个密钥，畅用多个 AI 模型',
  'home.heroDescription': '无需管理多个订阅账号，一个密钥即可调用网关已接入的全部模型。',
  'home.heroGetStarted': '开始使用',
  'home.statProtocols': '套官方协议',
  'home.statBill': '份统一账单',
  'home.statAccounts': '个额外账号',
  'home.scrollHint': '向下滚动',
  'home.ctaConsole': '进入控制台',
  'home.ctaDocs': '文档',
}

const heroEn: Dict = {
  'home.heroKicker': 'Multi-model AI gateway',
  'home.heroSubtitle': 'One key, every AI model',
  'home.heroDescription': 'No need to juggle multiple subscriptions. One key calls every model your gateway connects to.',
  'home.heroGetStarted': 'Start using',
  'home.statProtocols': 'official protocols',
  'home.statBill': 'unified bill',
  'home.statAccounts': 'extra accounts',
  'home.scrollHint': 'Scroll',
  'home.ctaConsole': 'Open console',
  'home.ctaDocs': 'Docs',
}

export function useHomeHeroCopy() {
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
  const dict = computed<Dict>(() => (readLocale().toLowerCase().startsWith('zh') ? heroZh : heroEn))
  const c = (key: string) => dict.value[key] ?? heroZh[key] ?? key
  return { c, dict }
}
