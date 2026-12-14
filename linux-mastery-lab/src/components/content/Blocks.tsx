import { Link2 } from 'lucide-react'
import type { Block } from '@/content/types'
import { Inlines } from './Inlines'
import { Callout } from './Callout'
import { CodeBlock } from './CodeBlock'
import { Figure } from './Figure'
import { SelfTest } from './SelfTest'
import { QA } from './QA'
import { Reveal } from './Reveal'
import { Diagram } from './Diagram'
import { cn } from '@/lib/utils'

/** Renders the typed blocks produced by the content pipeline. */
export function Blocks({ blocks, compact = false }: { blocks: Block[]; compact?: boolean }) {
  return (
    <>
      {blocks.map((b, i) => (
        <BlockNode key={i} b={b} compact={compact} />
      ))}
    </>
  )
}

function BlockNode({ b, compact }: { b: Block; compact: boolean }) {
  switch (b.t) {
    case 'heading': {
      const Tag = `h${Math.min(6, Math.max(2, b.depth))}` as 'h2' | 'h3' | 'h4' | 'h5' | 'h6'
      return (
        <Tag id={b.id} className="group relative scroll-mt-24">
          <Inlines c={b.c} />
          <a
            href={`#${b.id}`}
            className="ml-2 inline-flex align-middle text-ink-faint no-underline opacity-0 transition-opacity group-hover:opacity-100 focus-visible:opacity-100"
            aria-label="Link to this section"
          >
            <Link2 className="size-4" aria-hidden />
          </a>
        </Tag>
      )
    }
    case 'p':
      return (
        <p className={compact ? 'leading-relaxed' : undefined}>
          <Inlines c={b.c} />
        </p>
      )
    case 'callout':
      return (
        <Callout variant={b.variant}>
          <Blocks blocks={b.c} compact />
        </Callout>
      )
    case 'list': {
      const Tag = b.ordered ? 'ol' : 'ul'
      const task = b.items.some((i) => typeof i.checked === 'boolean')
      return (
        <Tag
          start={b.start}
          className={cn(
            task && 'list-none !pl-0',
            compact && 'pl-5',
            compact && (b.ordered ? 'list-decimal' : 'list-disc'),
          )}
        >
          {b.items.map((it, i) => (
            <li key={i} className={cn(task && 'flex items-start gap-2')}>
              {typeof it.checked === 'boolean' && (
                <input
                  type="checkbox"
                  checked={it.checked}
                  readOnly
                  disabled
                  className="mt-1.5 accent-[var(--accent)]"
                  aria-label={it.checked ? 'done' : 'not done'}
                />
              )}
              <div className="[&>*+*]:mt-2">
                <Blocks blocks={it.c} compact />
              </div>
            </li>
          ))}
        </Tag>
      )
    }
    case 'code':
      return <CodeBlock code={b.v} lang={b.lang} />
    case 'table':
      return (
        <div
          className="not-prose overflow-x-auto rounded-[var(--radius-card)] border border-line"
          tabIndex={0}
          role="region"
          aria-label="Table"
        >
          <table className="w-full border-collapse text-[0.92rem] leading-snug">
            <thead className="bg-surface-2">
              <tr>
                {b.head.map((c, i) => (
                  <th
                    key={i}
                    scope="col"
                    className="border-b border-line px-3.5 py-2.5 text-left font-semibold text-ink"
                    style={{ textAlign: (b.align[i] as 'left' | 'center' | 'right') || undefined }}
                  >
                    <Inlines c={c} />
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {b.rows.map((r, ri) => (
                <tr key={ri} className="border-b border-line last:border-0 odd:bg-surface/40">
                  {r.map((c, ci) => (
                    <td
                      key={ci}
                      className="px-3.5 py-2.5 align-top text-ink-muted [&_code]:text-ink [&_strong]:text-ink"
                      style={{ textAlign: (b.align[ci] as 'left' | 'center' | 'right') || undefined }}
                    >
                      <Inlines c={c} />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )
    case 'hr':
      return <hr />
    case 'figure':
      return <Figure src={b.src} alt={b.alt} caption={b.caption} w={b.w} h={b.h} mermaid={b.mermaid} />
    case 'selftest':
      return <SelfTest items={b.items} />
    case 'qa':
      return <QA items={b.items} />
    case 'reveal':
      return (
        <Reveal label={b.label}>
          <Blocks blocks={b.c} />
        </Reveal>
      )
    case 'diagram':
      return <Diagram source={b.mermaid} title={b.title} />
  }
}
