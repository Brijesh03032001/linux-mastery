import { Link } from 'react-router'
import { Highlight } from '@/features/commands/Highlight'
import { CopyButton } from '@/features/commands/CopyButton'
import type { SheetGroup } from './rows'

/** A generated command sheet: one compact box per command, task -> command rows, two columns. */
export function CommandSheet({ groups, tokens }: { groups: SheetGroup[]; tokens: string[] }) {
  return (
    <div className="columns-1 gap-5 md:columns-2 print:columns-2 print:gap-6">
      {groups.map(({ entry, rows }) => (
        <section
          key={entry.name}
          aria-labelledby={`sheet-${entry.name}`}
          className="mb-5 break-inside-avoid overflow-hidden rounded-[var(--radius-card)] border border-line bg-surface print:mb-3"
        >
          <header className="flex items-baseline gap-2.5 border-b border-line bg-surface-2 px-3.5 py-2">
            <h2 id={`sheet-${entry.name}`} className="shrink-0 font-mono text-[0.95rem] font-semibold">
              <Link to={`/commands/${entry.name}`} className="text-ink no-underline hover:text-accent">
                <Highlight text={entry.name} tokens={tokens} />
              </Link>
            </h2>
            <p className="min-w-0 truncate text-xs text-ink-muted print:whitespace-normal">{entry.summary}</p>
          </header>
          <ul className="divide-y divide-line">
            {rows.map((r) => (
              <li key={r.id} className="px-3.5 py-2">
                <p className="text-[0.82rem] leading-snug text-ink-muted">
                  <Highlight text={r.task} tokens={tokens} />
                </p>
                {r.commands.map((c, i) => (
                  <div key={i} className="mt-1 flex items-start gap-1">
                    <code className="min-w-0 flex-1 break-words font-mono text-[0.84rem] leading-relaxed text-ink">
                      <Highlight text={c} tokens={tokens} />
                    </code>
                    <CopyButton text={c} label={c} className="-my-0.5" />
                  </div>
                ))}
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  )
}
