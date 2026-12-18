import { createCopyComposable } from './miscShared'

type Dict = Record<string, string>

const zh: Dict = {
  "action.retry": "重新加载",
  "action.clearFilters": "清除筛选",
  "action.clearSearch": "清除搜索",
  "action.goHome": "回到首页",
  "status.overallOk": "全部正常",
  "status.overallDegraded": "有渠道在波动",
  "status.autoRefresh": "自动刷新",
  "status.channel": "渠道",
  "status.state": "状态",
  "status.checkedAt": "最近检测",
  "status.availability": "可用率",
  "status.badgeOk": "正常",
  "status.badgeWarn": "降级",
  "status.badgeBad": "异常",
  "status.win7d": "近 7 天",
  "status.empty": "暂时没有可展示的渠道。",
  "status.loadFailed": "渠道状态加载失败，请稍后重试。",
  "status.detail": "详情",
  "status.legendOk": "正常",
  "status.legendWarn": "波动",
  "status.legendFail": "异常",
  "status.pause": "暂停",
  "status.resume": "继续",
  "status.statChannels": "渠道",
  "status.statOk": "正常",
  "status.statLatency": "平均延迟",
  "status.detailOverall": "整体状态",
  "status.detailLatestLatency": "最新延迟",
  "status.detailAvgLatency": "7 天平均延迟"
}

const en: Dict = {
  "action.retry": "Reload",
  "action.clearFilters": "Clear filters",
  "action.clearSearch": "Clear search",
  "action.goHome": "Go home",
  "status.overallOk": "All operational",
  "status.overallDegraded": "Some channels are unstable",
  "status.autoRefresh": "Auto refresh",
  "status.channel": "Channel",
  "status.state": "State",
  "status.checkedAt": "Last check",
  "status.availability": "Availability",
  "status.badgeOk": "OK",
  "status.badgeWarn": "Degraded",
  "status.badgeBad": "Down",
  "status.win7d": "7d",
  "status.empty": "No channels to show right now.",
  "status.loadFailed": "Failed to load channel status. Please try again.",
  "status.detail": "Detail",
  "status.legendOk": "OK",
  "status.legendWarn": "Degraded",
  "status.legendFail": "Down",
  "status.pause": "Pause",
  "status.resume": "Resume",
  "status.statChannels": "Channels",
  "status.statOk": "Operational",
  "status.statLatency": "Avg latency",
  "status.detailOverall": "Overall status",
  "status.detailLatestLatency": "Latest latency",
  "status.detailAvgLatency": "7d avg latency"
}

export function useMiscCopy() {
  return createCopyComposable(zh, en)
}
