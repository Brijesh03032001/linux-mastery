import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { RotateCw } from 'lucide-react'
import { lessonsById } from '@/content'
import type { Flashcard } from '@/content/types'
import { Blocks } from '@/components/content/Blocks'
import { Inlines } from '@/components/content/Inlines'
import { Badge } from '@/components/ui/badge'
import { cn } from '@/lib/utils'
import { cardInlines } from './text'

export const SOURCE_LABEL: Record<Flashcard['source'], string> = {
  'self-test': 'Self-test',
  'follow-up': 'Follow-up',
  'rapid-fire': 'Rapid-fire',
}

export function deckLabel(deck: string): string {
  if (deck.startsWith('rapid-fire/')) return `Rapid-fire · ${deck.slice('rapid-fire/'.length)}`
  const l = lessonsById.get(deck)
  return l ? `${l.number} ${l.title}` : deck
}

/**
 * One card. A 3D flip with a spring; under reduced motion the faces crossfade instead.
 * The hidden face is inert so keyboard and screen-reader users only meet the visible side.
 */
export function FlashcardView({
  card,
  flipped,
  onFlip,
}: {
  card: Flashcard
  flipped: boolean
  onFlip(): void
}) {
  const reduce = useReducedMotion()
  const onClick = (e: React.MouseEvent) => {
    if ((e.target as Element).closest('a, button')) return
    if (window.getSelection()?.toString()) return
    onFlip()
  }
  const front = (
    <Face>
      <div className="flex flex-wrap items-center gap-2">
        <span className="eyebrow">{deckLabel(card.deck)}</span>
        <Badge className="ml-auto">{SOURCE_LABEL[card.source]}</Badge>
      </div>
      <p className="my-auto py-6 font-display text-[1.45rem] font-medium leading-snug text-ink md:text-[1.7rem]">
        <Inlines c={cardInlines(card.q)} />
      </p>
      <p className="inline-flex items-center gap-1.5 text-xs text-ink-faint">
        <RotateCw className="size-3" aria-hidden /> Answer in your head, then flip
      </p>
    </Face>
  )
  const back = (
    <Face back>
      <div className="flex items-center gap-2">
        <span className="eyebrow text-success">Answer</span>
        <span className="ml-auto max-w-[60%] truncate text-xs text-ink-faint">{deckLabel(card.deck)}</span>
      </div>
      <p className="mt-3 text-sm text-ink-muted">
        <Inlines c={cardInlines(card.q)} />
      </p>
      <div className="prose-lab mt-4 text-[1rem] [&>*+*]:mt-3">
        <Blocks blocks={card.a} compact />
      </div>
    </Face>
  )

  if (reduce)
    return (
      <div className="grid cursor-pointer" onClick={onClick}>
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={flipped ? 'back' : 'front'}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
            className="grid"
          >
            {flipped ? back : front}
          </motion.div>
        </AnimatePresence>
      </div>
    )

  return (
    <div className="[perspective:1600px]" onClick={onClick}>
      <motion.div
        className="grid cursor-pointer [transform-style:preserve-3d]"
        initial={false}
        animate={{ rotateY: flipped ? 180 : 0 }}
        transition={{ type: 'spring', stiffness: 240, damping: 26 }}
      >
        <div
          className="col-start-1 row-start-1 grid [backface-visibility:hidden]"
          aria-hidden={flipped}
          inert={flipped}
        >
          {front}
        </div>
        <div
          className="col-start-1 row-start-1 grid [backface-visibility:hidden] [transform:rotateY(180deg)]"
          aria-hidden={!flipped}
          inert={!flipped}
        >
          {back}
        </div>
      </motion.div>
    </div>
  )
}

function Face({ children, back }: { children: React.ReactNode; back?: boolean }) {
  return (
    <div
      className={cn(
        'card flex min-h-[18rem] flex-col p-6 md:min-h-[20rem] md:p-8',
        back && 'border-success/25 bg-surface-2',
      )}
    >
      {children}
    </div>
  )
}
