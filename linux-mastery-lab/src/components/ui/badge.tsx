import type { HTMLAttributes } from 'react'
import { cva, type VariantProps } from 'class-variance-authority'
import { cn } from '@/lib/utils'

const badgeVariants = cva(
  'inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[0.7rem] font-medium leading-5 tracking-wide [&_svg]:size-3',
  {
    variants: {
      tone: {
        neutral: 'border-line bg-surface-2 text-ink-muted',
        accent: 'border-accent/30 bg-accent-soft text-accent',
        success: 'border-success/30 bg-success-soft text-success',
        danger: 'border-danger/30 bg-danger-soft text-danger',
        info: 'border-info/30 bg-info-soft text-info',
      },
    },
    defaultVariants: { tone: 'neutral' },
  },
)

export function Badge({
  className,
  tone,
  ...props
}: HTMLAttributes<HTMLSpanElement> & VariantProps<typeof badgeVariants>) {
  return <span className={cn(badgeVariants({ tone }), className)} {...props} />
}

/** Every simulated surface carries this label. */
export function SimulatedBadge({ className, label = 'Simulated' }: { className?: string; label?: string }) {
  return (
    <Badge
      tone="info"
      className={cn('font-mono uppercase tracking-[0.12em]', className)}
      title="This is a simulation, not a real Linux system"
    >
      <span aria-hidden className="size-1.5 rounded-full bg-info" />
      {label}
    </Badge>
  )
}
