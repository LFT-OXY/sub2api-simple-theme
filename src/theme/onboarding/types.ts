export interface TourRect {
  x: number
  y: number
  width: number
  height: number
}

export type TourPlacement = 'top' | 'bottom' | 'left' | 'right'

export type TourActionType =
  | 'navigate-keys'
  | 'open-create-modal'
  | 'fill-key-name'
  | 'select-key-group'
  | 'submit-create-key'
  | 'open-quick-import'

export type TourPreviewKind =
  | 'welcome'
  | 'goto-keys'
  | 'create'
  | 'input'
  | 'provider'
  | 'select'
  | 'submit'
  | 'import-card'
  | 'import-pick'

export interface TourStep {
  id: string
  route?: string
  target?: string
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
