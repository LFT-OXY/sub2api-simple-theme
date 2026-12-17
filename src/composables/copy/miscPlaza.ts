import { createCopyComposable } from './miscShared'

type Dict = Record<string, string>

const zh: Dict = {
  "plaza.filterCollapsed": "按条件挑一挑",
  "plaza.anonymousHint": "未登录也能看价格；登录后显示你的专属倍率。",
  "plaza.backDashboard": "回到控制台",
  "plaza.login": "登录",
  "plaza.filter.platform": "厂商",
  "plaza.filter.group": "分组",
  "plaza.filter.rate": "倍率",
  "plaza.filter.search": "搜索",
  "plaza.searchPlaceholder": "搜模型名，例如 claude",
  "plaza.empty": "这个筛选下还没有模型，换个条件试试。",
  "plaza.emptySearch": "没有匹配的模型，换个关键词试试。",
  "plaza.loadFailed": "价格暂时取不到，稍后刷新一下。",
  "plaza.disabledTitle": "模型广场暂未启用",
  "plaza.disabledBody": "站点管理员启用模型广场后，这里会显示模型和分组价格。",
  "plaza.unit": "每百万 Token",
  "plaza.price.input": "输入",
  "plaza.price.output": "输出",
  "plaza.price.cache": "缓存",
  "plaza.price.cacheWrite": "缓存写入",
  "plaza.price.cacheRead": "缓存读取",
  "plaza.price.rate": "倍率",
  "plaza.note": "价格说明",
  "plaza.modelCount": "个模型",
  "plaza.filterTitle": "筛选条件",
  "plaza.statGroups": "分组",
  "plaza.statModels": "模型",
  "action.retry": "重新加载",
  "action.clearFilters": "清除筛选",
  "action.clearSearch": "清除搜索",
  "action.goHome": "回到首页"
}

const en: Dict = {
  "plaza.filterCollapsed": "Narrow it down",
  "plaza.anonymousHint": "Prices are public. Sign in to see your own multiplier.",
  "plaza.backDashboard": "Back to console",
  "plaza.login": "Sign in",
  "plaza.filter.platform": "Vendor",
  "plaza.filter.group": "Group",
  "plaza.filter.rate": "Rate",
  "plaza.filter.search": "Search",
  "plaza.searchPlaceholder": "Search models, e.g. claude",
  "plaza.empty": "Nothing here with these filters. Try another combination.",
  "plaza.emptySearch": "No model matches that name.",
  "plaza.loadFailed": "Prices are unavailable right now. Try refreshing.",
  "plaza.disabledTitle": "Model Plaza is disabled",
  "plaza.disabledBody": "Models and group prices will appear here when the site administrator enables Model Plaza.",
  "plaza.unit": "per 1M tokens",
  "plaza.price.input": "Input",
  "plaza.price.output": "Output",
  "plaza.price.cache": "Cache",
  "plaza.price.cacheWrite": "Cache Write",
  "plaza.price.cacheRead": "Cache Read",
  "plaza.price.rate": "Rate",
  "plaza.note": "Pricing notes",
  "plaza.modelCount": "models",
  "plaza.filterTitle": "Filters",
  "plaza.statGroups": "Groups",
  "plaza.statModels": "Models",
  "action.retry": "Reload",
  "action.clearFilters": "Clear filters",
  "action.clearSearch": "Clear search",
  "action.goHome": "Go home"
}

export function useMiscCopy() {
  return createCopyComposable(zh, en)
}
