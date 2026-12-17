import base from './tailwind.config.js'

/** 管理端 / 安装向导专用样式：只在进入 requiresAdmin 路由或 /setup 时加载。 */
export default {
  ...base,
  content: [
    './src/upstream/**/*.{vue,js,ts}',
    './src/upstream-ext/AdminModelPlazaView.vue',
    // 管理端同样引用内核的颜色映射（平台色、监控状态、计费模式等）
    './src/utils/**/*.{ts,js}',
    './src/composables/**/*.{ts,js}',
  ],
}
