import { prefetchedOr } from '@/utils/apiPrefetch'
import { getUserTablePageSize } from '@/theme/utils/tablePageSize'

type PaymentApi = typeof import('@/api/payment')['paymentAPI']
type OrdersResponse = Awaited<ReturnType<PaymentApi['getMyOrders']>>['data']
type RefundEligibilityResponse = Awaited<ReturnType<PaymentApi['getRefundEligibleProviders']>>['data']

let paymentApiPromise: Promise<PaymentApi> | null = null
function loadPaymentAPI(): Promise<PaymentApi> {
  if (!paymentApiPromise) paymentApiPromise = import('@/api/payment').then((mod) => mod.paymentAPI)
  return paymentApiPromise
}

const loadOrders = (): Promise<OrdersResponse> => {
  const pageSize = getUserTablePageSize()
  if (pageSize === 10) {
    const prefetched = prefetchedOr<OrdersResponse>(
      '/payment/orders/my?page=1&page_size=10',
      () => loadPaymentAPI().then((api) => api.getMyOrders({ page: 1, page_size: pageSize })).then((res) => res.data),
    )
    if (prefetched) return prefetched
  }
  return loadPaymentAPI()
    .then((api) => api.getMyOrders({ page: 1, page_size: pageSize }))
    .then((res) => res.data)
}

const loadRefundEligibility = (): Promise<RefundEligibilityResponse> => {
  const prefetched = prefetchedOr<RefundEligibilityResponse>(
    '/payment/orders/refund-eligible-providers',
    () => loadPaymentAPI().then((api) => api.getRefundEligibleProviders()).then((res) => res.data),
  )
  if (prefetched) return prefetched
  return loadPaymentAPI()
    .then((api) => api.getRefundEligibleProviders())
    .then((res) => res.data)
}

let initialOrders: Promise<OrdersResponse> | null = loadOrders()
let initialRefund: Promise<RefundEligibilityResponse> | null = loadRefundEligibility()
if (initialOrders) void initialOrders.catch(() => {})
if (initialRefund) void initialRefund.catch(() => {})

export function takeInitialOrders(): Promise<OrdersResponse> {
  const request = initialOrders ?? loadOrders()
  initialOrders = null
  return request
}

export function takeInitialRefundEligibility(): Promise<RefundEligibilityResponse> {
  const request = initialRefund ?? loadRefundEligibility()
  initialRefund = null
  return request
}
