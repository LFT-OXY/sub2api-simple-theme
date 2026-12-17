import { createCopyComposable } from './miscShared'

type Dict = Record<string, string>

const zh: Dict = {
  "action.retry": "重新加载",
  "action.clearFilters": "清除筛选",
  "action.clearSearch": "清除搜索",
  "action.goHome": "回到首页",
  "ch.platforms": "个平台",
  "ch.groups": "个分组",
  "ch.models": "个模型",
  "ch.eyebrow": "可用渠道",
  "ch.title": "你能走哪些线路",
  "ch.lede": "按渠道、平台和分组列出当前可用的模型与你实际生效的倍率。",
  "ch.search": "搜渠道、平台或模型",
  "ch.empty": "没有匹配的渠道。",
  "ch.refresh": "刷新",
  "ch.loadFailed": "渠道信息没加载出来",
  "ch.statChannels": "渠道",
  "ch.statPlatforms": "平台",
  "ch.statModels": "模型",
  "ch.clearSearch": "清除搜索"
}

const en: Dict = {
  "action.retry": "Reload",
  "action.clearFilters": "Clear filters",
  "action.clearSearch": "Clear search",
  "action.goHome": "Go home",
  "ch.platforms": "platforms",
  "ch.groups": "groups",
  "ch.models": "models",
  "ch.eyebrow": "Available channels",
  "ch.title": "Routes you can take",
  "ch.lede": "Channels, platforms and groups you can use, with the multiplier that actually applies to you.",
  "ch.search": "Search channel, platform or model",
  "ch.empty": "No matching channels.",
  "ch.refresh": "Refresh",
  "ch.loadFailed": "Channels did not load",
  "ch.statChannels": "Channels",
  "ch.statPlatforms": "Platforms",
  "ch.statModels": "Models",
  "ch.clearSearch": "Clear search"
}

export function useMiscCopy() {
  return createCopyComposable(zh, en)
}
