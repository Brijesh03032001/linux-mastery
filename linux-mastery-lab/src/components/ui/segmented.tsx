import { ToggleGroup } from 'radix-ui'
import { cn } from '@/lib/utils'

/** Single-choice segmented control (radio semantics via Radix ToggleGroup). */
export function Segmented<T extends string>({
  value,
  onChange,
  options,
  label,
  className,
  size = 'md',
}: {
  value: T
  onChange(v: T): void
  options: { value: T; label: string; disabled?: boolean }[]
  label: string
  className?: string
  size?: 'sm' | 'md'
}) {
  return (
    <ToggleGroup.Root
      type="single"
      value={value}
      onValueChange={(v) => v && onChange(v as T)}
      aria-label={label}
      className={cn(
        'inline-flex flex-wrap items-center gap-1 rounded-[10px] border border-line bg-surface p-1',
        className,
      )}
    >
      {options.map((o) => (
        <ToggleGroup.Item
          key={o.value}
          value={o.value}
          disabled={o.disabled}
          className={cn(
            'rounded-[7px] font-medium text-ink-muted transition-colors duration-150 hover:text-ink disabled:opacity-40 data-[state=on]:bg-surface-3 data-[state=on]:text-ink data-[state=on]:shadow-[inset_0_1px_0_var(--highlight)]',
            size === 'sm' ? 'h-7 px-2.5 text-xs' : 'h-8 px-3 text-sm',
          )}
        >
          {o.label}
        </ToggleGroup.Item>
      ))}
    </ToggleGroup.Root>
  )
}
