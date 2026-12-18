import { computed } from 'vue'
import { useI18n } from 'vue-i18n'

export type Dict = Record<string, string>

/** 文案字典工厂：每个页面只打包自己用到的 copy 域，避免整份 misc 字典进首屏。 */
export function createCopyComposable(zh: Dict, en: Dict) {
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
