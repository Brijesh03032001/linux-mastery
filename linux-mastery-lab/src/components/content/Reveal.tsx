import { useState, type ReactNode } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { Eye, EyeOff } from 'lucide-react'
import { Button } from '@/components/ui/button'

/** "Cover the answer" reveal, used for case-study answers. */
export function Reveal({ label, children }: { label: string; children: ReactNode }) {
  const [open, setOpen] = useState(false)
  return (
    <div className="not-prose rounded-[var(--radius-card)] border border-dashed border-line-strong p-4">
      <Button
        variant={open ? 'ghost' : 'secondary'}
        size="sm"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
      >
        {open ? <EyeOff /> : <Eye />}
        {open ? 'Hide' : label === 'Answer' ? 'Reveal the answer' : label}
      </Button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            className="overflow-hidden"
          >
            <div className="prose-lab pt-4">{children}</div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
