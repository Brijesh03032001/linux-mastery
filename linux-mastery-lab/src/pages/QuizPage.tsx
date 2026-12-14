import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { motion } from 'motion/react'
import { ArrowLeft, ArrowRight, Check, ListChecks, Play, RotateCcw, Shuffle, X } from 'lucide-react'
import type { MockRapidFire } from '@/content/types'
import { usePageMeta } from '@/lib/hooks'
import { useProgress } from '@/store/progress'
import { PageHeader } from '@/components/layout/PageHeader'
import { PageLoader } from '@/components/layout/PageLoader'
import { Inlines } from '@/components/content/Inlines'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { LiveRegion } from '@/simulators/kit/LiveRegion'
import { cn, plural } from '@/lib/utils'
import { usePracticeData, useHotkeys } from '@/features/practice/hooks'
import { buildQuiz, MIXED, newSeed, quizId, type QuizQuestion } from '@/features/practice/quiz'
import { formatWhen } from '@/features/practice/attempts'
import { KeyHints, ScoreBar, Segments } from '@/features/practice/ui'
import { uid } from '@/features/practice/text'

export default function QuizPage() {
  usePageMeta('Quizzes', 'Multiple-choice quizzes built from the rapid-fire round.')
  const { data, loading } = usePracticeData()
  const [params, setParams] = useSearchParams()
  const rapid = data?.mocks.find((m): m is MockRapidFire => m.kind === 'rapid-fire')
  const group = params.get('group') ?? ''
  const seed = Number(params.get('seed'))
  const valid =
    !!rapid &&
    Number.isInteger(seed) &&
    seed > 0 &&
    (group === MIXED || rapid.groups.some((g) => g.id === group))
  const questions = useMemo(
    () => (valid && rapid ? buildQuiz(rapid.groups, { group, seed }) : []),
    [valid, rapid, group, seed],
  )

  if (loading && !data) return <PageLoader />
  if (!rapid) return <PageHeader eyebrow="Quizzes" title="The quiz questions could not be loaded." />

  const startQuiz = (g: string) => setParams({ group: g, seed: String(newSeed()) })
  const groupTitle = group === MIXED ? 'Mixed' : (rapid.groups.find((g) => g.id === group)?.title ?? '')

  return (
    <>
      <PageHeader eyebrow="Practice · quizzes" title="Quick quizzes">
        Ten multiple-choice questions from the rapid-fire round. The wrong options are real answers to other
        questions in the same group, so you have to know which one fits.
      </PageHeader>
      <div className="container-page py-10">
        {valid && questions.length ? (
          <QuizRun
            key={`${group}-${seed}`}
            questions={questions}
            group={group}
            groupTitle={groupTitle}
            seed={seed}
            onNew={() => startQuiz(group)}
            onExit={() => setParams({})}
          />
        ) : (
          <QuizSetup rapid={rapid} onStart={startQuiz} />
        )}
      </div>
    </>
  )
}

