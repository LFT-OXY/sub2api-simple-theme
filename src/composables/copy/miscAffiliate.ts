import { createCopyComposable } from './miscShared'

type Dict = Record<string, string>

const zh: Dict = {
  "aff.inviteTitle": "你的邀请链接",
  "aff.transferTitle": "返利转余额",
  "aff.inviteesTitle": "已加入的朋友",
  "aff.inviteesEmpty": "还没有人通过你的链接注册，先把链接发出去吧。",
  "aff.errorTitle": "返利数据没加载出来",
  "aff.retry": "重新加载",
  "aff.emptyCta": "把链接发给朋友"
}

const en: Dict = {
  "aff.inviteTitle": "Your invite link",
  "aff.transferTitle": "Move rebate to balance",
  "aff.inviteesTitle": "Friends who joined",
  "aff.inviteesEmpty": "Nobody has joined through your link yet.",
  "aff.errorTitle": "Referral data did not load",
  "aff.retry": "Try again",
  "aff.emptyCta": "Share the link"
}

export function useMiscCopy() {
  return createCopyComposable(zh, en)
}
