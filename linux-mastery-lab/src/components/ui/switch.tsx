import { Switch as S } from 'radix-ui'
import { useId } from 'react'
import { cn } from '@/lib/utils'

export function Switch({
  label,
  checked,
  onChange,
  className,
  description,
}: {
  label: string
  checked: boolean
  onChange(v: boolean): void
  className?: string
  description?: string
}) {
  const id = useId()
  return (
    <div className={cn('flex items-center justify-between gap-3', className)}>
      <label htmlFor={id} className="text-sm">
        <span className="text-ink">{label}</span>
        {description && <span className="block text-xs text-ink-muted">{description}</span>}
      </label>
      <S.Root
        id={id}
        checked={checked}
        onCheckedChange={onChange}
        className="relative h-5 w-9 shrink-0 rounded-full border border-line-strong bg-surface-3 transition-colors duration-150 data-[state=checked]:border-accent data-[state=checked]:bg-accent"
      >
        <S.Thumb className="block size-4 translate-x-0.5 rounded-full bg-ink shadow transition-transform duration-150 data-[state=checked]:translate-x-[17px] data-[state=checked]:bg-accent-ink" />
      </S.Root>
    </div>
  )
}
