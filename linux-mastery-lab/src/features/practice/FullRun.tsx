import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router'
import { AnimatePresence, motion } from 'motion/react'
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  Eye,
  EyeOff,
  Flag,
  Mic,
  Pause,
  Play,
  RotateCcw,
} from 'lucide-react'
import { lessonsById, lessonUrl } from '@/content'
import type { Block, MockFullRun } from '@/content/types'
import type { MockAttempt } from '@/store/types'
import { useProgress } from '@/store/progress'
import { Blocks } from '@/components/content/Blocks'
import { Inlines } from '@/components/content/Inlines'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { LiveRegion } from '@/simulators/kit/LiveRegion'
import { cn, formatDuration, plural } from '@/lib/utils'
import { attemptScore, clock, formatWhen } from './attempts'
import { useHotkeys, useStopwatch, useTimerAnnouncer } from './hooks'
import { KeyHints, SCORE_TEXT, Segments, Stat, TimerDial } from './ui'
import { plain, uid } from './text'

type Score = 0 | 1 | 2
interface Result {
  score: Score | null
  ticked: number[]
  elapsedMs: number
}

const fresh = (): Result => ({ score: null, ticked: [], elapsedMs: 0 })

export function FullRun({
  mock,
  shortAnswers,
  scoring,
}: {
  mock: MockFullRun
  shortAnswers: Record<string, Block[]>
  scoring: Block[]
}) {
  const [phase, setPhase] = useState<'intro' | 'run' | 'summary'>('intro')
  const [index, setIndex] = useState(0)
  const [step, setStep] = useState<'answer' | 'grade'>('answer')
  const [results, setResults] = useState<Record<number, Result>>({})
  const [revealed, setRevealed] = useState(false)
  const [announce, setAnnounce] = useState('')
  const [saved, setSaved] = useState<MockAttempt | null>(null)
  const watch = useStopwatch()
  const q = mock.questions[index]
  const timerMessage = useTimerAnnouncer(watch.elapsed, q?.seconds ?? 60, `${phase}-${index}`)
  const headingRef = useRef<HTMLHeadingElement>(null)
  const gradeRef = useRef<HTMLHeadingElement>(null)
  const addMock = useProgress((s) => s.addMock)

  const result = q ? (results[q.n] ?? fresh()) : fresh()
  const patch = (n: number, p: Partial<Result>) =>
    setResults((r) => ({ ...r, [n]: { ...(r[n] ?? fresh()), ...p } }))

  useEffect(() => {
    if (phase === 'run') headingRef.current?.focus()
  }, [phase, index])
  useEffect(() => {
    if (step === 'grade') gradeRef.current?.focus()
  }, [step])

  const start = () => {
    setResults({})
    setIndex(0)
    setStep('answer')
    setRevealed(false)
    setSaved(null)
    watch.reset()
    setPhase('run')
  }

  const toggleClock = () => {
    if (step !== 'answer') return
    setAnnounce(watch.running ? `Paused at ${clock(watch.read())}.` : 'Clock running. Answer aloud.')
    watch.toggle()
  }

  const toGrade = () => {
    if (!q) return
    watch.pause()
    patch(q.n, { elapsedMs: watch.read() })
    setStep('grade')
    setAnnounce(`Answer took ${clock(watch.read())}. Tick what you said and score it.`)
  }

  const backToClock = () => {
    setStep('answer')
    setAnnounce('Back to the clock. Press Space to resume.')
  }

  const finish = (final: Record<number, Result>) => {
    watch.pause()
    const graded = mock.questions.filter((x) => final[x.n]?.score != null)
    setPhase('summary')
    if (!graded.length) return
    const attempt: MockAttempt = {
      id: uid('mock'),
      mockId: mock.id,
      at: Date.now(),
      durationMs: graded.reduce((n, x) => n + (final[x.n]?.elapsedMs ?? 0), 0),
      scores: Object.fromEntries(graded.map((x) => [String(x.n), final[x.n]?.score ?? 0])),
      ticked: Object.fromEntries(graded.map((x) => [String(x.n), final[x.n]?.ticked ?? []])),
    }
    addMock(attempt)
    setSaved(attempt)
  }

  const next = () => {
    if (!q) return
    if (result.score == null) {
      setAnnounce('Choose a score from 0 to 2 before moving on.')
      document.getElementById(`score-${q.n}-0`)?.focus()
      return
    }
    if (index >= mock.questions.length - 1) {
      finish(results)
      return
    }
    setIndex(index + 1)
    setStep('answer')
    setRevealed(false)
    watch.reset()
    setAnnounce('')
  }

  const setScore = (s: Score) => {
    if (!q) return
    patch(q.n, { score: s })
    setAnnounce(`Scored ${s}: ${SCORE_TEXT[s]}.`)
  }

  useHotkeys(
    phase === 'run'
      ? step === 'answer'
        ? { Space: toggleClock, Enter: toGrade }
        : {
            Enter: next,
            '0': () => setScore(0),
            '1': () => setScore(1),
            '2': () => setScore(2),
            r: () => setRevealed((v) => !v),
          }
      : phase === 'intro'
        ? { Enter: start }
        : {},
  )

  if (phase === 'intro') return <Intro mock={mock} onStart={start} />
  if (phase === 'summary')
    return <Summary mock={mock} results={results} saved={saved} scoring={scoring} onRestart={start} />
  if (!q) return null

  const lesson = q.lessonId ? lessonsById.get(q.lessonId) : undefined
  const answer = q.lessonId ? shortAnswers[q.lessonId] : undefined

  return (
    <section aria-label="Full run" className="mx-auto max-w-4xl">
      <div className="flex flex-wrap items-center gap-3">
        <p className="eyebrow">
          Question {index + 1} of {mock.questions.length}
        </p>
        <Badge>{q.topic}</Badge>
        {lesson && <Badge tone="accent">Lesson {lesson.number}</Badge>}
        <Button variant="ghost" size="sm" className="ml-auto" onClick={() => finish(results)}>
          <Flag /> End run
        </Button>
      </div>
      <Segments
        className="mt-3"
        total={mock.questions.length}
        current={index}
        state={(i) => {
          const s = results[mock.questions[i]?.n ?? -1]?.score
          return s === 2 ? 'good' : s === 1 ? 'mid' : s === 0 ? 'bad' : undefined
        }}
      />

      <motion.div
        key={index}
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
        className="card mt-6 p-6 md:p-8"
      >
        <div className="grid items-start gap-8 md:grid-cols-[minmax(0,1fr)_auto]">
          <div>
            <h2
              ref={headingRef}
              tabIndex={-1}
              className="font-display text-2xl font-semibold leading-snug outline-none md:text-[1.9rem]"
            >
              <Inlines c={q.q} />
            </h2>
            <p className="mt-4 text-sm text-ink-muted">
              {step === 'answer'
                ? 'Read it aloud, start the clock and answer in full sentences. The checklist stays hidden until you are done.'
                : 'Now tick what you actually said, score the answer, then compare it with the reference.'}
            </p>
          </div>
          <div className="flex flex-col items-center gap-3">
            <TimerDial elapsedMs={watch.elapsed} targetSeconds={q.seconds} running={watch.running} />
            <Button
              variant={watch.running ? 'secondary' : 'primary'}
              size="sm"
              onClick={toggleClock}
              onMouseDown={(e) => e.preventDefault()}
              disabled={step !== 'answer'}
              aria-label={
                watch.running ? 'Pause the clock' : watch.elapsed ? 'Resume the clock' : 'Start the clock'
              }
            >
              {watch.running ? <Pause /> : <Play />}
              {watch.running ? 'Pause' : watch.elapsed ? 'Resume' : 'Start'}
            </Button>
          </div>
        </div>

        {step === 'answer' ? (
          <div className="mt-8 flex flex-wrap items-center justify-between gap-4 border-t border-line pt-5">
            <KeyHints
              items={[
                ['Space', 'start or pause'],
                ['Enter', 'done, grade it'],
              ]}
            />
            <Button variant="primary" onClick={toGrade} onMouseDown={(e) => e.preventDefault()}>
              <Check /> I have answered
            </Button>
          </div>
        ) : (
          <GradePanel
            key={q.n}
            headingRef={gradeRef}
            checklist={q.checklist}
            n={q.n}
            result={result}
            onTick={(i, on) =>
              patch(q.n, {
                ticked: on
                  ? [...result.ticked, i].sort((a, b) => a - b)
                  : result.ticked.filter((x) => x !== i),
              })
            }
            onScore={setScore}
          />
        )}
      </motion.div>

      {step === 'grade' && (
        <div className="mt-4 grid gap-4">
          <div className="card p-5">
            <div className="flex flex-wrap items-center gap-3">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setRevealed((v) => !v)}
                aria-expanded={revealed}
                aria-controls="reference-answer"
              >
                {revealed ? <EyeOff /> : <Eye />} {revealed ? 'Hide the answer' : 'Reveal answer'}
              </Button>
              {lesson && (
                <Link
                  to={`${lessonUrl(lesson)}?tab=interview`}
                  className="inline-flex items-center gap-1.5 text-sm text-accent hover:underline"
                >
                  <Mic className="size-4" aria-hidden /> Lesson {lesson.number}: interview answer
                </Link>
              )}
            </div>
            <div id="reference-answer">
              <AnimatePresence initial={false}>
                {revealed && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={{ opacity: 0, height: 0 }}
                    transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                    className="overflow-hidden"
                  >
                    <div className="prose-lab pt-4 text-[1rem]">
                      {answer ? (
                        <Blocks blocks={answer} />
                      ) : (
                        <p className="text-ink-muted">
                          There is no short answer for this question. Open the lesson instead.
                        </p>
                      )}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Button variant="ghost" onClick={backToClock}>
              <ArrowLeft /> Back to the clock
            </Button>
            <div className="flex items-center gap-4">
              <KeyHints
                items={[
                  ['0-2', 'score'],
                  ['R', 'reveal'],
                  ['Enter', 'next'],
                ]}
              />
              <Button variant="primary" onClick={next}>
                {index >= mock.questions.length - 1 ? 'Finish the run' : 'Next question'} <ArrowRight />
              </Button>
            </div>
          </div>
        </div>
      )}
      <LiveRegion message={timerMessage} />
      <LiveRegion message={announce} />
    </section>
  )
}

