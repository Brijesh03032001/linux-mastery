import { useId } from 'react'
import { Link } from 'react-router'
import { motion } from 'motion/react'
import type { CommandEntry } from '@/content/types'
import { cn } from '@/lib/utils'
import { Highlight } from './Highlight'
import { LevelBadge } from './LevelBadge'

/** One command in the library grid: name, level, summary and the start of its synopsis. */
export function CommandCard({
  entry,
  tokens = [],
  className,
}: {
  entry: CommandEntry
  tokens?: string[]
  className?: string
}) {
  const id = useId()
  return (
    <motion.li
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.18, ease: 'easeOut' }}
      className={cn('min-w-0', className)}
    >
      <Link
        to={`/commands/${entry.name}`}
        aria-labelledby={`${id}-name`}
        aria-describedby={`${id}-summary`}
        className="card group flex h-full flex-col gap-2 p-4 no-underline transition-[border-color,box-shadow,transform] duration-150 hover:-translate-y-px hover:border-line-strong hover:shadow-[var(--shadow-lg)] focus-visible:border-accent"
      >
        <div className="flex items-start justify-between gap-3">
          <h3
            id={`${id}-name`}
            className="min-w-0 break-words font-mono text-[1.05rem] font-semibold leading-tight text-ink group-hover:text-accent"
          >
            <Highlight text={entry.name} tokens={tokens} />
          </h3>
          <LevelBadge level={entry.level} />
        </div>
        <p id={`${id}-summary`} className="line-clamp-2 text-sm leading-snug text-ink-muted">
          <Highlight text={entry.summary} tokens={tokens} />
        </p>
        {entry.aliases.length > 0 && (
          <p className="text-xs text-ink-faint">
            Also: <Highlight text={entry.aliases.join(', ')} tokens={tokens} />
          </p>
        )}
        {entry.synopsis && (
          <p
            className="mt-auto truncate rounded-[6px] border border-line bg-surface-2 px-2 py-1 font-mono text-[0.72rem] text-ink-muted"
            title={entry.synopsis}
          >
            <span className="sr-only">Synopsis: </span>
            {entry.synopsis}
          </p>
        )}
      </Link>
    </motion.li>
  )
}

/** Placeholder cards while the index loads, the same size as real ones (no layout shift). */
export function CommandCardSkeleton() {
  return (
    <li aria-hidden className="card flex h-[8.5rem] flex-col gap-3 p-4">
      <span className="h-4 w-20 animate-pulse rounded bg-surface-3" />
      <span className="h-3 w-full animate-pulse rounded bg-surface-2" />
      <span className="h-3 w-2/3 animate-pulse rounded bg-surface-2" />
      <span className="mt-auto h-5 w-full animate-pulse rounded bg-surface-2" />
    </li>
  )
}
