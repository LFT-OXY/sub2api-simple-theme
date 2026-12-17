import { createI18n } from 'vue-i18n'
import { LOCALE_STORAGE_KEY } from './localeKey'
import { LOCALE_PACKS, localePacksForPath, type LocalePack } from './routePacks'

type LocaleCode = 'en' | 'zh'

type LocaleMessages = Record<string, any>

const LOCALE_KEY = LOCALE_STORAGE_KEY
const DEFAULT_LOCALE: LocaleCode = 'en'

/**
 * 首屏基础包只带所有页面共用 / 外壳用到的命名空间；
 * 路由专属的大命名空间在 packs/ 下按需加载（见 routePacks.ts）。
 */
const localeLoaders: Record<LocaleCode, () => Promise<{ default: LocaleMessages }>> = {
  en: () => import('./locales/en/core'),
  zh: () => import('./locales/zh/core')
}

/** 管理端 / 兜底用完整用户端语言包（包含所有路由专属命名空间）。 */
const fullLocaleLoaders: Record<LocaleCode, () => Promise<{ default: LocaleMessages }>> = {
  en: () => import('./locales/en'),
  zh: () => import('./locales/zh')
}

const packLoaders: Record<LocaleCode, Record<LocalePack, () => Promise<{ default: LocaleMessages }>>> = {
  en: {
    account: () => import('./locales/en/packs/account'),
    profile: () => import('./locales/en/packs/profile'),
    'admin-base': () => import('./locales/en/packs/admin-base'),
    keys: () => import('./locales/en/packs/keys'),
    usage: () => import('./locales/en/packs/usage'),
    dashboard: () => import('./locales/en/packs/dashboard'),
    monitor: () => import('./locales/en/packs/monitor'),
    payment: () => import('./locales/en/packs/payment'),
    'batch-image': () => import('./locales/en/packs/batch-image'),
    mcp: () => import('./locales/en/packs/mcp'),
    'key-usage': () => import('./locales/en/packs/key-usage'),
    setup: () => import('./locales/en/packs/setup'),
    affiliate: () => import('./locales/en/packs/affiliate'),
    redeem: () => import('./locales/en/packs/redeem'),
    legal: () => import('./locales/en/packs/legal'),
    'custom-page': () => import('./locales/en/packs/custom-page'),
    plaza: () => import('./locales/en/packs/plaza')
  },
  zh: {
    account: () => import('./locales/zh/packs/account'),
    profile: () => import('./locales/zh/packs/profile'),
    'admin-base': () => import('./locales/zh/packs/admin-base'),
    keys: () => import('./locales/zh/packs/keys'),
    usage: () => import('./locales/zh/packs/usage'),
    dashboard: () => import('./locales/zh/packs/dashboard'),
    monitor: () => import('./locales/zh/packs/monitor'),
    payment: () => import('./locales/zh/packs/payment'),
    'batch-image': () => import('./locales/zh/packs/batch-image'),
    mcp: () => import('./locales/zh/packs/mcp'),
    'key-usage': () => import('./locales/zh/packs/key-usage'),
    setup: () => import('./locales/zh/packs/setup'),
    affiliate: () => import('./locales/zh/packs/affiliate'),
    redeem: () => import('./locales/zh/packs/redeem'),
    legal: () => import('./locales/zh/packs/legal'),
    'custom-page': () => import('./locales/zh/packs/custom-page'),
    plaza: () => import('./locales/zh/packs/plaza')
  }
}

/**
 * 管理端文案单独成包，不进首屏。
 *
 * 管理端命名空间占整份语言包约七成（zh 约 121 kB gzip、en 约 110 kB）。
 * 首屏只带用户端会用到的一小部分（locales/<lang>/admin/base.ts），
 * 进入管理端路由时再深合并全量，普通用户完全不下这个包。
 */
const adminLocaleLoaders: Record<LocaleCode, () => Promise<{ default: LocaleMessages }>> = {
  en: () => import('./locales/en/admin'),
  zh: () => import('./locales/zh/admin')
}

function isLocaleCode(value: string): value is LocaleCode {
  return value === 'en' || value === 'zh'
}

