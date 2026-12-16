/**
 * 控制台引导文案（演示分支）
 * 只服务于用户端控制台新手引导，按现有 copy 字典模式维护中英文。
 */
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'

type Dict = Record<string, string>

const zh: Dict = {
  'tour.eyebrow': '控制台引导',
  'tour.demoBadge': '动画演示',
  'tour.replay': '重播本步动画',
  'tour.previewKeys': 'API 密钥',
  'tour.previewCreate': '创建 API 密钥',
  'tour.previewSearch': '搜索密钥',
  'tour.previewEndpoint': '接口地址',
  'tour.previewBalance': '可用余额',
  'tour.skip': '跳过引导',
  'tour.prev': '上一步',
  'tour.next': '下一步',
  'tour.start': '开始演示',
  'tour.done': '完成',
  'tour.menu': '新手引导',
  'tour.welcome.title': '30 秒熟悉控制台',
  'tour.welcome.body':
    '接下来用虚拟光标演示一遍真实操作：查看概览、进入 API 密钥、复制接口地址、搜索并创建密钥。随时可以跳过，之后在头像菜单里重新查看。',
  'tour.overview.title': '先看概览',
  'tour.overview.body':
    '余额、今日调用和 Token 都在这张卡片里。下一步，演示会点击快捷入口里的「创建 API 密钥」。',
  'tour.gotoKeys.title': '点一下快捷入口',
  'tour.gotoKeys.body': '虚拟光标会点击这里的「创建 API 密钥」并切换到密钥页。这是一次真实的路由跳转。',
  'tour.endpoint.title': '复制接口地址',
  'tour.endpoint.body':
    '演示会点一下接口地址旁的复制按钮。把接口地址和密钥填进你的工具或 SDK，就能开始调用。',
  'tour.search.title': '搜索与筛选',
  'tour.search.body': '演示会在搜索框里输入关键词，列表会实时过滤。按密钥名称、分组或状态都能快速定位。',
  'tour.create.title': '创建第一把密钥',
  'tour.create.body': '演示结束。点击「创建 API 密钥」，填个名称、选好分组就可以开始使用了。',
  'tour.searchFallback': '演示',
  'tour.copiedHint': '已复制',

  // 使用指南中心
  'tour.hub.eyebrow': '学习中心',
  'tour.hub.title': '使用指南',
  'tour.hub.lede': '先完成基础引导，再按功能模块看更细的操作演示。每个引导都可以跳过，也能随时重看。',
  'tour.hub.basicBadge': '基础引导',
  'tour.hub.modulesTitle': '功能模块',
  'tour.hub.modulesLede': '按你常用的功能选择，演示小窗会在高亮目标旁边播放这一步的操作动画。',
  'tour.hub.start': '开始引导',
  'tour.hub.replay': '再看一遍',
  'tour.hub.statusNew': '未开始',
  'tour.hub.statusStarted': '可重看',
  'tour.hub.statusCompleted': '已完成',
  'tour.hub.steps': '{count} 步',

  // 模块目录
  'tour.guide.basic.title': '基础上手',
  'tour.guide.basic.desc': '熟悉控制台：概览、进入 API 密钥、复制接口地址、搜索和创建入口。',
  'tour.guide.dashboard.title': '仪表盘概览',
  'tour.guide.dashboard.desc': '公告栏、用量统计、趋势图表、最近调用和渠道状态。',
  'tour.guide.keys.title': 'API 密钥',
  'tour.guide.keys.desc': '接口地址、创建入口、搜索筛选、视图切换和密钥卡片。',
  'tour.guide.usage.title': '使用记录',
  'tour.guide.usage.desc': '时间范围、汇总指标、趋势与分布图、筛选条件和调用明细。',
  'tour.guide.plaza.title': '模型广场',
  'tour.guide.plaza.desc': '按厂商与计费模式筛选，查看模型卡片、价格档位和详情入口。',
  'tour.guide.channels.title': '可用渠道',
  'tour.guide.channels.desc': '按平台和分组筛选渠道，搜索并查看支持的模型。',

  // 模块步骤：仪表盘
  'tour.dash.notice.title': '公告与联系方式',
  'tour.dash.notice.body': '最新公告和客服入口在最上方，点开公告可以看详情。',
  'tour.dash.stats.title': '余额与今日用量',
  'tour.dash.stats.body': '余额、今日 / 累计 Token 与请求、性能指标都在这一张卡里。',
  'tour.dash.charts.title': '趋势与分布',
  'tour.dash.charts.body': '切换时间范围和按天 / 按小时，查看模型分布与 Token 趋势。',
  'tour.dash.recent.title': '最近调用',
  'tour.dash.recent.body': '最近 7 天的调用记录会出现在这里，点「查看全部」进入使用记录。',
  'tour.dash.status.title': '渠道状态',
  'tour.dash.status.body': '这里汇总当前可用渠道的健康状态和可用率。',

  // 模块步骤：API 密钥
  'tour.keys.endpoint.title': '接口地址',
  'tour.keys.endpoint.body': '默认地址和自定义端点都在这一行，点击即可复制。',
  'tour.keys.create.title': '创建 API 密钥',
  'tour.keys.create.body': '点这里新建密钥，填名称并选择分组，生成后记得及时保存。',
  'tour.keys.search.title': '搜索与筛选',
  'tour.keys.search.body': '按名称或密钥搜索，配合分组、状态和排序快速定位。',
  'tour.keys.toggle.title': '卡片 / 表格视图',
  'tour.keys.toggle.body': '密钥少时用卡片更直观，数量多时可以切到表格查看。',
  'tour.keys.list.title': '密钥卡片',
  'tour.keys.list.body': '每张卡展示消耗、限额、分组和快捷操作（复制、快捷导入、停用、编辑）。',

  // 模块步骤：使用记录
  'tour.usage.range.title': '时间范围',
  'tour.usage.range.body': '选择自定义日期或今天 / 24 小时 / 近 7 天预设，并可按天或按小时查看。',
  'tour.usage.stats.title': '汇总指标',
  'tour.usage.stats.body': '实际花费、调用次数、Token 总量和平均耗时一眼可见。',
  'tour.usage.charts.title': '趋势与分布',
  'tour.usage.charts.body': 'Token 趋势、模型分布、端点分布和分组使用分布都在这里。',
  'tour.usage.filters.title': '筛选条件',
  'tour.usage.filters.body': '按 API 密钥、模型、分组、类型和计费方式筛选；右侧可导出 CSV 或切换错误请求。',
  'tour.usage.logs.title': '调用明细',
  'tour.usage.logs.body': '每条调用的时间、模型、Token、延迟和费用都在明细表里逐条列出。',

  // 模块步骤：模型广场
  'tour.plaza.filters.title': '筛选模型',
  'tour.plaza.filters.body': '先按厂商和计费模式（按 Token / 图片 / 按次 / 视频）收窄范围。',
  'tour.plaza.results.title': '结果统计',
  'tour.plaza.results.body': '当前筛选下命中的模型数量显示在这里。',
  'tour.plaza.card.title': '模型卡片',
  'tour.plaza.card.body': '卡片展示当前价、档位切换和查看定价入口；点击卡片可看分组详情。',
  'tour.plaza.pricing.title': '价格说明',
  'tour.plaza.pricing.body': '点「查看定价」展开各分组的当前价与官方参考价。',

  // 模块步骤：可用渠道
  'tour.channels.filters.title': '筛选渠道',
  'tour.channels.filters.body': '按平台和分组筛选；手机上点顶部筛选按钮弹出同样的面板。',
  'tour.channels.search.title': '搜索渠道',
  'tour.channels.search.body': '按渠道名称或模型名搜索，右侧可刷新列表。',
  'tour.channels.toolbar.title': '结果与刷新',
  'tour.channels.toolbar.body': '顶部显示当前结果数和刷新按钮，列表可直接刷新。',
  'tour.channels.cards.title': '渠道卡片',
  'tour.channels.cards.body': '卡片列出可访问分组和支持的模型，悬停或点击模型可查看价格明细。',
}

