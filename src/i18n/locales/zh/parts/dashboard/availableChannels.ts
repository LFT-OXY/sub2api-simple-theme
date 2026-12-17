export default {
    // Available Channels (user-facing)
  availableChannels: {
    title: '可用渠道',
    description: '查看您可访问的渠道与其支持的模型、定价',
    searchPlaceholder: '搜索渠道或模型...',
    empty: '暂无可用渠道',
    noModels: '未配置模型',
    noPricing: '未配置定价',
    exclusive: '专属',
    public: '公开',
    exclusiveTooltip: '管理员授权给你的专属分组',
    publicTooltip: '对所有用户公开的分组',
    columns: {
      name: '渠道名',
      description: '描述',
      platform: '平台',
      groups: '我可访问的分组',
      supportedModels: '支持模型'
    },
    pricing: {
      billingMode: '计费模式',
      billingModeToken: '按 Token',
      billingModePerRequest: '按次',
      billingModeImage: '按图片',
      billingModeVideo: '按视频',
      originalPrice: '基准价',
      currentPrice: '当前价',
      videoPrice: '视频单价',
      unitPerSecond: '/ 秒',
      inputPrice: '输入',
      outputPrice: '输出',
      cacheWritePrice: '缓存写入',
      cacheWrite5mPrice: '缓存写入（5m）',
      cacheWrite1hPrice: '缓存写入（1h）',
      cacheWrite12hPrice: '缓存写入（12h）',
      cacheReadPrice: '缓存读取',
      imageInputPrice: '图片输入',
      imageOutputPrice: '图片输出',
      perRequestPrice: '每次请求',
      intervals: '阶梯定价',
      unitPerMillion: '/ 1M token',
      unitPerRequest: '/ 次'
    }
  }
}
