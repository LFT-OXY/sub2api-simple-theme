import type { TourStep } from './types'

/** 单条新手引导：真实页面 + 假数据，从首页快捷入口走到快捷导入，共 6 步。 */
export function createQuickTourSteps(c: (key: string) => string): TourStep[] {
  return [
    {
      id: 'goto-keys',
      route: '/dashboard',
      target: '[data-tour="dash-quick-keys"]',
      placement: 'left',
      title: c('tour.gotoKeys.title'),
      body: c('tour.gotoKeys.body'),
      nextAction: 'navigate-keys',
    },
    {
      id: 'keys-create',
      route: '/keys',
      target: '[data-tour="keys-create-btn"]',
      placement: 'left',
      title: c('tour.keys.create.title'),
      body: c('tour.keys.create.body'),
      nextAction: 'open-create-modal',
    },
    {
      id: 'keys-fill',
      route: '/keys',
      target: '.modal-content',
      targetMobile: '[data-tour="key-form-group"]',
      placement: 'right',
      title: c('tour.keys.fill.title'),
      body: c('tour.keys.fill.body'),
      action: 'fill-key-form',
    },
    {
      id: 'keys-submit',
      route: '/keys',
      target: '[data-tour="key-form-submit"]',
      placement: 'right',
      title: c('tour.keys.submit.title'),
      body: c('tour.keys.submit.body'),
      nextAction: 'submit-create-key',
    },
    {
      id: 'keys-quick-import',
      route: '/keys',
      target: '[data-tour="keys-list"] .keys__quick-import',
      placement: 'top',
      title: c('tour.quickImport.title'),
      body: c('tour.quickImport.body'),
      nextAction: 'open-quick-import',
    },
    {
      id: 'quick-import',
      route: '/keys',
      target: '[data-tour="quick-import-options"]',
      placement: 'right',
      title: c('tour.quickImport.chooseTitle'),
      body: c('tour.quickImport.chooseBody'),
    },
  ]
}
