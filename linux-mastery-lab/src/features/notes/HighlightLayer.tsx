// Highlights and notes on lesson and guide pages (a React port of the VitePress NotesApp).
//
// - Select text inside `rootRef` to get a toolbar: four colours, Note, Copy (Alt+H focuses it).
// - Highlights are painted with the CSS Custom Highlight API, so the React-rendered page is never
//   modified. Without the API they are still saved and listed in the drawer, just not painted.
// - Each highlight is anchored by text offsets plus quote, prefix and suffix (see anchor.ts) and is
//   re-located whenever the page key changes or the content re-renders (MutationObserver).
// - Clicking a highlighted passage opens a popover to edit its note, change colour or delete it.
// - The Notes button opens a drawer with this page's highlights and a note for the whole page.
import { useCallback, useEffect, useId, useMemo, useRef, useState, type RefObject } from 'react'
import { createPortal } from 'react-dom'
import { Link, useLocation } from 'react-router'
import { motion, useReducedMotion } from 'motion/react'
import { Dialog as D } from 'radix-ui'
import { ArrowRight, Copy, Crosshair, NotebookPen, StickyNote, Trash2, X } from 'lucide-react'
import type { Highlight as Item, HighlightColor } from '@/store/types'
import { useProgress } from '@/store/progress'
import { Button } from '@/components/ui/button'
import { LiveRegion } from '@/simulators/kit/LiveRegion'
import { cn, clamp, plural } from '@/lib/utils'
import { uid } from '@/features/practice/text'
import {
  collectText,
  headingFor,
  hitTest,
  locate,
  makeAnchor,
  MAX_QUOTE,
  pointOffset,
  rangesFor,
  type Anchor,
} from './anchor'
import { canPaint, clearPaint, ensureStyles, paint } from './paint'
import { COLORS, colorLabel, isColor } from './io'
import { ColorPicker, NoteField, saveItem, short, swatchOf } from './parts'

interface Props {
  rootRef: RefObject<HTMLElement | null>
  pageKey: string
  pageTitle: string
}
interface Box {
  left: number
  top: number
  right: number
  bottom: number
  width: number
}
interface Draft extends Anchor {
  heading: string
  display: string
  box: Box
}
interface Located {
  ranges: Range[]
  start: number
  end: number
}

const UI = 'data-lml-notes-ui'
const TOOLBAR_W = 300
const POPOVER_W = 340
const PREF_KEY = 'lml-hl-color'
/** Only one layer paints at a time; the last one to paint owns CSS.highlights. */
let owner: object | null = null

const toBox = (r: DOMRect): Box => ({
  left: r.left,
  top: r.top,
  right: r.right,
  bottom: r.bottom,
  width: r.width,
})
const toolbarAt = (b: Box) => {
  const w = Math.min(TOOLBAR_W, window.innerWidth - 16)
  return {
    left: clamp(b.left + b.width / 2 - w / 2, 8, window.innerWidth - w - 8),
    top: b.top > 130 ? b.top - 52 : b.bottom + 10,
  }
}
const popoverAt = (b: Box) => {
  const w = Math.min(POPOVER_W, window.innerWidth - 16)
  return {
    left: clamp(b.left, 8, window.innerWidth - w - 8),
    top: b.bottom + 270 > window.innerHeight ? Math.max(72, b.top - 262) : b.bottom + 8,
  }
}
const sameRecord = (a: Record<string, number>, b: Record<string, number>) => {
  const ka = Object.keys(a)
  return ka.length === Object.keys(b).length && ka.every((k) => a[k] === b[k])
}

function usePreferredColor(): [HighlightColor, (c: HighlightColor) => void] {
  const [c, setC] = useState<HighlightColor>(() => {
    try {
      const v = localStorage.getItem(PREF_KEY)
      return isColor(v) ? v : 'amber'
    } catch {
      return 'amber'
    }
  })
  const set = useCallback((v: HighlightColor) => {
    setC(v)
    try {
      localStorage.setItem(PREF_KEY, v)
    } catch {
      /* storage blocked: keep the choice for this visit only */
    }
  }, [])
  return [c, set]
}

