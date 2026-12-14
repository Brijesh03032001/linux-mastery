import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router'
import { motion } from 'motion/react'
import { ArrowRight, BookOpen, Check, CircleStop, Flag, Lightbulb, RotateCcw, Shuffle } from 'lucide-react'
import { lessonsById, lessonUrl } from '@/content'
import type { Block, MockDrill } from '@/content/types'
import type { MockAttempt } from '@/store/types'
import { useProgress } from '@/store/progress'
import { Blocks } from '@/components/content/Blocks'
import { Inlines } from '@/components/content/Inlines'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { LiveRegion } from '@/simulators/kit/LiveRegion'
import { cn, plural } from '@/lib/utils'
import { clock, formatWhen } from './attempts'
import { useHotkeys, useStopwatch } from './hooks'
import { KeyHints, Segments } from './ui'
import { uid } from './text'

type Chain = MockDrill['chains'][number]
type StepStatus = 'clean' | 'hint' | 'stalled'

const STATUS_TEXT: Record<StepStatus, string> = {
  clean: 'Answered',
  hint: 'Answered with the hint',
  stalled: 'Stalled here',
}
const STATUS_SCORE: Record<StepStatus, number> = { clean: 2, hint: 1, stalled: 0 }

export function Drill({ mock, intro }: { mock: MockDrill; intro: Block[] }) {
  const [phase, setPhase] = useState<'pick' | 'run' | 'summary'>('pick')
  const [chain, setChain] = useState<Chain | null>(null)
  const [index, setIndex] = useState(0)
  const [status, setStatus] = useState<Record<number, StepStatus>>({})
  const [times, setTimes] = useState<Record<number, number>>({})
  const [hint, setHint] = useState(false)
  const [stalledPrompt, setStalledPrompt] = useState(false)
  const [saved, setSaved] = useState(false)
  const [announce, setAnnounce] = useState('')
  const watch = useStopwatch()
  const headingRef = useRef<HTMLHeadingElement>(null)
  const promptRef = useRef<HTMLDivElement>(null)
  const addMock = useProgress((s) => s.addMock)
  const step = chain?.steps[index]

  useEffect(() => {
    if (phase === 'run') headingRef.current?.focus()
  }, [phase, index])
  useEffect(() => {
    if (stalledPrompt) promptRef.current?.focus()
  }, [stalledPrompt])

  const start = (c: Chain) => {
    setChain(c)
    setIndex(0)
    setStatus({})
    setTimes({})
    setHint(false)
    setStalledPrompt(false)
    setSaved(false)
    setAnnounce('')
    setPhase('run')
    watch.reset(true)
  }

  const finish = (final: Record<number, StepStatus>, finalTimes: Record<number, number>) => {
    if (!chain) return
    watch.pause()
    setPhase('summary')
    const steps = chain.steps.map((_, i) => i)
    const reached = steps.filter((i) => final[i])
    if (!reached.length) return
    const attempt: MockAttempt = {
      id: uid('mock'),
      mockId: `${mock.id}:${chain.id}`,
      at: Date.now(),
      durationMs: reached.reduce((n, i) => n + (finalTimes[i] ?? 0), 0),
      scores: Object.fromEntries(steps.map((i) => [String(i + 1), final[i] ? STATUS_SCORE[final[i]] : 0])),
      ticked: {
        hints: steps.filter((i) => final[i] === 'hint').map((i) => i + 1),
        stalled: steps.filter((i) => final[i] === 'stalled').map((i) => i + 1),
      },
    }
    addMock(attempt)
    setSaved(true)
  }

  const record = (s: StepStatus) => {
    const t = watch.read()
    const nextStatus = { ...status, [index]: s }
    const nextTimes = { ...times, [index]: t }
    setStatus(nextStatus)
    setTimes(nextTimes)
    return { nextStatus, nextTimes }
  }

  const advance = (st: Record<number, StepStatus>, tm: Record<number, number>) => {
    if (!chain) return
    if (index >= chain.steps.length - 1) {
      finish(st, tm)
      return
    }
    setIndex(index + 1)
    setHint(false)
    setStalledPrompt(false)
    watch.reset(true)
  }

  const answered = () => {
    if (stalledPrompt) return
    const { nextStatus, nextTimes } = record(hint ? 'hint' : 'clean')
    setAnnounce(hint ? 'Answered with the hint.' : 'Answered.')
    advance(nextStatus, nextTimes)
  }

  const stalled = () => {
    if (stalledPrompt) return
    record('stalled')
    watch.pause()
    setHint(true)
    setStalledPrompt(true)
    setAnnounce(`Marked: you stalled at follow-up ${index + 1}. This is the place to revise.`)
  }

  const keepGoing = () => advance(status, times)
  const stop = () => finish(status, times)

  useHotkeys(
    phase === 'run'
      ? stalledPrompt
        ? { Enter: keepGoing, Escape: stop }
        : { Enter: answered, h: () => step?.hint && setHint(true), s: stalled }
      : {},
  )

  if (phase === 'pick' || !chain) return <Picker mock={mock} intro={intro} onPick={start} />

  const lessons = chain.lessons.map((id) => lessonsById.get(id)).filter((l) => !!l)
  const lessonLinks = (
    <div className="flex flex-wrap gap-2">
      {lessons.map((l) => (
        <Button key={l.id} asChild size="sm" variant="secondary">
          <Link to={lessonUrl(l)}>
            <BookOpen /> {l.number} {l.title}
          </Link>
        </Button>
      ))}
    </div>
  )

  if (phase === 'summary') {
    const firstStall = chain.steps.findIndex((_, i) => status[i] === 'stalled')
    const reached = chain.steps.filter((_, i) => status[i]).length
    return (
      <div className="grid gap-8">
        <div className="card p-6 md:p-8">
          <p className="eyebrow">{chain.title}</p>
          <SummaryHeading>
            {firstStall >= 0
              ? `First stall at follow-up ${firstStall + 1} of ${chain.steps.length}`
              : reached === chain.steps.length
                ? `Cleared all ${chain.steps.length} follow-ups`
                : `Stopped after ${reached} of ${chain.steps.length}`}
          </SummaryHeading>
          <p className="mt-2 max-w-2xl text-ink-muted">
            {firstStall >= 0
              ? 'Where you stalled is exactly where to revise. Read the lesson section for that question, then run the chain again.'
              : 'Run another chain, or come back to this one in a few days.'}
          </p>
          <div className="mt-6">
            <p className="eyebrow mb-2">Lessons for this chain</p>
            {lessonLinks}
          </div>
          <div className="mt-6 flex flex-wrap items-center gap-3">
            <Button variant="primary" onClick={() => start(chain)}>
              <RotateCcw /> Run this chain again
            </Button>
            <Button variant="secondary" onClick={() => setPhase('pick')}>
              <Shuffle /> Pick another chain
            </Button>
            {saved && (
              <Badge tone="success" className="ml-auto">
                <Check /> Saved to your progress
              </Badge>
            )}
          </div>
        </div>
        <ol className="grid gap-2">
          {chain.steps.map((s, i) => {
            const st = status[i]
            return (
              <li
                key={i}
                className={cn(
                  'card flex flex-wrap items-start gap-x-4 gap-y-1 p-4',
                  st === 'stalled' && 'border-danger/40',
                  !st && 'opacity-70',
                )}
              >
                <span className="w-6 shrink-0 pt-0.5 text-right font-mono text-xs text-ink-faint">
                  {i + 1}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="leading-snug">
                    <Inlines c={s.q} />
                  </p>
                  {s.hint && <p className="mt-1 text-sm text-ink-muted">Hint: {s.hint}</p>}
                </div>
                <StatusBadge status={st} time={times[i]} />
              </li>
            )
          })}
        </ol>
      </div>
    )
  }

  if (!step) return null
  return (
    <section aria-label={chain.title} className="mx-auto max-w-3xl">
      <div className="flex flex-wrap items-center gap-3">
        <p className="eyebrow">{chain.title}</p>
        <Button variant="ghost" size="sm" className="ml-auto" onClick={stop}>
          <Flag /> End chain
        </Button>
      </div>
      <Segments
        className="mt-3"
        total={chain.steps.length}
        current={index}
        state={(i) =>
          status[i] === 'clean'
            ? 'good'
            : status[i] === 'hint'
              ? 'mid'
              : status[i] === 'stalled'
                ? 'bad'
                : undefined
        }
      />
      {index > 0 && (
        <ol className="mt-5 grid gap-1 text-sm text-ink-faint" aria-label="Earlier follow-ups">
          {chain.steps.slice(0, index).map((s, i) => (
            <li key={i} className="flex items-baseline gap-3">
              <span className="w-5 shrink-0 text-right font-mono text-xs">{i + 1}</span>
              <span className="min-w-0 flex-1 truncate">
                <Inlines c={s.q} />
              </span>
              <span
                className={cn(
                  'shrink-0 text-xs',
                  status[i] === 'stalled'
                    ? 'text-danger'
                    : status[i] === 'hint'
                      ? 'text-accent'
                      : 'text-success',
                )}
              >
                {status[i] ? STATUS_TEXT[status[i]] : ''}
              </span>
            </li>
          ))}
        </ol>
      )}
      <motion.div
        key={index}
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
        className="card mt-5 p-6 md:p-8"
      >
        <div className="flex items-baseline justify-between gap-4">
          <p className="eyebrow">
            {index === 0 ? 'Opening question' : `Follow-up ${index}`} · {index + 1} of {chain.steps.length}
          </p>
          <span
            className="font-mono text-sm tabular-nums text-ink-muted"
            aria-label={`Time on this question ${clock(watch.elapsed)}`}
          >
            {clock(watch.elapsed)}
          </span>
        </div>
        <h2
          ref={headingRef}
          tabIndex={-1}
          className="mt-3 font-display text-2xl font-semibold leading-snug outline-none md:text-3xl"
        >
          <Inlines c={step.q} />
        </h2>

        <div className="mt-6 min-h-12">
          {step.hint ? (
            hint ? (
              <motion.p
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.18 }}
                className="inline-flex items-start gap-2 rounded-md border border-dashed border-accent/40 bg-accent-soft px-3 py-2 text-sm"
              >
                <Lightbulb className="mt-0.5 size-4 shrink-0 text-accent" aria-hidden />
                <span>
                  <span className="sr-only">Hint: </span>
                  {step.hint}
                </span>
              </motion.p>
            ) : (
              <Button variant="ghost" size="sm" onClick={() => setHint(true)}>
                <Lightbulb /> Show hint
              </Button>
            )
          ) : (
            <p className="text-sm text-ink-faint">No hint for this one.</p>
          )}
        </div>

        {stalledPrompt ? (
          <div
            ref={promptRef}
            tabIndex={-1}
            className="mt-6 rounded-[var(--radius-card)] border border-danger/30 bg-danger-soft p-5 outline-none"
          >
            <p className="font-display text-lg font-semibold">You stalled at this question.</p>
            <p className="mt-1 text-sm text-ink-muted">
              That is the exact place to revise. It is saved with this attempt.
            </p>
            <div className="mt-4">{lessonLinks}</div>
            <div className="mt-5 flex flex-wrap items-center gap-2">
              <Button variant="secondary" onClick={keepGoing}>
                Keep going <ArrowRight />
              </Button>
              <Button variant="ghost" onClick={stop}>
                <CircleStop /> Stop and review
              </Button>
              <KeyHints
                className="ml-auto"
                items={[
                  ['Enter', 'keep going'],
                  ['Esc', 'stop'],
                ]}
              />
            </div>
          </div>
        ) : (
          <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-5">
            <KeyHints
              items={[
                ['Enter', 'answered'],
                ['H', 'hint'],
                ['S', 'stalled'],
              ]}
            />
            <div className="flex gap-2">
              <Button variant="danger" onClick={stalled}>
                I stalled here
              </Button>
              <Button variant="primary" onClick={answered}>
                Answered <ArrowRight />
              </Button>
            </div>
          </div>
        )}
      </motion.div>
      <LiveRegion message={announce} />
    </section>
  )
}

