/**
 * 网页字体加载
 *
 * 三套可变字体（Inter / Space Grotesk / JetBrains Mono）拉丁子集合计约 110 kB。
 * - 桌面端：首帧前加载完成，保证品牌字体首屏一致、不会在加载后交换导致 LCP 被重置；
 * - 移动端：不补载网页字体，直接用系统字体栈。实测首屏后再补载会触发换字体回流
 *   （监控页等产生 CLS），而且慢网下白耗 100+ kB 流量。
 */
import interLatin from '@fontsource-variable/inter/files/inter-latin-wght-normal.woff2?url'
import spaceGroteskLatin from '@fontsource-variable/space-grotesk/files/space-grotesk-latin-wght-normal.woff2?url'
import jetbrainsMonoLatin from '@fontsource-variable/jetbrains-mono/files/jetbrains-mono-latin-wght-normal.woff2?url'

type FontDef = { family: string; url: string; weight: string }

const FONTS: FontDef[] = [
  { family: 'Inter Variable', url: interLatin, weight: '100 900' },
  { family: 'Space Grotesk Variable', url: spaceGroteskLatin, weight: '300 700' },
  { family: 'JetBrains Mono Variable', url: jetbrainsMonoLatin, weight: '100 800' },
]

function buildFace(def: FontDef, display: FontDisplay): FontFace {
  return new FontFace(def.family, `url("${def.url}") format("woff2")`, {
    weight: def.weight,
    style: 'normal',
    display,
  })
}

let loadedNow = false

/** 桌面端：挂载前加载完字体并加入文档，首帧即可使用。 */
export async function loadWebFontsNow(): Promise<void> {
  if (typeof window === 'undefined' || typeof FontFace === 'undefined') return
  loadedNow = true
  await Promise.all(FONTS.map(async (def) => {
    try {
      const face = buildFace(def, 'swap')
      await face.load()
      document.fonts.add(face)
    } catch {
      // 加载失败保留 CSS 里的系统回退字体
    }
  }))
}

let scheduled = false

/** 桌面端首帧前已加载则不再处理；移动端不补载，避免换字体导致 CLS。 */
export function scheduleWebFonts(): void {
  if (loadedNow || scheduled || typeof window === 'undefined' || typeof FontFace === 'undefined') return
  if (!window.matchMedia?.('(min-width: 768px)').matches) return
  scheduled = true

  const load = () => {
    for (const def of FONTS) {
      try {
        const face = buildFace(def, 'optional')
        void face.load().then((loaded) => document.fonts.add(loaded)).catch(() => {})
      } catch {
        // 字体加载失败时保留 CSS 里的系统回退字体
      }
    }
  }

  const start = () => {
    const idle = window.requestIdleCallback
    if (typeof idle === 'function') idle(load, { timeout: 1200 })
    else load()
  }

  const afterLoad = () => window.setTimeout(start, 300)
  if (document.readyState === 'complete') afterLoad()
  else window.addEventListener('load', afterLoad, { once: true })
}
