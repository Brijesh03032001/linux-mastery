import { useId, useState } from 'react'
import { NavLink } from 'react-router'
import { ChevronDown, Search, X } from 'lucide-react'
import { cn, plural } from '@/lib/utils'
import { filterSheets, groupSheets, type SheetRef } from './sheets'

/** The list of every sheet with a filter box. Used as the left column, and folded up on phones. */
export function SheetList({ sheets, onNavigate }: { sheets: SheetRef[]; onNavigate?: () => void }) {
  const [filter, setFilter] = useState('')
  const inputId = useId()
  const shown = filterSheets(sheets, filter)
  return (
    <div className="flex min-h-0 flex-col">
      <label htmlFor={inputId} className="sr-only">
        Find a cheat sheet
      </label>
      <div className="relative">
        <Search
          className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-ink-faint"
          aria-hidden
        />
        <input
          id={inputId}
          type="search"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Escape' && filter) {
              e.preventDefault()
              setFilter('')
            }
          }}
          placeholder="Find a sheet…"
          autoComplete="off"
          className="h-9 w-full rounded-[var(--radius-control)] border border-line bg-surface pl-8 pr-8 text-sm text-ink outline-none placeholder:text-ink-faint hover:border-line-strong focus-visible:border-accent [&::-webkit-search-cancel-button]:appearance-none"
        />
        {filter && (
          <button
            type="button"
            onClick={() => setFilter('')}
            aria-label="Clear"
            className="absolute right-1.5 top-1/2 grid size-6 -translate-y-1/2 place-items-center rounded text-ink-faint hover:text-ink"
          >
            <X className="size-3.5" aria-hidden />
          </button>
        )}
      </div>
      <p role="status" className="sr-only">
        {filter ? `${plural(shown.length, 'sheet')} found` : ''}
      </p>
      <div className="mt-3 min-h-0 flex-1 overflow-y-auto pr-1">
        {shown.length === 0 && <p className="px-2 text-sm text-ink-muted">No sheet matches.</p>}
        {groupSheets(shown).map((g) => (
          <div key={g.group} className="mb-4">
            <p className="eyebrow mb-1 px-2">{g.group}</p>
            <ul className="grid gap-px">
              {g.sheets.map((s) => (
                <li key={s.id}>
                  <NavLink
                    to={`/cheatsheets/${s.id}`}
                    onClick={onNavigate}
                    className={({ isActive }) =>
                      cn(
                        'flex items-baseline justify-between gap-2 rounded-md border-l-2 px-2 py-1.5 text-[0.85rem] leading-snug no-underline transition-colors',
                        isActive
                          ? 'border-accent bg-surface-2 text-ink'
                          : 'border-transparent text-ink-muted hover:bg-surface-2 hover:text-ink',
                      )
                    }
                  >
                    <span className="min-w-0">
                      {s.kind === 'topic' && (
                        <span className="mr-1.5 font-mono text-[0.72rem] tabular-nums text-ink-faint">
                          {s.subtitle.replace('Lesson ', '')}
                        </span>
                      )}
                      {s.title}
                    </span>
                    {s.count !== undefined && (
                      <span className="shrink-0 text-xs tabular-nums text-ink-faint">{s.count}</span>
                    )}
                  </NavLink>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </div>
  )
}

/** Left column on wide screens. */
export function SheetNav({ sheets, className }: { sheets: SheetRef[]; className?: string }) {
  return (
    <nav aria-label="Cheat sheets" className={className}>
      <div className="sticky top-20 flex max-h-[calc(100vh-6rem)] flex-col">
        <SheetList sheets={sheets} />
      </div>
    </nav>
  )
}

/** The same list behind a disclosure on narrow screens. */
export function SheetPicker({
  sheets,
  current,
  className,
}: {
  sheets: SheetRef[]
  current: SheetRef | null
  className?: string
}) {
  const [open, setOpen] = useState(false)
  return (
    <nav aria-label="Cheat sheets" className={className}>
      <details
        open={open}
        onToggle={(e) => setOpen((e.currentTarget as HTMLDetailsElement).open)}
        className="group card"
      >
        <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 text-sm [&::-webkit-details-marker]:hidden">
          <span className="min-w-0">
            <span className="block text-xs text-ink-faint">{plural(sheets.length, 'cheat sheet')}</span>
            <span className="block truncate font-medium text-ink">
              {current ? current.title : 'Choose a cheat sheet'}
            </span>
          </span>
          <ChevronDown
            className="size-4 shrink-0 text-ink-faint transition-transform duration-150 group-open:rotate-180"
            aria-hidden
          />
        </summary>
        <div className="flex max-h-[60vh] flex-col border-t border-line p-3">
          <SheetList sheets={sheets} onNavigate={() => setOpen(false)} />
        </div>
      </details>
    </nav>
  )
}
