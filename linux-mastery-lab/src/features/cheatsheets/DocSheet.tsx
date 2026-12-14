import type { Block, Inline } from '@/content/types'
import { Blocks } from '@/components/content/Blocks'
import { Inlines } from '@/components/content/Inlines'
import { CopyButton } from '@/features/commands/CopyButton'

/** A lesson or guide cheat sheet. Tables get a Copy button next to each command in their first column. */
export function DocSheet({ blocks }: { blocks: Block[] }) {
  return (
    <div className="prose-lab max-w-[80ch] text-[0.97rem] [&_h2]:mt-9 [&_h2]:text-[1.3rem] [&_h3]:mt-7 [&_h3]:text-[1.1rem]">
      {blocks.map((b, i) =>
        b.t === 'table' ? <SheetTable key={i} block={b} /> : <Blocks key={i} blocks={[b]} />,
      )}
    </div>
  )
}

/** Text between commands in a "commands" cell: commas, slashes, "or", "and"… */
const SEPARATOR = /^[\s,;/·|+]*(?:or|and)?[\s,;/·|+]*$/i

/** The cell is a list of commands (code only, with separators): each one can be copied. */
function isCommandCell(c: Inline[]): boolean {
  return (
    c.some((n) => n.t === 'code') && c.every((n) => n.t === 'code' || (n.t === 'text' && SEPARATOR.test(n.v)))
  )
}

function SheetTable({ block }: { block: Extract<Block, { t: 'table' }> }) {
  const align = (i: number) => (block.align[i] as 'left' | 'center' | 'right' | null) || undefined
  return (
    <div
      className="overflow-x-auto rounded-[var(--radius-card)] border border-line"
      tabIndex={0}
      role="region"
      aria-label="Table"
    >
      <table className="w-full border-collapse text-[0.9rem] leading-snug">
        <thead className="bg-surface-2">
          <tr>
            {block.head.map((c, i) => (
              <th
                key={i}
                scope="col"
                className="border-b border-line px-3 py-2 text-left font-semibold text-ink"
                style={{ textAlign: align(i) }}
              >
                <Inlines c={c} />
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {block.rows.map((r, ri) => (
            <tr key={ri} className="border-b border-line last:border-0">
              {r.map((c, ci) => (
                <td
                  key={ci}
                  className="px-3 py-2 align-top text-ink-muted [&_code]:text-ink [&_strong]:text-ink"
                  style={{ textAlign: align(ci) }}
                >
                  {ci === 0 && isCommandCell(c) ? <CommandCell c={c} /> : <Inlines c={c} />}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function CommandCell({ c }: { c: Inline[] }) {
  return (
    <span className="inline-flex flex-wrap items-center gap-x-1 gap-y-0.5">
      {c.map((n, i) =>
        n.t === 'code' ? (
          <span key={i} className="inline-flex items-center whitespace-nowrap">
            <code>{n.v}</code>
            <CopyButton text={n.v} label={n.v} className="h-6 w-6 [&_svg]:size-3" />
          </span>
        ) : (
          <span key={i}>{n.t === 'text' ? n.v : null}</span>
        ),
      )}
    </span>
  )
}
