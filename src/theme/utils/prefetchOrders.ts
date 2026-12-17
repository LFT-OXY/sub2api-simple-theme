import { paymentAPI } from '@/api/payment'
import { getUserTablePageSize } from '@/theme/utils/tablePageSize'

const loadOrders = () => paymentAPI.getMyOrders({ page: 1, page_size: getUserTablePageSize() }).then((res) => res.data)
const loadRefundEligibility = () => paymentAPI.getRefundEligibleProviders().then((res) => res.data)

let initialOrders: ReturnType<typeof loadOrders> | null = loadOrders()
let initialRefund: ReturnType<typeof loadRefundEligibility> | null = loadRefundEligibility()
if (initialOrders) void initialOrders.catch(() => {})
if (initialRefund) void initialRefund.catch(() => {})

export function takeInitialOrders(): ReturnType<typeof loadOrders> {
  const request = initialOrders ?? loadOrders()
  initialOrders = null
  return request
}

export function takeInitialRefundEligibility(): ReturnType<typeof loadRefundEligibility> {
  const request = initialRefund ?? loadRefundEligibility()
  initialRefund = null
  return request
}
