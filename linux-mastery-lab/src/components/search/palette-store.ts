import { useEffect } from 'react'
import { create } from 'zustand'

/** Tiny always-loaded part of the command palette: open state and the global shortcuts. */
export const usePalette = create<{ open: boolean; loaded: boolean; setOpen(v: boolean): void }>()((set) => ({
  open: false,
  loaded: false,
  setOpen: (open) => set((s) => ({ open, loaded: s.loaded || open })),
}))

export function usePaletteHotkeys() {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const { open, setOpen } = usePalette.getState()
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setOpen(!open)
      } else if (e.key === '/' && !open) {
        const t = e.target as HTMLElement
        if (t.closest('input, textarea, [contenteditable="true"], .xterm')) return
        e.preventDefault()
        setOpen(true)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])
}