const en: Dict = {
  'tour.eyebrow': 'Console tour',
  'tour.demoBadge': 'Animated demo',
  'tour.replay': 'Replay step animation',
  'tour.previewKeys': 'API keys',
  'tour.previewCreate': 'Create API key',
  'tour.previewSearch': 'Search keys',
  'tour.previewEndpoint': 'Endpoint',
  'tour.previewBalance': 'Balance',
  'tour.skip': 'Skip tour',
  'tour.prev': 'Back',
  'tour.next': 'Next',
  'tour.start': 'Start demo',
  'tour.done': 'Done',
  'tour.menu': 'Quick tour',
  'tour.welcome.title': 'Get around in 30 seconds',
  'tour.welcome.body':
    'A virtual cursor will demo real actions: review the overview, open API keys, copy the endpoint, search, and find the create button. Skip anytime — replay it from the account menu.',
  'tour.overview.title': 'Start with the overview',
  'tour.overview.body':
    'Balance, today\'s calls and tokens live in this card. Next, the demo clicks “Create API key” in the shortcuts.',
  'tour.gotoKeys.title': 'Click the shortcut',
  'tour.gotoKeys.body': 'The virtual cursor clicks “Create API key” here and navigates to the keys page for real.',
  'tour.endpoint.title': 'Copy the API endpoint',
  'tour.endpoint.body':
    'The demo clicks the copy button next to the endpoint. Put the endpoint and key into your tool or SDK and start calling.',
  'tour.search.title': 'Search and filter',
  'tour.search.body': 'The demo types in the search box and filters the list live. Narrow down by key name, group or status.',
  'tour.create.title': 'Create your first key',
  'tour.create.body': 'That is the tour. Click “Create API key”, give it a name, pick a group, and you are ready to go.',
  'tour.searchFallback': 'demo',
  'tour.copiedHint': 'Copied',

  // Guide hub
  'tour.hub.eyebrow': 'Learn',
  'tour.hub.title': 'User guide',
  'tour.hub.lede': 'Start with the basics, then dive into the modules you use. Skip any tour and replay it anytime.',
  'tour.hub.basicBadge': 'Getting started',
  'tour.hub.modulesTitle': 'Feature guides',
  'tour.hub.modulesLede': 'Pick a feature to learn. The demo window plays each step next to the highlighted control.',
  'tour.hub.start': 'Start guide',
  'tour.hub.replay': 'Replay',
  'tour.hub.statusNew': 'Not started',
  'tour.hub.statusStarted': 'Replayable',
  'tour.hub.statusCompleted': 'Completed',
  'tour.hub.steps': '{count} steps',

  // Guide catalog
  'tour.guide.basic.title': 'Getting started',
  'tour.guide.basic.desc': 'Tour the console: overview, open API keys, copy the endpoint, search, and find the create button.',
  'tour.guide.dashboard.title': 'Overview',
  'tour.guide.dashboard.desc': 'Announcements, usage stats, charts, recent calls, and channel status.',
  'tour.guide.keys.title': 'API keys',
  'tour.guide.keys.desc': 'Endpoint, create button, search and filters, view switch, and key cards.',
  'tour.guide.usage.title': 'Usage records',
  'tour.guide.usage.desc': 'Date range, summary metrics, charts and breakdowns, filters, and request logs.',
  'tour.guide.plaza.title': 'Model Plaza',
  'tour.guide.plaza.desc': 'Filter by vendor and billing mode, then explore model cards, tiers, and pricing.',
  'tour.guide.channels.title': 'Available channels',
  'tour.guide.channels.desc': 'Filter channels by platform and group, search, and inspect supported models.',

  'tour.dash.notice.title': 'Announcements & support',
  'tour.dash.notice.body': 'The latest announcement and support channels sit at the top; open the announcement for details.',
  'tour.dash.stats.title': 'Balance and today',
  'tour.dash.stats.body': 'Balance, today / total tokens and requests, and performance metrics live in this card.',
  'tour.dash.charts.title': 'Trends & breakdown',
  'tour.dash.charts.body': 'Switch the date range and day / hour grouping to review model and token trends.',
  'tour.dash.recent.title': 'Recent calls',
  'tour.dash.recent.body': 'Calls from the last 7 days appear here; open “View all” for full usage records.',
  'tour.dash.status.title': 'Channel status',
  'tour.dash.status.body': 'Health and availability of your currently available channels are summarized here.',

  'tour.keys.endpoint.title': 'API endpoint',
  'tour.keys.endpoint.body': 'The default address and custom endpoints live in this row; click to copy.',
  'tour.keys.create.title': 'Create API key',
  'tour.keys.create.body': 'Create a key here, give it a name and pick a group — then keep the generated key safe.',
  'tour.keys.search.title': 'Search and filter',
  'tour.keys.search.body': 'Search by name or key, and combine group, status and sort controls to find keys quickly.',
  'tour.keys.toggle.title': 'Cards / table view',
  'tour.keys.toggle.body': 'Cards are clearer for a few keys; switch to the table when the list grows.',
  'tour.keys.list.title': 'Key cards',
  'tour.keys.list.body': 'Each card shows spend, limit, group and quick actions like copy, import, disable and edit.',

  'tour.usage.range.title': 'Date range',
  'tour.usage.range.body': 'Pick a custom range or today / 24h / 7 days, and view by day or hour.',
  'tour.usage.stats.title': 'Summary metrics',
  'tour.usage.stats.body': 'Actual spend, requests, total tokens and average latency at a glance.',
  'tour.usage.charts.title': 'Trends & distribution',
  'tour.usage.charts.body': 'Token trend, model, endpoint and group breakdowns all live here.',
  'tour.usage.filters.title': 'Filters',
  'tour.usage.filters.body': 'Filter by key, model, group, type and billing; export CSV or switch to failed requests on the right.',
  'tour.usage.logs.title': 'Request logs',
  'tour.usage.logs.body': 'Every call is listed with time, model, tokens, latency and cost.',

  'tour.plaza.filters.title': 'Filter models',
  'tour.plaza.filters.body': 'Narrow the catalog by vendor and billing mode (Token / image / per request / video).',
  'tour.plaza.results.title': 'Result count',
  'tour.plaza.results.body': 'The number of matching models for the current filters appears here.',
  'tour.plaza.card.title': 'Model card',
  'tour.plaza.card.body': 'Cards show your price, tier switches and a pricing entry; open a card for group details.',
  'tour.plaza.pricing.title': 'Pricing details',
  'tour.plaza.pricing.body': 'Open “View pricing” to expand each group’s current price and official reference price.',

  'tour.channels.filters.title': 'Filter channels',
  'tour.channels.filters.body': 'Filter by platform and group; on mobile the same panel opens from the top filter button.',
  'tour.channels.search.title': 'Search channels',
  'tour.channels.search.body': 'Search by channel or model name; refresh the list from the right.',
  'tour.channels.toolbar.title': 'Results & refresh',
  'tour.channels.toolbar.body': 'The toolbar shows the current result count and a refresh button for the list.',
  'tour.channels.cards.title': 'Channel cards',
  'tour.channels.cards.body': 'Cards list available groups and supported models; hover or tap a model for pricing.',
}

export function useConsoleTourCopy() {
  const i18n = useI18n() as unknown as { locale?: unknown }
  const dict = computed<Dict>(() => {
    let code = ''
    try {
      const raw = i18n?.locale
      code = typeof raw === 'string' ? raw : String((raw as { value?: unknown } | null)?.value ?? '')
    } catch {
      code = ''
    }
    return code.toLowerCase().startsWith('zh') ? zh : en
  })
  const c = (key: string) => dict.value[key] ?? zh[key] ?? key
  return { c }
}
