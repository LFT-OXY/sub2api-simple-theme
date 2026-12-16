/**
 * 控制台新手引导文案（演示分支）
 * 只服务于用户端单条新手引导，按现有 copy 字典模式维护中英文。
 */
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'

type Dict = Record<string, string>

const zh: Dict = {
  'tour.eyebrow': '新手引导',
  'tour.demoBadge': '动画演示',
  'tour.skip': '跳过',
  'tour.prev': '上一步',
  'tour.next': '下一步',
  'tour.start': '开始',
  'tour.done': '完成',
  'tour.replay': '重播本步动画',
  'tour.menu': '新手引导',
  'tour.previewBalance': '可用余额',
  'tour.previewCreate': '创建 API 密钥',
  'tour.previewKeyName': '示例密钥',
  'tour.previewGroup': '演示分组 B',
  'tour.previewSubmit': '创建',
  'tour.previewQuickImport': '快捷导入',

  'tour.welcome.title': '先创建第一把 API 密钥',
  'tour.welcome.body': '跟着光标走一遍：进入 API 密钥页，了解创建表单，再用「快捷导入」写入你的 Agent。',
  'tour.gotoKeys.title': '进入 API 密钥',
  'tour.gotoKeys.body': '点快捷入口「创建 API 密钥」，进入密钥页。',

  'tour.keys.create.title': '新建密钥',
  'tour.keys.create.body': '点右上角「创建 API 密钥」，打开创建表单。',
  'tour.keys.name.title': '填写名称',
  'tour.keys.name.body': '起一个能认出的名字，比如「本地脚本」。',
  'tour.keys.provider.title': '选择厂商',
  'tour.keys.provider.body': '选这把密钥走哪家厂商；选完后，下面可选的分组会跟着变。',
  'tour.keys.group.title': '选择分组',
  'tour.keys.group.body': '选一个可用分组。分组决定能用哪些模型、按什么倍率计费。',
  'tour.keys.submit.title': '点击创建',
  'tour.keys.submit.body': '点「创建」后回到密钥列表，新密钥会排在前面。',

  'tour.quickImport.title': '快捷导入',
  'tour.quickImport.body': '在密钥卡片上点「快捷导入」，把接口地址和密钥直接写入 Agent。',
  'tour.quickImport.chooseTitle': '任选一个 Agent 导入',
  'tour.quickImport.chooseBody': '选择要写入的 Agent 或工具，按提示确认。接口地址和密钥会自动写入。',
}

const en: Dict = {
  'tour.eyebrow': 'Getting started',
  'tour.demoBadge': 'Animated demo',
  'tour.skip': 'Skip',
  'tour.prev': 'Back',
  'tour.next': 'Next',
  'tour.start': 'Start',
  'tour.done': 'Done',
  'tour.replay': 'Replay step animation',
  'tour.menu': 'Getting started',
  'tour.previewBalance': 'Balance',
  'tour.previewCreate': 'Create API key',
  'tour.previewKeyName': 'Demo key',
  'tour.previewGroup': 'Demo group B',
  'tour.previewSubmit': 'Create',
  'tour.previewQuickImport': 'Quick import',

  'tour.welcome.title': 'Create your first API key',
  'tour.welcome.body': 'Follow the cursor: open API keys, see how the create form works, then write the key into your Agent with Quick import.',
  'tour.gotoKeys.title': 'Open API keys',
  'tour.gotoKeys.body': 'Click the “Create API key” shortcut to open the keys page.',

  'tour.keys.create.title': 'New key',
  'tour.keys.create.body': 'Click “Create API key” at the top right to open the form.',
  'tour.keys.name.title': 'Name',
  'tour.keys.name.body': 'Pick a name you’ll recognize, such as “Local script”.',
  'tour.keys.provider.title': 'Provider',
  'tour.keys.provider.body': 'Choose which provider this key uses. The available groups below update to match.',
  'tour.keys.group.title': 'Group',
  'tour.keys.group.body': 'Pick an available group. The group sets which models you can call and the rate multiplier.',
  'tour.keys.submit.title': 'Create the key',
  'tour.keys.submit.body': 'Click “Create” to return to the key list; the new key appears first.',

  'tour.quickImport.title': 'Quick import',
  'tour.quickImport.body': 'Click “Quick import” on the key card to write the endpoint and key straight into your Agent.',
  'tour.quickImport.chooseTitle': 'Pick an Agent to import',
  'tour.quickImport.chooseBody': 'Choose the Agent or tool to write into and confirm the prompt. The endpoint and key are filled in for you.',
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
