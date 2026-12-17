import { createCopyComposable } from './miscShared'

type Dict = Record<string, string>

const zh: Dict = {
  "aff.eyebrow": "邀请返利",
  "aff.title": "把你的链接给朋友",
  "aff.lede": "朋友通过你的链接注册并消费，你拿一部分返利，随时可以转成余额。",
  "aff.inviteTitle": "你的邀请链接",
  "aff.transferTitle": "返利转余额",
  "aff.inviteesTitle": "已加入的朋友",
  "aff.inviteesEmpty": "还没有人通过你的链接注册，先把链接发出去吧。",
  "aff.ledeShort": "朋友消费，你拿返利。",
  "aff.errorTitle": "返利数据没加载出来",
  "aff.retry": "重新加载",
  "aff.emptyCta": "把链接发给朋友"
}

const en: Dict = {
  "aff.eyebrow": "Referrals",
  "aff.title": "Share your link",
  "aff.lede": "When a friend signs up through your link and spends, you earn a cut that can be moved to balance anytime.",
  "aff.inviteTitle": "Your invite link",
  "aff.transferTitle": "Move rebate to balance",
  "aff.inviteesTitle": "Friends who joined",
  "aff.inviteesEmpty": "Nobody has joined through your link yet.",
  "aff.ledeShort": "Friends spend, you earn a cut.",
  "aff.errorTitle": "Referral data did not load",
  "aff.retry": "Try again",
  "aff.emptyCta": "Share the link"
}

export function useMiscCopy() {
  return createCopyComposable(zh, en)
}
