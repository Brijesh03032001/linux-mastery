import { useId } from 'react'
import { ChevronDown, CornerDownLeft } from 'lucide-react'
import { cn } from '@/lib/utils'
import { TRY_GROUPS, type TryGroup } from './tryItems'

/** Practice commands grouped by topic; clicking one types and runs it in the terminal. */
export function ThingsToTry({
  onRun,
  disabled,
  groups = TRY_GROUPS,
  className,
}: {
  onRun: (command: string) => void
  disabled: boolean
  groups?: TryGroup[]
  className?: string
}) {
  const headingId = useId()
  return (
    <section aria-labelledby={headingId} className={className}>
      <h2 id={headingId} className="font-display text-lg font-semibold">
        Things to try
      </h2>
      <p className="mt-1 text-sm text-ink-muted">
        Choose a command to type and run it. Read the output, then change it and run it again.
      </p>
      <div className="mt-4 grid gap-2">
        {groups.map((g, gi) => (
          <details key={g.id} open={gi === 0} className="group card overflow-hidden">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-2 px-3.5 py-2.5 text-sm font-medium text-ink hover:bg-surface-2 [&::-webkit-details-marker]:hidden">
              <span>
                {g.title}{' '}
                <span className="ml-1 text-xs font-normal tabular-nums text-ink-faint">{g.items.length}</span>
              </span>
              <ChevronDown
                className="size-4 text-ink-faint transition-transform duration-150 group-open:rotate-180"
                aria-hidden
              />
            </summary>
            <ul className="grid gap-px border-t border-line bg-line">
              {g.items.map((it, i) => (
                <li key={i} className="bg-surface">
                  <button
                    type="button"
                    disabled={disabled}
                    onClick={() => onRun(it.command)}
                    aria-label={`Run ${it.command}`}
                    aria-describedby={`${headingId}-${g.id}-${i}`}
                    className={cn(
                      'group/item flex w-full items-start gap-3 px-3.5 py-2 text-left transition-colors hover:bg-surface-2 focus-visible:bg-surface-2 disabled:cursor-not-allowed disabled:opacity-60',
                    )}
                  >
                    <span className="min-w-0 flex-1">
                      <code className="block break-words font-mono text-[0.8rem] leading-snug text-ink">
                        {it.command}
                      </code>
                      <span
                        id={`${headingId}-${g.id}-${i}`}
                        className="mt-0.5 block text-xs leading-snug text-ink-muted"
                      >
                        {it.what}
                        {it.fails && <span className="text-ink-faint"> (fails on purpose)</span>}
                      </span>
                    </span>
                    <CornerDownLeft
                      className="mt-0.5 size-3.5 shrink-0 text-ink-faint opacity-0 transition-opacity group-hover/item:opacity-100 group-focus-visible/item:opacity-100"
                      aria-hidden
                    />
                  </button>
                </li>
              ))}
            </ul>
          </details>
        ))}
      </div>
    </section>
  )
}
