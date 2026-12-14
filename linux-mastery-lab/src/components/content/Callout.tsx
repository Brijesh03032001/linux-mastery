import type { ReactNode } from 'react'
import {
  KeyRound,
  SquareTerminal,
  AlertTriangle,
  Info,
  Lightbulb,
  Mic,
  MessageSquareQuote,
  MessagesSquare,
  Sparkles,
  StickyNote,
} from 'lucide-react'
import type { CalloutVariant } from '@/content/types'
import { cn } from '@/lib/utils'

const STYLE: Record<CalloutVariant, { label: string; Icon: typeof Info; cls: string }> = {
  question: {
    label: 'Interview question',
    Icon: MessageSquareQuote,
    cls: 'border-accent/40 bg-accent-soft [--c:var(--accent)]',
  },
  meta: {
    label: 'About this lesson',
    Icon: Info,
    cls: 'border-line bg-surface-2/60 text-[0.95rem] [--c:var(--ink-muted)]',
  },
  key: {
    label: 'Key idea',
    Icon: KeyRound,
    cls: 'border-accent/40 bg-accent-soft [--c:var(--accent)] text-[1.02rem]',
  },
  mistake: {
    label: 'Common mistake',
    Icon: AlertTriangle,
    cls: 'border-danger/35 bg-danger-soft [--c:var(--danger)]',
  },
  try: {
    label: 'Try it yourself',
    Icon: SquareTerminal,
    cls: 'border-success/35 bg-success-soft [--c:var(--success)]',
  },
  important: { label: 'Important', Icon: Sparkles, cls: 'border-info/35 bg-info-soft [--c:var(--info)]' },
  warning: {
    label: 'Careful',
    Icon: AlertTriangle,
    cls: 'border-danger/35 bg-danger-soft [--c:var(--danger)]',
  },
  tip: { label: 'Tip', Icon: Lightbulb, cls: 'border-success/35 bg-success-soft [--c:var(--success)]' },
  dialogue: {
    label: 'Dialogue',
    Icon: MessagesSquare,
    cls: 'border-line bg-surface-2 [--c:var(--ink-muted)]',
  },
  say: {
    label: 'Say it like this',
    Icon: Mic,
    cls: 'border-accent/30 bg-surface-2 [--c:var(--accent)] font-display text-[1.08rem] leading-relaxed',
  },
  analogy: { label: 'Analogy', Icon: Lightbulb, cls: 'border-accent/30 bg-accent-soft [--c:var(--accent)]' },
  note: { label: 'Note', Icon: StickyNote, cls: 'border-line bg-surface-2/70 [--c:var(--ink-muted)]' },
}

export function Callout({ variant, children }: { variant: CalloutVariant; children: ReactNode }) {
  const s = STYLE[variant]
  return (
    <aside
      className={cn(
        'relative rounded-[var(--radius-card)] border border-l-[3px] px-5 py-4 [border-left-color:var(--c)]',
        s.cls,
      )}
      aria-label={s.label}
    >
      <p className="mb-1.5 flex items-center gap-1.5 font-sans text-[0.7rem] font-semibold uppercase tracking-[0.14em] text-[var(--c)]">
        <s.Icon className="size-3.5" aria-hidden />
        {s.label}
      </p>
      <div className="[&>*+*]:mt-2.5">{children}</div>
    </aside>
  )
}
