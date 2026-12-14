import { useDeferredValue, useMemo, useState } from 'react'
import { Shuffle } from 'lucide-react'
import { meta } from './meta'
import {
  CYCLE_US,
  DEADLINE_US,
  describeCell,
  generateLatencies,
  histogram,
  inversionTasks,
  KERNEL_LABEL,
  KERNELS,
  latencyStats,
  priorityLabel,
  SAMPLES,
  schedule,
  TASKS,
  throughputIndex,
  type Kernel,
} from './model'
import {
  fmtUs,
  Gantt,
  GanttLegend,
  KERNEL_COLOR,
  LatencyHistogram,
  STAT_MARKERS,
  ThroughputBars,
} from './charts'
import { LiveRegion, markerPath, SimulatorFrame, Transport, useTimeline } from '../kit'
import { Button } from '@/components/ui/button'
import { Slider } from '@/components/ui/slider'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { cn } from '@/lib/utils'

type Tab = 'latency' | 'inversion'

export default function RealtimeLatencySimulator() {
  const [tab, setTab] = useState<Tab>('latency')
  // Part A
  const [load, setLoad] = useState(50)
  const [priority, setPriority] = useState(80)
  const [seed, setSeed] = useState(1)
  const dLoad = useDeferredValue(load)
  const dPriority = useDeferredValue(priority)
  const lab = useMemo(() => {
    const out = {} as Record<
      Kernel,
      { stats: ReturnType<typeof latencyStats>; hist: ReturnType<typeof histogram>; throughput: number }
    >
    for (const kernel of KERNELS) {
      const values = generateLatencies({
        kernel,
        load: dLoad / 100,
        priority: dPriority,
        samples: SAMPLES,
        seed,
      })
      out[kernel] = {
        stats: latencyStats(values),
        hist: histogram(values),
        throughput: throughputIndex(kernel, dLoad / 100),
      }
    }
    return out
  }, [dLoad, dPriority, seed])

  // Part B
  const [mWork, setMWork] = useState(6)
  const without = useMemo(() => schedule(inversionTasks(mWork), false), [mWork])
  const withPi = useMemo(() => schedule(inversionTasks(mWork), true), [mWork])
  const count = Math.max(without.ticks.length, withPi.ticks.length)
  const t = useTimeline(count, { intervalMs: 800 })
  const tickA = without.ticks[t.index]
  const tickB = withPi.ticks[t.index]
  const lessonStep = t.index >= 5 ? 4 : t.index >= 4 ? 3 : t.index >= 3 ? 2 : t.index >= 1 ? 1 : 0

  const std = lab.standard.stats
  const rt = lab.rt.stats
  const labMessage = `Standard kernel: average ${fmtUs(std.mean)}, maximum ${fmtUs(std.max)}, ${std.misses} missed deadlines. PREEMPT_RT: average ${fmtUs(rt.mean)}, maximum ${fmtUs(rt.max)}, ${rt.misses} missed.`
  const ganttMessage =
    tickA && tickB
      ? `Tick ${t.index}. Without inheritance: ${
          TASKS.filter((id) => tickA.state[id] === 'running')
            .map((id) => describeCell(tickA, id))
            .join('') || 'nothing runs'
        }. ${tickA.events.join(' ')} With inheritance: ${
          TASKS.filter((id) => tickB.state[id] === 'running')
            .map((id) => describeCell(tickB, id))
            .join('') || 'nothing runs'
        }. ${tickB.events.join(' ')}`
      : ''

  return (
    <Tabs value={tab} onValueChange={(v) => setTab(v as Tab)}>
      <SimulatorFrame
        meta={meta}
        timeline={tab === 'inversion' ? t : undefined}
        simplifications={[
          'Part A is a synthetic generator, not a measurement. Every number is illustrative, like the figure in Lesson 2.4. Only the shapes follow the lesson: a better average and rare long stalls on the standard kernel, a slightly higher average and a bounded worst case on PREEMPT_RT.',
          'Long stalls are made far more frequent than Case Study 5’s “once or twice a day” so that a 100-second run shows them.',
          'Load is one number standing for CPU, interrupt and I/O pressure together. Real latency also depends on hardware and firmware (system management interrupts, power states, caches), CPU isolation and memory locking, which are not modelled.',
          'The throughput cost is an illustrative index. The lesson only says “somewhat less work per second”, depending heavily on the workload.',
          'Part B has one CPU, three tasks and one lock; lock and unlock take no time, and the scheduler is strict priority, re-evaluated every tick.',
        ]}
        controls={
          <div className="grid w-full gap-4">
            <TabsList aria-label="Part" className="w-fit">
              <TabsTrigger value="latency">A. Latency lab</TabsTrigger>
              <TabsTrigger value="inversion">B. Priority inversion</TabsTrigger>
            </TabsList>
            {tab === 'latency' ? (
              <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] md:items-end">
                <Slider
                  label="Background load"
                  value={load}
                  min={0}
                  max={100}
                  step={5}
                  onChange={setLoad}
                  format={(v) => `${v}%`}
                />
                <Slider
                  label="Task priority"
                  value={priority}
                  min={0}
                  max={99}
                  onChange={setPriority}
                  format={priorityLabel}
                />
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setSeed((s) => s + 1)}
                  aria-label={`New random run (seed ${seed + 1})`}
                >
                  <Shuffle /> New run <span className="font-mono text-xs text-ink-muted">seed {seed}</span>
                </Button>
              </div>
            ) : (
              <div className="grid gap-4 md:grid-cols-[minmax(0,240px)_minmax(0,1fr)] md:items-end">
                <Slider
                  label="Medium task’s work"
                  value={mWork}
                  min={2}
                  max={12}
                  onChange={(v) => {
                    setMWork(v)
                    t.reset()
                  }}
                  format={(v) => `${v} ticks`}
                />
                <Transport t={t} labels={without.ticks.map((x) => `tick ${x.t}`)} className="min-w-[280px]" />
              </div>
            )}
          </div>
        }
        aside={
          tab === 'latency' ? (
            <LatencyAside load={dLoad} priority={dPriority} lab={lab} />
          ) : (
            <InversionAside
              step={lessonStep}
              without={without.blocked.H}
              withPi={withPi.blocked.H}
              mWork={mWork}
            />
          )
        }
      >
        <LiveRegion message={tab === 'latency' ? labMessage : ganttMessage} />
        <TabsContent value="latency" className="grid gap-6">
          <p className="text-sm text-ink-muted">
            A periodic task wakes every {CYCLE_US / 1000} ms ({SAMPLES.toLocaleString('en')} wake-ups, 100
            seconds) and must respond within {DEADLINE_US} µs (Case Study 5, Team A).{' '}
            <span className="font-medium text-ink">Illustrative numbers.</span>
          </p>
          {KERNELS.map((k) => {
            const s = lab[k].stats
            return (
              <figure key={k} className="min-w-0">
                <figcaption className="mb-1 flex flex-wrap items-baseline justify-between gap-2">
                  <span className="inline-flex items-center gap-2 font-display text-base font-semibold">
                    <span
                      className="inline-block size-3 rounded-sm"
                      style={{ background: KERNEL_COLOR[k] }}
                      aria-hidden
                    />
                    {KERNEL_LABEL[k]}
                  </span>
                  <span className={cn('text-xs', s.misses > 0 ? 'text-danger' : 'text-success')}>
                    {s.misses > 0
                      ? `${s.misses.toLocaleString('en')} wake-ups missed the deadline`
                      : 'No wake-up missed the deadline'}
                  </span>
                </figcaption>
                <div className="overflow-x-auto">
                  <LatencyHistogram
                    kernel={k}
                    edges={lab[k].hist.edges}
                    counts={lab[k].hist.counts}
                    stats={s}
                  />
                </div>
              </figure>
            )
          })}
          <div className="grid gap-6 md:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
            <StatsTable lab={lab} />
            <div>
              <p className="eyebrow mb-2">Throughput of an ordinary workload</p>
              <ThroughputBars values={{ standard: lab.standard.throughput, rt: lab.rt.throughput }} />
              <p className="mt-2 text-xs text-ink-faint">
                Illustrative index, standard kernel = 100. The real cost depends heavily on the workload.
              </p>
            </div>
          </div>
        </TabsContent>
        <TabsContent value="inversion" className="grid gap-6">
          <p className="text-sm text-ink-muted">
            One CPU, three tasks: High (H), Medium (M) and Low (L). L and H share a lock. Each column is one
            tick. Step with the controls or the arrow keys.
          </p>
          <Gantt title="Without priority inheritance" sched={without} index={t.index} inversionLabel />
          <EventsLine events={tickA?.events ?? []} />
          <Gantt title="With priority inheritance" sched={withPi} index={t.index} />
          <EventsLine events={tickB?.events ?? []} />
          <GanttLegend />
        </TabsContent>
      </SimulatorFrame>
    </Tabs>
  )
}

