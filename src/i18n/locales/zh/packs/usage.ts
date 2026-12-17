import usage from '../parts/dashboard/usage'
import dashboard from '../parts/dashboard/dashboard'
import dates from '../parts/dashboard/dates'
import availableChannels from '../parts/dashboard/availableChannels'

export default {
  ...usage,
  ...dashboard,
  ...dates,
  ...availableChannels,
}
