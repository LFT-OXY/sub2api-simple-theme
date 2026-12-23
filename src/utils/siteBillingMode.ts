import type { CustomMenuItem, PublicSettings } from '@/types'
import { resolveCardShopTiers, type CardShopTier } from '@/utils/cardShop'
import { FeatureFlags, resolveFeatureFlag } from '@/utils/featureFlags'

/**
 * 站点计费模式（后台「站点类型」单选），由两个后端开关派生：
 * - `subscription_enabled`（opt-out，缺省视为开启）：用户端订阅面（侧边栏、购买页订阅 tab、顶栏徽章、/subscriptions）
 * - `payment_balance_disabled`（strict true）：支付配置里的 BALANCE_PAYMENT_DISABLED，关闭余额充值下单
 *
 * 两者都关闭是接口层可表达但 UI 不提供的组合，这里归为「仅充值」；后台选择器保存时会把余额充值重新打开。
 */
export type SiteBillingMode = 'recharge_and_subscription' | 'recharge_only' | 'subscription_only'

export const SITE_BILLING_MODES: readonly SiteBillingMode[] = [
  'recharge_and_subscription',
  'recharge_only',
  'subscription_only',
]

/** i18n 子键（admin.settings.features.siteBillingMode.options / hints）。 */
export const SITE_BILLING_MODE_I18N_KEYS: Record<SiteBillingMode, string> = {
  recharge_and_subscription: 'rechargeAndSubscription',
  recharge_only: 'rechargeOnly',
  subscription_only: 'subscriptionOnly',
}

export interface BillingModeSettings {
  /** 支付总开关；缺省视为开启（opt-out）。 */
  payment_enabled?: boolean
  subscription_enabled?: boolean
  payment_balance_disabled?: boolean
  /** 后台「购买订阅入口」开关；缺省开，false 时用户端隐藏套餐入口与订阅 tab。 */
  purchase_subscription_enabled?: boolean
  /** 自定义菜单；其中的 9.PLUS 商品链接是卡网充值档位（见 utils/cardShop.ts）。 */
  custom_menu_items?: CustomMenuItem[]
}

export function resolveSiteBillingMode(settings: BillingModeSettings | null | undefined): SiteBillingMode {
  const subscriptionEnabled = resolveFeatureFlag(
    { subscription_enabled: settings?.subscription_enabled } as Partial<PublicSettings>,
    FeatureFlags.subscription,
  )
  // 「购买订阅入口」单独关掉时，用户端只剩余额充值：入口、tab、标题都按「仅充值」走。
  if (!subscriptionEnabled || settings?.purchase_subscription_enabled === false) return 'recharge_only'
  if (settings?.payment_balance_disabled === true) return 'subscription_only'
  return 'recharge_and_subscription'
}

/** 用户端计费相关的「哪些入口该出现」的单一判定。 */
export interface BillingCapability {
  /** 可以余额充值：站内在线充值可用（支付开 + 余额充值未关），或已启用卡网充值 */
  canRecharge: boolean
  /** 卡网充值档位：只在站内在线充值不可用时给出，非空即代表启用卡网充值 */
  cardShopTiers: CardShopTier[]
  /** 可以购买订阅（支付开 + 订阅开 + 购买入口未关） */
  canPurchaseSubscription: boolean
  /** 可以查看自己的订阅（订阅面开） */
  canViewOwnedSubscriptions: boolean
  /** 是否展示「充值中心」入口 */
  showBillingCenter: boolean
  /** 上面那个入口与页面标题的文案 key：不能充值也不能购买、只剩已购订阅时叫「我的订阅」 */
  billingCenterKey: 'nav.recharge' | 'nav.mySubscriptions'
  /** 是否展示「我的订单」入口（与充值中心同进同退） */
  showOrders: boolean
  mode: SiteBillingMode
}

export function resolveBillingCapability(
  settings: BillingModeSettings | null | undefined,
): BillingCapability {
  const paymentEnabled = resolveFeatureFlag(
    { payment_enabled: settings?.payment_enabled } as Partial<PublicSettings>,
    FeatureFlags.payment,
  )
  const subscriptionEnabled = resolveFeatureFlag(
    { subscription_enabled: settings?.subscription_enabled } as Partial<PublicSettings>,
    FeatureFlags.subscription,
  )
  const purchaseEnabled = settings?.purchase_subscription_enabled !== false
  const balanceDisabled = settings?.payment_balance_disabled === true
  const canRechargeOnline = paymentEnabled && !balanceDisabled
  const cardShopTiers = canRechargeOnline ? [] : resolveCardShopTiers(settings?.custom_menu_items)
  const canRecharge = canRechargeOnline || cardShopTiers.length > 0
  const canPurchaseSubscription = paymentEnabled && subscriptionEnabled && purchaseEnabled
  const canViewOwnedSubscriptions = subscriptionEnabled
  const showBillingCenter = canRecharge || canPurchaseSubscription || canViewOwnedSubscriptions
  return {
    canRecharge,
    cardShopTiers,
    canPurchaseSubscription,
    canViewOwnedSubscriptions,
    showBillingCenter,
    billingCenterKey: canRecharge || canPurchaseSubscription ? 'nav.recharge' : 'nav.mySubscriptions',
    showOrders: showBillingCenter,
    mode: resolveSiteBillingMode(settings),
  }
}

export function billingModeToSettings(
  mode: SiteBillingMode,
): Required<Pick<BillingModeSettings, 'subscription_enabled' | 'payment_balance_disabled' | 'purchase_subscription_enabled'>> {
  switch (mode) {
    case 'recharge_only':
      return { subscription_enabled: false, payment_balance_disabled: false, purchase_subscription_enabled: false }
    case 'subscription_only':
      return { subscription_enabled: true, payment_balance_disabled: true, purchase_subscription_enabled: true }
    default:
      return { subscription_enabled: true, payment_balance_disabled: false, purchase_subscription_enabled: true }
  }
}
