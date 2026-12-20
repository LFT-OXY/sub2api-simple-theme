/**
 * 可用渠道搬运检查
 * ---------------------------------------------------------------------------
 * 可用渠道路由挂的是本 fork 新增的分组价格页，上游原版页面与组件保留不改。
 * 上游以后对原版的改进不会自动进入新页面：本脚本把原版文件与上次搬运时记录的
 * 版本（scripts/channel-port.json 里的 git blob）比对，有变化就列出要看的 diff。
 *
 * 用法：
 *   bun scripts/check-channel-port.ts           检查；原版有变化时退出码 1
 *   bun scripts/check-channel-port.ts --update  把改进搬进新页面后，记录当前版本
 */
import { spawnSync } from 'node:child_process'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const ROOT = process.cwd()
const BASELINE = join(ROOT, 'scripts', 'channel-port.json')

/** 上游原版文件 → 新页面里对应的落点 */
const PORTS: Record<string, string> = {
  'src/theme/components/user/channels/ModelPricingChip.vue': 'src/theme/components/user/channels/ModelPriceCard.vue（计价派生、价格明细模板与样式）',
  'src/theme/views/user/AvailableChannelsView.vue': 'src/theme/views/user/GroupPricingView.vue（数据加载、分组徽标、加载与空状态）',
  'src/theme/components/user/channels/ChannelFilterFields.vue': 'src/theme/components/user/channels/GroupPricingFilter.vue（筛选项样式）',
}

function blobOf(file: string): string | null {
  if (!existsSync(join(ROOT, file))) return null
  // -w 写入对象库，保证输出的 git diff <旧> <新> 在文件未提交时也能执行
  const res = spawnSync('git', ['hash-object', '-w', file], { cwd: ROOT, encoding: 'utf8' })
  if (res.status !== 0) throw new Error('git hash-object 失败：' + file + '\n' + res.stderr)
  return res.stdout.trim()
}

const current = Object.fromEntries(Object.keys(PORTS).map(file => [file, blobOf(file)]))

if (process.argv.includes('--update')) {
  const missing = Object.entries(current).filter(([, blob]) => blob === null).map(([file]) => file)
  if (missing.length) {
    console.error('原版文件不存在，先更新本脚本的 PORTS 再记录：\n  ' + missing.join('\n  '))
    process.exit(2)
  }
  writeFileSync(BASELINE, JSON.stringify(current, null, 2) + '\n')
  console.log('✔ 已记录可用渠道原版文件的当前版本 → scripts/channel-port.json')
  process.exit(0)
}

if (!existsSync(BASELINE)) {
  console.error('缺少 scripts/channel-port.json，先运行 bun scripts/check-channel-port.ts --update')
  process.exit(2)
}

const recorded = JSON.parse(readFileSync(BASELINE, 'utf8')) as Record<string, string>
const changed = Object.keys(PORTS).filter(file => current[file] !== recorded[file])

if (!changed.length) {
  console.log('✔ 可用渠道原版文件与上次搬运时一致，无需搬运')
  process.exit(0)
}

console.log('✖ 上游改了可用渠道原版文件，新页面不会自动得到这些改动：\n')
for (const file of changed) {
  console.log('• ' + file)
  console.log('  落点：' + PORTS[file])
  if (current[file] === null) console.log('  上游已删除该文件，确认新页面是否还依赖它')
  else if (!recorded[file]) console.log('  基线里没有记录，运行 --update 补上')
  else console.log('  查看改动：git diff ' + recorded[file] + ' ' + current[file])
  console.log('')
}
console.log('判断哪些改动要搬进新页面，搬完后运行 bun scripts/check-channel-port.ts --update')
process.exit(1)
