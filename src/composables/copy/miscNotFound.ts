import { createCopyComposable } from './miscShared'

type Dict = Record<string, string>

const zh: Dict = {
  "nf.path": "当前地址",
  "nf.eyebrow": "404",
  "nf.title": "这条路走丢了",
  "nf.lede": "页面可能被移动、改名，或者从来没存在过。",
  "nf.toDashboard": "回到控制台",
  "nf.toHome": "回到首页",
  "nf.back": "返回上一页",
  "nf.help": "如果是从别人的链接点进来的，可以把当前地址发给我们看看。"
}

const en: Dict = {
  "nf.path": "Current URL",
  "nf.eyebrow": "404",
  "nf.title": "This path went missing",
  "nf.lede": "The page moved, was renamed, or never existed.",
  "nf.toDashboard": "Back to console",
  "nf.toHome": "Go home",
  "nf.back": "Go back",
  "nf.help": "Arrived from someone else's link? Send us the URL and we will take a look."
}

export function useMiscCopy() {
  return createCopyComposable(zh, en)
}
