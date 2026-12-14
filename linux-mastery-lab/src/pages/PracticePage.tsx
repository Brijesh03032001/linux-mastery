import { useMemo, useState } from 'react'
import { Link } from 'react-router'
import { ArrowRight, GitBranch, Layers, ListChecks, Mic, Timer, Zap, type LucideIcon } from 'lucide-react'
import type { MockDrill, MockFullRun, MockRapidFire } from '@/content/types'
import { manifest } from '@/content'
import { usePageMeta } from '@/lib/hooks'
import { useProgress } from '@/store/progress'
import { PageHeader } from '@/components/layout/PageHeader'
import { RevealOnScroll } from '@/components/layout/Reveal'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { cn, formatDuration, plural } from '@/lib/utils'
import { usePracticeData } from '@/features/practice/hooks'
import { countDue } from '@/features/practice/srs'
import { attemptScore, formatWhen, RESULT_LABEL, resultRows } from '@/features/practice/attempts'
import { ScoreBar } from '@/features/practice/ui'

export default function PracticePage() {
  usePageMeta(
    'Practice',
    'Timed mock interviews, spaced-repetition flashcards and quick quizzes, all built from the lessons.',
  )
  const { data } = usePracticeData()
  const cards = useProgress((s) => s.cards)
  const mocks = useProgress((s) => s.mocks)
  const quizzes = useProgress((s) => s.quizzes)
  const [now] = useState(() => Date.now())

  const full = data?.mocks.find((m): m is MockFullRun => m.kind === 'full-run')
  const rapid = data?.mocks.find((m): m is MockRapidFire => m.kind === 'rapid-fire')
  const drill = data?.mocks.find((m): m is MockDrill => m.kind === 'drill')

  const ids = useMemo(() => (data ? data.flashcards.map((c) => c.id) : []), [data])
  const due = useMemo(() => countDue(cards, now, ids.length ? ids : undefined), [cards, now, ids])
  const unseen = data ? ids.filter((id) => !cards[id]).length : null
  const names = useMemo(
    () => ({
      ...Object.fromEntries((rapid?.groups ?? []).map((g) => [g.id, g.title])),
      ...Object.fromEntries((drill?.chains ?? []).map((c) => [c.id, c.title.replace(/^Chain \d+:\s*/, '')])),
    }),
    [rapid, drill],
  )
  const recent = useMemo(() => resultRows(mocks, quizzes, names).slice(0, 8), [mocks, quizzes, names])
  const best = (prefix: string) => {
    const list = mocks.filter((m) => m.mockId === prefix || m.mockId.startsWith(`${prefix}:`))
    if (!list.length) return null
    const last = list.reduce((a, b) => (b.at > a.at ? b : a))
    return attemptScore(last)
  }

  const fullBudget = full ? full.questions.reduce((n, q) => n + q.seconds, 0) : 0
  const rapidRows = rapid ? rapid.groups.reduce((n, g) => n + g.rows.length, 0) : 0
  const drillSteps = drill ? drill.chains.reduce((n, c) => n + c.steps.length, 0) : 0

  return (
    <>
      <PageHeader eyebrow="Practice" title="Say it out loud, then make it stick.">
        Mock interviews with the real questions and scoring checklist, spaced-repetition flashcards, and quick
        quizzes. Every question and answer comes from the lessons and the mock-interview guides.
      </PageHeader>

      <div className="container-page grid gap-14 py-12">
        <section aria-labelledby="mocks-title">
          <SectionHead
            id="mocks-title"
            eyebrow="Mock interviews"
            title="Rehearse under interview conditions"
          />
          <div className="mt-6 grid gap-4 md:grid-cols-3">
            <RevealOnScroll>
              <EntryCard
                to="/practice/mock/full-run"
                icon={Mic}
                title={full?.title ?? 'The full run'}
                meta={
                  full
                    ? `${plural(full.questions.length, 'question')} · about ${formatDuration(fullBudget * 1000)}`
                    : '…'
                }
                body="One question at a time against its time budget. Tick the checklist, score 0 to 2, then compare with the reference answer."
                last={best('full-run')}
                cta="Start the run"
              />
            </RevealOnScroll>
            <RevealOnScroll delay={0.05}>
              <EntryCard
                to="/practice/mock/rapid-fire"
                icon={Zap}
                title={rapid?.title ?? 'Rapid-fire round'}
                meta={
                  rapid ? `${plural(rapidRows, 'question')} · ${plural(rapid.groups.length, 'group')}` : '…'
                }
                body="A ten-second clock per question. Answer in one sentence, reveal, mark it, then drill what you missed."
                last={best('rapid-fire')}
                cta="Start a round"
              />
            </RevealOnScroll>
            <RevealOnScroll delay={0.1}>
              <EntryCard
                to="/practice/mock/follow-up-drill"
                icon={GitBranch}
                title={drill?.title ?? 'The follow-up drill'}
                meta={
                  drill ? `${plural(drill.chains.length, 'chain')} · ${plural(drillSteps, 'question')}` : '…'
                }
                body="Go from the headline answer down to the mechanism, one follow-up at a time, and record where you stall."
                last={best('follow-up-drill')}
                cta="Pick a chain"
              />
            </RevealOnScroll>
          </div>
        </section>

        <section aria-labelledby="recall-title">
          <SectionHead id="recall-title" eyebrow="Recall" title="Keep it in memory" />
          <div className="mt-6 grid gap-4 lg:grid-cols-[1.3fr_1fr]">
            <RevealOnScroll>
              <Link
                to="/practice/flashcards"
                className="card group grid h-full gap-6 p-6 transition-colors hover:border-line-strong md:grid-cols-[1fr_auto] md:p-8"
              >
                <div>
                  <span className="grid size-10 place-items-center rounded-lg bg-accent-soft text-accent">
                    <Layers className="size-5" aria-hidden />
                  </span>
                  <h3 className="mt-4 font-display text-2xl font-semibold group-hover:text-accent">
                    Flashcards
                  </h3>
                  <p className="mt-2 max-w-md text-sm leading-relaxed text-ink-muted">
                    {manifest.counts.flashcards} cards from self-tests, follow-ups and the rapid-fire round,
                    scheduled with spaced repetition. Filter by module, lesson or question type.
                  </p>
                  <span className="mt-5 inline-flex items-center gap-1.5 text-sm font-medium text-accent">
                    {due ? `Review ${plural(due, 'due card')}` : 'Start reviewing'}
                    <ArrowRight
                      className="size-4 transition-transform group-hover:translate-x-0.5"
                      aria-hidden
                    />
                  </span>
                </div>
                <dl className="grid grid-cols-2 gap-3 self-end md:w-56 md:grid-cols-1">
                  <div className="rounded-[var(--radius-control)] border border-line px-4 py-3">
                    <dt className="eyebrow">Due today</dt>
                    <dd
                      className={cn(
                        'mt-1 font-display text-3xl font-semibold tabular-nums',
                        due ? 'text-accent' : 'text-ink',
                      )}
                    >
                      {due}
                    </dd>
                  </div>
                  <div className="rounded-[var(--radius-control)] border border-line px-4 py-3">
                    <dt className="eyebrow">Not seen yet</dt>
                    <dd className="mt-1 font-display text-3xl font-semibold tabular-nums">{unseen ?? '…'}</dd>
                  </div>
                </dl>
              </Link>
            </RevealOnScroll>
            <RevealOnScroll delay={0.05}>
              <EntryCard
                to="/practice/quiz"
                icon={ListChecks}
                title="Quizzes"
                meta={rapid ? `10 questions · ${plural(rapid.groups.length + 1, 'topic')}` : '…'}
                body="Multiple choice from the rapid-fire answers. The wrong options are real answers from the same group."
                last={(() => {
                  const q = [...quizzes].sort((a, b) => b.at - a.at)[0]
                  return q ? { score: q.score, max: q.total, pct: q.total ? q.score / q.total : 0 } : null
                })()}
                cta="Take a quiz"
              />
            </RevealOnScroll>
          </div>
        </section>

        <section aria-labelledby="recent-title">
          <SectionHead id="recent-title" eyebrow="History" title="Recent results" />
          {recent.length ? (
            <div className="card mt-6 overflow-hidden">
              <ul className="divide-y divide-line">
                {recent.map((r) => (
                  <li
                    key={r.id}
                    className="grid items-center gap-2 px-5 py-3.5 sm:grid-cols-[minmax(0,1fr)_minmax(160px,240px)] sm:gap-6"
                  >
                    <div className="flex min-w-0 flex-wrap items-baseline gap-x-3 gap-y-1">
                      <Badge tone={r.kind === 'quiz' ? 'info' : 'accent'}>{RESULT_LABEL[r.kind]}</Badge>
                      {r.detail && <span className="min-w-0 truncate text-sm">{r.detail}</span>}
                      <span className="text-xs text-ink-faint">{formatWhen(r.at)}</span>
                    </div>
                    <ScoreBar pct={r.pct} label={`${r.score}/${r.max}`} />
                  </li>
                ))}
              </ul>
            </div>
          ) : (
            <div className="card mt-6 flex flex-wrap items-center justify-between gap-4 p-6">
              <p className="text-ink-muted">
                No results yet. A good first step is the full run: it shows where to focus.
              </p>
              <Button asChild variant="primary">
                <Link to="/practice/mock/full-run">
                  <Timer /> Start the full run
                </Link>
              </Button>
            </div>
          )}
        </section>
      </div>
    </>
  )
}

