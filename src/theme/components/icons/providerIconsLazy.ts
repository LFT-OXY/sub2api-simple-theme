/**
 * 供应商图标数据的按需加载层。
 *
 * 完整 SVG 路径约 40 kB（gzip ~14 kB），但首屏通常只需要很少几个图标，
 * 且图标尺寸固定（不参与布局），因此等首帧绘制完成后再加载数据；加载前
 * 组件显示等尺寸的字母占位，不会造成布局偏移。
 */
import { ref } from 'vue'
import type { ProviderIconData } from './providerIcons'
// 本模块私有的首帧后延迟实现（内联避免共享 afterPaint 小块在首屏多占一条连接）。
function afterFirstPaint(delay = 250): Promise<void> {
  if (typeof window === 'undefined') return Promise.resolve()
  return new Promise((resolve) => {
    window.requestAnimationFrame(() => { window.setTimeout(resolve, delay) })
  })
}

export type { ProviderIconData }

const PROVIDER_ICON_ALIASES: Record<string, string> = {
  anthropic: 'claude',
}

const icons = ref<Record<string, ProviderIconData> | null>(null)
let loadPromise: Promise<void> | null = null

export function ensureProviderIcons(): Promise<void> {
  if (!loadPromise) {
    loadPromise = afterFirstPaint(120)
      .then(() => import('./providerIcons'))
      .then((mod) => { icons.value = mod.PROVIDER_ICONS })
      .catch(() => {})
  }
  return loadPromise
}

export function getProviderIcon(name: string | null | undefined): ProviderIconData | null {
  const data = icons.value
  if (!name || !data) return null
  const key = PROVIDER_ICON_ALIASES[name] ?? name
  return data[key] ?? null
}

export function relativeLuminance(hex: string): number | null {
  const match = /^#?([0-9a-f]{6})$/i.exec(hex.trim())
  if (!match) return null
  const value = Number.parseInt(match[1], 16)
  const channels = [(value >> 16) & 255, (value >> 8) & 255, value & 255].map((channel) => {
    const s = channel / 255
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2]
}

export function needsLightIconInDark(color: string | null | undefined): boolean {
  if (!color) return false
  const luminance = relativeLuminance(color)
  return luminance !== null && luminance < 0.12
}
