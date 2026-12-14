import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router'
import { ArrowLeft, Check, Play, RotateCw } from 'lucide-react'
import { manifest, lessonsOf } from '@/content'
import type { Flashcard } from '@/content/types'
import { usePageMeta } from '@/lib/hooks'
import { useProgress } from '@/store/progress'
import type { CardState } from '@/store/types'
import { PageHeader } from '@/components/layout/PageHeader'
import { PageLoader } from '@/components/layout/PageLoader'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Segmented } from '@/components/ui/segmented'
import { LiveRegion } from '@/simulators/kit/LiveRegion'
import { cn, formatDuration, plural } from '@/lib/utils'
import { usePracticeData, useHotkeys } from '@/features/practice/hooks'
import {
  buildQueue,
  DAY_MS,
  endOfDay,
  formatInterval,
  GRADES,
  nextInterval,
  review,
  type Grade,
} from '@/features/practice/srs'
import { FlashcardView, SOURCE_LABEL } from '@/features/practice/Flashcard'
import { KeyHints, Stat } from '@/features/practice/ui'

type Scope = 'all' | 'module' | 'lesson'
type Source = 'all' | Flashcard['source']

const GRADE_STYLE: Record<Grade, string> = {
  again: 'border-danger/35 hover:bg-danger-soft',
  hard: 'border-accent/30 hover:bg-accent-soft',
  good: 'border-success/35 hover:bg-success-soft',
  easy: 'border-info/35 hover:bg-info-soft',
}

interface Session {
  ids: string[]
  pos: number
  flipped: boolean
  tally: Record<Grade, number>
  requeued: Record<string, number>
  startedAt: number
  endedAt?: number
}

