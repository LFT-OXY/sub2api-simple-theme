import { paymentAPI } from '@/api/payment'
import type { CheckoutInfoResponse } from '@/types/payment'
import { prefetchedOr } from '@/theme/utils/apiPrefetch'

const load = () => paymentAPI.getCheckoutInfo().then((res) => res.data)

let initial: Promise<CheckoutInfoResponse> | null =
  prefetchedOr<CheckoutInfoResponse>('/payment/checkout-info', load) ?? load()
if (initial) void initial.catch(() => {})

export function takeInitialCheckoutInfo(): Promise<CheckoutInfoResponse> {
  const request = initial ?? prefetchedOr<CheckoutInfoResponse>('/payment/checkout-info', load) ?? load()
  initial = null
  return request
}
