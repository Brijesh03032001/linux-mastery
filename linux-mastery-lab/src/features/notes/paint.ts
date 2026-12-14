// Painting highlights with the CSS Custom Highlight API: Range objects registered in CSS.highlights
// and styled with ::highlight(). The page's DOM, which React owns, is never modified.
import type { HighlightColor } from '@/store/types'
import { COLORS } from './io'

export const PAINT = {
  amber: 'lml-hl-amber',
  mint: 'lml-hl-mint',
  violet: 'lml-hl-violet',
  coral: 'lml-hl-coral',
  noted: 'lml-hl-noted',
  focus: 'lml-hl-focus',
} as const

export const canPaint = () =>
  typeof CSS !== 'undefined' && 'highlights' in CSS && typeof globalThis.Highlight === 'function'

const STYLE_ID = 'lml-highlight-styles'
const STYLES = `
${COLORS.map((c) => `::highlight(${PAINT[c.id]}) { background-color: color-mix(in oklab, ${c.swatch} 40%, transparent); }`).join('\n')}
::highlight(${PAINT.noted}) { text-decoration-line: underline; text-decoration-style: dotted; text-decoration-thickness: 2px; text-decoration-color: color-mix(in oklab, currentColor 60%, transparent); }
::highlight(${PAINT.focus}) { background-color: color-mix(in oklab, #f2b13a 72%, transparent); text-decoration-line: underline; text-decoration-thickness: 2px; text-decoration-color: currentColor; }
@keyframes lml-sheet-in { from { opacity: 0; transform: translateX(28px); } }
@keyframes lml-fade-in { from { opacity: 0; } }
@media print { [data-lml-notes-ui] { display: none !important; } }
`

/** Inject the ::highlight() rules once. The style element lives in <head>, outside React's tree. */
export function ensureStyles() {
  if (typeof document === 'undefined' || document.getElementById(STYLE_ID)) return
  const el = document.createElement('style')
  el.id = STYLE_ID
  el.textContent = STYLES
  document.head.appendChild(el)
}

function set(name: string, ranges: Range[], priority: number) {
  if (!ranges.length) {
    CSS.highlights.delete(name)
    return
  }
  const h = new Highlight(...ranges)
  h.priority = priority
  CSS.highlights.set(name, h)
}

export function paint(byColor: Record<HighlightColor, Range[]>, noted: Range[], focus: Range[]) {
  if (!canPaint()) return
  for (const c of COLORS) set(PAINT[c.id], byColor[c.id], 1)
  set(PAINT.noted, noted, 2)
  set(PAINT.focus, focus, 3)
}

export function clearPaint() {
  if (!canPaint()) return
  for (const name of Object.values(PAINT)) CSS.highlights.delete(name)
}
