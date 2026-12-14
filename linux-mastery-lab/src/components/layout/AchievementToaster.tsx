import { useEffect, useState } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { Award } from 'lucide-react'
import { useProgress } from '@/store/progress'
import { ACHIEVEMENTS } from '@/store/achievements'

/** A quiet toast when an achievement unlocks. */
export function AchievementToaster() {
  const calm = useReducedMotion()
  const queue = useProgress((s) => s.unlockedQueue)
  const drain = useProgress((s) => s.drainUnlocked)
  const [current, setCurrent] = useState<string | null>(null)

  useEffect(() => {
    if (current || !queue.length) return
    const [first] = drain()
    if (first) setCurrent(first)
  }, [queue, current, drain])

  useEffect(() => {
    if (!current) return
    const t = setTimeout(() => setCurrent(null), 4200)
    return () => clearTimeout(t)
  }, [current])

  const a = ACHIEVEMENTS.find((x) => x.id === current)
  return (
    <div
      className="pointer-events-none fixed bottom-5 left-1/2 z-50 -translate-x-1/2"
      role="status"
      aria-live="polite"
    >
      <AnimatePresence>
        {a && (
          <motion.div
            key={a.id}
            initial={calm ? false : { opacity: 0, y: 16, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={calm ? { opacity: 0, transition: { duration: 0 } } : { opacity: 0, y: 8 }}
            className="card glow-ring pointer-events-auto flex items-center gap-3 px-4 py-3"
          >
            <span className="grid size-9 place-items-center rounded-full bg-accent-soft text-accent">
              <Award className="size-5" aria-hidden />
            </span>
            <div>
              <p className="eyebrow">Achievement</p>
              <p className="font-display text-base font-semibold">{a.title}</p>
              <p className="text-xs text-ink-muted">{a.description}</p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
