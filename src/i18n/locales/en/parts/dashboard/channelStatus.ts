export default {
    // Channel Status (user-facing read-only view)
  channelStatus: {
    title: 'Channel Status',
                loadError: 'Failed to load channel status',
    detailLoadError: 'Failed to load channel detail',
    detailTitle: 'Channel Detail',
    closeDetail: 'Close',
    windowTab: {
      '7d': '7 days',
      '15d': '15 days',
      '30d': '30 days'
    },
    overall: {
      operational: 'OPERATIONAL',
      degraded: 'DEGRADED',
      unavailable: 'UNAVAILABLE'
    },
    columns: {
                  groupName: 'Group',
            availability7d: '7d Availability',
          },
    detailColumns: {
      model: 'Model',
      latestStatus: 'Latest Status',
      latestLatency: 'Latest Latency (ms)',
      availability7d: '7d Availability',
      availability15d: '15d Availability',
      availability30d: '30d Availability',
      avgLatency7d: '7d Avg Latency (ms)'
    },
    empty: {
      title: 'No channels available',
      description: 'No monitored channels have been configured yet.'
    }
  }
}
