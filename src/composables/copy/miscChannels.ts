import { createCopyComposable } from './miscShared'

type Dict = Record<string, string>

const zh: Dict = {
  "action.retry": "重新加载",
  "action.clearFilters": "清除筛选",
  "action.clearSearch": "清除搜索",
  "action.goHome": "回到首页",
  "ch.refresh": "刷新",
  "ch.loadFailed": "渠道信息没加载出来",
}

const en: Dict = {
  "action.retry": "Reload",
  "action.clearFilters": "Clear filters",
  "action.clearSearch": "Clear search",
  "action.goHome": "Go home",
  "ch.refresh": "Refresh",
  "ch.loadFailed": "Channels did not load",
}

export function useMiscCopy() {
  return createCopyComposable(zh, en)
}
