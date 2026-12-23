/**
 * Billing 页面文案（用量 / 套餐 / 结账 / 兑换 / 支付结果）
 * 只改这个文件里的内容；不要动 src/i18n/locales 下的既有 key。
 * 这里只放「标题 / 引言 / 空状态 / 分区标签」等新增的展示性文字；
 * 表单标签、按钮、金额单位、错误提示仍走既有 i18n key，保证行为与语义不变。
 */
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'

type Dict = Record<string, string>

const zh: Dict = {
  // ── 用量（消费账单）────────────────────────────
  'usage.title': '这个区间，你花了多少',
  'usage.range.today': '今天',
  'usage.range.24h': '24 小时',
  'usage.range.7d': '近 7 天',
  'usage.range.custom': '自定义',
  'usage.sum.spend': '实际花费',
  'usage.sum.standard': '标准价',
  'usage.sum.requests': '调用次数',
  'usage.sum.tokens': 'Token 总量',
  'usage.sum.avgCost': '每次平均',
  'usage.sum.avgLatency': '平均耗时',
  'usage.sum.perCall': '次',
  'usage.logs.title': '调用明细',
  'usage.logs.empty': '这段时间还没有调用记录。',
  'usage.logs.emptyHint': '创建 API 密钥并发出第一个请求后，这里会开始记账。',
  'usage.logs.emptyCta': '去创建 API 密钥',
  'usage.logs.newest': '最新在前',
  'usage.logs.oldest': '最早在前',
  'usage.logs.colSettings': '显示字段',
  'usage.filters.title': '筛选',
  // ── 单笔调用详情 ─────────────────────────────
  'usage.errorTitle': '账单没读出来',
  'usage.errorBody': '网络或服务出了点状况，再试一次。',
  'usage.retry': '重试',

  // ── 套餐 ──────────────────────────────────────
  'plans.emptyTitle': '你还没有订阅',
  'plans.emptyBody': '订阅后额度固定，不怕突然扣光余额。',
  'plans.emptyCta': '去看看套餐',
  'plans.renew': '续费',
  'plans.rate': '倍率',
  'plans.peak': '高峰倍率',
  'plans.unlimited': '不限额度',
  'plans.unlimitedHint': '这张卡没有日/周/月额度上限，按倍率计费。',
  'plans.expires': '到期',
  'plans.benefits': '权益',
  'plans.featured': '当前方案',
  'plans.errorTitle': '套餐没加载出来',
  'plans.errorBody': '网络或服务出了点状况，再试一次。',
  'plans.retry': '重试',

  // ── 结账 ──────────────────────────────────────
  'pay.eyebrow': '收银台',
  'pay.summary': '订单摘要',
  'pay.unavailable': '暂时没有可用的支付方式',
  'pay.unavailableHint': '站点还没开通收款渠道，稍后再来看看。',
  'cardShop.choose': '选择充值金额',
  'cardShop.price': '售价 {price}',
  'cardShop.note': '仅支持支付宝付款。卡网另收约 2% 手续费，以付款页显示的金额为准。',
  'cardShop.redeemTitle': '兑换到余额',
  'cardShop.step.pay': '选择金额，用支付宝付款',
  'cardShop.step.copy': '付款成功后，复制页面上的兑换码',
  'cardShop.step.redeem': '粘贴到下方兑换，余额立即到账',
  'cardShop.dialogStep.pay': '在左侧填写联系方式并下单，支付宝会在新标签页打开',
  'cardShop.dialogStep.copy': '付完款回到这里，左侧会显示兑换码',
  'cardShop.dialogStep.redeem': '复制兑换码，粘贴到下方兑换',
  'cardShop.returned': '付完款了吗？把兑换码粘贴到这里就能到账。',
  'cardShop.paste': '粘贴',
  'cardShop.moreCodes': '已填入第 1 个兑换码，另外还有 {count} 个。请回付款页逐个复制，再分别兑换。',
  'cardShop.done': '完成',
  'cardShop.findOrder': '没看到兑换码？查询订单',
  'cardShop.dialogTitle': '充值 {amount}',
  'cardShop.frameTitle': '9.PLUS 商品页',
  'cardShop.loading': '正在打开付款页…',
  'cardShop.loadingHint': '一直没打开的话，点上方「在新窗口打开」。',
  'cardShop.loadingResult': '正在打开订单页…',
  'cardShop.loadingResultHint': '一直没打开的话，点兑换框下方的「查询订单」。',
  'cardShop.reload': '重新加载',
  'cardShop.openNew': '在新窗口打开',
  'pay.qr.title': '扫码支付',
  'pay.qr.expiredTitle': '二维码过期了',
  'pay.qr.expiredBody': '这笔订单已经超时关闭，重新下一单就好，不会重复扣款。',

  // ── 支付结果 ──────────────────────────────────
  'result.successBody': '钱已经到账了。下面这张小票可以留着对账。',
  'result.receipt': '小票',
  'result.orderId': '订单号',
  'result.orderNo': '流水号',
  'result.baseAmount': '充值金额',
  'result.fee': '手续费',
  'result.payAmount': '实付',
  'result.bonus': '赠送',
  'result.credited': '到账',
  'result.method': '支付方式',
  'result.status': '状态',
  'result.back': '再充一笔',

  // ── 兑换 ──────────────────────────────────────
  'redeem.title': '输入兑换码',
  'redeem.history': '兑换记录',
  'redeem.historyEmpty': '还没有兑换过。',
  'redeem.balance': '当前余额',
  'redeem.historyEmptyCta': '去兑换',
  'redeem.historyErrorBody': '网络或服务出了点状况，再试一次。',
  'redeem.retry': '重试',

  // ── Key 用量公开查询 ───────────────────────
  'keyUsage.title': '这张 Key，还剩多少',
  'keyUsage.resultTitle': '查询结果',
  'keyUsage.errorTitle': '没查出来',
  'keyUsage.retry': '重试',
  'keyUsage.emptyTitle': '这个 Key 没有数据',
  'keyUsage.emptyBody': '确认 Key 是否有效，再查一次。',

  // ── Stripe / Airwallex 中间页 ─────────────────
  'stripe.loading': '正在准备支付页面…',
  'stripe.loadingHint': '马上就好，请不要关掉这个窗口。',
  'stripe.failed': '支付页面没加载出来',
  'stripe.failedHint': '网络或渠道那边出了点问题，回到收银台重新试一次。',
  'stripe.back': '回到收银台',
  'stripe.success': '支付完成',
  'stripe.successHint': '这个窗口可以关掉了。',

  // ── 收银台 / 结果 / 订单（杂志式改版）──────────
  'result.line.ok': '钱已到账，可以直接用。',
  'result.line.pending': '渠道还在确认，稍等一下。',
  'result.line.failed': '这笔没扣款，可以再试。',
  'qr.ledeShort': '扫一下，付完自动更新。',
  'orders.title': '每一笔都留底',
  'orders.errorTitle': '订单没加载出来',
  'orders.retry': '重新加载',
  'orders.payAmount': '实付',
  'orders.creditedAmount': '到账',
  'orders.typeBalance': '余额充值',
  'orders.typeSubscription': '订阅',
  'orders.completedAt': '完成于',
  'orders.refundedAmount': '已退款',
  'pay.retry': '重试',
}