function getDefaultLocale(): LocaleCode {
  const saved = localStorage.getItem(LOCALE_KEY)
  if (saved && isLocaleCode(saved)) {
    return saved
  }

  const browserLang = navigator.language.toLowerCase()
  if (browserLang.startsWith('zh')) {
    return 'zh'
  }

  return DEFAULT_LOCALE
}

export const i18n = createI18n({
  legacy: false,
  locale: getDefaultLocale(),
  fallbackLocale: DEFAULT_LOCALE,
  messages: {},
  // 禁用 HTML 消息警告 - 引导步骤使用富文本内容（driver.js 支持 HTML）
  // 这些内容是内部定义的，不存在 XSS 风险
  warnHtmlMessage: false
})

const loadedLocales = new Set<LocaleCode>()
const localeRequests = new Map<LocaleCode, Promise<void>>()
let i18nReady = false
const loadedAdminLocales = new Set<LocaleCode>()
const adminRequests = new Map<LocaleCode, Promise<boolean>>()
/** 是否请求过管理端文案（用于切语言时同步补载，避免管理端页面回退成 key） */
let adminMessagesRequested = false
const loadedFullLocales = new Set<LocaleCode>()
const fullRequests = new Map<LocaleCode, Promise<void>>()
const loadedPacks = new Set<string>()
const packRequests = new Map<string, Promise<void>>()

/**
 * 加载某语言的首屏基础文案。
 *
 * 并发安全：同一个语言只下载一次。这一点很关键——loadAdminMessages() 会先
 * 等基础包落地再合并管理端文案；如果两边各自加载，后完成的 setLocaleMessage
 * 会把已合并的管理端文案整包覆盖掉（首屏直开管理端时可能发生）。
 */
export async function loadLocaleMessages(locale: LocaleCode): Promise<void> {
  if (loadedLocales.has(locale)) {
    return
  }

  const pending = localeRequests.get(locale)
  if (pending) return pending

  const task = localeLoaders[locale]()
    .then((module) => {
      i18n.global.setLocaleMessage(locale, module.default)
      loadedLocales.add(locale)
    })
    .finally(() => {
      localeRequests.delete(locale)
    })

  localeRequests.set(locale, task)
  return task
}

/** 按需加载路由专属语言包（与路由 chunk 并行，挂载前完成）。 */
export async function loadLocalePacks(locale: LocaleCode, packs: readonly LocalePack[]): Promise<void> {
  if (!packs.length) return
  await loadLocaleMessages(locale)
  const loaders = packLoaders[locale]
  await Promise.all(packs.map(async (pack) => {
    const key = locale + ':' + pack
    if (loadedPacks.has(key)) return
    let pending = packRequests.get(key)
    if (!pending) {
      pending = loaders[pack]()
        .then((module) => {
          i18n.global.mergeLocaleMessage(locale, module.default)
          loadedPacks.add(key)
        })
        .finally(() => {
          packRequests.delete(key)
        })
      packRequests.set(key, pending)
    }
    await pending
  }))
}

/** 路由守卫调用：确保当前路径需要的语言包已合入当前语言。 */
export function ensureLocalePacksForPath(path: string, locale: LocaleCode = getLocale()): Promise<void> {
  const packs = localePacksForPath(path)
  if (!packs.length) return Promise.resolve()
  return loadLocalePacks(locale, packs).catch((error) => {
    console.error('[i18n] 路由语言包加载失败', error)
  })
}

/** 管理端 / 切语言兜底：合并完整用户端语言包（不含 admin，admin 全量随后单独合并）。 */
async function loadFullLocaleMessages(locale: LocaleCode): Promise<void> {
  if (loadedFullLocales.has(locale)) return
  const pending = fullRequests.get(locale)
  if (pending) return pending
  const task = fullLocaleLoaders[locale]()
    .then((module) => {
      const rest: LocaleMessages = { ...module.default }
      delete rest.admin
      i18n.global.mergeLocaleMessage(locale, rest)
      loadedFullLocales.add(locale)
      for (const pack of LOCALE_PACKS) loadedPacks.add(locale + ':' + pack)
    })
    .finally(() => {
      fullRequests.delete(locale)
    })
  fullRequests.set(locale, task)
  return task
}

