/**
 * 把 API 模块包装成按需加载的代理：只有真正调用方法时才下载对应模块。
 * 用于用户交互触发的操作，避免把 axios 等运行时带进首屏关键路径。
 */
export function lazyApi<T extends object>(loader: () => Promise<T>): T {
  return new Proxy({} as T, {
    get(_target, prop) {
      return (...args: unknown[]) => loader().then((api) => {
        const fn = (api as Record<string | symbol, unknown>)[prop]
        if (typeof fn !== 'function') throw new TypeError('API method missing: ' + String(prop))
        return fn.apply(api, args)
      })
    },
  })
}
