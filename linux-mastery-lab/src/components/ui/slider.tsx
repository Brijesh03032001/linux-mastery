import { Slider as S } from 'radix-ui'
import { cn } from '@/lib/utils'

interface SliderProps {
  label: string
  value: number
  min: number
  max: number
  step?: number
  onChange(v: number): void
  format?: (v: number) => string
  className?: string
  disabled?: boolean
}

/** Labelled slider. Keyboard: arrows, Page Up/Down, Home/End (Radix). */
export function Slider({
  label,
  value,
  min,
  max,
  step = 1,
  onChange,
  format,
  className,
  disabled,
}: SliderProps) {
  return (
    <div className={cn('grid gap-2', className)}>
      <div className="flex items-baseline justify-between text-sm">
        <span className="text-ink-muted">{label}</span>
        <span className="font-mono text-ink tabular-nums">{format ? format(value) : value}</span>
      </div>
      <S.Root
        className="relative flex h-5 touch-none select-none items-center"
        value={[value]}
        min={min}
        max={max}
        step={step}
        disabled={disabled}
        onValueChange={(v) => onChange(v[0] ?? min)}
      >
        <S.Track className="relative h-1 grow rounded-full bg-surface-3">
          <S.Range className="absolute h-full rounded-full bg-accent" />
        </S.Track>
        <S.Thumb
          aria-label={label}
          className="block size-4 rounded-full border-2 border-accent bg-bg shadow transition-transform duration-150 hover:scale-110 focus-visible:outline-2 focus-visible:outline-accent"
        />
      </S.Root>
    </div>
  )
}
