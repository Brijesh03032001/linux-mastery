import { useMemo, useState } from 'react'
import { Link } from 'react-router'
import {
  ArrowRight,
  BookOpen,
  Cpu,
  Flame,
  FlaskConical,
  Highlighter,
  Layers,
  Library,
  Lock,
  Mic,
  Terminal,
  Trophy,
  type LucideIcon,
} from 'lucide-react'
import { manifest, lessonsById, lessonUrl } from '@/content'
import { labs } from '@/labs/registry'
import { simulators } from '@/simulators/registry'
import { streaks, today, useProgress } from '@/store/progress'
import { ACHIEVEMENTS, type Achievement } from '@/store/achievements'
import { usePageMeta } from '@/lib/hooks'
import { PageHeader } from '@/components/layout/PageHeader'
import { RevealOnScroll } from '@/components/layout/Reveal'
import { Button } from '@/components/ui/button'
import { ProgressRing } from '@/components/ui/progress-ring'
import { cn, plural } from '@/lib/utils'
import { countDue } from '@/features/practice/srs'
import { formatWhen, resultRows } from '@/features/practice/attempts'
import { ActivityHeatmap } from '@/features/practice/ActivityHeatmap'
import { ScoreHistory } from '@/features/practice/ScoreHistory'

const ICONS: Record<Achievement['icon'], LucideIcon> = {
  'book-open': BookOpen,
  library: Library,
  'flask-conical': FlaskConical,
  terminal: Terminal,
  flame: Flame,
  layers: Layers,
  mic: Mic,
  highlighter: Highlighter,
  cpu: Cpu,
  trophy: Trophy,
}

