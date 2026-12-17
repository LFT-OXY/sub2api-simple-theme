/**
 * 首屏接口预取缓存
 *
 * index.html 在解析阶段就按当前路由发起首屏主数据请求（与入口 JS/CSS 并行），
 * 路由 chunk 加载后通过这里复用结果；预取不存在或失败时回退到正常接口调用。
 */
interface PrefetchWindow extends Window {
  __API_PREFETCH__?: Record<string, Promise<unknown> | undefined>
  __API_PREFETCH_RESOLVED__?: Record<string, unknown>
}

export function prefetchedPending<T>(path: string): Promise<T | null> | null {
  if (typeof window === 'undefined') return null
  const pending = (window as PrefetchWindow).__API_PREFETCH__?.[path]
  return pending ? (pending as Promise<T | null>) : null
}

export function prefetchedOr<T>(path: string, fallback: () => Promise<T>): Promise<T> | null {
  if (typeof window === 'undefined') return null
  const pending = (window as PrefetchWindow).__API_PREFETCH__?.[path]
  if (!pending) return null
  return pending.then((data) => (data != null ? (data as T) : fallback()))
}

/** 已经解析完成的预取结果可直接同步读取，用于首帧前初始化状态，避免挂载后二次更新。 */
export function prefetchedSync<T>(path: string): T | undefined {
  if (typeof window === 'undefined') return undefined
  const value = (window as PrefetchWindow).__API_PREFETCH_RESOLVED__?.[path]
  return value == null ? undefined : (value as T)
}
