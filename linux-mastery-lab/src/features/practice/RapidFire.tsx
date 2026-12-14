import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router'
import { motion } from 'motion/react'
import { Check, Eye, Flag, ListChecks, Play, RotateCcw, Shuffle, X } from 'lucide-react'
import type { Block, Inline, MockRapidFire } from '@/content/types'
import type { MockAttempt } from '@/store/types'
import { useProgress } from '@/store/progress'
import { Blocks } from '@/components/content/Blocks'
import { Inlines } from '@/components/content/Inlines'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Switch } from '@/components/ui/switch'
import { LiveRegion } from '@/simulators/kit/LiveRegion'
import { cn, plural, rng, shuffle } from '@/lib/utils'
import { attemptScore, formatWhen } from './attempts'
import { useHotkeys, useStopwatch } from './hooks'
import { KeyHints, Segments, Stat, TimerDial } from './ui'
import { uid } from './text'

/** The rapid-fire guide asks for a clean one-sentence answer in under 10 seconds. */
export const RAPID_SECONDS = 10
const ALL = 'all'

interface Row {
  id: string
  q: Inline[]
  a: Inline[]
  group: string
}
type Mark = 'got' | 'missed'

export function RapidFire({
  mock,
  intro,
  scoring,
}: {
  mock: MockRapidFire
  intro: Block[]
  scoring: Block[]
}) {
  const allRows = useMemo<Row[]>(
    () => mock.groups.flatMap((g) => g.rows.map((r) => ({ ...r, group: g.title }))),
    [mock],
  )
  const [phase, setPhase] = useState<'setup' | 'run' | 'summary'>('setup')
  const [choice, setChoice] = useState(ALL)
  const [mixed, setMixed] = useState(false)
  const [round, setRound] = useState<{ rows: Row[]; mockId: string; label: string }>({
    rows: [],
    mockId: mock.id,
    label: '',
  })
  const [index, setIndex] = useState(0)
  const [revealed, setRevealed] = useState(false)
  const [marks, setMarks] = useState<Record<string, Mark>>({})
  const [times, setTimes] = useState<Record<string, number>>({})
  const [saved, setSaved] = useState(false)
  const [announce, setAnnounce] = useState('')
  const watch = useStopwatch(100)
  const headingRef = useRef<HTMLHeadingElement>(null)
  const answerRef = useRef<HTMLParagraphElement>(null)
  const addMock = useProgress((s) => s.addMock)
  const row = round.rows[index]
  const over = watch.elapsed > RAPID_SECONDS * 1000

  useEffect(() => {
    if (phase === 'run') headingRef.current?.focus()
  }, [phase, index])
  useEffect(() => {
    if (revealed) answerRef.current?.focus()
  }, [revealed])
  useEffect(() => {
    if (phase === 'run' && over && !revealed)
      setAnnounce(`${RAPID_SECONDS} seconds on question ${index + 1}.`)
  }, [over, revealed, phase, index])

  const begin = (rows: Row[], mockId: string, label: string) => {
    setRound({ rows, mockId, label })
    setIndex(0)
    setRevealed(false)
    setMarks({})
    setTimes({})
    setSaved(false)
    setAnnounce('')
    setPhase('run')
    watch.reset(true)
  }

  const startFromSetup = () => {
    const group = mock.groups.find((g) => g.id === choice)
    const rows = group ? allRows.filter((r) => r.group === group.title) : allRows
    begin(
      mixed ? shuffle(rows, rng(Date.now())) : rows,
      group ? `${mock.id}:${group.id}` : mock.id,
      group ? group.title : `All ${rows.length}`,
    )
  }

  const reveal = () => {
    if (!row || revealed) return
    watch.pause()
    const t = watch.read()
    setTimes((m) => ({ ...m, [row.id]: t }))
    setRevealed(true)
    setAnnounce(`Took ${Math.round(t / 1000)} seconds. Press G for got it or M for missed.`)
  }

  const finish = (final: Record<string, Mark>) => {
    watch.pause()
    setPhase('summary')
    const done = round.rows.filter((r) => final[r.id])
    if (!done.length) return
    const attempt: MockAttempt = {
      id: uid('mock'),
      mockId: round.mockId,
      at: Date.now(),
      durationMs: done.reduce((n, r) => n + (times[r.id] ?? 0), 0),
      scores: Object.fromEntries(done.map((r) => [r.id, final[r.id] === 'got' ? 1 : 0])),
      ticked: {},
    }
    addMock(attempt)
    setSaved(true)
  }

  const mark = (m: Mark) => {
    if (!row || !revealed) return
    const next = { ...marks, [row.id]: m }
    setMarks(next)
    if (index >= round.rows.length - 1) {
      finish(next)
      return
    }
    setIndex(index + 1)
    setRevealed(false)
    setAnnounce(m === 'got' ? 'Marked got it.' : 'Marked missed.')
    watch.reset(true)
  }

  useHotkeys(
    phase === 'run'
      ? revealed
        ? { g: () => mark('got'), m: () => mark('missed') }
        : { Space: reveal, Enter: reveal }
      : phase === 'setup'
        ? { Enter: startFromSetup }
        : {},
  )

  if (phase === 'setup')
    return (
      <Setup
        mock={mock}
        intro={intro}
        choice={choice}
        setChoice={setChoice}
        mixed={mixed}
        setMixed={setMixed}
        onStart={startFromSetup}
        total={allRows.length}
      />
    )

  if (phase === 'summary') {
    const done = round.rows.filter((r) => marks[r.id])
    const got = done.filter((r) => marks[r.id] === 'got')
    const missed = done.filter((r) => marks[r.id] === 'missed')
    const fast = done.filter((r) => (times[r.id] ?? Infinity) <= RAPID_SECONDS * 1000)
    return (
      <div className="grid gap-8">
        <div className="card p-6 md:p-8">
          <p className="eyebrow">Rapid-fire · {round.label}</p>
          <SummaryHeading>
            {got.length} of {done.length} clean
          </SummaryHeading>
          <div className="mt-6 grid gap-3 sm:grid-cols-3">
            <Stat
              label="Got it"
              value={got.length}
              sub={done.length ? `${Math.round((got.length / done.length) * 100)}%` : undefined}
            />
            <Stat label="Missed" value={missed.length} sub={missed.length ? 'listed below' : 'none'} />
            <Stat
              label={`Within ${RAPID_SECONDS} s`}
              value={`${fast.length}/${done.length}`}
              sub="time before revealing"
            />
          </div>
          {done.length === allRows.length && round.mockId === mock.id && scoring.length > 0 && (
            <div className="prose-lab mt-6 rounded-[var(--radius-card)] border border-line bg-surface-2/40 p-4 text-[0.95rem]">
              <Blocks blocks={scoring} compact />
            </div>
          )}
          <div className="mt-6 flex flex-wrap items-center gap-3">
            {missed.length > 0 && (
              <Button variant="primary" onClick={() => begin(missed, `${mock.id}:review`, 'missed only')}>
                <RotateCcw /> Drill the {plural(missed.length, 'miss', 'misses')}
              </Button>
            )}
            <Button variant={missed.length ? 'secondary' : 'primary'} onClick={() => setPhase('setup')}>
              <Play /> New round
            </Button>
            <Button asChild variant="ghost">
              <Link to="/practice/quiz">
                <ListChecks /> Quiz on these answers
              </Link>
            </Button>
            {saved && (
              <Badge tone="success" className="ml-auto">
                <Check /> Saved to your progress
              </Badge>
            )}
          </div>
        </div>
        {missed.length > 0 && (
          <section aria-labelledby="missed-title">
            <h3 id="missed-title" className="font-display text-2xl font-semibold">
              Review what you missed
            </h3>
            <ul className="mt-4 grid gap-3">
              {missed.map((r) => (
                <li
                  key={r.id}
                  className="card grid gap-2 p-5 md:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)] md:gap-6"
                >
                  <div>
                    <p className="eyebrow">{r.group}</p>
                    <p className="mt-1 font-display text-[1.05rem] leading-snug">
                      <Inlines c={r.q} />
                    </p>
                  </div>
                  <p className="border-l-2 border-success/50 pl-4 text-[0.95rem] leading-relaxed text-ink-muted">
                    <Inlines c={r.a} />
                  </p>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    )
  }

  if (!row) return null
  return (
    <section aria-label="Rapid-fire round" className="mx-auto max-w-3xl">
      <div className="flex flex-wrap items-center gap-3">
        <p className="eyebrow">
          {index + 1} of {round.rows.length}
        </p>
        <Badge>{row.group}</Badge>
        <Button variant="ghost" size="sm" className="ml-auto" onClick={() => finish(marks)}>
          <Flag /> End round
        </Button>
      </div>
      <Segments
        className="mt-3"
        total={round.rows.length}
        current={index}
        state={(i) => {
          const m = marks[round.rows[i]?.id ?? '']
          return m === 'got' ? 'good' : m === 'missed' ? 'bad' : undefined
        }}
      />
      <motion.div
        key={row.id}
        initial={{ opacity: 0, x: 12 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
        className="card mt-6 p-6 md:p-8"
      >
        <div className="flex items-start gap-6">
          <h2
            ref={headingRef}
            tabIndex={-1}
            className="flex-1 font-display text-2xl font-semibold leading-snug outline-none md:text-3xl"
          >
            <Inlines c={row.q} />
          </h2>
          <TimerDial
            elapsedMs={revealed ? (times[row.id] ?? 0) : watch.elapsed}
            targetSeconds={RAPID_SECONDS}
            running={watch.running}
            size={96}
          />
        </div>
        <div className="mt-8 min-h-28 rounded-[var(--radius-card)] border border-dashed border-line-strong p-5">
          {revealed ? (
            <motion.p
              ref={answerRef}
              tabIndex={-1}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.18 }}
              className="text-[1.08rem] leading-relaxed outline-none"
            >
              <span className="eyebrow mb-2 block text-success">Answer</span>
              <Inlines c={row.a} />
            </motion.p>
          ) : (
            <div className="flex h-full flex-col items-start gap-3">
              <p className="text-sm text-ink-muted">Answer aloud in one sentence, then reveal.</p>
              <Button variant="primary" onClick={reveal}>
                <Eye /> Reveal
              </Button>
            </div>
          )}
        </div>
        <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
          <KeyHints
            items={
              revealed
                ? [
                    ['G', 'got it'],
                    ['M', 'missed'],
                  ]
                : [['Space', 'reveal']]
            }
          />
          <div className="flex gap-2">
            <Button variant="danger" onClick={() => mark('missed')} disabled={!revealed}>
              <X /> Missed
            </Button>
            <Button variant="success" onClick={() => mark('got')} disabled={!revealed}>
              <Check /> Got it
            </Button>
          </div>
        </div>
      </motion.div>
      <LiveRegion message={announce} />
    </section>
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

function Setup({
  mock,
  intro,
  choice,
  setChoice,
  mixed,
  setMixed,
  onStart,
  total,
}: {
  mock: MockRapidFire
  intro: Block[]
  choice: string
  setChoice(v: string): void
  mixed: boolean
  setMixed(v: boolean): void
  onStart(): void
  total: number
}) {
  const mocks = useProgress((s) => s.mocks)
  const past = useMemo(
    () =>
      mocks
        .filter((m) => m.mockId.startsWith(mock.id))
        .sort((a, b) => b.at - a.at)
        .slice(0, 5),
    [mocks, mock.id],
  )
  const titles = useMemo(() => Object.fromEntries(mock.groups.map((g) => [g.id, g.title])), [mock])
  const options = [
    { id: ALL, title: 'All groups', n: total },
    ...mock.groups.map((g) => ({ id: g.id, title: g.title, n: g.rows.length })),
  ]
  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_320px]">
      <div className="card p-6 md:p-8">
        {intro.length > 0 && (
          <div className="prose-lab text-[1rem]">
            <Blocks blocks={intro} />
          </div>
        )}
        <fieldset className="mt-6">
          <legend className="eyebrow mb-3">Choose a round</legend>
          <div className="grid gap-2 sm:grid-cols-2">
            {options.map((o) => (
              <label
                key={o.id}
                className={cn(
                  'flex cursor-pointer items-center justify-between gap-3 rounded-md border px-3.5 py-2.5 text-sm transition-colors duration-150 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-accent',
                  choice === o.id
                    ? 'border-accent bg-accent-soft text-ink'
                    : 'border-line text-ink-muted hover:border-line-strong hover:text-ink',
                )}
              >
                <input
                  type="radio"
                  name="rapid-group"
                  value={o.id}
                  checked={choice === o.id}
                  onChange={() => setChoice(o.id)}
                  className="sr-only"
                />
                <span>{o.title}</span>
                <span className="font-mono text-xs text-ink-faint">{o.n}</span>
              </label>
            ))}
          </div>
        </fieldset>
        <Switch
          className="mt-5 max-w-sm"
          label="Shuffle the order"
          description="Otherwise the questions follow the guide."
          checked={mixed}
          onChange={setMixed}
        />
        <div className="mt-8 flex flex-wrap items-center gap-4 border-t border-line pt-6">
          <Button variant="primary" size="lg" onClick={onStart}>
            {mixed ? <Shuffle /> : <Play />} Start the round
          </Button>
          <KeyHints
            items={[
              ['Space', 'reveal'],
              ['G', 'got it'],
              ['M', 'missed'],
            ]}
          />
        </div>
      </div>
      <aside className="grid content-start gap-4">
        <div className="card p-5 text-sm text-ink-muted">
          <p className="eyebrow mb-2">The clock</p>
          Each question starts a {RAPID_SECONDS}-second clock. It keeps counting past zero, so you see how
          long you took; nothing is cut off.
        </div>
        {past.length > 0 && (
          <div className="card p-5">
            <p className="eyebrow mb-3">Recent rounds</p>
            <ul className="grid gap-2 text-sm">
              {past.map((a) => {
                const s = attemptScore(a)
                const sub = a.mockId.split(':')[1]
                return (
                  <li key={a.id} className="flex items-baseline justify-between gap-3">
                    <span className="min-w-0 truncate text-ink-muted">
                      {formatWhen(a.at)}
                      {sub ? ` · ${sub === 'review' ? 'misses' : (titles[sub] ?? sub)}` : ''}
                    </span>
                    <span className="font-mono tabular-nums">
                      {s.score}/{s.max}
                    </span>
                  </li>
                )
              })}
            </ul>
          </div>
        )}
      </aside>
    </div>
  )
}
