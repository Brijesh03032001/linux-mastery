import { useId, useState } from 'react'
import { inlineToText } from '@/content'
import { motion } from 'motion/react'
import { RotateCw } from 'lucide-react'
import type { QAItem } from '@/content/types'
import { Inlines } from './Inlines'
import { Blocks } from './Blocks'

/** Self-test questions as flip cards. Answers stay in the DOM for find-in-page and screen readers. */
export function SelfTest({ items }: { items: QAItem[] }) {
  const [flipped, setFlipped] = useState<Set<string>>(new Set())
  const toggle = (id: string) =>
    setFlipped((s) => {
      const n = new Set(s)
      if (n.has(id)) n.delete(id)
      else n.add(id)
      return n
    })
  return (
    <div className="not-prose">
      <div className="mb-3 flex items-center justify-between">
        <p className="eyebrow">Self-test · {items.length} cards</p>
        <button
          type="button"
          className="text-xs text-ink-muted hover:text-ink"
          onClick={() =>
            setFlipped(flipped.size === items.length ? new Set() : new Set(items.map((i) => i.id)))
          }
        >
          {flipped.size === items.length ? 'Hide all answers' : 'Show all answers'}
        </button>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        {items.map((it) => (
          <FlipCard key={it.id} item={it} flipped={flipped.has(it.id)} onToggle={() => toggle(it.id)} />
        ))}
      </div>
    </div>
  )
}

function FlipCard({ item, flipped, onToggle }: { item: QAItem; flipped: boolean; onToggle(): void }) {
  const answerId = useId()
  const q = inlineToText(item.q)
  return (
    <div className="flex flex-col gap-2 [perspective:1400px]">
      <motion.div
        onClick={onToggle}
        className="grid cursor-pointer [transform-style:preserve-3d]"
        animate={{ rotateY: flipped ? 180 : 0 }}
        transition={{ type: 'spring', stiffness: 260, damping: 28 }}
      >
        <div
          className="card col-start-1 row-start-1 flex min-h-36 flex-col gap-3 p-5 [backface-visibility:hidden]"
          aria-hidden={flipped}
        >
          <p className="font-display text-[1.05rem] font-medium leading-snug text-ink">
            <Inlines c={item.q} />
          </p>
          <span className="mt-auto inline-flex items-center gap-1 text-xs text-ink-faint">
            <RotateCw className="size-3" aria-hidden /> Think, then flip
          </span>
        </div>
        <div
          id={answerId}
          className="card col-start-1 row-start-1 flex min-h-36 flex-col gap-2 border-success/30 bg-surface-2 p-5 text-[0.95rem] leading-relaxed [backface-visibility:hidden] [transform:rotateY(180deg)]"
          aria-hidden={!flipped}
        >
          <span className="eyebrow text-success">Answer</span>
          <div className="[&>*+*]:mt-2">
            <Blocks blocks={item.a} compact />
          </div>
        </div>
      </motion.div>
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={flipped}
        aria-controls={answerId}
        aria-label={`${flipped ? 'Hide' : 'Show'} answer: ${q}`}
        className="self-start rounded-md px-1.5 py-0.5 text-xs text-ink-muted hover:text-ink"
      >
        {flipped ? 'Hide answer' : 'Show answer'}
      </button>
    </div>
  )
}
