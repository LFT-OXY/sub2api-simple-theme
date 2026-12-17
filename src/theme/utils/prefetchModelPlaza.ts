import { getModelPlaza, type ModelPlazaResponse } from '@/api/modelPlaza'
import { prefetchedOr } from './apiPrefetch'

// 路由 chunk 一加载就开始取首屏数据（早于组件挂载），减少数据型 LCP 的等待。
let initial: Promise<ModelPlazaResponse> | null =
  prefetchedOr<ModelPlazaResponse>('/model-plaza', () => getModelPlaza()) ?? getModelPlaza()
if (initial) void initial.catch(() => {})

export function takeInitialModelPlaza(): Promise<ModelPlazaResponse> {
  const request = initial ?? prefetchedOr<ModelPlazaResponse>('/model-plaza', () => getModelPlaza()) ?? getModelPlaza()
  initial = null
  return request
}