function StatusBadge({ status, time }: { status?: StepStatus; time?: number }) {
  if (!status) return <Badge>Not reached</Badge>
  return (
    <span className="flex items-center gap-2">
      {time != null && <span className="font-mono text-xs tabular-nums text-ink-faint">{clock(time)}</span>}
      <Badge tone={status === 'clean' ? 'success' : status === 'hint' ? 'accent' : 'danger'}>
        {STATUS_TEXT[status]}
      </Badge>
    </span>
  )
}

function SummaryHeading({ children }: { children: React.ReactNode }) {
  const ref = useRef<HTMLHeadingElement>(null)
  useEffect(() => ref.current?.focus(), [])
  return (
    <h2 ref={ref} tabIndex={-1} className="mt-2 font-display text-3xl font-semibold outline-none md:text-4xl">
      {children}
    </h2>
  )
}

function Picker({ mock, intro, onPick }: { mock: MockDrill; intro: Block[]; onPick(c: Chain): void }) {
  const mocks = useProgress((s) => s.mocks)
  const last = useMemo(() => {
    const m = new Map<string, MockAttempt>()
    for (const a of [...mocks].sort((x, y) => x.at - y.at))
      if (a.mockId.startsWith(`${mock.id}:`)) m.set(a.mockId.split(':')[1] ?? '', a)
    return m
  }, [mocks, mock.id])
  return (
    <div className="grid gap-8">
      {intro.length > 0 && (
        <div className="prose-lab max-w-3xl text-[1rem]">
          <Blocks blocks={intro} />
        </div>
      )}
      <ul className="grid gap-4 md:grid-cols-2">
        {mock.chains.map((c) => {
          const a = last.get(c.id)
          const stalledAt = (a?.ticked.stalled ?? [])[0]
          const reached = a
            ? Object.values(a.scores).filter((v) => v > 0).length + (a.ticked.stalled?.length ?? 0)
            : 0
          return (
            <li key={c.id}>
              <button
                type="button"
                onClick={() => onPick(c)}
                className="card group flex h-full w-full flex-col gap-3 p-5 text-left transition-[border-color,transform] duration-200 hover:-translate-y-0.5 hover:border-line-strong"
              >
                <span className="font-display text-lg font-semibold group-hover:text-accent">{c.title}</span>
                <span className="text-sm text-ink-muted">
                  {plural(c.steps.length, 'question')} ·{' '}
                  {c.lessons
                    .map((id) => lessonsById.get(id)?.number)
                    .filter(Boolean)
                    .join(', ')}
                </span>
                <span className="mt-auto flex items-center justify-between gap-3 text-xs">
                  <span className={cn(stalledAt ? 'text-danger' : a ? 'text-success' : 'text-ink-faint')}>
                    {!a
                      ? 'Not tried yet'
                      : stalledAt
                        ? `Last stalled at ${stalledAt} of ${c.steps.length}`
                        : reached >= c.steps.length
                          ? 'Last run cleared'
                          : `Last stopped at ${reached} of ${c.steps.length}`}
                    {a ? ` · ${formatWhen(a.at)}` : ''}
                  </span>
                  <ArrowRight
                    className="size-4 text-ink-faint transition-transform duration-200 group-hover:translate-x-0.5 group-hover:text-accent"
                    aria-hidden
                  />
                </span>
              </button>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