export function HighlightLayer({ rootRef, pageKey, pageTitle }: Props) {
  const all = useProgress((s) => s.highlights)
  const upsert = useProgress((s) => s.upsertHighlight)
  const remove = useProgress((s) => s.removeHighlight)
  const items = useMemo(() => Object.values(all).filter((h) => h.page === pageKey), [all, pageKey])
  const marks = useMemo(() => items.filter((h) => h.type === 'hl'), [items])
  const pageNote = items.find((h) => h.type === 'page')
  const supported = useMemo(() => canPaint(), [])
  const reduce = useReducedMotion()
  const location = useLocation()
  const [color, setColor] = usePreferredColor()

  const me = useRef({})
  const located = useRef(new Map<string, Located>())
  const [positions, setPositions] = useState<Record<string, number> | null>(null)
  const [domVersion, setDomVersion] = useState(0)
  const [focusId, setFocusId] = useState<string | null>(null)
  const [draft, setDraft] = useState<Draft | null>(null)
  const [popover, setPopover] = useState<{ id: string; box: Box; focusNote: boolean } | null>(null)
  const [drawer, setDrawer] = useState(false)
  const [toast, setToast] = useState<{ text: string; undo?: Item } | null>(null)
  const [announce, setAnnounce] = useState('')
  const toolbarRef = useRef<HTMLDivElement>(null)
  const popoverRef = useRef<HTMLDivElement>(null)
  const focusTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const keyboardSelect = useRef(false)
  const pointerDown = useRef(false)
  const hasDraft = useRef(false)

  /* ---------- painting ---------- */

  useEffect(() => {
    ensureStyles()
    const token = me.current
    return () => {
      clearTimeout(focusTimer.current)
      if (owner === token) {
        clearPaint()
        owner = null
      }
    }
  }, [])

  // Content re-renders (tab switches, opened sections, late loads) change the text: re-locate.
  useEffect(() => {
    const root = rootRef.current
    if (!root) return
    let t: ReturnType<typeof setTimeout> | undefined
    const mo = new MutationObserver(() => {
      clearTimeout(t)
      t = setTimeout(() => setDomVersion((v) => v + 1), 120)
    })
    mo.observe(root, { childList: true, subtree: true, characterData: true })
    return () => {
      mo.disconnect()
      clearTimeout(t)
    }
  }, [rootRef, pageKey])

  useEffect(() => {
    const root = rootRef.current
    if (!root) return
    const model = collectText(root)
    const map = new Map<string, Located>()
    for (const h of marks) {
      const at = locate(model.text, h)
      if (at) map.set(h.id, { ranges: rangesFor(model, at[0], at[1]), start: at[0], end: at[1] })
    }
    located.current = map
    const next = Object.fromEntries([...map].map(([id, l]) => [id, l.start]))
    setPositions((prev) => (prev && sameRecord(prev, next) ? prev : next))
    if (!supported) return
    owner = me.current
    const byColor: Record<HighlightColor, Range[]> = { amber: [], mint: [], violet: [], coral: [] }
    const noted: Range[] = []
    for (const h of marks) {
      const l = map.get(h.id)
      if (!l) continue
      byColor[h.color].push(...l.ranges)
      if (h.note.trim()) noted.push(...l.ranges)
    }
    paint(byColor, noted, focusId ? (map.get(focusId)?.ranges ?? []) : [])
  }, [marks, domVersion, focusId, supported, rootRef, pageKey])

  useEffect(() => {
    setDraft(null)
    setPopover(null)
    setFocusId(null)
  }, [pageKey])

  useEffect(() => {
    if (!toast) return
    const t = setTimeout(() => setToast(null), toast.undo ? 6000 : 3200)
    return () => clearTimeout(t)
  }, [toast])

  const scrollToHighlight = useCallback(
    (id: string) => {
      const r = located.current.get(id)?.ranges[0]
      if (!r) {
        setToast({
          text: 'That passage is not on the page right now: it may be in a closed section or another tab, or the text changed.',
        })
        return
      }
      const box = r.getBoundingClientRect()
      window.scrollTo({
        top: window.scrollY + box.top - window.innerHeight * 0.35,
        behavior: reduce ? 'auto' : 'smooth',
      })
      setFocusId(id)
      setAnnounce('Scrolled to the highlight.')
      clearTimeout(focusTimer.current)
      focusTimer.current = setTimeout(() => setFocusId(null), 2000)
    },
    [reduce],
  )

  // Arriving from the Notes page with { state: { highlight: id } }: scroll to it once it is located.
  const target = (location.state as { highlight?: unknown } | null)?.highlight
  const handledNav = useRef<string | null>(null)
  useEffect(() => {
    if (
      typeof target !== 'string' ||
      handledNav.current === location.key ||
      !positions ||
      positions[target] === undefined
    )
      return
    const t = setTimeout(() => {
      handledNav.current = location.key
      scrollToHighlight(target)
    }, 150)
    return () => clearTimeout(t)
  }, [target, positions, location.key, scrollToHighlight])

  /* ---------- creating and editing ---------- */

  const clearSelection = () => window.getSelection()?.removeAllRanges()

  const create = (d: Draft, c: HighlightColor): Item => {
    const now = Date.now()
    const h: Item = {
      id: uid('hl'),
      type: 'hl',
      page: pageKey,
      pageTitle,
      quote: d.quote,
      prefix: d.prefix,
      suffix: d.suffix,
      start: d.start,
      end: d.end,
      color: c,
      note: '',
      heading: d.heading,
      createdAt: now,
      updatedAt: now,
    }
    upsert(h)
    return h
  }

  const applyColor = (c: HighlightColor) => {
    if (!draft) return
    setColor(c)
    create(draft, c)
    clearSelection()
    setDraft(null)
    setAnnounce(`Highlighted in ${colorLabel(c).toLowerCase()}.`)
  }

  const addNote = () => {
    if (!draft) return
    const h = create(draft, color)
    clearSelection()
    setPopover({ id: h.id, box: draft.box, focusNote: true })
    setDraft(null)
  }

  const copyQuote = () => {
    if (!draft) return
    const text = draft.display || draft.quote
    setDraft(null)
    navigator.clipboard?.writeText(text).then(
      () => setToast({ text: 'Copied to the clipboard.' }),
      () => setToast({ text: 'Copying is blocked in this browser.' }),
    )
  }

  const openPopover = (id: string, focusNote: boolean) => {
    const r = located.current.get(id)?.ranges[0]
    if (!r) return
    setPopover({ id, box: toBox(r.getBoundingClientRect()), focusNote })
    setDraft(null)
  }

  const deleteItem = (id: string) => {
    const it = useProgress.getState().highlights[id]
    remove(id)
    if (popover?.id === id) setPopover(null)
    if (it) setToast({ text: 'Highlight deleted.', undo: it })
  }

  const savePageNote = (text: string) => {
    const cur = useProgress.getState().highlights[`page:${pageKey}`] ?? pageNote
    if (!text.trim()) {
      if (cur) remove(cur.id)
      return
    }
    const now = Date.now()
    upsert({
      id: cur?.id ?? `page:${pageKey}`,
      type: 'page',
      page: pageKey,
      pageTitle,
      quote: '',
      prefix: '',
      suffix: '',
      start: 0,
      end: 0,
      color: cur?.color ?? 'amber',
      note: text,
      heading: '',
      createdAt: cur?.createdAt ?? now,
      updatedAt: now,
    })
  }

  /* ---------- document events ---------- */

  const evaluate = () => {
    const root = rootRef.current
    if (!root) return
    if (document.activeElement?.closest(`[${UI}]`)) return
    const sel = window.getSelection()
    if (!sel || sel.rangeCount === 0 || sel.isCollapsed) {
      setDraft(null)
      return
    }
    const range = sel.getRangeAt(0)
    if (!root.contains(range.startContainer) || !root.contains(range.endContainer)) {
      setDraft(null)
      return
    }
    const model = collectText(root)
    const a = makeAnchor(
      model.text,
      pointOffset(model, range.startContainer, range.startOffset),
      pointOffset(model, range.endContainer, range.endOffset),
    )
    if (!a) {
      setDraft(null)
      return
    }
    if (a.quote.length > MAX_QUOTE) {
      setDraft(null)
      setToast({ text: 'That selection is too long to highlight. Select a shorter passage.' })
      return
    }
    if (!hasDraft.current && keyboardSelect.current)
      setAnnounce('Text selected. Press Alt+H to highlight it.')
    setDraft({
      ...a,
      heading: headingFor(root, range.startContainer),
      display: sel.toString().replace(/\s+/g, ' ').trim(),
      box: toBox(range.getBoundingClientRect()),
    })
  }

  const onDocClick = (e: MouseEvent) => {
    const root = rootRef.current
    const t = e.target
    if (!root || !(t instanceof Element) || !root.contains(t)) return
    if (t.closest('a, button, input, textarea, select, summary, label, [role="button"]')) return
    const sel = window.getSelection()
    if (sel && !sel.isCollapsed) return
    const id = hitTest(
      [...located.current].map(([k, l]) => [k, l.ranges] as [string, Range[]]),
      e.clientX,
      e.clientY,
    )
    if (id) openPopover(id, false)
  }

  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'Escape') {
      if (popover) setPopover(null)
      else if (draft) setDraft(null)
      return
    }
    if (e.altKey && e.code === 'KeyH' && draft) {
      e.preventDefault()
      toolbarRef.current?.querySelector('button')?.focus()
      return
    }
    if (e.shiftKey && /^(Arrow|Home|End|Page)/.test(e.key)) keyboardSelect.current = true
  }

  const reposition = () => {
    setDraft((d) => {
      if (!d) return d
      const sel = window.getSelection()
      return sel && sel.rangeCount && !sel.isCollapsed
        ? { ...d, box: toBox(sel.getRangeAt(0).getBoundingClientRect()) }
        : d
    })
    setPopover((p) => {
      if (!p) return p
      const r = located.current.get(p.id)?.ranges[0]
      return r ? { ...p, box: toBox(r.getBoundingClientRect()) } : p
    })
  }

  const handlers = useRef({ evaluate, onDocClick, onKey, reposition })
  useEffect(() => {
    handlers.current = { evaluate, onDocClick, onKey, reposition }
    hasDraft.current = !!draft
  })

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined
    let raf = 0
    const down = (e: PointerEvent) => {
      pointerDown.current = true
      keyboardSelect.current = false
      const pop = popoverRef.current
      if (pop && e.target instanceof Node && !pop.contains(e.target)) setPopover(null)
    }
    const up = () => {
      pointerDown.current = false
      clearTimeout(timer)
      timer = setTimeout(() => handlers.current.evaluate(), 10)
    }
    const selection = () => {
      if (pointerDown.current) return
      clearTimeout(timer)
      timer = setTimeout(() => handlers.current.evaluate(), 200)
    }
    const click = (e: MouseEvent) => handlers.current.onDocClick(e)
    const key = (e: KeyboardEvent) => handlers.current.onKey(e)
    const move = () => {
      if (raf) return
      raf = requestAnimationFrame(() => {
        raf = 0
        handlers.current.reposition()
      })
    }
    document.addEventListener('pointerdown', down, true)
    document.addEventListener('pointerup', up)
    document.addEventListener('pointercancel', up)
    document.addEventListener('selectionchange', selection)
    document.addEventListener('click', click)
    document.addEventListener('keydown', key)
    window.addEventListener('scroll', move, { passive: true })
    window.addEventListener('resize', move)
    return () => {
      document.removeEventListener('pointerdown', down, true)
      document.removeEventListener('pointerup', up)
      document.removeEventListener('pointercancel', up)
      document.removeEventListener('selectionchange', selection)
      document.removeEventListener('click', click)
      document.removeEventListener('keydown', key)
      window.removeEventListener('scroll', move)
      window.removeEventListener('resize', move)
      clearTimeout(timer)
      if (raf) cancelAnimationFrame(raf)
    }
  }, [])

  /* ---------- render ---------- */

  const ready = positions !== null
  const sorted = [...marks].sort((a, b) => (positions?.[a.id] ?? a.start) - (positions?.[b.id] ?? b.start))
  const popItem = popover ? all[popover.id] : undefined
  const toolbarPos = draft ? toolbarAt(draft.box) : null

  const onToolbarKey = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return
    const buttons = [...(toolbarRef.current?.querySelectorAll('button') ?? [])]
    const i = buttons.indexOf(document.activeElement as HTMLButtonElement)
    const next = buttons[(i + (e.key === 'ArrowRight' ? 1 : buttons.length - 1)) % buttons.length]
    next?.focus()
    e.preventDefault()
  }

  return createPortal(
    <div {...{ [UI]: '' }}>
      {draft && toolbarPos && (
        <motion.div
          ref={toolbarRef}
          role="toolbar"
          aria-label="Highlight the selected text"
          initial={{ opacity: 0, y: 4 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.15, ease: 'easeOut' }}
          onMouseDown={(e) => e.preventDefault()}
          onKeyDown={onToolbarKey}
          className="fixed z-[60] flex items-center gap-0.5 rounded-full border border-line-strong bg-surface-3 py-1 pl-1.5 pr-1 shadow-[0_12px_32px_-10px_rgb(0_0_0/0.55)]"
          style={{ left: toolbarPos.left, top: toolbarPos.top }}
          {...{ [UI]: '' }}
        >
          {COLORS.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => applyColor(c.id)}
              aria-label={`Highlight in ${c.label.toLowerCase()}${color === c.id ? ' (last used)' : ''}`}
              title={`Highlight in ${c.label.toLowerCase()}`}
              className="grid size-8 place-items-center rounded-full transition-colors duration-150 hover:bg-surface-2"
            >
              <span
                className={cn(
                  'size-[18px] rounded-full',
                  color === c.id && 'ring-2 ring-ink/60 ring-offset-1 ring-offset-surface-3',
                )}
                style={{ background: c.swatch }}
              />
            </button>
          ))}
          <span aria-hidden className="mx-1 h-5 w-px bg-line-strong" />
          <button
            type="button"
            onClick={addNote}
            className="inline-flex h-8 items-center gap-1.5 rounded-full px-2.5 text-sm text-ink-muted transition-colors hover:bg-surface-2 hover:text-ink"
          >
            <StickyNote className="size-4" aria-hidden /> Note
          </button>
          <button
            type="button"
            onClick={copyQuote}
            className="inline-flex h-8 items-center gap-1.5 rounded-full px-2.5 text-sm text-ink-muted transition-colors hover:bg-surface-2 hover:text-ink"
          >
            <Copy className="size-4" aria-hidden /> Copy
          </button>
        </motion.div>
      )}

      {popover && popItem && (
        <HighlightPopover
          key={popItem.id}
          innerRef={popoverRef}
          item={popItem}
          pos={popoverAt(popover.box)}
          focusNote={popover.focusNote}
          onClose={() => setPopover(null)}
          onColor={(c) => {
            setColor(c)
            saveItem(popItem.id, { color: c })
          }}
          onDelete={() => deleteItem(popItem.id)}
        />
      )}

      <D.Root open={drawer} onOpenChange={setDrawer}>
        <D.Trigger asChild>
          <button
            type="button"
            className="fixed bottom-5 right-5 z-30 inline-flex h-11 items-center gap-2 rounded-full border border-line-strong bg-surface/90 pl-3.5 pr-4 text-sm font-medium text-ink shadow-[0_10px_28px_-12px_rgb(0_0_0/0.6)] backdrop-blur-md transition-colors hover:border-accent/60"
            aria-label={`Notes for this page${items.length ? `: ${plural(items.length, 'item')} saved` : ''}`}
          >
            <NotebookPen className="size-4 text-accent" aria-hidden />
            <span className="hidden sm:inline">Notes</span>
            {items.length > 0 && (
              <span
                className="grid min-w-5 place-items-center rounded-full bg-accent px-1.5 font-mono text-[0.7rem] leading-5 text-accent-ink"
                aria-hidden
              >
                {items.length}
              </span>
            )}
          </button>
        </D.Trigger>
        <D.Portal>
          <D.Overlay className="fixed inset-0 z-50 bg-black/45 data-[state=open]:animate-[lml-fade-in_180ms_ease-out]" />
          <D.Content
            {...{ [UI]: '' }}
            className="fixed inset-y-0 right-0 z-50 flex w-[min(440px,100vw)] flex-col border-l border-line bg-surface shadow-[-20px_0_50px_-20px_rgb(0_0_0/0.5)] outline-none data-[state=open]:animate-[lml-sheet-in_240ms_cubic-bezier(0.22,1,0.36,1)]"
          >
            <header className="flex items-start gap-3 border-b border-line px-5 py-4">
              <div className="min-w-0 flex-1">
                <D.Title className="font-display text-xl font-semibold">Notes on this page</D.Title>
                <D.Description className="mt-0.5 truncate text-sm text-ink-muted">{pageTitle}</D.Description>
              </div>
              <D.Close asChild>
                <Button variant="ghost" size="icon-sm" aria-label="Close notes">
                  <X />
                </Button>
              </D.Close>
            </header>
            <div className="flex-1 overflow-y-auto px-5 py-5">
              <NoteField
                key={pageKey}
                label="Note for this whole page"
                showLabel
                value={pageNote?.note ?? ''}
                onCommit={savePageNote}
                placeholder="Anything to remember about this page…"
              />
              {!supported && (
                <p className="mt-4 rounded-[var(--radius-control)] border border-line bg-surface-2 px-3 py-2 text-xs leading-relaxed text-ink-muted">
                  This browser cannot paint highlights on the page (it lacks the CSS Custom Highlight API).
                  Your highlights are still saved and listed here.
                </p>
              )}
              <div className="mb-3 mt-6 flex items-baseline justify-between">
                <h3 className="eyebrow">Highlights</h3>
                <span className="text-xs text-ink-faint">{marks.length}</span>
              </div>
              {sorted.length ? (
                <ul className="grid gap-3">
                  {sorted.map((h) => (
                    <DrawerItem
                      key={h.id}
                      item={h}
                      orphan={ready && positions?.[h.id] === undefined}
                      onGo={() => {
                        setDrawer(false)
                        setTimeout(() => scrollToHighlight(h.id), 60)
                      }}
                      onDelete={() => deleteItem(h.id)}
                    />
                  ))}
                </ul>
              ) : (
                <p className="rounded-[var(--radius-card)] border border-dashed border-line-strong px-4 py-5 text-sm leading-relaxed text-ink-muted">
                  No highlights here yet. Select any passage on the page and pick a colour, or press Alt+H
                  after selecting with the keyboard.
                </p>
              )}
            </div>
            <footer className="border-t border-line px-5 py-4">
              <Link
                to="/notes"
                onClick={() => setDrawer(false)}
                className="inline-flex items-center gap-1.5 text-sm font-medium text-accent hover:underline"
              >
                All notes and bookmarks <ArrowRight className="size-4" aria-hidden />
              </Link>
              <p className="mt-1.5 text-xs text-ink-faint">
                Saved only in this browser. Export them from the Notes page.
              </p>
            </footer>
          </D.Content>
        </D.Portal>
      </D.Root>

      {toast && (
        <div
          role="status"
          className="fixed bottom-20 right-5 z-[60] flex max-w-sm items-center gap-3 rounded-[var(--radius-card)] border border-line-strong bg-surface-3 px-4 py-2.5 text-sm shadow-lg"
          {...{ [UI]: '' }}
        >
          <span>{toast.text}</span>
          {toast.undo && (
            <button
              type="button"
              className="shrink-0 font-medium text-accent hover:underline"
              onClick={() => {
                if (toast.undo) upsert(toast.undo)
                setToast(null)
              }}
            >
              Undo
            </button>
          )}
        </div>
      )}
      <LiveRegion message={announce} />
    </div>,
    document.body,
  )
}