function SectionHead({ id, eyebrow, title }: { id: string; eyebrow: string; title: string }) {
  return (
    <div>
      <p className="eyebrow">{eyebrow}</p>
      <h2 id={id} className="mt-1 font-display text-3xl font-semibold tracking-tight">
        {title}
      </h2>
    </div>
  )
}

function EntryCard({
  to,
  icon: Icon,
  title,
  meta,
  body,
  last,
  cta,
}: {
  to: string
  icon: LucideIcon
  title: string
  meta: string
  body: string
  last: { score: number; max: number; pct: number } | null
  cta: string
}) {
  return (
    <Link
      to={to}
      className="card group flex h-full flex-col p-6 transition-[border-color,transform] duration-200 hover:-translate-y-0.5 hover:border-line-strong"
    >
      <span className="grid size-10 place-items-center rounded-lg bg-accent-soft text-accent">
        <Icon className="size-5" aria-hidden />
      </span>
      <h3 className="mt-4 font-display text-xl font-semibold leading-snug group-hover:text-accent">
        {title}
      </h3>
      <p className="mt-1 font-mono text-xs text-ink-faint">{meta}</p>
      <p className="mt-3 text-sm leading-relaxed text-ink-muted">{body}</p>
      <div className="mt-auto pt-5">
        {last && <ScoreBar className="mb-3" pct={last.pct} label={`last ${last.score}/${last.max}`} />}
        <span className="inline-flex items-center gap-1.5 text-sm font-medium text-accent">
          {cta} <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" aria-hidden />
        </span>
      </div>
    </Link>
  )
}