function QuizSetup({ rapid, onStart }: { rapid: MockRapidFire; onStart(group: string): void }) {
  const [choice, setChoice] = useState(MIXED)
  const quizzes = useProgress((s) => s.quizzes)
  const titles = useMemo(
    () =>
      ({ [MIXED]: 'Mixed', ...Object.fromEntries(rapid.groups.map((g) => [g.id, g.title])) }) as Record<
        string,
        string
      >,
    [rapid],
  )
  const recent = useMemo(() => [...quizzes].sort((a, b) => b.at - a.at).slice(0, 6), [quizzes])
  const total = rapid.groups.reduce((n, g) => n + g.rows.length, 0)
  const options = [
    { id: MIXED, title: 'Mixed: every group', n: total },
    ...rapid.groups.map((g) => ({ id: g.id, title: g.title, n: g.rows.length })),
  ]
  useHotkeys({ Enter: () => onStart(choice) })
  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_320px]">
      <div className="card p-6 md:p-8">
        <fieldset>
          <legend className="font-display text-2xl font-semibold">Choose a topic</legend>
          <div className="mt-5 grid gap-2 sm:grid-cols-2">
            {options.map((o) => (
              <label
                key={o.id}
                className={cn(
                  'flex cursor-pointer items-center justify-between gap-3 rounded-md border px-3.5 py-3 text-sm transition-colors duration-150 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-accent',
                  choice === o.id
                    ? 'border-accent bg-accent-soft text-ink'
                    : 'border-line text-ink-muted hover:border-line-strong hover:text-ink',
                )}
              >
                <input
                  type="radio"
                  name="quiz-group"
                  value={o.id}
                  checked={choice === o.id}
                  onChange={() => setChoice(o.id)}
                  className="sr-only"
                />
                <span>{o.title}</span>
                <span className="font-mono text-xs text-ink-faint">{plural(o.n, 'question')}</span>
              </label>
            ))}
          </div>
        </fieldset>
        <div className="mt-8 flex flex-wrap items-center gap-4 border-t border-line pt-6">
          <Button variant="primary" size="lg" onClick={() => onStart(choice)}>
            <Play /> Start a quiz
          </Button>
          <KeyHints
            items={[
              ['1-4', 'choose'],
              ['Enter', 'next'],
            ]}
          />
        </div>
      </div>
      <aside className="grid content-start gap-4">
        <div className="card p-5">
          <p className="eyebrow mb-3">Recent quizzes</p>
          {recent.length ? (
            <ul className="grid gap-3">
              {recent.map((q) => {
                const sub = q.quizId.split(':')[1] ?? ''
                return (
                  <li key={q.id}>
                    <div className="mb-1 flex items-baseline justify-between gap-3 text-sm">
                      <span className="min-w-0 truncate">{titles[sub] ?? 'Quiz'}</span>
                      <span className="shrink-0 text-xs text-ink-faint">{formatWhen(q.at)}</span>
                    </div>
                    <ScoreBar pct={q.total ? q.score / q.total : 0} label={`${q.score}/${q.total}`} />
                  </li>
                )
              })}
            </ul>
          ) : (
            <p className="text-sm text-ink-muted">No quizzes yet. Your scores will show here.</p>
          )}
        </div>
        <Link
          to="/practice/mock/rapid-fire"
          className="card group p-5 text-sm text-ink-muted hover:border-line-strong"
        >
          <span className="eyebrow mb-1 block">Prefer to say it?</span>
          The same questions as a timed rapid-fire round, answered aloud.
          <ArrowRight
            className="ml-1 inline size-3.5 transition-transform group-hover:translate-x-0.5"
            aria-hidden
          />
        </Link>
      </aside>
    </div>
  )
}

