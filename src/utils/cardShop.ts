import type { CustomMenuItem } from '@/types'

/**
 * 9.PLUS 卡网充值：后台「自定义菜单」里指向 9.PLUS 商品页的菜单项就是一个充值档位。
 * 用户在商品页付款拿到兑换码，回到充值中心兑换成余额。是否启用见 siteBillingMode.ts。
 */
const CARD_SHOP_ORIGIN = 'https://9.plus'

/** 用户自助查单页（付完款没记下兑换码时用） */
export const CARD_SHOP_ORDER_URL = `${CARD_SHOP_ORIGIN}/order`

export interface CardShopAmount {
  /** 售价（人民币） */
  price: number
  /** 到账余额（美元） */
  credit: number
}

export interface CardShopTier {
  id: string
  label: string
  /** 后台填写的原始链接：直接打开，不拼用户 ID、站内地址等参数 */
  url: string
  /** 从名称读出的金额；读不出或有歧义时为 null，界面原样显示名称 */
  amount: CardShopAmount | null
}

const NUMBER = String.raw`\d+(?:,\d{3})*(?:\.\d+)?`
const PRICE_RE = new RegExp(String.raw`[¥￥]\s*(${NUMBER})`)
const CREDIT_RE = new RegExp(String.raw`[$＄]\s*(${NUMBER})`)
const NUMBER_RE = new RegExp(NUMBER, 'g')

const toNumber = (raw: string) => Number(raw.replace(/,/g, ''))

/**
 * 「¥45 到账 $50」分别取值；「50额度」这类只有一个数字的，售价与到账同值。
 * 出现多个不同数字又没标明币种时不猜，避免把到账金额显示错。
 */
export function parseCardShopAmount(label: string): CardShopAmount | null {
  const price = label.match(PRICE_RE)?.[1]
  const credit = label.match(CREDIT_RE)?.[1]
  if (price && credit) return positive({ price: toNumber(price), credit: toNumber(credit) })

  const [value, ...others] = new Set((label.match(NUMBER_RE) ?? []).map(toNumber))
  return value === undefined || others.length ? null : positive({ price: value, credit: value })
}

function positive(amount: CardShopAmount): CardShopAmount | null {
  return amount.price > 0 && amount.credit > 0 ? amount : null
}

function isCardShopItemUrl(raw: string): boolean {
  try {
    const url = new URL(raw)
    return url.origin === CARD_SHOP_ORIGIN && /^\/item\/[^/]+\/?$/.test(url.pathname)
  } catch {
    return false
  }
}

export function resolveCardShopTiers(items: readonly CustomMenuItem[] | undefined): CardShopTier[] {
  return (items ?? [])
    .filter((item) => item.visibility === 'user' && isCardShopItemUrl(item.url))
    .sort((a, b) => a.sort_order - b.sort_order)
    .map(({ id, label, url }) => ({ id, label, url, amount: parseCardShopAmount(label) }))
}

export const formatCardShopPrice = ({ price }: CardShopAmount) => '¥' + price.toLocaleString('en-US')
export const formatCardShopCredit = ({ credit }: CardShopAmount) => '$' + credit.toLocaleString('en-US')

/** 付款结果页「一键复制」的固定格式：可选的使用说明，后面每行一个兑换码 */
const COPIED_CODES_RE = /^(?:=== 使用说明 ===\n[\s\S]*\n)?=== 卡密内容 ===\n([\s\S]+)$/

/** 从「一键复制」的内容里取出全部兑换码；不是这种格式时返回空数组，不猜其他文本 */
export function parseCopiedCodes(text: string): string[] {
  const list = text.replace(/\r\n?/g, '\n').trim().match(COPIED_CODES_RE)?.[1] ?? ''
  return list.split('\n').map((line) => line.trim()).filter(Boolean)
}
