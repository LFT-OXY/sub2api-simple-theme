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
  | 'fill-key-form'
  | 'submit-create-key'
  | 'open-quick-import'

export interface TourStep {
  id: string
  route?: string
  target?: string
  targetMobile?: string
  /** 仅移动虚拟光标，不改变高亮目标（用于弹窗类步骤指向弹窗内的实际点击位置） */
  cursorTarget?: string
  placement?: TourPlacement
  title: string
  body: string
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