function QuizRun({
  questions,
  group,
  groupTitle,
  seed,
  onNew,
  onExit,
}: {
  questions: QuizQuestion[]
  group: string
  groupTitle: string
  seed: number
  onNew(): void
  onExit(): void
}) {
  const [index, setIndex] = useState(0)
  const [answers, setAnswers] = useState<(number | null)[]>(() => questions.map(() => null))
  const [phase, setPhase] = useState<'run' | 'results' | 'review'>('run')
  const [announce, setAnnounce] = useState('')
  const [saved, setSaved] = useState(false)
  const addQuiz = useProgress((s) => s.addQuiz)
  const headingRef = useRef<HTMLHeadingElement>(null)
  const nextRef = useRef<HTMLButtonElement>(null)
  const q = questions[index]
  const chosen = answers[index] ?? null
  const score = answers.filter((a, i) => a !== null && a === questions[i]?.correct).length

  useEffect(() => {
    if (phase === 'run') headingRef.current?.focus()
  }, [index, phase])

  const choose = (i: number) => {
    if (!q || chosen !== null || i >= q.options.length) return
    setAnswers((a) => a.map((x, j) => (j === index ? i : x)))
    const right = q.options[q.correct]
    setAnnounce(i === q.correct ? 'Correct.' : `Not quite. The answer is: ${right?.text ?? ''}`)
    requestAnimationFrame(() => nextRef.current?.focus())
  }

  const next = () => {
    if (chosen === null) {
      setAnnounce('Choose an answer first.')
      return
    }
    if (index < questions.length - 1) {
      setIndex(index + 1)
      setAnnounce('')
      return
    }
    setPhase('results')
    if (!saved) {
      addQuiz({ id: uid('quiz'), quizId: quizId(group), score, total: questions.length, at: Date.now() })
      setSaved(true)
    }
  }

  const retry = () => {
    setAnswers(questions.map(() => null))
    setIndex(0)
    setSaved(false)
    setPhase('run')
  }

  useHotkeys(
    phase === 'run'
      ? {
          Enter: next,
          '1': () => choose(0),
          '2': () => choose(1),
          '3': () => choose(2),
          '4': () => choose(3),
        }
      : {},
  )

  if (phase !== 'run')
    return (
      <Results
        questions={questions}
        answers={answers}
        score={score}
        groupTitle={groupTitle}
        seed={seed}
        review={phase === 'review'}
        saved={saved}
        onReview={() => setPhase(phase === 'review' ? 'results' : 'review')}
        onRetry={retry}
        onNew={onNew}
        onExit={onExit}
      />
    )
  if (!q) return null

  return (
    <section aria-label="Quiz" className="mx-auto max-w-3xl">
      <div className="flex flex-wrap items-center gap-3">
        <p className="eyebrow">
          Question {index + 1} of {questions.length}
        </p>
        <Badge>{q.groupTitle}</Badge>
        <Button variant="ghost" size="sm" className="ml-auto" onClick={onExit}>
          <ArrowLeft /> Change topic
        </Button>
      </div>
      <Segments
        className="mt-3"
        total={questions.length}
        current={index}
        state={(i) =>
          answers[i] == null ? undefined : answers[i] === questions[i]?.correct ? 'good' : 'bad'
        }
      />
      <motion.div
        key={index}
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
        className="card mt-6 p-6 md:p-8"
      >
        <h2
          ref={headingRef}
          tabIndex={-1}
          id="quiz-q"
          className="font-display text-2xl font-semibold leading-snug outline-none md:text-[1.75rem]"
        >
          <Inlines c={q.q} />
        </h2>
        <ol className="mt-6 grid gap-2" aria-labelledby="quiz-q">
          {q.options.map((o, i) => {
            const isRight = i === q.correct
            const isChosen = i === chosen
            const answered = chosen !== null
            return (
              <li key={o.rowId}>
                <button
                  type="button"
                  onClick={() => choose(i)}
                  aria-disabled={answered}
                  aria-pressed={isChosen}
                  className={cn(
                    'flex w-full items-start gap-3 rounded-[var(--radius-control)] border px-4 py-3 text-left text-[0.98rem] leading-snug transition-colors duration-150',
                    !answered && 'border-line hover:border-line-strong hover:bg-surface-2',
                    answered && isRight && 'border-success/50 bg-success-soft',
                    answered && isChosen && !isRight && 'border-danger/50 bg-danger-soft',
                    answered && !isRight && !isChosen && 'border-line opacity-60',
                    answered && 'cursor-default',
                  )}
                >
                  <span
                    className={cn(
                      'grid size-6 shrink-0 place-items-center rounded-full border font-mono text-xs',
                      answered && isRight
                        ? 'border-success bg-success text-bg'
                        : answered && isChosen
                          ? 'border-danger bg-danger text-bg'
                          : 'border-line-strong text-ink-muted',
                    )}
                    aria-hidden
                  >
                    {answered && isRight ? (
                      <Check className="size-3.5" />
                    ) : answered && isChosen ? (
                      <X className="size-3.5" />
                    ) : (
                      i + 1
                    )}
                  </span>
                  <span className="flex-1">
                    <Inlines c={o.a} />
                    {answered && isRight && <span className="sr-only"> (correct answer)</span>}
                    {answered && isChosen && !isRight && (
                      <span className="sr-only"> (your answer, incorrect)</span>
                    )}
                  </span>
                </button>
              </li>
            )
          })}
        </ol>
        <div className="mt-6 flex min-h-10 flex-wrap items-center justify-between gap-3 border-t border-line pt-5">
          <div
            className={cn(
              'text-sm font-medium',
              chosen === null ? 'text-ink-faint' : chosen === q.correct ? 'text-success' : 'text-danger',
            )}
          >
            {chosen === null ? (
              <KeyHints
                items={[
                  ['1-4', 'choose'],
                  ['Enter', 'next'],
                ]}
              />
            ) : chosen === q.correct ? (
              'Correct.'
            ) : (
              'Not quite: the right answer is marked.'
            )}
          </div>
          <Button ref={nextRef} variant="primary" onClick={next} disabled={chosen === null}>
            {index < questions.length - 1 ? 'Next question' : 'See results'} <ArrowRight />
          </Button>
        </div>
      </motion.div>
      <LiveRegion message={announce} />
    </section>
  )
}

