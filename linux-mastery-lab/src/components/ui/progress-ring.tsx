import { cn } from '@/lib/utils'

/** Circular progress. Value 0..1. Decorative unless a label is given. */
export function ProgressRing({
  value,
  size = 40,
  stroke = 3,
  label,
  className,
  tone = 'accent',
}: {
  value: number
  size?: number
  stroke?: number
  label?: string
  className?: string
  tone?: 'accent' | 'success'
}) {
  const r = (size - stroke) / 2
  const c = 2 * Math.PI * r
  const v = Math.max(0, Math.min(1, value))
  return (
    <svg
      width={size}
      height={size}
      viewBox={`0 0 ${size} ${size}`}
      className={cn('-rotate-90', className)}
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      <circle
        cx={size / 2}
        cy={size / 2}
        r={r}
        fill="none"
        stroke="var(--line-strong)"
        strokeWidth={stroke}
      />
      <circle
        cx={size / 2}
        cy={size / 2}
        r={r}
        fill="none"
        stroke={tone === 'success' ? 'var(--success)' : 'var(--accent)'}
        strokeWidth={stroke}
        strokeLinecap="round"
        strokeDasharray={c}
        strokeDashoffset={c * (1 - v)}
        style={{ transition: 'stroke-dashoffset 300ms var(--ease-out-soft, ease-out)' }}
      />
    </svg>
  )
}