function EventsLine({ events }: { events: string[] }) {
  return (
    <p className="-mt-3 min-h-[2.5rem] rounded-md border border-line bg-surface-2 px-3 py-2 text-sm text-ink-muted">
      {events.length ? events.join(' ') : <span className="text-ink-faint">Nothing new this tick.</span>}
    </p>
  )
}

type Lab = Record<Kernel, { stats: ReturnType<typeof latencyStats>; throughput: number }>

function StatsTable({ lab }: { lab: Lab }) {
  return (
    <table className="w-full border-collapse text-sm">
      <caption className="eyebrow mb-2 text-left">Summary (illustrative)</caption>
      <thead>
        <tr className="border-b border-line text-left text-xs text-ink-faint">
          <th scope="col" className="py-1.5 font-normal">
            <span className="sr-only">Measure</span>
          </th>
          <th scope="col" className="py-1.5 text-right font-normal">
            Standard
          </th>
          <th scope="col" className="py-1.5 text-right font-normal">
            PREEMPT_RT
          </th>
        </tr>
      </thead>
      <tbody className="font-mono tabular-nums">
        {STAT_MARKERS.map((m) => (
          <tr key={m.key} className="border-b border-line">
            <th scope="row" className="py-1.5 text-left font-sans font-normal text-ink-muted">
              <span className="inline-flex items-center gap-1.5">
                <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden>
                  <path d={markerPath(m.marker, 6, 6, 4)} fill="var(--ink)" />
                </svg>
                {m.label === 'p99' ? '99th percentile' : m.label[0]!.toUpperCase() + m.label.slice(1)}
              </span>
            </th>
            <td className="py-1.5 text-right">{fmtUs(lab.standard.stats[m.key])}</td>
            <td className="py-1.5 text-right">{fmtUs(lab.rt.stats[m.key])}</td>
          </tr>
        ))}
        <tr className="border-b border-line">
          <th scope="row" className="py-1.5 text-left font-sans font-normal text-ink-muted">
            Past {DEADLINE_US} µs
          </th>
          <td className={cn('py-1.5 text-right', lab.standard.stats.misses > 0 && 'text-danger')}>
            {lab.standard.stats.misses.toLocaleString('en')}
          </td>
          <td className={cn('py-1.5 text-right', lab.rt.stats.misses > 0 && 'text-danger')}>
            {lab.rt.stats.misses.toLocaleString('en')}
          </td>
        </tr>
      </tbody>
    </table>
  )
}

