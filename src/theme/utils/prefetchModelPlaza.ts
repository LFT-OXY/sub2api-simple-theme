import type { ModelPlazaResponse } from '@/api/modelPlaza'
import { prefetchedOr } from '@/utils/apiPrefetch'

// 首屏数据由 index.html 原生 fetch 预取；只有预取不存在/失败时才按需加载 API 模块（axios 不进首屏）。
function loadFromApi(): Promise<ModelPlazaResponse> {
  return import('@/api/modelPlaza').then((mod) => mod.getModelPlaza())
}

function start(): Promise<ModelPlazaResponse> {
  return prefetchedOr<ModelPlazaResponse>('/model-plaza', loadFromApi) ?? loadFromApi()
}

// 路由 chunk 一加载就开始取首屏数据（早于组件挂载），减少数据型 LCP 的等待。
let initial: Promise<ModelPlazaResponse> | null = start()
if (initial) void initial.catch(() => {})

export function takeInitialModelPlaza(): Promise<ModelPlazaResponse> {
  const request = initial ?? start()
  initial = null
  return request
}
