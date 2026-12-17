/**
 * 轻量 vue-i18n 兼容子集（仅保留本项目用到的能力）。
 *
 * 项目只需 createI18n / useI18n / $t 以及 set/mergeLocaleMessage、locale、te、n：
 * 运行时字符串插值 + 简单复数 + Intl.NumberFormat。替换完整 vue-i18n 运行时后
 * 首屏可省下约 20 kB gzip（每页都会加载的 vendor-i18n）。
 */
import { ref, type Ref } from 'vue'

type Messages = Record<string, unknown>
type Params = Record<string, unknown> | unknown[] | undefined

interface I18nOptions {
  legacy?: boolean
  locale?: string
  fallbackLocale?: string
  messages?: Record<string, Messages>
  warnHtmlMessage?: boolean
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function deepAssign(target: Record<string, unknown>, source: Record<string, unknown>): void {
  for (const key of Object.keys(source)) {
    const next = source[key]
    const current = target[key]
    if (isPlainObject(next) && isPlainObject(current)) deepAssign(current, next)
    else target[key] = next
  }
}

function resolveRaw(messages: Record<string, Messages>, locale: string, key: string): string | undefined {
  const localeMessages = messages[locale]
  if (!localeMessages) return undefined
  if (typeof localeMessages[key] === 'string') return localeMessages[key] as string
  const parts = key.split('.')
  let current: unknown = localeMessages
  for (const part of parts) {
    if (!isPlainObject(current) || !(part in current)) return undefined
    current = current[part]
  }
  return typeof current === 'string' ? current : undefined
}

function interpolate(template: string, params: Params): string {
  if (params == null || typeof params !== 'object' || !template.includes('{')) return template
  const list = Array.isArray(params) ? params : null
  return template.replace(/\{([^{}\s]+)\}/g, (match, name: string) => {
    if (list) {
      const index = Number(name)
      if (Number.isInteger(index) && index >= 0 && index < list.length) {
        const value = list[index]
        return value == null ? '' : String(value)
      }
      return match
    }
    if (Object.prototype.hasOwnProperty.call(params, name)) {
      const value = (params as Record<string, unknown>)[name]
      return value == null ? '' : String(value)
    }
    return match
  })
}

function pluralize(message: string, params: Params): string {
  if (!message.includes('|') || params == null || typeof params !== 'object' || Array.isArray(params)) return message
  const count = (params as Record<string, unknown>).count ?? (params as Record<string, unknown>).n
  if (typeof count !== 'number') return message
  const forms = message.split('|')
  if (forms.length < 2) return message
  const index = forms.length === 2 ? (count === 1 ? 0 : 1) : (count === 0 ? 0 : count === 1 ? 1 : 2)
  return forms[Math.min(index, forms.length - 1)].trim()
}

function createInstance(options: I18nOptions = {}) {
  const fallbackLocale = options.fallbackLocale || 'en'
  const locale = ref<string>(options.locale || fallbackLocale)
  const messages: Record<string, Messages> = {}
  if (options.messages) {
    for (const [code, bundle] of Object.entries(options.messages)) {
      messages[code] = { ...(bundle || {}) }
    }
  }
  const revision = ref(0)
  const cache = new Map<string, string | undefined>()
  let numberFormats = new Map<string, Intl.NumberFormat>()

  const clearCache = () => {
    cache.clear()
    numberFormats = new Map()
  }

  const lookup = (loc: string, key: string): string | undefined => {
    const cacheKey = loc + '\u0001' + key
    if (cache.has(cacheKey)) return cache.get(cacheKey)
    const raw = resolveRaw(messages, loc, key)
    cache.set(cacheKey, raw)
    return raw
  }

  const t = (key: string, params?: Params): string => {
    const loc = locale.value
    revision.value
    if (typeof key !== 'string') return String(key ?? '')
    let raw = lookup(loc, key)
    if (raw === undefined && fallbackLocale && fallbackLocale !== loc) raw = lookup(fallbackLocale, key)
    if (raw === undefined) return key
    return interpolate(pluralize(raw, params), params)
  }

  const te = (key: string, loc?: string): boolean => {
    const target = typeof loc === 'string' ? loc : locale.value
    return lookup(target, key) !== undefined
  }

  const tm = (key: string, loc?: string): unknown => {
    const target = typeof loc === 'string' ? loc : locale.value
    const raw = lookup(target, key)
    return raw === undefined ? {} : raw
  }

  const n = (value: number, numberOptions?: Intl.NumberFormatOptions): string => {
    const loc = locale.value
    const formatKey = loc + '\u0001' + JSON.stringify(numberOptions || {})
    let formatter = numberFormats.get(formatKey)
    if (!formatter) {
      try {
        formatter = new Intl.NumberFormat(loc, numberOptions)
      } catch {
        formatter = new Intl.NumberFormat(fallbackLocale, numberOptions)
      }
      numberFormats.set(formatKey, formatter)
    }
    return formatter.format(Number(value))
  }

  const setLocaleMessage = (code: string, message: Messages): void => {
    messages[code] = message
    revision.value += 1
    clearCache()
  }

  const mergeLocaleMessage = (code: string, message: Messages): void => {
    if (!messages[code]) messages[code] = {}
    deepAssign(messages[code] as Record<string, unknown>, message as Record<string, unknown>)
    revision.value += 1
    clearCache()
  }

  const global = {
    locale,
    messages,
    t,
    te,
    tm,
    n,
    setLocaleMessage,
    mergeLocaleMessage,
  }

  return {
    global,
    mode: 'composition',
    install(app: { config: { globalProperties: Record<string, unknown> } }) {
      app.config.globalProperties.$t = t
      app.config.globalProperties.$te = te
      app.config.globalProperties.$tm = tm
      app.config.globalProperties.$n = n
      app.config.globalProperties.$i18n = global
    },
  }
}

type I18nInstance = ReturnType<typeof createInstance>
let active: I18nInstance | null = null
const dormantLocale: Ref<string> = ref('en')

export function createI18n(options: I18nOptions = {}): I18nInstance {
  const instance = createInstance(options)
  active = instance
  return instance
}

export function useI18n() {
  const i18n = active
  if (!i18n) {
    return {
      t: (key: string) => key,
      te: () => false,
      tm: () => ({}),
      n: (value: number) => String(value),
      locale: dormantLocale,
    }
  }
  return i18n.global
}

export default { createI18n, useI18n }
