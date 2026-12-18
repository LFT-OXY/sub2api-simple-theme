/**
 * Auth 页面文案
 * 只改这个文件里的内容；不要动 src/i18n/locales 下的既有 key。
 */
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'

type Dict = Record<string, string>

const zh: Dict = {
  'auth.tab.login': '登录',
  'auth.tab.register': '注册',
  // 登录
  'auth.login.or': '或者用这些方式',
  'auth.login.submit': '登录',
  'auth.login.submitting': '正在登录…',
  'auth.login.passkey': '用通行密钥登录',
  'auth.login.passkeyBusy': '正在验证…',
  'auth.login.rememberAccount': '记住账号',

  // 注册

  // 注册关闭
  'auth.closed.title': '现在还不能开新账号',
  'auth.closed.lede': '自助注册暂时关闭，已有账号照常使用。',

  // 找回 / 重置密码

  // 邮箱验证

  // 回调页通用
  'auth.callback.working': '正在接通',
  'auth.callback.failed': '这一步没走通',
  'auth.callback.failedHint': '可以回到登录页重试一次。',

  // 通用小字
}

const en: Dict = {
  'auth.tab.login': 'Sign in',
  'auth.tab.register': 'Sign up',
  'auth.login.or': 'or continue with',
  'auth.login.submit': 'Sign in',
  'auth.login.submitting': 'Signing in…',
  'auth.login.passkey': 'Sign in with a passkey',
  'auth.login.passkeyBusy': 'Verifying…',
  'auth.login.rememberAccount': 'Remember account',


  'auth.closed.title': 'New sign-ups are paused',
  'auth.closed.lede': 'Self-service sign-up is paused. Existing accounts keep working.',



  'auth.callback.working': 'Connecting',
  'auth.callback.failed': 'That step did not go through',
  'auth.callback.failedHint': 'Head back to sign in and try once more.',

}

export function useAuthCopy() {
  const i18n = useI18n() as unknown as { locale?: { value?: string } | string }
  const dict = computed<Dict>(() => {
    const raw = i18n && typeof i18n.locale === 'object' && i18n.locale !== null ? i18n.locale.value : i18n?.locale
    const lang = String(raw ?? 'zh').toLowerCase()
    return lang.startsWith('zh') ? zh : en
  })
  const c = (key: string) => dict.value[key] ?? zh[key] ?? key
  return { c }
}