export default function FlashcardsPage() {
  usePageMeta('Flashcards', 'Spaced-repetition review of every self-test, follow-up and rapid-fire question.')
  const { data, loading } = usePracticeData()
  const states = useProgress((s) => s.cards)
  const hydrated = useProgress((s) => s.hydrated)
  const setCard = useProgress((s) => s.setCard)

  const [scope, setScope] = useState<Scope>('all')
  const [moduleId, setModuleId] = useState(manifest.modules[0]?.id ?? '')
  const [lessonId, setLessonId] = useState(manifest.lessons[0]?.id ?? '')
  const [source, setSource] = useState<Source>('all')
  const [newLimit, setNewLimit] = useState(20)
  const [now, setNow] = useState(() => Date.now())
  const [session, setSession] = useState<Session | null>(null)
  const [done, setDone] = useState<Session | null>(null)
  const [announce, setAnnounce] = useState('')
  const moduleSel = useId()
  const lessonSel = useId()
  const limitSel = useId()

  const byId = useMemo(() => new Map((data?.flashcards ?? []).map((c) => [c.id, c])), [data])
  const deck = useMemo(() => {
    const all = data?.flashcards ?? []
    return all.filter((c) => {
      if (source !== 'all' && c.source !== source) return false
      if (scope === 'module') return c.deck.startsWith(`${moduleId}/`)
      if (scope === 'lesson') return c.deck === lessonId
      return true
    })
  }, [data, scope, moduleId, lessonId, source])
  const queue = useMemo(
    () =>
      buildQueue(
        deck.map((c) => c.id),
        states,
        now,
        newLimit,
      ),
    [deck, states, now, newLimit],
  )

  const start = () => {
    if (!queue.ids.length) return
    setDone(null)
    setSession({
      ids: queue.ids,
      pos: 0,
      flipped: false,
      tally: { again: 0, hard: 0, good: 0, easy: 0 },
      requeued: {},
      startedAt: Date.now(),
    })
    setAnnounce(`Session started: ${plural(queue.ids.length, 'card')}.`)
  }

  const flip = () => {
    if (!session) return
    setSession({ ...session, flipped: !session.flipped })
    setAnnounce(session.flipped ? 'Question side.' : 'Answer shown. Grade it from 1 to 4.')
  }

  const grade = (g: Grade) => {
    if (!session || !session.flipped) return
    const id = session.ids[session.pos]
    if (!id) return
    const next = review(states[id], g, Date.now())
    setCard(id, next)
    const again = g === 'again' && (session.requeued[id] ?? 0) < 2
    const ids = again ? [...session.ids, id] : session.ids
    const s: Session = {
      ...session,
      ids,
      pos: session.pos + 1,
      flipped: false,
      tally: { ...session.tally, [g]: session.tally[g] + 1 },
      requeued: again ? { ...session.requeued, [id]: (session.requeued[id] ?? 0) + 1 } : session.requeued,
    }
    const label = GRADES.find((x) => x.id === g)?.label ?? g
    if (s.pos >= s.ids.length) {
      setSession(null)
      setDone({ ...s, endedAt: Date.now() })
      setNow(Date.now())
      setAnnounce('Session complete.')
    } else {
      setSession(s)
      setAnnounce(
        `${label}. ${again ? 'It will come back in this session. ' : `Next review in ${formatInterval(next.interval)}. `}Card ${s.pos + 1} of ${s.ids.length}.`,
      )
    }
  }

  useHotkeys(
    session
      ? {
          Space: flip,
          Enter: flip,
          ...Object.fromEntries(GRADES.map((g) => [g.key, () => grade(g.id)])),
        }
      : {},
  )

  if (loading && !data) return <PageLoader />
  if (!data) return <PageHeader eyebrow="Flashcards" title="The cards could not be loaded." />

  const card = session ? byId.get(session.ids[session.pos] ?? '') : undefined

  return (
    <>
      <PageHeader eyebrow="Practice · spaced repetition" title="Flashcards">
        {manifest.counts.flashcards} cards from the lesson self-tests, the follow-up questions and the
        rapid-fire round. Cards you know come back less often; cards you miss come back tomorrow.
      </PageHeader>
      <div className="container-page py-10">
        {session && card ? (
          <ReviewView
            card={card}
            session={session}
            states={states}
            onFlip={flip}
            onGrade={grade}
            onStop={() => {
              setDone({ ...session, endedAt: Date.now() })
              setSession(null)
              setNow(Date.now())
            }}
          />
        ) : (
          <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_340px]">
            <div className="grid content-start gap-6">
              {done && <SessionSummary session={done} deckIds={deck.map((c) => c.id)} now={now} />}
              <section aria-labelledby="deck-title" className="card p-6 md:p-8">
                <h2 id="deck-title" className="font-display text-2xl font-semibold">
                  Choose a deck
                </h2>
                <div className="mt-5 grid gap-5">
                  <div className="grid gap-2">
                    <span className="eyebrow">Cards from</span>
                    <Segmented<Scope>
                      label="Cards from"
                      value={scope}
                      onChange={setScope}
                      options={[
                        { value: 'all', label: 'Everything' },
                        { value: 'module', label: 'One module' },
                        { value: 'lesson', label: 'One lesson' },
                      ]}
                    />
                  </div>
                  {scope === 'module' && (
                    <label htmlFor={moduleSel} className="grid gap-2">
                      <span className="eyebrow">Module</span>
                      <select
                        id={moduleSel}
                        value={moduleId}
                        onChange={(e) => setModuleId(e.target.value)}
                        className={SELECT}
                      >
                        {manifest.modules.map((m) => (
                          <option key={m.id} value={m.id}>
                            {m.number}. {m.title}
                          </option>
                        ))}
                      </select>
                    </label>
                  )}
                  {scope === 'lesson' && (
                    <label htmlFor={lessonSel} className="grid gap-2">
                      <span className="eyebrow">Lesson</span>
                      <select
                        id={lessonSel}
                        value={lessonId}
                        onChange={(e) => setLessonId(e.target.value)}
                        className={SELECT}
                      >
                        {manifest.modules.map((m) => (
                          <optgroup key={m.id} label={`${m.number}. ${m.title}`}>
                            {lessonsOf(m).map((l) => (
                              <option key={l.id} value={l.id}>
                                {l.number} {l.title}
                              </option>
                            ))}
                          </optgroup>
                        ))}
                      </select>
                    </label>
                  )}
                  <div className="grid gap-2">
                    <span className="eyebrow">Question type</span>
                    <Segmented<Source>
                      label="Question type"
                      value={source}
                      onChange={setSource}
                      options={[
                        { value: 'all', label: 'All' },
                        { value: 'self-test', label: SOURCE_LABEL['self-test'] },
                        { value: 'follow-up', label: SOURCE_LABEL['follow-up'] },
                        { value: 'rapid-fire', label: SOURCE_LABEL['rapid-fire'] },
                      ]}
                    />
                  </div>
                  <label htmlFor={limitSel} className="grid max-w-xs gap-2">
                    <span className="eyebrow">New cards per session</span>
                    <select
                      id={limitSel}
                      value={newLimit}
                      onChange={(e) => setNewLimit(Number(e.target.value))}
                      className={SELECT}
                    >
                      {[0, 10, 20, 30, 50].map((n) => (
                        <option key={n} value={n}>
                          {n === 0 ? 'None, reviews only' : n}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
                <div className="mt-8 flex flex-wrap items-center gap-4 border-t border-line pt-6">
                  <Button
                    variant="primary"
                    size="lg"
                    onClick={start}
                    disabled={!hydrated || queue.ids.length === 0}
                  >
                    <Play />{' '}
                    {queue.ids.length ? `Review ${plural(queue.ids.length, 'card')}` : 'Nothing to review'}
                  </Button>
                  <p className="text-sm text-ink-muted" aria-live="polite">
                    {!hydrated
                      ? 'Loading your review history…'
                      : queue.ids.length
                        ? `${queue.due.length} due, then ${queue.fresh.length} new.`
                        : deck.length
                          ? 'Every card in this deck is scheduled for later. Pick another deck or add new cards.'
                          : 'No cards match these filters.'}
                  </p>
                </div>
              </section>
            </div>
            <aside className="grid content-start gap-4">
              <div className="grid grid-cols-2 gap-3">
                <Stat label="Due now" value={queue.due.length} sub="in this deck" />
                <Stat label="New" value={queue.freshAvailable} sub="never seen" />
                <Stat label="In deck" value={deck.length} />
                <Stat
                  label="Studied"
                  value={deck.filter((c) => states[c.id]).length}
                  sub="cards with a schedule"
                />
              </div>
              <div className="card p-5 text-sm leading-relaxed text-ink-muted">
                <p className="eyebrow mb-2">How grading works</p>
                <ul className="grid gap-1.5">
                  <li>
                    <strong className="text-ink">Again</strong>: you did not know it. It returns later in this
                    session and tomorrow.
                  </li>
                  <li>
                    <strong className="text-ink">Hard</strong>: you got there with effort. The gap grows, more
                    slowly.
                  </li>
                  <li>
                    <strong className="text-ink">Good</strong>: you knew it. 1 day, then 6, then longer.
                  </li>
                  <li>
                    <strong className="text-ink">Easy</strong>: instant. The gap grows faster from now on.
                  </li>
                </ul>
                <KeyHints
                  className="mt-4"
                  items={[
                    ['Space', 'flip'],
                    ['1-4', 'grade'],
                  ]}
                />
              </div>
            </aside>
          </div>
        )}
      </div>
      <LiveRegion message={announce} />
    </>
  )
}

const SELECT =
  'h-10 w-full rounded-[var(--radius-control)] border border-line bg-surface px-3 text-sm text-ink hover:border-line-strong focus-visible:outline-2 focus-visible:outline-accent'

function ReviewView({
  card,
  session,
  states,
  onFlip,
  onGrade,
  onStop,
}: {
  card: Flashcard
  session: Session
  states: Record<string, CardState>
  onFlip(): void
  onGrade(g: Grade): void
  onStop(): void
}) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => ref.current?.focus(), [session.pos])
  const total = session.ids.length
  const isNew = !states[card.id]
  return (
    <section aria-label="Review session" className="mx-auto max-w-3xl">
      <div className="flex flex-wrap items-center gap-3">
        <p className="eyebrow">
          Card {session.pos + 1} of {total}
        </p>
        {isNew ? <Badge tone="info">New</Badge> : <Badge tone="accent">Review</Badge>}
        <Button variant="ghost" size="sm" className="ml-auto" onClick={onStop}>
          <ArrowLeft /> End session
        </Button>
      </div>
      <div className="mt-3 h-1 overflow-hidden rounded-full bg-surface-3" aria-hidden>
        <div
          className="h-full rounded-full bg-accent transition-[width] duration-300"
          style={{ width: `${(session.pos / total) * 100}%` }}
        />
      </div>
      <div ref={ref} tabIndex={-1} className="mt-6 outline-none">
        <FlashcardView
          key={`${card.id}-${session.pos}`}
          card={card}
          flipped={session.flipped}
          onFlip={onFlip}
        />
      </div>
      <div className="mt-6 min-h-[5.5rem]">
        {session.flipped ? (
          <div
            className="grid grid-cols-2 gap-2 sm:grid-cols-4"
            role="group"
            aria-label="How well did you know it?"
          >
            {GRADES.map((g) => (
              <button
                key={g.id}
                type="button"
                onClick={() => onGrade(g.id)}
                className={cn(
                  'flex flex-col items-center gap-0.5 rounded-[var(--radius-control)] border bg-surface px-3 py-2.5 transition-colors duration-150',
                  GRADE_STYLE[g.id],
                )}
              >
                <span className="text-sm font-medium">{g.label}</span>
                <span className="font-mono text-[0.7rem] text-ink-faint">
                  <span className="sr-only">next review in </span>
                  {formatInterval(nextInterval(states[card.id], g.id))} · {g.key}
                </span>
              </button>
            ))}
          </div>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <KeyHints
              items={[
                ['Space', 'flip'],
                ['1-4', 'grade after flipping'],
              ]}
            />
            <Button variant="primary" size="lg" onClick={onFlip}>
              <RotateCw /> Show answer
            </Button>
          </div>
        )}
      </div>
    </section>
  )
}

