// Renders the tiny inline syntax used in lab text: `code`, **bold**, blank lines as paragraphs, and
// paragraphs made of "- item" lines as bullet lists.
import { Fragment, type ReactNode } from 'react'
import { cn } from '@/lib/utils'

const TOKEN = /(`[^`]+`|\*\*[^*]+\*\*)/g

export function InlineText({ text }: { text: string }) {
  const parts = text.split(TOKEN)
  return (
    <>
      {parts.map((part, i): ReactNode => {
        if (part.startsWith('`') && part.endsWith('`') && part.length > 1) {
          return (
            <code
              key={i}
              className="rounded-[5px] border border-line bg-surface-2 px-[0.36em] py-[0.08em] font-mono text-[0.86em] text-ink [overflow-wrap:anywhere]"
            >
              {part.slice(1, -1)}
            </code>
          )
        }
        if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
          return (
            <strong key={i} className="font-semibold text-ink">
              {part.slice(2, -2)}
            </strong>
          )
        }
        return <Fragment key={i}>{part}</Fragment>
      })}
    </>
  )
}

export function RichText({
  text,
  className,
  paragraphClassName,
}: {
  text: string
  className?: string
  paragraphClassName?: string
}) {
  const paragraphs = text
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean)
  return (
    <div className={cn('grid gap-3', className)}>
      {paragraphs.map((p, i) => {
        const lines = p.split('\n').map((l) => l.trim())
        // a paragraph made only of "- item" lines renders as a list
        if (lines.every((l) => l.startsWith('- '))) {
          return (
            <ul
              key={i}
              className={cn('grid list-disc gap-1.5 pl-5 marker:text-ink-faint', paragraphClassName)}
            >
              {lines.map((l, j) => (
                <li key={j}>
                  <InlineText text={l.slice(2)} />
                </li>
              ))}
            </ul>
          )
        }
        return (
          <p key={i} className={paragraphClassName}>
            <InlineText text={p.replace(/\s*\n\s*/g, ' ')} />
          </p>
        )
      })}
    </div>
  )
}
