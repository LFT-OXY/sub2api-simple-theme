import userChannelsAPI, { type UserAvailableChannel } from '@/api/channels'
import userGroupsAPI from '@/api/groups'
import { getModelPlaza, type ModelPlazaResponse } from '@/api/modelPlaza'
import type { Group } from '@/types'
import { prefetchedOr } from '@/utils/apiPrefetch'

interface InitialChannelsLoad {
  list: Promise<UserAvailableChannel[]>
  rates: Promise<Record<number, number>>
  groups: Promise<Group[]>
  plaza: Promise<ModelPlazaResponse | null>
}

const loadList = () => prefetchedOr<UserAvailableChannel[]>('/channels/available', () => userChannelsAPI.getAvailable()) ?? userChannelsAPI.getAvailable()
const loadRates = () => prefetchedOr<Record<number, number>>('/groups/rates', () => userGroupsAPI.getUserGroupRates()) ?? userGroupsAPI.getUserGroupRates()
const loadGroups = () => prefetchedOr<Group[]>('/groups/available', () => userGroupsAPI.getAvailable()) ?? userGroupsAPI.getAvailable()
const loadPlaza = () => (prefetchedOr<ModelPlazaResponse>('/model-plaza', () => getModelPlaza()) ?? getModelPlaza()).catch(() => null)

function start(): InitialChannelsLoad {
  const load: InitialChannelsLoad = {
    list: loadList(),
    rates: loadRates(),
    groups: loadGroups(),
    plaza: loadPlaza(),
  }
  // 页面挂载前请求已发出，先挂一个空 catch 避免未消费前出现未处理拒绝。
  void load.list.catch(() => {})
  void load.rates.catch(() => {})
  void load.groups.catch(() => {})
  return load
}

let initial: InitialChannelsLoad | null = start()

export function takeInitialChannelsLoad(): InitialChannelsLoad {
  const load = initial ?? start()
  initial = null
  return load
}
