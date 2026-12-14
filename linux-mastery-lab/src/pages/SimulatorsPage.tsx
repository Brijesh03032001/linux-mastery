import { Link } from 'react-router'
import { motion } from 'motion/react'
import { ArrowRight, Cpu } from 'lucide-react'
import { simulators } from '@/simulators/registry'
import { lessonsById } from '@/content'
import { useProgress } from '@/store/progress'
import { usePageMeta } from '@/lib/hooks'
import { PageHeader } from '@/components/layout/PageHeader'
import { Badge, SimulatedBadge } from '@/components/ui/badge'

export default function SimulatorsPage() {
  usePageMeta(
    'Simulators',
    'Animated, step-through simulators of demand paging, page replacement, permissions, links, systemd, real-time latency and more.',
  )
  const visited = useProgress((s) => s.simulators)
  const groups = [
    { title: 'Signature simulators', items: simulators.filter((s) => s.signature) },
    { title: 'More simulators', items: simulators.filter((s) => !s.signature) },
  ]
  return (
    <>
      <PageHeader eyebrow="Simulators" title="See what the system is doing">
        Step through each model at your own pace. Every simulator is a simplified model, labelled as
        simulated, and lists what it leaves out.
      </PageHeader>
      <div className="container-page grid gap-14 py-14">
        {groups.map(
          (g) =>
            g.items.length > 0 && (
              <section key={g.title}>
                <h2 className="mb-5 font-display text-2xl font-semibold">{g.title}</h2>
                <ul className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                  {g.items.map((s, i) => (
                    <motion.li
                      key={s.id}
                      initial={{ opacity: 0, y: 10 }}
                      whileInView={{ opacity: 1, y: 0 }}
                      viewport={{ once: true }}
                      transition={{ delay: i * 0.04 }}
                    >
                      <Link
                        to={`/simulators/${s.id}`}
                        className="card group flex h-full flex-col p-5 hover:-translate-y-0.5 hover:border-line-strong"
                      >
                        <div className="flex items-center justify-between">
                          <span className="grid size-10 place-items-center rounded-lg bg-info-soft text-info">
                            <Cpu className="size-5" aria-hidden />
                          </span>
                          {visited[s.id] ? <Badge tone="success">Explored</Badge> : <SimulatedBadge />}
                        </div>
                        <h3 className="mt-4 font-display text-xl font-semibold group-hover:text-accent">
                          {s.title}
                        </h3>
                        <p className="mt-2 text-sm text-ink-muted">{s.summary}</p>
                        <p className="mt-auto pt-4 text-xs text-ink-faint">
                          {s.lessons
                            .map((id) => lessonsById.get(id))
                            .filter(Boolean)
                            .map((l) => `Lesson ${l!.number}`)
                            .join(' · ')}
                        </p>
                        <span className="mt-2 inline-flex items-center gap-1 text-sm text-accent">
                          Open{' '}
                          <ArrowRight
                            className="size-4 transition-transform group-hover:translate-x-0.5"
                            aria-hidden
                          />
                        </span>
                      </Link>
                    </motion.li>
                  ))}
                </ul>
              </section>
            ),
        )}
      </div>
    </>
  )
}
