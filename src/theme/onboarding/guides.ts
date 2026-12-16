import type { TourStep } from './types'

/** 单条新手引导：首页进入 API 密钥，用示例动画了解创建表单，再一路走到快捷导入，由用户自行选择 Agent。 */
export function createQuickTourSteps(c: (key: string) => string): TourStep[] {
  return [
    {
      id: 'welcome',
      route: '/dashboard',
      title: c('tour.welcome.title'),
      body: c('tour.welcome.body'),
      preview: 'welcome',
    },
    {
      id: 'goto-keys',
      route: '/dashboard',
      target: '[data-tour="dash-quick-keys"]',
      placement: 'left',
      title: c('tour.gotoKeys.title'),
      body: c('tour.gotoKeys.body'),
      preview: 'goto-keys',
      nextAction: 'navigate-keys',
    },
    {
      id: 'keys-create',
      route: '/keys',
      target: '[data-tour="keys-create-btn"]',
      placement: 'left',
      title: c('tour.keys.create.title'),
      body: c('tour.keys.create.body'),
      preview: 'create',
    },
    {
      id: 'keys-name',
      route: '/keys',
      title: c('tour.keys.name.title'),
      body: c('tour.keys.name.body'),
      preview: 'input',
    },
    {
      id: 'keys-provider',
      route: '/keys',
      title: c('tour.keys.provider.title'),
      body: c('tour.keys.provider.body'),
      preview: 'provider',
    },
    {
      id: 'keys-group',
      route: '/keys',
      title: c('tour.keys.group.title'),
      body: c('tour.keys.group.body'),
      preview: 'select',
    },
    {
      id: 'keys-submit',
      route: '/keys',
      title: c('tour.keys.submit.title'),
      body: c('tour.keys.submit.body'),
      preview: 'submit',
    },
    {
      id: 'keys-quick-import',
      route: '/keys',
      target: '[data-tour="keys-list"] .keys__quick-import',
      placement: 'top',
      title: c('tour.quickImport.title'),
      body: c('tour.quickImport.body'),
      preview: 'import-card',
      nextAction: 'open-quick-import',
    },
    {
      id: 'quick-import',
      route: '/keys',
      target: '[data-tour="quick-import-options"]',
      placement: 'right',
      title: c('tour.quickImport.chooseTitle'),
      body: c('tour.quickImport.chooseBody'),
      preview: 'import-pick',
    },
  ]
}
