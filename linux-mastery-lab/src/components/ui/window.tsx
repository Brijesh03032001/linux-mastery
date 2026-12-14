import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

/**
 * A window in the style of a Linux Mint (Mint-Y) desktop: a flat title bar with the title centred and
 * minimise, maximise and close glyphs on the right. The glyphs are decoration only.
 */
export function WindowFrame({
  title,
  children,
  dark = false,
  leading,
  trailing,
  className,
  bodyClassName,
}: {
  title: ReactNode
  children: ReactNode
  /** Dark chrome, for terminals */
  dark?: boolean
  /** Content on the left of the title bar (for example a Copy button) */
  leading?: ReactNode
  /** Content before the window glyphs (for example a badge) */
  trailing?: ReactNode
  className?: string
  bodyClassName?: string
}) {
  return (
    <div
      className={cn(
        'overflow-hidden rounded-[var(--radius-card)] border shadow-[var(--shadow)]',
        dark ? 'border-black/40 bg-term-bg' : 'border-line bg-surface',
        className,
      )}
    >
      <div
        className={cn(
          'relative flex h-9 items-center gap-2 px-2.5',
          dark ? 'bg-[var(--term-bar)] text-[#d9dcd6]' : 'border-b border-line bg-surface-2 text-ink',
        )}
      >
        <div className="relative z-10 flex min-w-0 items-center gap-2">{leading}</div>
        <div
          className={cn(
            'pointer-events-none absolute inset-x-24 truncate text-center text-[0.8rem] font-semibold',
            // On narrow screens a trailing badge needs the room more than the title does.
            trailing && 'max-sm:hidden',
            dark ? 'text-[#d9dcd6]/90' : 'text-ink-muted',
          )}
        >
          {title}
        </div>
        <div className="relative z-10 ml-auto flex items-center gap-2">
          {trailing}
          <WindowGlyphs dark={dark} />
        </div>
      </div>
      <div className={bodyClassName}>{children}</div>
    </div>
  )
}

export function WindowGlyphs({ dark = false }: { dark?: boolean }) {
  const stroke = dark ? '#c8ccc6' : 'currentColor'
  return (
    <span className={cn('flex items-center gap-1.5', dark ? '' : 'text-ink-faint')} aria-hidden>
      <svg width="16" height="16" viewBox="0 0 16 16">
        <path d="M4.5 10.5h7" stroke={stroke} strokeWidth="1.4" strokeLinecap="round" />
      </svg>
      <svg width="16" height="16" viewBox="0 0 16 16">
        <rect x="4.5" y="4.5" width="7" height="7" rx="1" fill="none" stroke={stroke} strokeWidth="1.3" />
      </svg>
      <span className="grid size-4 place-items-center rounded-full bg-[var(--brand)]">
        <svg width="10" height="10" viewBox="0 0 10 10">
          <path d="M3 3l4 4M7 3l-4 4" stroke="#fff" strokeWidth="1.4" strokeLinecap="round" />
        </svg>
      </span>
    </span>
  )
}