const en: Dict = {
  'usage.title': 'What you spent in this window',
  'usage.range.today': 'Today',
  'usage.range.24h': '24h',
  'usage.range.7d': '7 days',
  'usage.range.custom': 'Custom',
  'usage.sum.spend': 'Actual spend',
  'usage.sum.standard': 'Standard price',
  'usage.sum.requests': 'Calls',
  'usage.sum.tokens': 'Tokens',
  'usage.sum.avgCost': 'Avg / call',
  'usage.sum.avgLatency': 'Avg latency',
  'usage.sum.perCall': 'calls',
  'usage.logs.title': 'Line items',
  'usage.logs.empty': 'No calls in this window.',
  'usage.logs.emptyHint': 'Create a pass and send your first request — the books start here.',
  'usage.logs.emptyCta': 'Create a pass',
  'usage.logs.newest': 'Newest first',
  'usage.logs.oldest': 'Oldest first',
  'usage.logs.colSettings': 'Fields',
  'usage.filters.title': 'Filters',
  'usage.errorTitle': 'The bill did not load',
  'usage.errorBody': 'Network or service hiccup. Give it another try.',
  'usage.retry': 'Retry',

  'plans.emptyTitle': 'No subscription yet',
  'plans.emptyBody': 'Fixed headroom, no surprise balance drain.',
  'plans.emptyCta': 'Browse plans',
  'plans.renew': 'Renew',
  'plans.rate': 'Rate',
  'plans.peak': 'Peak rate',
  'plans.unlimited': 'Unlimited',
  'plans.unlimitedHint': 'No daily, weekly or monthly cap — billed by multiplier.',
  'plans.expires': 'Expires',
  'plans.benefits': 'Benefits',
  'plans.featured': 'Current plan',
  'plans.errorTitle': 'Plans did not load',
  'plans.errorBody': 'Network or service hiccup. Give it another try.',
  'plans.retry': 'Retry',

  'pay.eyebrow': 'Checkout',
  'pay.summary': 'Order summary',
  'pay.unavailable': 'No payment method available',
  'pay.unavailableHint': 'This site has no active payment channel yet.',
  'cardShop.choose': 'Choose an amount',
  'cardShop.price': 'Price {price}',
  'cardShop.note': 'Alipay only. The shop adds a fee of about 2%; the amount on its payment page is final.',
  'cardShop.redeemTitle': 'Redeem to balance',
  'cardShop.step.pay': 'Choose an amount and pay with Alipay',
  'cardShop.step.copy': 'After paying, copy the code shown on the page',
  'cardShop.step.redeem': 'Paste it below to credit your balance right away',
  'cardShop.dialogStep.pay': 'Enter your contact and order on the left. Alipay opens in a new tab',
  'cardShop.dialogStep.copy': 'Come back here after paying. Your code appears on the left',
  'cardShop.dialogStep.redeem': 'Copy the code and paste it below',
  'cardShop.returned': 'Finished paying? Paste your code here to credit your balance.',
  'cardShop.paste': 'Paste',
  'cardShop.moreCodes': 'The first code is filled in. Codes left: {count}. Copy each one from the payment page and redeem them one by one.',
  'cardShop.done': 'Done',
  'cardShop.findOrder': "Can't find your code? Look up the order",
  'cardShop.dialogTitle': 'Top up {amount}',
  'cardShop.frameTitle': '9.PLUS product page',
  'cardShop.loading': 'Opening the payment page…',
  'cardShop.loadingHint': 'If it does not open, use "Open in new window" above.',
  'cardShop.loadingResult': 'Opening the order page…',
  'cardShop.loadingResultHint': 'If it does not open, use "Look up the order" below the redeem box.',
  'cardShop.reload': 'Reload',
  'cardShop.openNew': 'Open in new window',
  'pay.qr.title': 'Scan to pay',
  'pay.qr.expiredTitle': 'This code expired',
  'pay.qr.expiredBody': 'The order timed out and was closed. Start a new one — you were not charged twice.',

  'result.successBody': 'The money landed. Keep this receipt for your records.',
  'result.receipt': 'Receipt',
  'result.orderId': 'Order',
  'result.orderNo': 'Reference',
  'result.baseAmount': 'Top-up',
  'result.fee': 'Fee',
  'result.payAmount': 'Paid',
  'result.bonus': 'Bonus',
  'result.credited': 'Credited',
  'result.method': 'Method',
  'result.status': 'Status',
  'result.back': 'Top up again',

  'redeem.title': 'Enter a code',
  'redeem.history': 'Redemption history',
  'redeem.historyEmpty': 'Nothing redeemed yet.',
  'redeem.balance': 'Current balance',
  'redeem.historyEmptyCta': 'Redeem a code',
  'redeem.historyErrorBody': 'Network or service hiccup. Give it another try.',
  'redeem.retry': 'Retry',

  // ── Public key usage lookup ─────────────────
  'keyUsage.title': 'What is left on this key',
  'keyUsage.resultTitle': 'Key status',
  'keyUsage.errorTitle': 'Nothing came back',
  'keyUsage.retry': 'Retry',
  'keyUsage.emptyTitle': 'No data on this key',
  'keyUsage.emptyBody': 'Check the key and run the lookup again.',

  'stripe.loading': 'Preparing the payment page…',
  'stripe.loadingHint': 'Almost there — keep this window open.',
  'stripe.failed': 'The payment page did not load',
  'stripe.failedHint': 'Network or channel hiccup. Head back to checkout and try again.',
  'stripe.back': 'Back to checkout',
  'stripe.success': 'Payment complete',
  'stripe.successHint': 'You can close this window now.',

  'result.line.ok': 'The money landed — go use it.',
  'result.line.pending': 'The channel is still confirming.',
  'result.line.failed': 'Nothing was charged — try again.',
  'qr.ledeShort': 'Scan it — this page updates itself.',
  'orders.title': 'Every payment on record',
  'orders.errorTitle': 'Orders did not load',
  'orders.retry': 'Try again',
  'orders.payAmount': 'Paid',
  'orders.creditedAmount': 'Credited',
  'orders.typeBalance': 'Top-up',
  'orders.typeSubscription': 'Subscription',
  'orders.completedAt': 'Completed',
  'orders.refundedAmount': 'Refunded',
  'pay.retry': 'Try again',
}

export function useBillingCopy() {
  const i18n = useI18n() as unknown as { locale?: unknown }
  const dict = computed<Dict>(() => {
    let code = ''
    try {
      const raw = i18n?.locale
      code = typeof raw === 'string' ? raw : String((raw as { value?: unknown } | null)?.value ?? '')
    } catch {
      code = ''
    }
    return code.toLowerCase().startsWith('en') ? en : zh
  })
  const c = (key: string) => dict.value[key] ?? zh[key] ?? key
  const cf = (key: string, vars: Record<string, string | number>) => {
    const template = dict.value[key] ?? zh[key] ?? key
    return template.replace(/\{(\w+)\}/g, (_m, name: string) => String(vars[name] ?? ''))
  }
  return { c, cf }
}
