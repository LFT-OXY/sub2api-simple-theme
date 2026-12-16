/**
 * 引导沙箱加载桥（内核新增文件）
 * main.ts 注册懒加载器，主题层引导组件在运行时按需安装/卸载沙箱适配器，
 * 这样进入引导无需刷新页面，避免整页闪动。
 */
export interface TourSandboxModule {
  installTourSandbox: () => void
  uninstallTourSandbox: () => void
}

type Loader = () => Promise<TourSandboxModule>

let loader: Loader | null = null
let modulePromise: Promise<TourSandboxModule> | null = null

export function registerTourSandboxLoader(fn: Loader): void {
  loader = fn
  modulePromise = null
}

async function loadModule(): Promise<TourSandboxModule | null> {
  if (!loader) return null
  if (!modulePromise) modulePromise = loader()
  try {
    return await modulePromise
  } catch {
    modulePromise = null
    return null
  }
}

export async function installTourSandbox(): Promise<boolean> {
  const mod = await loadModule()
  if (!mod) return false
  mod.installTourSandbox()
  return true
}

export async function uninstallTourSandbox(): Promise<void> {
  if (!modulePromise) return
  try {
    const mod = await modulePromise
    mod.uninstallTourSandbox()
  } catch {
    /* ignore */
  }
}
