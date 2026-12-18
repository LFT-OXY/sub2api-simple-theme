import common from './parts/common/common'
import nav from './parts/common/nav'
import stepUp from './parts/common/stepUp'
import announcements from './parts/misc/announcements'
import groups from './parts/dashboard/groups'
import empty from './parts/dashboard/empty'
import table from './parts/dashboard/table'
import pagination from './parts/dashboard/pagination'
import errors from './parts/dashboard/errors'
import batchImageGuide from './parts/landing/batchImageGuide'

export default {
  ...common,
  ...nav,
  ...stepUp,
  ...announcements,
  ...groups,
  ...empty,
  ...table,
  ...pagination,
  ...errors,
  ...batchImageGuide,
}