function LatencyAside({ load, priority, lab }: { load: number; priority: number; lab: Lab }) {
  const std = lab.standard.stats
  const rt = lab.rt.stats
  return (
    <div className="grid gap-5">
      <div>
        <p className="eyebrow mb-2">Real-time means predictable, not fast</p>
        <ul className="grid gap-2 text-ink-muted">
          <li>
            <span className="text-ink">The average is not faster.</span> Standard {fmtUs(std.mean)},
            PREEMPT_RT {fmtUs(rt.mean)}.
          </li>
          <li>
            <span className="text-ink">The worst case is what changes.</span> Standard {fmtUs(std.max)},
            PREEMPT_RT {fmtUs(rt.max)}. A real-time system is judged by its maximum.
          </li>
          <li>
            <span className="text-ink">It costs throughput:</span> more preemption and context switches,
            sleeping locks with priority inheritance, threaded interrupts, less batching.
          </li>
        </ul>
      </div>
      {priority === 0 ? (
        <p className="rounded-md border border-danger/30 bg-danger-soft p-3 text-xs text-ink">
          The task is in the normal scheduling class. Installing PREEMPT_RT alone does not make an application
          real-time: it must use a real-time policy such as SCHED_FIFO (set with <code>chrt</code>), lock its
          memory and avoid unbounded work.
        </p>
      ) : (
        <p className="rounded-md border border-line bg-surface-2 p-3 text-xs text-ink-muted">
          Team A (Case Study 5): a 1 ms loop with a 200 µs budget, about 20 µs on average but occasional
          stalls of several milliseconds. One miss is a failure, so the fix is PREEMPT_RT plus a real-time
          priority, locked memory and isolated CPUs, verified with <code>cyclictest</code> by the maximum.
        </p>
      )}
      <p className="text-xs text-ink-faint">
        Load {load}%, {priorityLabel(priority)}. On PREEMPT_RT, interrupt handlers are threads with
        priorities, so a higher-priority task is delayed by less of that work.
      </p>
    </div>
  )
}

