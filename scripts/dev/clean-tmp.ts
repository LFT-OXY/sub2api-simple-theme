#!/usr/bin/env bun
/**
 * scripts/dev/clean-tmp.ts —— 清理仓库根目录的 .tmp-* 过程产物
 * ============================================================
 *
 * 由 vite dev 启动时后台调用（见 vite.config.ts），也可以手动执行：
 *   bun scripts/dev/clean-tmp.ts
 *
 * 规则：
 * - 根目录其余 .tmp-* 文件/目录直接清理；
 * - .tmp-shots/ 保留截图、session.json 与视觉基线，只清理其中旧的浏览器 profile 子目录
 *   （含 Local State 或 Default 标记、且超过 1 小时未修改）；
 * - .tmp-edge-profile/ 只清理超过 1 小时未更新的 profile，避免误删并发截图任务；
 * - .tmp-work/、.tmp-write/ 是子代理临时目录，只在超过 24 小时未更新时清理；
 * - 删除失败（被占用等）只记录并跳过，不影响 dev server 启动。
 */
import { lstat, readdir, rm, stat } from 'node:fs/promises'
import { dirname, join, relative, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

/** 浏览器 profile 超过 1 小时未更新才视为陈旧（与 scripts/dev/shot.ts 同口径） */
const PROFILE_STALE_MS = 60 * 60 * 1000
/** 子代理临时目录超过 24 小时未更新才清理 */
const WORK_STALE_MS = 24 * 60 * 60 * 1000
/** 需要保留并单独做子目录清理的根目录条目 */
const PRESERVED_DIRS = new Set(['.tmp-shots', '.tmp-edge-profile'])
/** 带保留期的根目录条目 */
const STALE_ROOT_DIRS: Record<string, number> = {
  '.tmp-work': WORK_STALE_MS,
  '.tmp-write': WORK_STALE_MS,
}

export interface CleanTmpResult {
  /** 已删除的条目（相对 root 的 POSIX 路径） */
  removed: string[]
  /** 被占用等原因未能删除的条目 */
  failed: string[]
}

function toPosixPath(value: string): string {
  return value.split(sep).join('/')
}

async function pathExists(target: string): Promise<boolean> {
  try {
    await lstat(target)
    return true
  } catch {
    return false
  }
}

async function removeEntry(root: string, target: string, result: CleanTmpResult): Promise<void> {
  const rel = toPosixPath(relative(root, target))
  try {
    await rm(target, { recursive: true, force: true, maxRetries: 3, retryDelay: 100 })
    result.removed.push(rel)
  } catch {
    result.failed.push(rel)
  }
}

/** 判断目录是否是 Chromium/Edge 的 user-data-dir */
async function isBrowserProfileDir(dir: string): Promise<boolean> {
  return (await pathExists(join(dir, 'Local State'))) || (await pathExists(join(dir, 'Default')))
}

/** .tmp-shots 里历史工具留下的 profile 目录（当前工具改用 .tmp-edge-profile） */
async function cleanShotsProfiles(root: string, shotsDir: string, result: CleanTmpResult): Promise<void> {
  let entries
  try {
    entries = await readdir(shotsDir, { withFileTypes: true })
  } catch {
    return
  }
  const cutoff = Date.now() - PROFILE_STALE_MS
  for (const entry of entries) {
    if (!entry.isDirectory()) continue
    const full = join(shotsDir, entry.name)
    try {
      const info = await stat(full)
      if (info.mtimeMs >= cutoff) continue
      if (!(await isBrowserProfileDir(full))) continue
      await removeEntry(root, full, result)
    } catch {
      // 读取或判断失败时跳过，下次启动再试
    }
  }
}

/** .tmp-edge-profile 下陈旧的截图 profile */
async function cleanEdgeProfiles(root: string, profileRoot: string, result: CleanTmpResult): Promise<void> {
  let entries
  try {
    entries = await readdir(profileRoot, { withFileTypes: true })
  } catch {
    return
  }
  const cutoff = Date.now() - PROFILE_STALE_MS
  for (const entry of entries) {
    const full = join(profileRoot, entry.name)
    try {
      const info = await stat(full)
      if (info.mtimeMs >= cutoff) continue
      await removeEntry(root, full, result)
    } catch {
      // 正在被浏览器占用或已经消失，跳过
    }
  }
}

/** 递归取目录树内最新的 mtime（不跟随符号链接） */
async function newestMtimeMs(target: string): Promise<number> {
  const stack = [target]
  let newest = 0
  while (stack.length > 0) {
    const current = stack.pop() as string
    let info
    try {
      info = await lstat(current)
    } catch {
      continue
    }
    if (info.mtimeMs > newest) newest = info.mtimeMs
    if (!info.isDirectory()) continue
    try {
      const entries = await readdir(current, { withFileTypes: true })
      for (const entry of entries) stack.push(join(current, entry.name))
    } catch {
      // 无权限或并发删除，忽略
    }
  }
  return newest
}

export async function cleanTmpArtifacts(root: string): Promise<CleanTmpResult> {
  const result: CleanTmpResult = { removed: [], failed: [] }
  let entries
  try {
    entries = await readdir(root, { withFileTypes: true })
  } catch {
    return result
  }

  for (const entry of entries) {
    if (!entry.name.startsWith('.tmp-')) continue
    const full = join(root, entry.name)

    if (PRESERVED_DIRS.has(entry.name)) {
      if (!entry.isDirectory()) continue
      if (entry.name === '.tmp-shots') await cleanShotsProfiles(root, full, result)
      else await cleanEdgeProfiles(root, full, result)
      continue
    }

    const staleMs = STALE_ROOT_DIRS[entry.name]
    if (staleMs !== undefined) {
      const newest = await newestMtimeMs(full)
      if (newest > 0 && Date.now() - newest < staleMs) continue
    }

    await removeEntry(root, full, result)
  }

  return result
}

const ENTRY_PATH = fileURLToPath(import.meta.url)
const DEFAULT_ROOT = resolve(dirname(ENTRY_PATH), '..', '..')

async function main(): Promise<void> {
  const args = process.argv.slice(2)
  const rootIndex = args.indexOf('--root')
  const root = rootIndex >= 0 && args[rootIndex + 1] ? resolve(args[rootIndex + 1]) : DEFAULT_ROOT
  const result = await cleanTmpArtifacts(root)

  if (result.removed.length === 0 && result.failed.length === 0) {
    console.log('[clean-tmp] 没有需要清理的 .tmp-* 临时产物')
    return
  }
  if (result.removed.length > 0) {
    console.log(`[clean-tmp] 已清理 ${result.removed.length} 项临时产物`)
    for (const rel of result.removed.slice(0, 20)) console.log('  - ' + rel)
    if (result.removed.length > 20) console.log(`  ... 其余 ${result.removed.length - 20} 项`)
  }
  if (result.failed.length > 0) {
    console.warn(`[clean-tmp] ${result.failed.length} 项被占用未能清理`)
    for (const rel of result.failed) console.warn('  ! ' + rel)
  }
}

const normalizeForCompare = (value: string): string =>
  process.platform === 'win32' ? value.toLowerCase() : value

const isDirectRun = (() => {
  const entry = process.argv[1]
  if (!entry) return false
  try {
    return normalizeForCompare(resolve(entry)) === normalizeForCompare(ENTRY_PATH)
  } catch {
    return false
  }
})()

if (isDirectRun) {
  void main().catch((error: unknown) => {
    console.error('[clean-tmp] 清理失败：', error instanceof Error ? error.message : error)
    process.exitCode = 1
  })
}