/**
 * 按需加载当前语言的管理端全量文案并深合并。
 *
 * 幂等、并发安全；失败不抛出（返回 false）——管理端页面会显示 key，
 * 但不会因此白屏；切语言时据此保持原语言，避免切到一半缺文案。
 */
export async function loadAdminMessages(locale: LocaleCode = getLocale()): Promise<boolean> {
  adminMessagesRequested = true
  if (loadedAdminLocales.has(locale)) return true

  const pending = adminRequests.get(locale)
  if (pending) return pending

  const task: Promise<boolean> = (async () => {
    // 必须先把基础包落地：mergeLocaleMessage 之后若再执行 setLocaleMessage，
    // 已合并的管理端文案会被整包替换掉（直开 /admin 的启动竞态）。
    try {
      await loadLocaleMessages(locale)
      // 管理端页面也复用到用户端命名空间（keys / payment / channelMonitorV2 / onboarding…），
      // 统一补回完整用户端语言包，避免因路由拆分缺文案。
      await loadFullLocaleMessages(locale)
    } catch (error) {
      console.error('[i18n] 基础语言包加载失败', error)
      return false
    }

    return adminLocaleLoaders[locale]()
      .then((module) => {
        i18n.global.mergeLocaleMessage(locale, { admin: module.default })
        loadedAdminLocales.add(locale)
        return true
      })
      .catch((error) => {
        console.error('[i18n] 管理端语言包加载失败', error)
        return false
      })
      .finally(() => {
        adminRequests.delete(locale)
      })
  })()

  adminRequests.set(locale, task)
  return task
}

/**
 * 首屏基础文案是否已就绪。
 *
 * 首次导航与语言包并行下载，路由守卫里的页签标题在文案到位前不解析，
 * 避免先闪一串 key。标题随后由 App.vue 的 watcher 统一写入。
 */
export function isI18nReady(): boolean {
  return i18nReady
}

export async function initI18n(): Promise<void> {
  const current = getLocale()
  await loadLocaleMessages(current)
  document.documentElement.setAttribute('lang', current)
  i18nReady = true
}

export async function setLocale(locale: string): Promise<void> {
  if (!isLocaleCode(locale)) {
    return
  }

  await loadLocaleMessages(locale)

  // 管理端页面正在显示时，必须先把新语言的全量管理端文案合进来再切 locale：
  // 先切会按新语言重渲染一轮，而 admin.* 全量包还在下载，期间露出原始 key。
  // 加载失败就保持当前语言（半套文案比不切更糟），普通用户不受影响。
  if (adminMessagesRequested) {
    const adminReady = await loadAdminMessages(locale)
    if (!adminReady) return
  } else {
    // 普通页面切语言：当前路由专属语言包也要一起换，避免切完出现原始 key。
    const path = typeof window !== 'undefined' ? window.location.pathname : ''
    try {
      await loadLocalePacks(locale, localePacksForPath(path))
    } catch (error) {
      console.error('[i18n] 路由语言包加载失败', error)
    }
  }

  i18n.global.locale.value = locale
  localStorage.setItem(LOCALE_KEY, locale)
  document.documentElement.setAttribute('lang', locale)

  // 同步更新浏览器页签标题，使其跟随语言切换。
  // 这些依赖在仓库其它地方都是静态导入，这里再逐个动态 import 会让 Rollup 为每个模块
  // 报一条分包警告；统一收进一个只被本文件动态加载的模块。
  const { syncDocumentTitle } = await import('./syncDocumentTitle')
  syncDocumentTitle()
}

export function getLocale(): LocaleCode {
  const current = i18n.global.locale.value
  return isLocaleCode(current) ? current : DEFAULT_LOCALE
}

export const availableLocales = [
  { code: 'en', name: 'English', flag: '🇺🇸' },
  { code: 'zh', name: '中文', flag: '🇨🇳' }
] as const

export default i18n
