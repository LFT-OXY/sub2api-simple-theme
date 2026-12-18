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
  'tour.prompt.title': '1 分钟走完：创建密钥 → 接入 Agent',
  'tour.prompt.body': '用演示数据带你创建 API 密钥、认识 API 端点并快捷导入 Agent，不会改动真实密钥。',
  'tour.prompt.accept': '开始引导',
  'tour.prompt.decline': '暂不',
  'tour.prompt.countdown': '{n} 秒后自动关闭',

  'tour.sidebar.title': '从功能菜单进入 API 密钥',
  'tour.sidebar.body': '功能菜单分工作台、模型与渠道、我的账户。从这里打开「API 密钥」，接下来会创建密钥、认识 API 端点并快捷导入 Agent；首页常用入口也能直达。',
  'tour.endpoint.title': '认识 API 端点',
  'tour.endpoint.body': '这是调用接口的地址（API 端点），客户端或 Agent 里的接口地址就填它；点复制图标可以复制。',
  'tour.keys.secretTitle': '这是你的 API 密钥',
  'tour.keys.secretBody': '新密钥已排在列表最前。卡片里的「密钥」就是刚创建的密钥，点复制按钮可复制完整密钥。',
  'tour.keys.create.title': '创建 API 密钥',
  'tour.keys.create.body': '点「创建 API 密钥」，打开创建表单。',
  'tour.keys.fill.title': '填写密钥信息',
  'tour.keys.fill.body': '名称和分组会自动填好。',
  'tour.keys.submit.title': '完成创建',
  'tour.keys.submit.body': '点「创建」，新密钥会出现在列表最前面。',
  'tour.quickImport.title': '快捷导入',
  'tour.quickImport.body': '点新密钥卡片上的「快捷导入」，把密钥和 API 端点自动写进常用 Agent。',
  'tour.quickImport.chooseTitle': '选一个 Agent 完成接入',
  'tour.quickImport.chooseBody': '任选 Magpie 或 CC Switch，API 端点和密钥会自动写入，接入后就能开始调用。',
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
  'tour.prompt.title': 'From API key to Agent, in 1 minute',
  'tour.prompt.body': 'Using demo data, we’ll create an API key, explain the API endpoint, and quick-import it into an Agent — your real keys stay untouched.',
  'tour.prompt.accept': 'Start tour',
  'tour.prompt.decline': 'Not now',
  'tour.prompt.countdown': 'Closes in {n}s',

  'tour.sidebar.title': 'Open API keys from the menu',
  'tour.sidebar.body': 'The menu groups Workspace, Models & channels, and account tools. Open “API keys” here, then we’ll create a key, meet the API endpoint, and import it into an Agent — dashboard shortcuts also work.',
  'tour.endpoint.title': 'Meet the API endpoint',
  'tour.endpoint.body': 'This is the endpoint your clients and agents call. Use it as their base URL; the copy icon copies it for you.',
  'tour.keys.secretTitle': 'This is your API key',
  'tour.keys.secretBody': 'Your new key is first in the list. The “key” row shows it masked — use the copy button to copy the full key.',
  'tour.keys.create.title': 'Create an API key',
  'tour.keys.create.body': 'Click “Create API key” to open the form.',
  'tour.keys.fill.title': 'Fill in the key details',
  'tour.keys.fill.body': 'We’ll fill in the name and pick a group for you.',
  'tour.keys.submit.title': 'Finish creating',
  'tour.keys.submit.body': 'Click “Create”. The new key appears first in the list.',
  'tour.quickImport.title': 'Quick import',
  'tour.quickImport.body': 'Click “Quick import” on the new key card to write the key and endpoint into your Agent automatically.',
  'tour.quickImport.chooseTitle': 'Pick an Agent to finish setup',
  'tour.quickImport.chooseBody': 'Choose Magpie or CC Switch — the API endpoint and key are filled in automatically, so you can start calling models.',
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
