import { onBeforeUnmount, onMounted, ref, type Ref } from 'vue'
// 本模块私有的首帧后延迟实现（内联避免共享 afterPaint 小块在首屏多占一条连接）。
function afterFirstPaint(delay = 250): Promise<void> {
  if (typeof window === 'undefined') return Promise.resolve()
  return new Promise((resolve) => {
    window.requestAnimationFrame(() => { window.setTimeout(resolve, delay) })
  })
}

/**
 * 首帧之后、元素接近视口时才挂载重型区块。
 *
 * 作用：把首屏下方/折叠内的组件从页面路由 chunk 里拆成独立异步 chunk，
 * 并确保动态 import 发生在首次绘制之后（不会进入 FCP 关键路径）。
 */
export function useDeferredMount<T extends Element>(options: { rootMargin?: string; delay?: number } = {}) {
  const target = ref<T | null>(null) as Ref<T | null>
  const mounted = ref(false)
  let observer: IntersectionObserver | null = null
  let disposed = false

  function cleanup() {
    observer?.disconnect()
    observer = null
  }

  function arm() {
    if (disposed || mounted.value) return
    const el = target.value
    if (!el || typeof IntersectionObserver === 'undefined') {
      mounted.value = true
      return
    }
    observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) {
        mounted.value = true
        cleanup()
      }
    }, { rootMargin: options.rootMargin ?? '80px 0px' })
    observer.observe(el)
  }

  function mountNow() {
    mounted.value = true
    cleanup()
  }

  onMounted(() => {
    void afterFirstPaint(options.delay ?? 0).then(arm)
  })
  onBeforeUnmount(() => {
    disposed = true
    cleanup()
  })

  return { target, mounted, mountNow }
}
