import { inject, provide, ref, shallowRef, type InjectionKey, type Ref, type ShallowRef } from 'vue'
import { useI18n } from 'vue-i18n'
import type { RedeemHistoryItem } from '@/api/redeem'
import { useAppStore } from '@/stores/app'
import { useAuthStore } from '@/stores/auth'
import { useSubscriptionStore } from '@/stores/subscriptions'
import { extractI18nErrorMessage } from '@/utils/apiError'
import { parseCopiedCodes } from '@/utils/cardShop'

export type RedeemStatus =
  | { phase: 'idle' }
  | { phase: 'submitting' }
  | { phase: 'failed'; message: string }
  /** newBalance：接口不返回新余额，刷新用户信息成功后才有值 */
  | { phase: 'done'; code: RedeemedCode; newBalance: number | null }

type RedeemedCode = Pick<RedeemHistoryItem, 'type' | 'value' | 'group' | 'validity_days'>

interface CardShopRedeem {
  code: Ref<string>
  /** 上次粘贴的内容里，除已填入的第一个之外还有几个兑换码 */
  unfilledCodes: Ref<number>
  /** 粘贴的是 9.PLUS「一键复制」的内容时，填入第一个兑换码并返回 true；其他内容不处理 */
  fillFromCopied: (text: string) => boolean
  status: ShallowRef<RedeemStatus>
  submit: () => Promise<void>
  /** 收起兑换结果，回到可以输入下一个兑换码的状态 */
  dismiss: () => void
}

const KEY: InjectionKey<CardShopRedeem> = Symbol('cardShopRedeem')

/** 充值页和购买弹窗里各有一个兑换框，共用这一份状态：在哪边输入、提交，另一边都同步。 */
export function provideCardShopRedeem(): CardShopRedeem {
  const { t } = useI18n()
  const appStore = useAppStore()
  const authStore = useAuthStore()
  const subscriptionStore = useSubscriptionStore()

  const code = ref('')
  const unfilledCodes = ref(0)
  const status = shallowRef<RedeemStatus>({ phase: 'idle' })

  function fillFromCopied(text: string) {
    const [first, ...rest] = parseCopiedCodes(text)
    if (!first) return false
    code.value = first
    unfilledCodes.value = rest.length
    return true
  }

  async function submit() {
    const value = code.value.trim()
    if (!value || status.value.phase === 'submitting') return
    status.value = { phase: 'submitting' }

    let redeemed: RedeemedCode
    try {
      const { redeemAPI } = await import('@/api/redeem')
      redeemed = await redeemAPI.redeem(value)
    } catch (error) {
      // 保留输入内容，方便改一个字再试
      status.value = {
        phase: 'failed',
        message: extractI18nErrorMessage(error, t, 'redeem.errors', t('redeem.failedToRedeem')),
      }
      return
    }

    // 码已核销，先报成功；后面的刷新再慢或失败都不影响结果
    code.value = ''
    const done: RedeemStatus = { phase: 'done', code: redeemed, newBalance: null }
    status.value = done

    if (redeemed.type === 'subscription') {
      subscriptionStore.fetchActiveSubscriptions(true)
        .catch(() => appStore.showWarning(t('redeem.subscriptionRefreshFailed')))
    }
    try {
      const { balance } = await authStore.refreshUser()
      if (status.value === done) status.value = { ...done, newBalance: balance }
    } catch {
      appStore.showWarning(t('redeem.userRefreshFailed'))
    }
  }

  function dismiss() {
    status.value = { phase: 'idle' }
    unfilledCodes.value = 0
  }

  const redeem = { code, unfilledCodes, fillFromCopied, status, submit, dismiss }
  provide(KEY, redeem)
  return redeem
}

export function useCardShopRedeem(): CardShopRedeem {
  const redeem = inject(KEY)
  if (!redeem) throw new Error('useCardShopRedeem 需要在 provideCardShopRedeem 的子组件里使用')
  return redeem
}
