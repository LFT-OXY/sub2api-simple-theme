import usage from '../parts/dashboard/usage'
import channelMonitorV2 from '../channelMonitorV2'
import dashboard from '../parts/dashboard/dashboard'
import dates from '../parts/dashboard/dates'
import monitorCommon from '../parts/dashboard/monitorCommon'
import channelStatus from '../parts/dashboard/channelStatus'

export default {
  ...usage,
  ...channelMonitorV2,
  ...dashboard,
  ...dates,
  ...monitorCommon,
  ...channelStatus,
}
