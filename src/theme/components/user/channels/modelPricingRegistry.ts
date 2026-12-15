/** 让同一页面上的多个模型定价浮层共享「同时只开一个」的状态。 */
export interface ModelPricingHandle {
  close: () => void
}

let activePreview: ModelPricingHandle | null = null
let activePinned: ModelPricingHandle | null = null

export function isOtherModelPricingPinned(handle: ModelPricingHandle): boolean {
  return activePinned !== null && activePinned !== handle
}

export function openModelPricingPreview(handle: ModelPricingHandle): boolean {
  if (activePinned && activePinned !== handle) return false
  if (activePreview && activePreview !== handle) activePreview.close()
  activePreview = handle
  return true
}

export function closeModelPricingPreview(handle: ModelPricingHandle): void {
  if (activePreview === handle) activePreview = null
}

export function pinModelPricing(handle: ModelPricingHandle): void {
  if (activePinned && activePinned !== handle) activePinned.close()
  if (activePreview && activePreview !== handle) activePreview.close()
  activePinned = handle
  activePreview = null
}

export function unpinModelPricing(handle: ModelPricingHandle): void {
  if (activePinned === handle) activePinned = null
}
