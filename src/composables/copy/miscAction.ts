import { createCopyComposable } from './miscShared'

type Dict = Record<string, string>

const zh: Dict = {
  "action.retry": "重新加载",
  "action.clearFilters": "清除筛选",
  "action.clearSearch": "清除搜索",
  "action.goHome": "回到首页"
}

const en: Dict = {
  "action.retry": "Reload",
  "action.clearFilters": "Clear filters",
  "action.clearSearch": "Clear search",
  "action.goHome": "Go home"
}

export function useMiscCopy() {
  return createCopyComposable(zh, en)
}
