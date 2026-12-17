/**
 * 首屏接口预取缓存
 *
 * index.html 在解析阶段就按当前路由发起首屏主数据请求（与入口 JS/CSS 并行），
 * 路由 chunk 加载后通过这里复用结果；预取不存在或失败时回退到正常接口调用。
 */
interface PrefetchWindow extends Window {
  __API_PREFETCH__?: Record<string, Promise<unknown> | undefined>
}

export function prefetchedOr<T>(path: string, fallback: () => Promise<T>): Promise<T> | null {
  if (typeof window === 'undefined') return null
  const pending = (window as PrefetchWindow).__API_PREFETCH__?.[path]
  if (!pending) return null
  return pending.then((data) => (data != null ? (data as T) : fallback()))
}