const LESSON_STEPS = [
  'L takes a lock.',
  'H wakes up and needs that lock. H must wait for L.',
  'M wakes up. M outranks L, so M runs. L cannot finish and cannot release the lock.',
  'H, the most important task, is now stuck behind M, a less important one.',
]

function InversionAside({
  step,
  without,
  withPi,
  mWork,
}: {
  step: number
  without: number
  withPi: number
  mWork: number
}) {
  return (
    <div className="grid gap-5">
      <div>
        <p className="eyebrow mb-2">The lesson’s four steps</p>
        <ol className="grid gap-2">
          {LESSON_STEPS.map((s, i) => (
            <li
              key={s}
              className={cn(
                'rounded-md border px-3 py-2 transition-colors',
                step === i + 1
                  ? 'border-accent bg-accent-soft text-ink'
                  : step > i + 1
                    ? 'border-line text-ink-muted'
                    : 'border-line text-ink-faint',
              )}
            >
              <span className="mr-1.5 font-mono text-xs">{i + 1}.</span>
              {s}
            </li>
          ))}
        </ol>
      </div>
      <div>
        <p className="eyebrow mb-2">The fix: priority inheritance</p>
        <p className="text-ink-muted">
          While L holds the lock H wants, L temporarily runs at H’s priority, finishes fast and releases the
          lock. PREEMPT_RT’s sleeping locks (rt_mutex) do this.
        </p>
      </div>
      <dl className="grid grid-cols-2 gap-2 text-center">
        <div className="rounded-lg border border-line bg-surface-2 px-2 py-2.5">
          <dd className="font-mono text-xl tabular-nums text-danger">{without}</dd>
          <dt className="mt-0.5 text-[0.68rem] leading-tight text-ink-faint">ticks H waits, without</dt>
        </div>
        <div className="rounded-lg border border-line bg-surface-2 px-2 py-2.5">
          <dd className="font-mono text-xl tabular-nums text-success">{withPi}</dd>
          <dt className="mt-0.5 text-[0.68rem] leading-tight text-ink-faint">ticks H waits, with</dt>
        </div>
      </dl>
      <p className="text-xs text-ink-faint">
        Without inheritance H waits 2 + {mWork} ticks: as long as M keeps working, so the wait has no bound.
        In 1997 the Mars Pathfinder lander kept resetting because of this, and was fixed from Earth by
        enabling priority inheritance on the lock.
      </p>
    </div>
  )
}
