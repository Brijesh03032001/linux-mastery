import { create } from 'zustand'

export type ThemePref = 'dark' | 'light' | 'system'
const KEY = 'lml-theme'

const systemTheme = () =>
  typeof matchMedia !== 'undefined' && matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark'

export function applyTheme(pref: ThemePref) {
  const resolved = pref === 'system' ? systemTheme() : pref
  document.documentElement.dataset.theme = resolved
  document
    .querySelector('meta[name="theme-color"]')
    ?.setAttribute('content', resolved === 'dark' ? '#252525' : '#f2f2f2')
  return resolved
}

const initial = (): ThemePref => {
  try {
    const v = localStorage.getItem(KEY)
    return v === 'dark' || v === 'light' || v === 'system' ? v : 'system'
  } catch {
    return 'system'
  }
}

export const useTheme = create<{
  pref: ThemePref
  resolved: 'dark' | 'light'
  setPref(p: ThemePref): void
}>()((set) => ({
  pref: initial(),
  resolved:
    typeof document !== 'undefined' && document.documentElement.dataset.theme === 'light' ? 'light' : 'dark',
  setPref(pref) {
    try {
      localStorage.setItem(KEY, pref)
    } catch {
      /* ignore */
    }
    set({ pref, resolved: applyTheme(pref) })
  },
}))

if (typeof matchMedia !== 'undefined') {
  matchMedia('(prefers-color-scheme: light)').addEventListener('change', () => {
    const { pref } = useTheme.getState()
    if (pref === 'system') useTheme.setState({ resolved: applyTheme('system') })
  })
}
