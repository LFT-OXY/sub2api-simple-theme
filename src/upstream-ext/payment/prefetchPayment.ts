import type { CheckoutInfoResponse } from '@/types/payment'
import { prefetchedOr } from '@/utils/apiPrefetch'

function loadFromApi(): Promise<CheckoutInfoResponse> {
  return import('@/api/payment').then((mod) => mod.paymentAPI.getCheckoutInfo()).then((res) => res.data)
}

const load = () => loadFromApi()

let initial: Promise<CheckoutInfoResponse> | null =
  prefetchedOr<CheckoutInfoResponse>('/payment/checkout-info', loadFromApi) ?? load()
if (initial) void initial.catch(() => {})

export function takeInitialCheckoutInfo(): Promise<CheckoutInfoResponse> {
  const request = initial ?? prefetchedOr<CheckoutInfoResponse>('/payment/checkout-info', loadFromApi) ?? load()
  initial = null
  return request
}