function HighlightPopover({
  item,
  pos,
  focusNote,
  innerRef,
  onClose,
  onColor,
  onDelete,
}: {
  item: Item
  pos: { left: number; top: number }
  focusNote: boolean
  innerRef: RefObject<HTMLDivElement | null>
  onClose(): void
  onColor(c: HighlightColor): void
  onDelete(): void
}) {
  const titleId = useId()
  useEffect(() => {
    if (!focusNote) innerRef.current?.focus()
  }, [focusNote, innerRef])
  return (
    <motion.div
      ref={innerRef}
      role="dialog"
      aria-modal="false"
      aria-labelledby={titleId}
      tabIndex={-1}
      initial={{ opacity: 0, y: 4, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ type: 'spring', stiffness: 420, damping: 32 }}
      className="card fixed z-[60] w-[min(340px,calc(100vw-16px))] p-4 outline-none"
      style={{ left: pos.left, top: pos.top }}
      {...{ [UI]: '' }}
    >
      <h2 id={titleId} className="sr-only">
        Edit highlight
      </h2>
      <blockquote
        className="line-clamp-3 border-l-2 pl-3 font-display text-sm italic leading-snug text-ink-muted"
        style={{ borderColor: swatchOf(item.color) }}
      >
        “{short(item.quote, 160)}”
      </blockquote>
      <NoteField
        className="mt-3"
        label="Note on this highlight"
        value={item.note}
        onCommit={(note) => saveItem(item.id, { note })}
        placeholder="Write a note about this passage…"
        autoFocus={focusNote}
      />
      <div className="mt-3 flex items-center gap-2">
        <ColorPicker value={item.color} onChange={onColor} />
        <span className="flex-1" />
        <Button
          variant="ghost"
          size="icon-sm"
          onClick={onDelete}
          aria-label="Delete highlight"
          className="text-danger hover:text-danger"
        >
          <Trash2 />
        </Button>
        <Button variant="primary" size="sm" onClick={onClose}>
          Done
        </Button>
      </div>
    </motion.div>
  )
}

