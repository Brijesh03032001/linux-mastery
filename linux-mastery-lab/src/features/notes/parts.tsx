import { useEffect, useId, useRef, useState } from 'react'
import { Check } from 'lucide-react'
import type { Highlight as Item, HighlightColor } from '@/store/types'
import { useProgress } from '@/store/progress'
import { cn } from '@/lib/utils'
import { COLORS } from './io'

/** Shorten a quote for display. */
export const short = (s: string, n = 220) => {
  const t = s.replace(/\s+/g, ' ').trim()
  return t.length > n ? `${t.slice(0, n - 1)}…` : t
}

export const swatchOf = (c: HighlightColor) => COLORS.find((x) => x.id === c)?.swatch ?? '#f2b13a'

/** Update a saved highlight from the latest store state; skips writes that change nothing. */
export function saveItem(id: string, patch: Partial<Pick<Item, 'note' | 'color'>>) {
  const { highlights, upsertHighlight } = useProgress.getState()
  const cur = highlights[id]
  if (!cur) return
  if (
    (patch.note === undefined || patch.note === cur.note) &&
    (patch.color === undefined || patch.color === cur.color)
  )
    return
  upsertHighlight({ ...cur, ...patch, updatedAt: Date.now() })
}

/**
 * A note textarea that keeps its own draft and commits on blur and when it unmounts (closing a
 * popover or drawer), so typing does not write to storage on every keystroke.
 */
export function NoteField({
  value,
  onCommit,
  label,
  showLabel = false,
  placeholder = 'Write a note…',
  rows = 3,
  autoFocus = false,
  className,
}: {
  value: string
  onCommit(text: string): void
  label: string
  showLabel?: boolean
  placeholder?: string
  rows?: number
  autoFocus?: boolean
  className?: string
}) {
  const id = useId()
  const [text, setText] = useState(value)
  const latest = useRef({ text, value, onCommit })
  const ref = useRef<HTMLTextAreaElement>(null)
  useEffect(() => {
    latest.current = { text, value, onCommit }
  })
  useEffect(() => {
    if (autoFocus) ref.current?.focus()
    return () => {
      const l = latest.current
      if (l.text !== l.value) l.onCommit(l.text)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- mount and unmount only
  }, [])
  return (
    <div className={cn('grid gap-1.5', className)}>
      <label htmlFor={id} className={showLabel ? 'text-xs font-medium text-ink-muted' : 'sr-only'}>
        {label}
      </label>
      <textarea
        ref={ref}
        id={id}
        rows={rows}
        value={text}
        placeholder={placeholder}
        onChange={(e) => setText(e.target.value)}
        onBlur={() => text !== value && onCommit(text)}
        className="w-full resize-y rounded-[var(--radius-control)] border border-line bg-bg/60 px-3 py-2 text-sm leading-relaxed text-ink placeholder:text-ink-faint focus-visible:border-accent focus-visible:outline-none"
      />
    </div>
  )
}

/** Four colour choices. The current one carries a check mark, so colour is never the only cue. */
export function ColorPicker({
  value,
  onChange,
  label = 'Highlight colour',
  className,
}: {
  value: HighlightColor
  onChange(c: HighlightColor): void
  label?: string
  className?: string
}) {
  return (
    <div role="group" aria-label={label} className={cn('flex items-center gap-0.5', className)}>
      {COLORS.map((c) => {
        const on = value === c.id
        return (
          <button
            key={c.id}
            type="button"
            aria-pressed={on}
            aria-label={c.label}
            title={c.label}
            onClick={() => onChange(c.id)}
            className={cn(
              'grid size-7 place-items-center rounded-full transition-colors duration-150',
              on ? 'bg-surface-3' : 'hover:bg-surface-3',
            )}
          >
            <span
              className={cn(
                'grid size-4 place-items-center rounded-full ring-offset-1 ring-offset-surface',
                on && 'ring-2 ring-ink/70',
              )}
              style={{ background: c.swatch }}
            >
              {on && <Check className="size-2.5 text-[#1a1204]" strokeWidth={3} aria-hidden />}
            </span>
          </button>
        )
      })}
    </div>
  )
}
