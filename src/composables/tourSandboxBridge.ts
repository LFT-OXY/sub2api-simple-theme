/**
 * 引导沙箱加载桥（内核新增文件）
 * main.ts 注册懒加载器，主题层引导组件在运行时按需安装/卸载沙箱适配器，
 * 这样进入引导无需刷新页面，避免整页闪动。
 */
export interface TourSandboxModule {
  installTourSandbox: () => void
  uninstallTourSandbox: () => void
  syncTourSandboxState?: (hasCreatedKey: boolean) => void
}

type Loader = () => Promise<TourSandboxModule>

let loader: Loader | null = null
let modulePromise: Promise<TourSandboxModule> | null = null
let loadedModule: TourSandboxModule | null = null

export function registerTourSandboxLoader(fn: Loader): void {
  loader = fn
  modulePromise = null
  loadedModule = null
}

async function loadModule(): Promise<TourSandboxModule | null> {
  if (!loader) return null
  if (!modulePromise) modulePromise = loader()
  try {
    loadedModule = await modulePromise
    return loadedModule
  } catch {
    modulePromise = null
    loadedModule = null
    return null
  }
}

/** 按引导步骤同步沙箱数据（前进/回退时撤销或保留演示创建的内容）。 */
export function syncTourSandboxState(hasCreatedKey: boolean): void {
  try {
    loadedModule?.syncTourSandboxState?.(hasCreatedKey)
  } catch {
    /* ignore */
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
