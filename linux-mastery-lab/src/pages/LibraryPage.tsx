import { useEffect } from 'react'
import { Link, useParams } from 'react-router'
import { motion } from 'motion/react'
import { Check, Clock, MessageSquareQuote } from 'lucide-react'
import { loadFullManifest, manifest, lessonsOf, lessonUrl } from '@/content'
import { useAsync } from '@/lib/hooks'
import { useProgress } from '@/store/progress'
import { usePageMeta } from '@/lib/hooks'
import { PageHeader } from '@/components/layout/PageHeader'
import { ProgressRing } from '@/components/ui/progress-ring'
import { Badge } from '@/components/ui/badge'
import { simulatorsForLesson } from '@/simulators/registry'
import { labsForLesson } from '@/labs/registry'
import { cn } from '@/lib/utils'

export default function LibraryPage() {
  const { module } = useParams()
  usePageMeta(
    'Library',
    'All ten modules and 34 lessons of the Linux learning path, from the kernel and boot process to systemd, SSH, containers and FIPS.',
  )
  const progress = useProgress((s) => s.lessons)
  const full = useAsync(() => loadFullManifest(), []).data
  const blurbs = new Map(full?.lessons.map((l) => [l.id, l.blurb]) ?? [])
  const totalDone = manifest.lessons.filter((l) => progress[l.id]?.completedAt).length

  useEffect(() => {
    const target = module ?? (location.hash.startsWith('#module-') ? location.hash.slice(8) : null)
    if (target) document.getElementById(`module-${target}`)?.scrollIntoView({ block: 'start' })
  }, [module])

  return (
    <>
      <PageHeader eyebrow="Library" title="The learning path">
        Ten modules, {manifest.lessons.length} lessons. Each lesson has the teaching text, an interview answer
        you can rehearse, and a one-page cheat sheet. {totalDone > 0 && `You have completed ${totalDone}.`}
      </PageHeader>
      <div className="container-page py-14">
        <ol className="relative grid gap-14">
          <span
            aria-hidden
            className="absolute bottom-6 left-[23px] top-6 w-px bg-[linear-gradient(to_bottom,var(--accent),var(--info),transparent)] opacity-50"
          />
          {manifest.modules.map((m) => {
            const ls = lessonsOf(m)
            const done = ls.filter((l) => progress[l.id]?.completedAt).length
            return (
              <li key={m.id} id={`module-${m.id}`} className="relative scroll-mt-24 pl-16">
                <span className="absolute left-0 top-0 grid size-12 place-items-center rounded-full bg-bg">
                  <ProgressRing
                    value={ls.length ? done / ls.length : 0}
                    size={48}
                    stroke={3}
                    tone={done === ls.length && ls.length ? 'success' : 'accent'}
                    label={`${done} of ${ls.length} lessons complete`}
                  />
                  <span className="absolute font-mono text-sm font-semibold">
                    {String(m.number).padStart(2, '0')}
                  </span>
                </span>
                <div className="mb-5 flex flex-wrap items-baseline gap-x-4 gap-y-1">
                  <h2 className="font-display text-2xl font-semibold tracking-tight md:text-3xl">
                    {m.title}
                  </h2>
                  <span className="text-sm text-ink-muted">
                    {done}/{ls.length} complete
                  </span>
                </div>
                <ul className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                  {ls.map((l, i) => {
                    const p = progress[l.id]
                    const sims = simulatorsForLesson(l.id).length
                    const labCount = labsForLesson(l.id).length
                    return (
                      <motion.li
                        key={l.id}
                        initial={{ opacity: 0, y: 10 }}
                        whileInView={{ opacity: 1, y: 0 }}
                        viewport={{ once: true, margin: '-40px' }}
                        transition={{ delay: i * 0.04 }}
                      >
                        <Link
                          to={lessonUrl(l)}
                          className={cn(
                            'card group flex h-full flex-col p-5 transition-[border-color,transform] duration-200 hover:-translate-y-0.5 hover:border-line-strong',
                            p?.completedAt && 'border-success/30',
                          )}
                        >
                          <div className="flex items-start justify-between gap-3">
                            <motion.span
                              layoutId={`lesson-num-${l.id}`}
                              className="font-mono text-sm text-accent"
                            >
                              {l.number}
                            </motion.span>
                            {p?.completedAt ? (
                              <span className="inline-flex items-center gap-1 text-xs text-success">
                                <Check className="size-3.5" aria-hidden /> Done
                              </span>
                            ) : p ? (
                              <span className="text-xs text-ink-faint">
                                {Math.round(p.progress * 100)}% read
                              </span>
                            ) : null}
                          </div>
                          <motion.h3
                            layoutId={`lesson-title-${l.id}`}
                            className="mt-2 font-display text-lg font-semibold leading-snug group-hover:text-accent"
                          >
                            {l.title}
                          </motion.h3>
                          <p className="mt-2 line-clamp-3 min-h-[3.75rem] text-sm text-ink-muted">
                            {blurbs.get(l.id) ?? ''}
                          </p>
                          <div className="mt-auto flex flex-wrap items-center gap-2 pt-4 text-xs text-ink-faint">
                            <span className="inline-flex items-center gap-1">
                              <Clock className="size-3.5" aria-hidden /> {l.readingMinutes} min
                            </span>
                            {l.question && (
                              <Badge tone="accent">
                                <MessageSquareQuote aria-hidden /> Q{l.question}
                              </Badge>
                            )}
                            {sims > 0 && (
                              <Badge tone="info">
                                {sims} simulator{sims > 1 ? 's' : ''}
                              </Badge>
                            )}
                            {labCount > 0 && (
                              <Badge tone="success">
                                {labCount} lab{labCount > 1 ? 's' : ''}
                              </Badge>
                            )}
                          </div>
                        </Link>
                      </motion.li>
                    )
                  })}
                </ul>
              </li>
            )
          })}
        </ol>
      </div>
    </>
  )
}
