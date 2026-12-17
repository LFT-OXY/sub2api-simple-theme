/**
 * 控制台新手引导文案（演示分支）
 * 只服务于用户端单条新手引导，按现有 copy 字典模式维护中英文。
 */
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'

type Dict = Record<string, string>

const zh: Dict = {
  'tour.eyebrow': '新手引导',
  'tour.skip': '跳过',
  'tour.prev': '上一步',
  'tour.next': '下一步',
  'tour.start': '开始',
  'tour.done': '完成',
  'tour.menu': '新手引导',
  'tour.exampleKeyName': '示例密钥',
  'tour.prompt.title': '要体验一下新手引导吗？',
  'tour.prompt.body': '约 1 分钟，全程使用演示数据，不影响你的真实密钥。',
  'tour.prompt.accept': '开始引导',
  'tour.prompt.decline': '暂不',
  'tour.prompt.countdown': '{n} 秒后自动关闭',

  'tour.gotoKeys.title': '进入 API 密钥',
  'tour.gotoKeys.body': '点这个快捷入口进入密钥页，随后会自动演示创建密钥和快捷导入。',
  'tour.keys.create.title': '创建 API 密钥',
  'tour.keys.create.body': '点右上角「创建 API 密钥」，打开创建表单。',
  'tour.keys.fill.title': '填写密钥信息',
  'tour.keys.fill.body': '名称和分组会自动填好。',
  'tour.keys.submit.title': '完成创建',
  'tour.keys.submit.body': '点「创建」，新密钥会出现在列表最前面。',
  'tour.quickImport.title': '快捷导入',
  'tour.quickImport.body': '点新密钥卡片上的「快捷导入」。',
  'tour.quickImport.chooseTitle': '选一个 Agent 导入',
  'tour.quickImport.chooseBody': '任选 Magpie 或 CC Switch，接口地址和密钥会自动写入。',
}

const en: Dict = {
  'tour.eyebrow': 'Getting started',
  'tour.skip': 'Skip',
  'tour.prev': 'Back',
  'tour.next': 'Next',
  'tour.start': 'Start',
  'tour.done': 'Done',
  'tour.menu': 'Getting started',
  'tour.exampleKeyName': 'Demo key',
  'tour.prompt.title': 'Want a quick tour?',
  'tour.prompt.body': 'About a minute, using demo data only — your real keys stay untouched.',
  'tour.prompt.accept': 'Start tour',
  'tour.prompt.decline': 'Not now',
  'tour.prompt.countdown': 'Closes in {n}s',

  'tour.gotoKeys.title': 'Open API keys',
  'tour.gotoKeys.body': 'Click this shortcut to open the keys page. We’ll then demo creating a key and importing it.',
  'tour.keys.create.title': 'Create an API key',
  'tour.keys.create.body': 'Click “Create API key” at the top right to open the form.',
  'tour.keys.fill.title': 'Fill in the key details',
  'tour.keys.fill.body': 'We’ll fill in the name and pick a group for you.',
  'tour.keys.submit.title': 'Finish creating',
  'tour.keys.submit.body': 'Click “Create”. The new key appears first in the list.',
  'tour.quickImport.title': 'Quick import',
  'tour.quickImport.body': 'Click “Quick import” on the new key card.',
  'tour.quickImport.chooseTitle': 'Pick an Agent to import',
  'tour.quickImport.chooseBody': 'Choose Magpie or CC Switch — the endpoint and key are filled in automatically.',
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