export default function DashboardPage() {
  usePageMeta('Your progress', 'Lessons, labs, simulators, flashcards, streak and achievements in one place.')
  const lessons = useProgress((s) => s.lessons)
  const labRuns = useProgress((s) => s.labs)
  const simVisits = useProgress((s) => s.simulators)
  const cards = useProgress((s) => s.cards)
  const activity = useProgress((s) => s.activity)
  const unlocked = useProgress((s) => s.achievements)
  const mocks = useProgress((s) => s.mocks)
  const quizzes = useProgress((s) => s.quizzes)
  const [now] = useState(() => Date.now())

  const completed = manifest.lessons.filter((l) => lessons[l.id]?.completedAt).length
  const labsDone = labs.filter((l) => labRuns[l.id]?.completedAt).length
  const simsSeen = simulators.filter((s) => simVisits[s.id]).length
  const studied = Object.keys(cards).length
  const reviews = Object.values(cards).reduce((n, c) => n + c.reps + c.lapses, 0)
  const due = countDue(cards, now)
  const streak = streaks(activity, new Date(now))
  const activeToday = (activity[today(new Date(now))] ?? 0) > 0
  const results = useMemo(() => resultRows(mocks, quizzes), [mocks, quizzes])
  const unlockedCount = ACHIEVEMENTS.filter((a) => unlocked[a.id]).length

  return (
    <>
      <PageHeader eyebrow="Progress" title="Your progress">
        {completed
          ? `${completed} of ${manifest.lessons.length} lessons complete${streak.current ? `, and a ${plural(streak.current, 'day')} streak` : ''}.`
          : 'Everything you finish shows up here. It is stored only in this browser.'}
      </PageHeader>

      <div className="container-page grid gap-12 py-10">
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
          <ContinueCard now={now} due={due} />
          <div className="card flex flex-col justify-between gap-5 p-6">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="eyebrow">Streak</p>
                <p className="mt-2 font-display text-5xl font-semibold tabular-nums">
                  {streak.current}
                  <span className="ml-2 text-lg font-normal text-ink-muted">
                    {streak.current === 1 ? 'day' : 'days'}
                  </span>
                </p>
              </div>
              <span
                className={cn(
                  'grid size-11 place-items-center rounded-full',
                  streak.current ? 'bg-accent-soft text-accent' : 'bg-surface-2 text-ink-faint',
                )}
                aria-hidden
              >
                <Flame className="size-5" />
              </span>
            </div>
            <div className="grid gap-1 text-sm text-ink-muted">
              <p>
                Longest run: <span className="font-mono text-ink">{plural(streak.longest, 'day')}</span>
              </p>
              <p>
                {activeToday
                  ? 'You have studied today.'
                  : streak.current
                    ? 'Study today to keep the streak going.'
                    : 'Any lesson, card or mock today starts a new streak.'}
              </p>
            </div>
          </div>
        </div>

        <section aria-labelledby="totals-title">
          <h2 id="totals-title" className="sr-only">
            Totals
          </h2>
          <ul className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Total label="Lessons completed" value={completed} of={manifest.lessons.length} to="/learn" />
            <Total label="Labs completed" value={labsDone} of={labs.length} to="/labs" />
            <Total label="Simulators explored" value={simsSeen} of={simulators.length} to="/simulators" />
            <Total
              label="Flashcards"
              value={studied}
              sub={`${plural(reviews, 'review')} · ${due} due today`}
              to="/practice/flashcards"
            />
          </ul>
        </section>

        <section aria-labelledby="modules-title">
          <SectionHead id="modules-title" eyebrow="Learning path" title="Progress by module" />
          <ul className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            {manifest.modules.map((m, i) => {
              const done = m.lessons.filter((id) => lessons[id]?.completedAt).length
              const total = m.lessons.length
              return (
                <li key={m.id}>
                  <RevealOnScroll delay={Math.min(i, 6) * 0.03} className="h-full">
                    <Link
                      to={`/learn/${m.id}`}
                      className="card group flex h-full items-center gap-4 p-4 transition-colors hover:border-line-strong"
                    >
                      <span className="relative grid shrink-0 place-items-center">
                        <ProgressRing
                          value={total ? done / total : 0}
                          size={48}
                          stroke={4}
                          tone={done === total ? 'success' : 'accent'}
                        />
                        <span className="absolute font-mono text-xs text-ink-muted" aria-hidden>
                          {m.number}
                        </span>
                      </span>
                      <span className="min-w-0">
                        <span className="block text-sm font-medium leading-snug group-hover:text-accent">
                          {m.title}
                        </span>
                        <span className="mt-0.5 block text-xs text-ink-faint">
                          {done} of {total} lessons
                          <span className="sr-only"> complete in module {m.number}</span>
                        </span>
                      </span>
                    </Link>
                  </RevealOnScroll>
                </li>
              )
            })}
          </ul>
        </section>

        <div className="grid gap-6 xl:grid-cols-[auto_minmax(0,1fr)]">
          <section aria-labelledby="activity-title" className="card p-6">
            <h2 id="activity-title" className="font-display text-xl font-semibold">
              Activity
            </h2>
            <p className="mb-4 mt-1 text-sm text-ink-muted">
              Each square is a day. Darker means more study that day.
            </p>
            <ActivityHeatmap activity={activity} now={now} />
          </section>
          <section aria-labelledby="scores-title" className="card min-w-0 p-6">
            <div className="flex flex-wrap items-baseline justify-between gap-3">
              <h2 id="scores-title" className="font-display text-xl font-semibold">
                Mock and quiz scores
              </h2>
              <Link to="/practice" className="text-sm text-accent hover:underline">
                Practice
              </Link>
            </div>
            {results.length ? (
              <div className="mt-4">
                <ScoreHistory rows={results} />
              </div>
            ) : (
              <div className="mt-4 grid place-items-start gap-3 rounded-[var(--radius-card)] border border-dashed border-line-strong p-6">
                <p className="text-sm text-ink-muted">
                  No mock interviews or quizzes yet. Your scores will be charted here.
                </p>
                <Button asChild size="sm" variant="secondary">
                  <Link to="/practice/mock/full-run">
                    <Mic /> Try the full run
                  </Link>
                </Button>
              </div>
            )}
          </section>
        </div>

        <section aria-labelledby="achievements-title">
          <SectionHead
            id="achievements-title"
            eyebrow={`${unlockedCount} of ${ACHIEVEMENTS.length} unlocked`}
            title="Achievements"
          />
          <ul className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {ACHIEVEMENTS.map((a) => {
              const at = unlocked[a.id]
              const Icon = ICONS[a.icon]
              return (
                <li
                  key={a.id}
                  className={cn(
                    'card flex items-start gap-4 p-4',
                    at ? 'border-accent/25' : 'bg-transparent shadow-none',
                  )}
                >
                  <span
                    className={cn(
                      'grid size-10 shrink-0 place-items-center rounded-full border',
                      at
                        ? 'border-accent/40 bg-accent-soft text-accent'
                        : 'border-dashed border-line-strong text-ink-faint',
                    )}
                    aria-hidden
                  >
                    {at ? <Icon className="size-[18px]" /> : <Lock className="size-4" />}
                  </span>
                  <div className="min-w-0">
                    <p className={cn('font-medium leading-snug', !at && 'text-ink-muted')}>{a.title}</p>
                    <p className="mt-0.5 text-sm text-ink-muted">{a.description}</p>
                    <p
                      className={cn(
                        'mt-1.5 font-mono text-[0.7rem] uppercase tracking-wider',
                        at ? 'text-accent' : 'text-ink-faint',
                      )}
                    >
                      {at
                        ? `Unlocked ${new Date(at).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })}`
                        : 'Locked'}
                    </p>
                  </div>
                </li>
              )
            })}
          </ul>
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

function Total({
  label,
  value,
  of,
  sub,
  to,
}: {
  label: string
  value: number
  of?: number
  sub?: string
  to: string
}) {
  return (
    <li>
      <Link to={to} className="card group block h-full p-5 transition-colors hover:border-line-strong">
        <span className="eyebrow block">{label}</span>
        <span className="mt-2 block">
          <span className="font-display text-3xl font-semibold tabular-nums group-hover:text-accent">
            {value}
          </span>
          {of != null && <span className="ml-1.5 text-sm text-ink-muted">of {of}</span>}
        </span>
        {of != null && of > 0 && (
          <span className="mt-3 block h-1 overflow-hidden rounded-full bg-surface-3" aria-hidden>
            <span
              className="block h-full rounded-full bg-accent"
              style={{ width: `${(value / of) * 100}%` }}
            />
          </span>
        )}
        {sub && <span className="mt-2 block text-xs text-ink-muted">{sub}</span>}
      </Link>
    </li>
  )
}

function ContinueCard({ now, due }: { now: number; due: number }) {
  const lessons = useProgress((s) => s.lessons)
  const resume = useMemo(() => {
    const open = Object.entries(lessons)
      .filter(([id, p]) => !p.completedAt && lessonsById.has(id))
      .sort((a, b) => b[1].updatedAt - a[1].updatedAt)[0]
    if (open)
      return {
        lesson: lessonsById.get(open[0]),
        progress: open[1].progress,
        section: open[1].lastSection,
        at: open[1].updatedAt,
        started: true,
      }
    const next = manifest.lessons.find((l) => !lessons[l.id]?.completedAt)
    return next
      ? { lesson: lessonsById.get(next.id), progress: 0, section: undefined, at: 0, started: false }
      : null
  }, [lessons])
  const lesson = resume?.lesson

  return (
    <div className="card relative overflow-hidden p-6 md:p-7">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 [background:radial-gradient(70%_120%_at_100%_0%,var(--accent-soft),transparent_60%)]"
      />
      <div className="relative">
        <p className="eyebrow">
          {resume?.started ? 'Continue where you left off' : lesson ? 'Up next' : 'All lessons complete'}
        </p>
        {lesson ? (
          <>
            <h2 className="mt-2 font-display text-2xl font-semibold leading-snug md:text-[1.75rem]">
              <span className="mr-2 font-mono text-lg text-accent">{lesson.number}</span>
              {lesson.title}
            </h2>
            {resume?.started && (
              <div className="mt-4 flex max-w-md items-center gap-3">
                <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-surface-3" aria-hidden>
                  <div
                    className="h-full rounded-full bg-accent"
                    style={{ width: `${Math.round(resume.progress * 100)}%` }}
                  />
                </div>
                <span className="font-mono text-xs text-ink-muted">
                  {Math.round(resume.progress * 100)}% read
                </span>
              </div>
            )}
            <div className="mt-6 flex flex-wrap items-center gap-3">
              <Button asChild variant="primary">
                <Link to={`${lessonUrl(lesson)}${resume?.section ? `#${resume.section}` : ''}`}>
                  {resume?.started ? 'Continue reading' : 'Start the lesson'} <ArrowRight />
                </Link>
              </Button>
              {due > 0 && (
                <Button asChild variant="secondary">
                  <Link to="/practice/flashcards">
                    <Layers /> Review {plural(due, 'due card')}
                  </Link>
                </Button>
              )}
            </div>
            {resume?.started && resume.at > 0 && (
              <p className="mt-4 text-xs text-ink-faint">Last opened {formatWhen(resume.at, now)}.</p>
            )}
          </>
        ) : (
          <div className="mt-2">
            <h2 className="font-display text-2xl font-semibold">Every lesson is done.</h2>
            <p className="mt-2 text-sm text-ink-muted">Keep it fresh with flashcards and a full mock run.</p>
            <div className="mt-5 flex flex-wrap gap-3">
              <Button asChild variant="primary">
                <Link to="/practice/flashcards">
                  <Layers /> Flashcards{due ? ` (${due} due)` : ''}
                </Link>
              </Button>
              <Button asChild variant="secondary">
                <Link to="/practice/mock/full-run">
                  <Mic /> Full run
                </Link>
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