function DrawerItem({
  item,
  orphan,
  onGo,
  onDelete,
}: {
  item: Item
  orphan: boolean
  onGo(): void
  onDelete(): void
}) {
  const [editing, setEditing] = useState(false)
  return (
    <li className="relative overflow-hidden rounded-[var(--radius-card)] border border-line bg-surface-2/50 py-3 pl-5 pr-3">
      <span
        aria-hidden
        className="absolute inset-y-0 left-0 w-1"
        style={{ background: swatchOf(item.color) }}
      />
      <span className="sr-only">{colorLabel(item.color)} highlight: </span>
      <blockquote className="line-clamp-4 font-display text-[0.98rem] leading-snug">
        “{short(item.quote, 320)}”
      </blockquote>
      {item.heading && <p className="mt-1 truncate text-xs text-ink-faint">{item.heading}</p>}
      {orphan && (
        <p className="mt-2 text-xs text-danger">
          Not on the page right now: it may be in a closed section or another tab, or the text changed.
        </p>
      )}
      {editing ? (
        <NoteField
          className="mt-2"
          label="Note on this highlight"
          value={item.note}
          onCommit={(note) => saveItem(item.id, { note })}
          autoFocus
        />
      ) : (
        item.note && (
          <p className="mt-2 whitespace-pre-wrap rounded-[var(--radius-control)] bg-surface px-2.5 py-1.5 text-sm text-ink-muted">
            {item.note}
          </p>
        )
      )}
      <div className="mt-2 flex flex-wrap items-center gap-1">
        <Button variant="ghost" size="sm" onClick={onGo} disabled={orphan}>
          <Crosshair /> Show
        </Button>
        <Button variant="ghost" size="sm" onClick={() => setEditing((v) => !v)} aria-expanded={editing}>
          {editing ? 'Done' : item.note ? 'Edit note' : 'Add note'}
        </Button>
        <ColorPicker value={item.color} onChange={(c) => saveItem(item.id, { color: c })} />
        <Button
          variant="ghost"
          size="icon-sm"
          className="ml-auto text-danger hover:text-danger"
          onClick={onDelete}
          aria-label="Delete highlight"
        >
          <Trash2 />
        </Button>
      </div>
    </li>
  )
}
