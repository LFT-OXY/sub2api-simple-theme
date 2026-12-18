import channelMonitorV2 from '../channelMonitorV2'
import monitorCommon from '../parts/dashboard/monitorCommon'
import channelStatus from '../parts/dashboard/channelStatus'

export default {
  ...channelMonitorV2,
  ...monitorCommon,
  ...channelStatus,
}
