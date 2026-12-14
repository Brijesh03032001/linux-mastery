import type { ReactNode } from 'react'
import { Kbd } from '@/components/ui/kbd'
import { cn } from '@/lib/utils'
import { clock } from './attempts'

/** Countdown to a time budget. Overtime is shown, never enforced. */
export function TimerDial({
  elapsedMs,
  targetSeconds,
  running,
  size = 132,
  className,
}: {
  elapsedMs: number
  targetSeconds: number
  running: boolean
  size?: number
  className?: string
}) {
  const stroke = 5
  const r = (size - stroke) / 2 - 2
  const c = 2 * Math.PI * r
  const target = targetSeconds * 1000
  const over = elapsedMs > target
  const frac = Math.min(1, elapsedMs / Math.max(1, target))
  const remaining = target - elapsedMs
  return (
    <div
      className={cn('relative grid shrink-0 place-items-center', className)}
      style={{ width: size, height: size }}
    >
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        className="absolute inset-0 -rotate-90"
        aria-hidden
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
          stroke={over ? 'var(--danger)' : 'var(--accent)'}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - frac)}
          style={{ transition: 'stroke-dashoffset 220ms linear, stroke 200ms ease-out' }}
        />
      </svg>
      <div role="timer" aria-live="off" className="relative text-center">
        <span
          className={cn(
            'block font-mono text-[1.65rem] leading-none tabular-nums',
            over ? 'text-danger' : 'text-ink',
          )}
        >
          {over ? `+${clock(-remaining)}` : clock(remaining + 999)}
        </span>
        <span className="mt-1.5 block text-[0.7rem] uppercase tracking-[0.14em] text-ink-faint">
          {over
            ? 'over budget'
            : running
              ? `of ${clock(target)}`
              : elapsedMs > 0
                ? 'paused'
                : `budget ${clock(target)}`}
        </span>
      </div>
    </div>
  )
}

/** Thin progress segments for a run. Decorative: pair it with a text "Question n of m". */
export function Segments({
  total,
  current,
  state,
  className,
}: {
  total: number
  current: number
  state?: (i: number) => 'good' | 'mid' | 'bad' | 'done' | undefined
  className?: string
}) {
  return (
    <div className={cn('flex gap-1', className)} aria-hidden>
      {Array.from({ length: total }, (_, i) => {
        const s = state?.(i)
        return (
          <span
            key={i}
            className={cn(
              'h-1 flex-1 rounded-full transition-colors duration-200',
              i === current
                ? 'bg-accent'
                : s === 'good'
                  ? 'bg-success'
                  : s === 'mid'
                    ? 'bg-accent/50'
                    : s === 'bad'
                      ? 'bg-danger'
                      : s === 'done'
                        ? 'bg-ink-faint'
                        : 'bg-surface-3',
            )}
          />
        )
      })}
    </div>
  )
}

export function Stat({
  label,
  value,
  sub,
  className,
}: {
  label: string
  value: ReactNode
  sub?: ReactNode
  className?: string
}) {
  return (
    <div
      className={cn('rounded-[var(--radius-card)] border border-line bg-surface-2/40 px-4 py-3', className)}
    >
      <p className="eyebrow">{label}</p>
      <p className="mt-1 font-display text-2xl font-semibold tabular-nums">{value}</p>
      {sub && <p className="mt-0.5 text-xs text-ink-muted">{sub}</p>}
    </div>
  )
}

/** Horizontal score bar with the number spelled out beside it. */
export function ScoreBar({ pct, label, className }: { pct: number; label: string; className?: string }) {
  return (
    <div className={cn('flex items-center gap-3', className)}>
      <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-surface-3" aria-hidden>
        <div className="h-full rounded-full bg-accent" style={{ width: `${Math.round(pct * 100)}%` }} />
      </div>
      <span className="w-20 shrink-0 text-right font-mono text-xs tabular-nums text-ink-muted">{label}</span>
    </div>
  )
}

export function KeyHints({ items, className }: { items: [string, string][]; className?: string }) {
  return (
    <p
      className={cn(
        'hidden flex-wrap items-center gap-x-4 gap-y-1 text-xs text-ink-faint sm:flex',
        className,
      )}
    >
      <span className="sr-only">Keyboard shortcuts:</span>
      {items.map(([k, label]) => (
        <span key={k} className="inline-flex items-center gap-1.5">
          <Kbd>{k}</Kbd> {label}
        </span>
      ))}
    </p>
  )
}

export const SCORE_TEXT: Record<number, string> = {
  0: 'Missed the core idea',
  1: 'Partly',
  2: 'Clear and complete',
}