function GradePanel({
  headingRef,
  checklist,
  n,
  result,
  onTick,
  onScore,
}: {
  headingRef: React.RefObject<HTMLHeadingElement | null>
  checklist: string[]
  n: number
  result: Result
  onTick(i: number, on: boolean): void
  onScore(s: Score): void
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2 }}
      className="mt-8 grid gap-6 border-t border-line pt-6 md:grid-cols-2"
    >
      <h3 ref={headingRef} tabIndex={-1} className="sr-only outline-none">
        Grade your answer
      </h3>
      <fieldset>
        <legend className="eyebrow mb-3">Tick what you actually said</legend>
        <ul className="grid gap-1.5">
          {checklist.map((item, i) => {
            const on = result.ticked.includes(i)
            return (
              <li key={i}>
                <label
                  className={cn(
                    'flex cursor-pointer items-start gap-3 rounded-md border px-3 py-2 text-sm transition-colors duration-150',
                    on
                      ? 'border-success/40 bg-success-soft text-ink'
                      : 'border-line text-ink-muted hover:border-line-strong hover:text-ink',
                  )}
                >
                  <input
                    type="checkbox"
                    checked={on}
                    onChange={(e) => onTick(i, e.target.checked)}
                    className="mt-0.5 size-4 accent-[var(--success)]"
                  />
                  <span>{item}</span>
                </label>
              </li>
            )
          })}
        </ul>
      </fieldset>
      <fieldset>
        <legend className="eyebrow mb-3">Score this answer</legend>
        <div className="grid gap-2" role="radiogroup" aria-label="Score from 0 to 2">
          {([2, 1, 0] as Score[]).map((v) => (
            <label
              key={v}
              className={cn(
                'flex cursor-pointer items-center gap-3 rounded-md border px-3 py-2.5 transition-colors duration-150 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-accent',
                result.score === v ? 'border-accent bg-accent-soft' : 'border-line hover:border-line-strong',
              )}
            >
              <input
                id={`score-${n}-${v}`}
                type="radio"
                name={`score-${n}`}
                value={v}
                checked={result.score === v}
                onChange={() => onScore(v)}
                className="sr-only"
              />
              <span
                aria-hidden
                className={cn(
                  'grid size-8 place-items-center rounded-full border font-mono text-sm',
                  result.score === v
                    ? 'border-accent bg-accent text-accent-ink'
                    : 'border-line-strong text-ink-muted',
                )}
              >
                {v}
              </span>
              <span className="text-sm">
                <span className="sr-only">{v}: </span>
                {SCORE_TEXT[v]}
              </span>
            </label>
          ))}
        </div>
        <p className="mt-3 text-xs text-ink-faint">
          {result.ticked.length} of {checklist.length} checklist points said.
        </p>
      </fieldset>
    </motion.div>
  )
}