function Results({
  questions,
  answers,
  score,
  groupTitle,
  seed,
  review,
  saved,
  onReview,
  onRetry,
  onNew,
  onExit,
}: {
  questions: QuizQuestion[]
  answers: (number | null)[]
  score: number
  groupTitle: string
  seed: number
  review: boolean
  saved: boolean
  onReview(): void
  onRetry(): void
  onNew(): void
  onExit(): void
}) {
  const ref = useRef<HTMLHeadingElement>(null)
  useEffect(() => ref.current?.focus(), [])
  const pct = questions.length ? score / questions.length : 0
  return (
    <div className="mx-auto grid max-w-3xl gap-6">
      <div className="card p-6 md:p-8">
        <p className="eyebrow">
          Quiz · {groupTitle} · set {seed}
        </p>
        <h2 ref={ref} tabIndex={-1} className="mt-2 font-display text-4xl font-semibold outline-none">
          {score} out of {questions.length}
        </h2>
        <ScoreBar className="mt-4" pct={pct} label={`${Math.round(pct * 100)}%`} />
        <div className="mt-6 flex flex-wrap items-center gap-3">
          <Button variant="primary" onClick={onNew}>
            <Shuffle /> New questions
          </Button>
          <Button variant="secondary" onClick={onRetry}>
            <RotateCcw /> Retry this set
          </Button>
          <Button variant="ghost" onClick={onReview} aria-expanded={review}>
            <ListChecks /> {review ? 'Hide review' : 'Review answers'}
          </Button>
          <Button variant="ghost" onClick={onExit}>
            Change topic
          </Button>
          {saved && (
            <Badge tone="success" className="ml-auto">
              <Check /> Saved
            </Badge>
          )}
        </div>
      </div>
      {review && (
        <ol className="grid gap-3">
          {questions.map((q, i) => {
            const a = answers[i]
            const right = a === q.correct
            return (
              <li key={q.id} className={cn('card p-5', right ? 'border-success/30' : 'border-danger/30')}>
                <p className="flex items-center gap-2 text-xs">
                  {right ? (
                    <Check className="size-3.5 text-success" aria-hidden />
                  ) : (
                    <X className="size-3.5 text-danger" aria-hidden />
                  )}
                  <span className={right ? 'text-success' : 'text-danger'}>
                    {right ? 'Correct' : 'Incorrect'}
                  </span>
                  <span className="text-ink-faint">· {q.groupTitle}</span>
                </p>
                <p className="mt-2 font-display text-[1.08rem] leading-snug">
                  <Inlines c={q.q} />
                </p>
                {!right && a != null && (
                  <p className="mt-3 text-sm text-ink-muted">
                    <span className="font-medium text-danger">You chose: </span>
                    <Inlines c={q.options[a]?.a ?? []} />
                  </p>
                )}
                <p className="mt-2 text-sm">
                  <span className="font-medium text-success">Answer: </span>
                  <Inlines c={q.options[q.correct]?.a ?? []} />
                </p>
              </li>
            )
          })}
        </ol>
      )}
    </div>
  )
}
