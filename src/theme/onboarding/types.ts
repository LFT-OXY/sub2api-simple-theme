export interface TourRect {
  x: number
  y: number
  width: number
  height: number
}

export type TourPlacement = 'top' | 'bottom' | 'left' | 'right'

export type TourActionType =
  | 'point-overview'
  | 'point-quick-keys'
  | 'navigate-keys'
  | 'copy-endpoint'
  | 'type-search'
  | 'point-create'

export type TourPreviewKind =
  | 'welcome'
  | 'overview'
  | 'goto-keys'
  | 'endpoint'
  | 'search'
  | 'create'
  | 'range'
  | 'stats'
  | 'chart'
  | 'filters'
  | 'table'
  | 'cards'
  | 'toggle'
  | 'click'

export interface TourStep {
  id: string
  route?: string
  target?: string
  targetMobile?: string
  placement?: TourPlacement
  title: string
  body: string
  preview: TourPreviewKind
  action?: TourActionType
  nextAction?: TourActionType
}

export interface CursorState {
  visible: boolean
  x: number
  y: number
  pressing: boolean
}

export interface RippleState {
  id: number
  x: number
  y: number
}

export interface ActionHintState {
  id: number
  x: number
  y: number
  text: string
}

export type GuideFeature = 'modelPlaza' | 'availableChannels'

export interface GuideDefinition {
  id: string
  route: string
  titleKey: string
  descKey: string
  feature?: GuideFeature
  steps: TourStep[]
}