function Intro({ mock, onStart }: { mock: MockFullRun; onStart(): void }) {
  const mocks = useProgress((s) => s.mocks)
  const past = useMemo(
    () => mocks.filter((m) => m.mockId === mock.id).sort((a, b) => b.at - a.at),
    [mocks, mock.id],
  )
  const budget = mock.questions.reduce((n, q) => n + q.seconds, 0)
  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_320px]">
      <div className="card p-6 md:p-8">
        <p className="eyebrow">How it works</p>
        <div className="prose-lab mt-3 text-[1rem]">
          <Blocks blocks={mock.intro.filter((b) => b.t !== 'hr')} />
        </div>
        <div className="mt-8 flex flex-wrap items-center gap-4 border-t border-line pt-6">
          <Button variant="primary" size="lg" onClick={onStart}>
            <Play /> Start the run
          </Button>
          <p className="text-sm text-ink-muted">
            {plural(mock.questions.length, 'question')} · budget {formatDuration(budget * 1000)}
          </p>
        </div>
        <KeyHints
          className="mt-4"
          items={[
            ['Space', 'start or pause the clock'],
            ['Enter', 'grade, then next'],
            ['0-2', 'score'],
          ]}
        />
      </div>
      <aside className="grid content-start gap-4">
        <div className="card p-5">
          <p className="eyebrow mb-3">The questions</p>
          <ol className="grid gap-1.5 text-sm">
            {mock.questions.map((q) => (
              <li key={q.n} className="flex items-baseline gap-3">
                <span className="w-6 shrink-0 text-right font-mono text-xs text-ink-faint">{q.n}</span>
                <span className="flex-1 text-ink-muted">{q.topic}</span>
                <span className="font-mono text-xs text-ink-faint">{q.seconds} s</span>
              </li>
            ))}
          </ol>
        </div>
        {past.length > 0 && (
          <div className="card p-5">
            <p className="eyebrow mb-3">Your past runs</p>
            <ul className="grid gap-2 text-sm">
              {past.slice(0, 5).map((a) => {
                const s = attemptScore(a)
                return (
                  <li key={a.id} className="flex items-baseline justify-between gap-3">
                    <span className="text-ink-muted">{formatWhen(a.at)}</span>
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

function Summary({
  mock,
  results,
  saved,
  scoring,
  onRestart,
}: {
  mock: MockFullRun
  results: Record<number, Result>
  saved: MockAttempt | null
  scoring: Block[]
  onRestart(): void
}) {
  const graded = mock.questions.filter((q) => results[q.n]?.score != null)
  const total = graded.reduce((n, q) => n + (results[q.n]?.score ?? 0), 0)
  const time = graded.reduce((n, q) => n + (results[q.n]?.elapsedMs ?? 0), 0)
  const budget = graded.reduce((n, q) => n + q.seconds * 1000, 0)
  const over = graded.filter((q) => (results[q.n]?.elapsedMs ?? 0) > q.seconds * 1000)
  const gaps = graded.filter((q) => {
    const r = results[q.n]
    return r && ((r.score ?? 0) < 2 || r.ticked.length < q.checklist.length)
  })
  const headingRef = useRef<HTMLHeadingElement>(null)
  useEffect(() => headingRef.current?.focus(), [])

  if (!graded.length)
    return (
      <div className="card mx-auto max-w-xl p-8 text-center">
        <h2 ref={headingRef} tabIndex={-1} className="font-display text-2xl font-semibold outline-none">
          Run ended before any answer was scored
        </h2>
        <p className="mt-2 text-ink-muted">Nothing was saved. Start again when you are ready.</p>
        <Button variant="primary" className="mt-6" onClick={onRestart}>
          <RotateCcw /> Start again
        </Button>
      </div>
    )

  return (
    <div className="grid gap-8">
      <div className="card p-6 md:p-8">
        <p className="eyebrow">
          {graded.length === mock.questions.length
            ? 'Run complete'
            : `Run ended after ${plural(graded.length, 'question')}`}
        </p>
        <h2
          ref={headingRef}
          tabIndex={-1}
          className="mt-2 font-display text-3xl font-semibold outline-none md:text-4xl"
        >
          {total} out of {graded.length * 2}
        </h2>
        <div className="mt-6 grid gap-3 sm:grid-cols-4">
          <Stat
            label="Score"
            value={`${Math.round((total / (graded.length * 2)) * 100)}%`}
            sub={`${graded.length} answers scored`}
          />
          <Stat label="Speaking time" value={clock(time)} sub={`budget ${clock(budget)}`} />
          <Stat
            label="Over budget"
            value={over.length}
            sub={over.length ? 'answers to trim' : 'all within time'}
          />
          <Stat label="To revisit" value={gaps.length} sub="score below 2 or points missed" />
        </div>
        {graded.length === mock.questions.length && scoring.length > 0 && (
          <div className="prose-lab mt-6 rounded-[var(--radius-card)] border border-line bg-surface-2/40 p-4 text-[0.95rem]">
            <Blocks blocks={scoring} compact />
          </div>
        )}
        <div className="mt-6 flex flex-wrap items-center gap-3">
          <Button variant="primary" onClick={onRestart}>
            <RotateCcw /> Run it again
          </Button>
          <Button asChild variant="secondary">
            <Link to="/practice/mock/follow-up-drill">Follow-up drill</Link>
          </Button>
          <Button asChild variant="ghost">
            <Link to="/dashboard">See progress</Link>
          </Button>
          {saved && (
            <Badge tone="success" className="ml-auto">
              <Check /> Saved to your progress
            </Badge>
          )}
        </div>
      </div>

      <div className="card overflow-hidden">
        <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Scores per question">
          <table className="w-full border-collapse text-sm">
            <caption className="sr-only">Score, checklist points and time for each question</caption>
            <thead className="bg-surface-2 text-left">
              <tr>
                <th scope="col" className="px-4 py-2.5 font-medium">
                  #
                </th>
                <th scope="col" className="px-4 py-2.5 font-medium">
                  Topic
                </th>
                <th scope="col" className="px-4 py-2.5 font-medium">
                  Score
                </th>
                <th scope="col" className="px-4 py-2.5 font-medium">
                  Checklist
                </th>
                <th scope="col" className="px-4 py-2.5 font-medium">
                  Time
                </th>
              </tr>
            </thead>
            <tbody>
              {graded.map((q) => {
                const r = results[q.n] ?? fresh()
                const isOver = r.elapsedMs > q.seconds * 1000
                return (
                  <tr key={q.n} className="border-t border-line">
                    <td className="px-4 py-2.5 font-mono text-ink-faint">{q.n}</td>
                    <td className="px-4 py-2.5">{q.topic}</td>
                    <td className="px-4 py-2.5">
                      <span className="inline-flex items-center gap-2">
                        <span
                          className={cn(
                            'grid size-6 place-items-center rounded-full font-mono text-xs',
                            r.score === 2
                              ? 'bg-success-soft text-success'
                              : r.score === 1
                                ? 'bg-accent-soft text-accent'
                                : 'bg-danger-soft text-danger',
                          )}
                        >
                          {r.score}
                        </span>
                        <span className="text-ink-muted">{SCORE_TEXT[r.score ?? 0]}</span>
                      </span>
                    </td>
                    <td className="px-4 py-2.5 font-mono tabular-nums text-ink-muted">
                      {r.ticked.length}/{q.checklist.length}
                    </td>
                    <td
                      className={cn(
                        'px-4 py-2.5 font-mono tabular-nums',
                        isOver ? 'text-danger' : 'text-ink-muted',
                      )}
                    >
                      {clock(r.elapsedMs)} <span className="text-ink-faint">/ {clock(q.seconds * 1000)}</span>
                      {isOver && <span className="sr-only"> (over budget)</span>}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </div>

      {gaps.length > 0 && (
        <section aria-labelledby="gaps-title">
          <h3 id="gaps-title" className="font-display text-2xl font-semibold">
            Gaps to close
          </h3>
          <p className="mt-1 text-sm text-ink-muted">Redo these answers after revisiting the lesson.</p>
          <ul className="mt-4 grid gap-3 md:grid-cols-2">
            {gaps.map((q) => {
              const r = results[q.n] ?? fresh()
              const lesson = q.lessonId ? lessonsById.get(q.lessonId) : undefined
              const missed = q.checklist.filter((_, i) => !r.ticked.includes(i))
              return (
                <li key={q.n} className="card p-5">
                  <p className="eyebrow">
                    Q{q.n} · {q.topic} · scored {r.score}
                  </p>
                  <p className="mt-2 font-display text-[1.05rem] leading-snug">{plain(q.q)}</p>
                  {missed.length > 0 && (
                    <>
                      <p className="mt-3 text-xs font-medium text-ink-faint">Not said</p>
                      <ul className="mt-1 grid gap-1 text-sm text-ink-muted">
                        {missed.map((m) => (
                          <li key={m} className="flex gap-2">
                            <span aria-hidden className="mt-2 size-1 shrink-0 rounded-full bg-danger" />
                            {m}
                          </li>
                        ))}
                      </ul>
                    </>
                  )}
                  {lesson && (
                    <div className="mt-4 flex flex-wrap gap-2">
                      <Button asChild size="sm" variant="secondary">
                        <Link to={lessonUrl(lesson)}>
                          <BookOpen /> {lesson.number} {lesson.title}
                        </Link>
                      </Button>
                      <Button asChild size="sm" variant="ghost">
                        <Link to={`${lessonUrl(lesson)}?tab=interview`}>
                          <Mic /> Interview answer
                        </Link>
                      </Button>
                    </div>
                  )}
                </li>
              )
            })}
          </ul>
        </section>
      )}
    </div>
  )
}
