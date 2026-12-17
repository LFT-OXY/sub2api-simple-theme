/**
 * 图表入场动画只在桌面端开启。
 *
 * 移动端（尤其 Lighthouse 模拟的 4x CPU 慢机）上 ECharts 的入场动画会持续多帧
 * 产生 60~100ms 的长任务，直接影响 TBT / Speed Index；纯展示用途下关掉动画、
 * 直接画出最终结果更稳。
 */
export const chartAnimationEnabled =
  typeof window === 'undefined' || typeof window.matchMedia !== 'function'
    ? true
    : window.matchMedia('(min-width: 768px)').matches &&
      !window.matchMedia('(prefers-reduced-motion: reduce)').matches
