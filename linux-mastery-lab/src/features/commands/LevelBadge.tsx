import { Badge } from '@/components/ui/badge'
import { cn } from '@/lib/utils'
import { levelLabel, levelRank } from './categories'

const TONE = ['success', 'info', 'accent'] as const

/** The level as text plus one to three bars, so it never depends on colour alone. */
export function LevelBadge({ level, className }: { level: string; className?: string }) {
  const rank = levelRank(level)
  const filled = Math.min(3, rank + 1)
  return (
    <Badge tone={TONE[rank] ?? 'neutral'} className={cn('shrink-0 gap-1.5', className)}>
      <span aria-hidden className="inline-flex h-2.5 items-end gap-[2px]">
        {[0, 1, 2].map((i) => (
          <span
            key={i}
            className={cn('w-[3px] rounded-[1px] bg-current', i < filled ? 'opacity-100' : 'opacity-25')}
            style={{ height: `${4 + i * 3}px` }}
          />
        ))}
      </span>
      {levelLabel(level)}
    </Badge>
  )
}
