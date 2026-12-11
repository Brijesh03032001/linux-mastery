import { h } from 'vue'
import DefaultTheme from 'vitepress/theme'
import NotesApp from './NotesApp.vue'
import './custom.css'

export default {
  extends: DefaultTheme,
  // The highlights and notes feature is mounted once, at the bottom of every page.
  Layout: () => h(DefaultTheme.Layout, null, { 'layout-bottom': () => h(NotesApp) }),
  enhanceApp() {
    // Click a diagram to enlarge it, click again (or press Escape) to shrink it.
    if (typeof window === 'undefined') return
    document.addEventListener('click', (e) => {
      const t = e.target
      if (t && t.tagName === 'IMG' && t.closest('.vp-doc')) {
        t.classList.toggle('zoomed')
      } else {
        document.querySelectorAll('.vp-doc img.zoomed').forEach((i) => i.classList.remove('zoomed'))
      }
    })
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        document.querySelectorAll('.vp-doc img.zoomed').forEach((i) => i.classList.remove('zoomed'))
      }
    })
  },
}
