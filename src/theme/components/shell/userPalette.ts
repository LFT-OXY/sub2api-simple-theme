import { ref, watch } from 'vue'
import { applyPaletteChange } from '@/utils/theme-transition'
import { STORAGE_KEYS } from '@/theme/utils/storageKeys'

export const paletteOptions = ['blue', 'lime', 'iris'] as const
export type UserPalette = typeof paletteOptions[number]

function readStoredPalette(): UserPalette {
  if (typeof window === 'undefined') return 'blue'
  try {
    const value = window.localStorage.getItem(STORAGE_KEYS.palette)
    return value === 'lime' || value === 'iris' ? value : 'blue'
  } catch {
    return 'blue'
  }
}

const palette = ref<UserPalette>(readStoredPalette())

if (typeof document !== 'undefined') {
  const root = document.documentElement
  const apply = (value: UserPalette) => {
    root.classList.toggle('st-palette-lime', value === 'lime')
    root.classList.toggle('st-palette-iris', value === 'iris')
  }
  apply(palette.value)
  watch(palette, (value) => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.palette, value)
    } catch {
      // 存不了就只在本次会话生效
    }
    applyPaletteChange(() => apply(value))
  }, { flush: 'sync' })
}

export function useUserPalette() {
  return palette
}
