import { createCopyComposable } from './miscShared'

type Dict = Record<string, string>

const zh: Dict = {
  "action.retry": "重新加载",
  "action.clearFilters": "清除筛选",
  "action.clearSearch": "清除搜索",
  "action.goHome": "回到首页",
  "legal.eyebrow": "条款与政策",
  "legal.toc": "本页目录",
  "legal.readingHint": "正文按阅读宽度排版，建议从上往下读。",
  "legal.backHome": "回到首页",
  "legal.login": "登录",
  "legal.loadFailed": "文档没加载出来",
  "legal.retryLater": "稍后刷新再试一次。",
  "legal.notFound": "找不到这份文档",
  "legal.notFoundDescription": "链接里的文档可能已经改名或下线。",
  "legal.empty": "这份文档还没有内容。"
}

const en: Dict = {
  "action.retry": "Reload",
  "action.clearFilters": "Clear filters",
  "action.clearSearch": "Clear search",
  "action.goHome": "Go home",
  "legal.eyebrow": "Terms & policies",
  "legal.toc": "On this page",
  "legal.readingHint": "Set to a comfortable reading width. Read top to bottom.",
  "legal.backHome": "Home",
  "legal.login": "Sign in",
  "legal.loadFailed": "The document did not load",
  "legal.retryLater": "Refresh and try again in a moment.",
  "legal.notFound": "Document not found",
  "legal.notFoundDescription": "The link may point at a document that was renamed or retired.",
  "legal.empty": "This document is empty."
}

export function useMiscCopy() {
  return createCopyComposable(zh, en)
}
