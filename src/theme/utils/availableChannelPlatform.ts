import type { UserChannelPlatformSection } from '@/api/channels'
import { getPlatformSpec } from '@/constants/platformCatalog'

/**
 * 后端部分国模分组（如 GM1/GM2/GM3）把 platform 配成了 openai。
 * 这类分组只能按实际支持的模型名识别，并归入“国模”筛选。
 */
const DOMESTIC_MODEL_PATTERN = /^(deepseek|kimi|moonshot|glm|zhipu|minimax|qwen|hunyuan|doubao|ernie|baichuan|step[-_]|spark|yi[-_])/i

export function isDomesticModelName(name: string): boolean {
  return DOMESTIC_MODEL_PATTERN.test(name.trim().replace(/^(?:\[[^\]]*]\s*)+/, ''))
}

export function isDomesticSection(section: UserChannelPlatformSection): boolean {
  if (getPlatformSpec(section.platform)?.cn_provider) return true
  if (section.groups.some(group => /\bGM\d*\b|国模/i.test(group.name))) return true
  if (!section.supported_models.length) return false
  return section.supported_models.every(model => isDomesticModelName(model.name))
}

/** GM 国模分组在接口里是 openai 平台，展示与筛选时归并为“国模”。 */
export function displayPlatform(section: UserChannelPlatformSection): string {
  return section.platform === 'openai' && isDomesticSection(section) ? 'domestic' : section.platform
}

export function formatRate(rate: number): string {
  return Number.isInteger(rate) ? String(rate) : String(Math.round(rate * 100) / 100)
}