function SessionSummary({ session, deckIds, now }: { session: Session; deckIds: string[]; now: number }) {
  const states = useProgress((s) => s.cards)
  const reviewed = GRADES.reduce((n, g) => n + session.tally[g.id], 0)
  const tomorrowEnd = endOfDay(now + DAY_MS)
  const todayEnd = endOfDay(now)
  const dueTomorrow = deckIds.filter((id) => {
    const s = states[id]
    return s && s.due > todayEnd && s.due <= tomorrowEnd
  }).length
  const ref = useRef<HTMLHeadingElement>(null)
  useEffect(() => ref.current?.focus(), [])
  return (
    <section aria-labelledby="summary-title" className="card glow-ring p-6 md:p-8">
      <p className="eyebrow flex items-center gap-2">
        <Check className="size-3.5 text-success" aria-hidden /> Session complete
      </p>
      <h2
        id="summary-title"
        ref={ref}
        tabIndex={-1}
        className="mt-2 font-display text-3xl font-semibold outline-none"
      >
        {plural(reviewed, 'review')} in{' '}
        {formatDuration((session.endedAt ?? session.startedAt) - session.startedAt)}
      </h2>
      <dl className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {GRADES.map((g) => (
          <div key={g.id} className="rounded-[var(--radius-control)] border border-line px-3 py-2">
            <dt className="text-xs text-ink-muted">{g.label}</dt>
            <dd className="font-mono text-xl tabular-nums">{session.tally[g.id]}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-4 text-sm text-ink-muted">
        {dueTomorrow
          ? `${plural(dueTomorrow, 'card')} in this deck come back tomorrow.`
          : 'Nothing in this deck is due tomorrow.'}{' '}
        <Link to="/dashboard" className="text-accent hover:underline">
          See your progress
        </Link>
      </p>
    </section>
  )
}
