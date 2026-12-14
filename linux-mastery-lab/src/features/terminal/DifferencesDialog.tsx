import { Info } from 'lucide-react'
import { SIM_DIFFERENCES } from '@/engine/differences'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogTrigger } from '@/components/ui/dialog'
import { InlineText } from './inline'

/** The "What differs from real Linux" drawer, opened from the terminal header. */
export function DifferencesDialog({ triggerClassName }: { triggerClassName?: string }) {
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="ghost" size="sm" className={triggerClassName}>
          <Info aria-hidden />
          <span>What differs from real Linux</span>
        </Button>
      </DialogTrigger>
      <DialogContent
        wide
        title="What differs from real Linux"
        description="This terminal is a simulation. These are the places where it behaves differently from a real Ubuntu server."
        className="max-w-3xl"
      >
        <dl className="grid gap-4 sm:grid-cols-2">
          {SIM_DIFFERENCES.map((d) => (
            <div key={d.topic} className="rounded-[10px] border border-line bg-surface-2/60 p-4">
              <dt className="font-display text-base font-semibold">{d.topic}</dt>
              <dd className="mt-1.5 text-sm leading-relaxed text-ink-muted">
                <InlineText text={d.text} />
              </dd>
            </div>
          ))}
        </dl>
      </DialogContent>
    </Dialog>
  )
}
