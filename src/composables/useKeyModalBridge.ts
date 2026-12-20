/**
 * 「使用密钥」弹窗加载桥（内核新增文件）
 * 主题区不能直接引用上游组件：main.ts 注册上游 UseKeyModal 的懒加载器，
 * 密钥页的「手动配置」从这里取组件，各客户端的配置写法随上游同步更新。
 */
import { defineAsyncComponent, type AsyncComponentLoader, type Component } from 'vue'

let useKeyModal: Component | null = null

export function registerUseKeyModalLoader(loader: AsyncComponentLoader): void {
  useKeyModal = defineAsyncComponent(loader)
}

/** 未注册时为 null，调用方不渲染弹窗。 */
export function getUseKeyModal(): Component | null {
  return useKeyModal
}
