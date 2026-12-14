import { Link } from 'react-router'
import { motion } from 'motion/react'
import { ArrowRight, BookOpen, CheckCircle2, FileSearch, FlaskConical, Siren, Timer } from 'lucide-react'
import { labs } from '@/labs/registry'
import type { LabMeta } from '@/labs/types'
import { useProgress } from '@/store/progress'
import { usePageMeta } from '@/lib/hooks'
import { cn } from '@/lib/utils'
import { PageHeader } from '@/components/layout/PageHeader'
import { Badge, SimulatedBadge } from '@/components/ui/badge'
import { ProgressRing } from '@/components/ui/progress-ring'
import { caseStudyOf, DIFFICULTY, lessonLabel } from '@/features/terminal/labInfo'

export default function LabsPage() {
  usePageMeta(
    'Labs',
    'Hands-on Linux labs in a simulated shell: 12 starter labs and 6 incident labs built from real case studies, checked against the state of the system.',
  )
  const runs = useProgress((s) => s.labs)
  const starter = labs.filter((l) => l.kind === 'starter')
  const incident = labs.filter((l) => l.kind === 'incident')
  const done = labs.filter((l) => runs[l.id]?.completedAt).length

  return (
    <>
      <PageHeader eyebrow="Labs" title="Practise on a simulated Ubuntu server">
        Each lab opens a terminal on a simulated machine with a job to do. Checks turn mint when the system
        reaches the right state, not when you type particular words, so any correct route counts.
      </PageHeader>
      <div className="container-page grid gap-14 py-12">
        {labs.length > 0 ? (
          <div className="flex flex-wrap items-center gap-x-8 gap-y-4">
            <div className="flex items-center gap-3">
              <ProgressRing
                value={labs.length ? done / labs.length : 0}
                size={44}
                stroke={3.5}
                tone="success"
                label={`${done} of ${labs.length} labs complete`}
              />
              <div>
                <p className="font-display text-xl font-semibold">
                  {done} of {labs.length} complete
                </p>
                <p className="text-sm text-ink-muted">Progress is saved in this browser.</p>
              </div>
            </div>
            <ul className="flex flex-wrap gap-x-6 gap-y-2 text-sm text-ink-muted">
              <li className="inline-flex items-center gap-2">
                <FlaskConical className="size-4 text-success" aria-hidden /> {starter.length} starter labs
              </li>
              <li className="inline-flex items-center gap-2">
                <Siren className="size-4 text-danger" aria-hidden /> {incident.length} incident labs
              </li>
              <li className="inline-flex items-center gap-2">
                <SimulatedBadge label="Simulated shell" />
              </li>
            </ul>
          </div>
        ) : (
          <p className="card p-6 text-ink-muted">The labs are being prepared. Check back soon.</p>
        )}

        <LabSection
          id="starter"
          title="Starter labs"
          intro="One idea per lab, in lesson order. Each takes a few minutes and links back to the lesson it practises."
          items={starter}
        />
        <LabSection
          id="incident"
          title="Incident labs"
          intro="Longer scenarios built from the case studies. Several things are wrong at once; find each cause with the right tool before you fix it."
          items={incident}
          incident
        />
      </div>
    </>
  )
}

function LabSection({
  id,
  title,
  intro,
  items,
  incident,
}: {
  id: string
  title: string
  intro: string
  items: LabMeta[]
  incident?: boolean
}) {
  const runs = useProgress((s) => s.labs)
  if (items.length === 0) return null
  return (
    <section aria-labelledby={`labs-${id}`}>
      <div className="mb-6 max-w-2xl">
        <h2 id={`labs-${id}`} className="font-display text-2xl font-semibold">
          {title}
        </h2>
        <p className="mt-2 text-ink-muted">{intro}</p>
      </div>
      <ul className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {items.map((l, i) => {
          const run = runs[l.id]
          const cs = caseStudyOf(l)
          const diff = DIFFICULTY[l.difficulty]
          return (
            <motion.li
              key={l.id}
              initial={{ opacity: 0, y: 10 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: Math.min(i, 8) * 0.04, duration: 0.25 }}
            >
              <Link
                to={`/labs/${l.id}`}
                className={cn(
                  'card group flex h-full flex-col p-5 transition-[transform,border-color] duration-150 hover:-translate-y-0.5 hover:border-line-strong',
                  run?.completedAt && 'border-success/30',
                )}
              >
                <div className="flex items-start justify-between gap-3">
                  <span
                    className={cn(
                      'grid size-10 shrink-0 place-items-center rounded-lg font-mono text-sm font-semibold',
                      incident ? 'bg-danger-soft text-danger' : 'bg-success-soft text-success',
                    )}
                    aria-hidden
                  >
                    {String(l.order).padStart(2, '0')}
                  </span>
                  {run?.completedAt ? (
                    <Badge tone="success">
                      <CheckCircle2 aria-hidden /> Completed
                    </Badge>
                  ) : run ? (
                    <Badge tone="accent">In progress</Badge>
                  ) : (
                    <SimulatedBadge />
                  )}
                </div>
                <h3 className="mt-4 font-display text-xl font-semibold leading-snug group-hover:text-accent">
                  {l.title}
                </h3>
                <p className="mt-2 line-clamp-3 text-sm text-ink-muted">{l.objective}</p>
                <div className="mt-auto grid gap-1.5 pt-5 text-xs text-ink-muted">
                  <p className="flex items-center gap-2">
                    <Badge tone={diff.tone}>{diff.label}</Badge>
                    <span className="inline-flex items-center gap-1">
                      <Timer className="size-3.5" aria-hidden /> {l.minutes} min
                    </span>
                  </p>
                  <p className="flex items-start gap-1.5">
                    <BookOpen className="mt-px size-3.5 shrink-0" aria-hidden /> <span>{lessonLabel(l)}</span>
                  </p>
                  {cs && (
                    <p className="flex items-start gap-1.5">
                      <FileSearch className="mt-px size-3.5 shrink-0" aria-hidden />{' '}
                      <span>Case study: {cs.title}</span>
                    </p>
                  )}
                </div>
                <span className="mt-4 inline-flex items-center gap-1 text-sm text-accent">
                  {run?.completedAt ? 'Review' : run ? 'Continue' : 'Start lab'}
                  <ArrowRight
                    className="size-4 transition-transform group-hover:translate-x-0.5"
                    aria-hidden
                  />
                </span>
              </Link>
            </motion.li>
          )
        })}
      </ul>
    </section>
  )
}
