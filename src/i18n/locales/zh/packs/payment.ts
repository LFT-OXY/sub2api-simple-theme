import payment from '../parts/misc/payment'
import userSubscriptions from '../parts/misc/userSubscriptions'
import subscriptionProgress from '../parts/misc/subscriptionProgress'
import purchase from '../parts/misc/purchase'

export default {
  ...payment,
  ...userSubscriptions,
  ...subscriptionProgress,
  ...purchase,
}
