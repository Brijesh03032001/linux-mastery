import { ChevronDown } from 'lucide-react'
import { cn } from '@/lib/utils'
import type { OutlineEntry } from './CommandBody'
import { useActiveSection } from './useActiveSection'

/** Sticky outline for wide screens. */
export function OnThisPage({ entries, className }: { entries: OutlineEntry[]; className?: string }) {
  const active = useActiveSection(entries.map((e) => e.id))
  if (!entries.length) return null
  return (
    <nav aria-label="On this page" className={className}>
      <div className="sticky top-24 max-h-[calc(100vh-7rem)] overflow-y-auto pb-6">
        <p className="eyebrow mb-3">On this page</p>
        <OutlineList entries={entries} active={active} />
      </div>
    </nav>
  )
}

/** The same outline folded into a disclosure, for narrow screens. */
export function OnThisPageCompact({ entries, className }: { entries: OutlineEntry[]; className?: string }) {
  if (!entries.length) return null
  return (
    <details className={cn('group card px-4 py-3', className)}>
      <summary className="flex cursor-pointer list-none items-center justify-between gap-2 text-sm font-medium text-ink [&::-webkit-details-marker]:hidden">
        On this page
        <ChevronDown
          className="size-4 text-ink-faint transition-transform duration-150 group-open:rotate-180"
          aria-hidden
        />
      </summary>
      <nav aria-label="On this page" className="mt-3">
        <OutlineList entries={entries} active={null} />
      </nav>
    </details>
  )
}

function OutlineList({ entries, active }: { entries: OutlineEntry[]; active: string | null }) {
  return (
    <ul className="grid gap-0.5 border-l border-line text-[0.82rem]">
      {entries.map((e) => (
        <li key={e.id}>
          <a
            href={`#${e.id}`}
            aria-current={active === e.id ? 'location' : undefined}
            className={cn(
              '-ml-px block border-l py-1 pr-2 leading-snug no-underline transition-colors',
              e.depth === 3 ? 'pl-6' : 'pl-3',
              active === e.id ? 'border-accent text-ink' : 'border-transparent text-ink-muted hover:text-ink',
            )}
          >
            {e.text}
          </a>
        </li>
      ))}
    </ul>
  )
}
