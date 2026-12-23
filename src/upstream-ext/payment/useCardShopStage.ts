import { shallowRef, type Ref } from 'vue'
import { useIntervalFn } from '@vueuse/core'

/**
 * 购买弹窗所处的阶段：
 * opening 商品页加载中 → item 商品页 → leaving 正在跳往别的页面 → result 付款结果页。
 * opening 和 leaving 期间盖着加载提示。
 *
 * 9.PLUS 是跨域页面，这边只看得到两件事：
 * - load 事件。对方是单页应用，load 之后还要请求接口才有内容，不能一 load 就撤掉提示。
 * - 子框架数量（contentWindow.length，允许跨域读取）。商品页渲染完会给自己插入一个子框架，
 *   离开时随旧页面一起消失，所以能知道内容已经显示、以及用户刚刚离开商品页。
 * 付款结果页没有子框架，对方也可能改掉商品页的这个做法，这时按 load 耗时推算还要等多久。
 */
export type CardShopStage = 'opening' | 'item' | 'leaving' | 'result'

const CHECK_INTERVAL = 50
/** 加载提示最多盖这么久，之后不管加载成什么样都让用户看到页面 */
const COVER_LIMIT = 25_000
/** load 之后再等多久内容才会显示：网络越慢等得越久，系数按限速实测的耗时留了余量 */
const settleTime = (loadTime: number) => 800 + loadTime * 0.7

export function useCardShopStage(frame: Readonly<Ref<HTMLIFrameElement | null>>) {
  const stage = shallowRef<CardShopStage>('opening')
  let coveredAt = 0
  let revealAt = 0
  let itemLoaded = false
  let hadChildFrame = false

  const { pause, resume } = useIntervalFn(check, CHECK_INTERVAL, { immediate: false })

  function cover(next: 'opening' | 'leaving') {
    stage.value = next
    coveredAt = performance.now()
    revealAt = coveredAt + COVER_LIMIT
  }

  /** 换了新的 iframe，从商品页重新开始 */
  function restart() {
    itemLoaded = false
    hadChildFrame = false
    cover('opening')
    resume()
  }

  function onLoad() {
    // 商品页自己的 load 已经来过，再来一次就是离开了
    if (stage.value === 'item' && itemLoaded) cover('leaving')
    itemLoaded = true
    const now = performance.now()
    revealAt = Math.min(coveredAt + COVER_LIMIT, now + settleTime(now - coveredAt))
  }

  function check() {
    const hasChildFrame = Boolean(frame.value?.contentWindow?.length)
    if (stage.value === 'item') {
      if (hadChildFrame && !hasChildFrame) cover('leaving')
    } else if (hasChildFrame || performance.now() >= revealAt) {
      stage.value = stage.value === 'opening' ? 'item' : 'result'
      if (stage.value === 'result') pause()
    }
    hadChildFrame = hasChildFrame
  }

  return { stage, restart, onLoad }
}
