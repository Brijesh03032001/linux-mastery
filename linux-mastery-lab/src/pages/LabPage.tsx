import { lazy, Suspense, useCallback, useEffect, useId, useRef, useState } from 'react'
import { Link, useParams } from 'react-router'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Circle,
  Eye,
  FileSearch,
  FolderOpen,
  Lightbulb,
  Play,
  RotateCcw,
  SquareTerminal,
  Timer,
} from 'lucide-react'
import { labs, labsById, loadLabModule } from '@/labs/registry'
import type { LabMeta } from '@/labs/types'
import type { LabDefinition } from '@/labs/lab-types'
import type { EngineClient } from '@/engine/client'
import type { CheckResult, RunResult } from '@/engine/protocol'
import { lessonUrl } from '@/content'
import { useAsync, usePageMeta } from '@/lib/hooks'
import { useProgress } from '@/store/progress'
import { cn, plural } from '@/lib/utils'
import { PageLoader } from '@/components/layout/PageLoader'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Dialog, DialogClose, DialogContent } from '@/components/ui/dialog'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { CodeBlock } from '@/components/content/CodeBlock'
import { InlineText, RichText } from '@/features/terminal/inline'
import { caseStudyOf, DIFFICULTY, kindLabel, lessonOf } from '@/features/terminal/labInfo'
import type { LabTerminalHandle, TerminalSession } from '@/features/terminal/LabTerminal'
import NotFoundPage from './NotFoundPage'

// xterm.js, CodeMirror and the engine load only here, and only when needed.
const LabTerminal = lazy(() => import('@/features/terminal/LabTerminal'))
const FilesPanel = lazy(() => import('@/features/terminal/FilesPanel'))

function isLabDefinition(v: unknown): v is LabDefinition {
  if (!v || typeof v !== 'object') return false
  const o = v as Partial<LabDefinition>
  return (
    typeof o.story === 'string' &&
    Array.isArray(o.hints) &&
    Array.isArray(o.checks) &&
    Array.isArray(o.solution)
  )
}

export default function LabPage() {
  const { id = '' } = useParams()
  const meta = labsById.get(id)
  const { data, loading } = useAsync(() => loadLabModule(id), [id])
  usePageMeta(meta?.title ?? 'Lab', meta?.objective)
  if (!meta) return <NotFoundPage />
  if (loading && !data) return <PageLoader />
  const lab = data?.lab
  if (!isLabDefinition(lab)) return <NotFoundPage />
  return <LabWorkspace key={meta.id} meta={meta} lab={lab} />
}

function LabWorkspace({ meta, lab }: { meta: LabMeta; lab: LabDefinition }) {
  const briefId = useId()
  const workId = useId()
  const run = useProgress((s) => s.labs[meta.id])
  const { startLab, labCommand, labHint, labSolutionViewed, completeLab } = useProgress.getState()

  const [client, setClient] = useState<EngineClient | null>(null)
  const [session, setSession] = useState<TerminalSession | null>(null)
  const [engineError, setEngineError] = useState<string | null>(null)
  const [checks, setChecks] = useState<CheckResult[]>(() =>
    lab.checks.map((c) => ({ id: c.id, label: c.label, pass: false })),
  )
  const [announcement, setAnnouncement] = useState('')
  const [tab, setTab] = useState<'terminal' | 'files'>('terminal')
  const [filesVisited, setFilesVisited] = useState(false)
  const [openRequest, setOpenRequest] = useState<{ path: string; nonce: number } | null>(null)
  const [refreshKey, setRefreshKey] = useState(0)
  const [hintsShown, setHintsShown] = useState(0)
  const [solutionShown, setSolutionShown] = useState(false)
  const [confirmSolution, setConfirmSolution] = useState(false)
  const [confirmReset, setConfirmReset] = useState(false)
  const checksRef = useRef(checks)
  const completedRef = useRef(false)
  const terminalRef = useRef<LabTerminalHandle>(null)

  useEffect(() => {
    startLab(meta.id)
  }, [meta.id, startLab])

  const applyChecks = useCallback(
    (next: CheckResult[], quiet = false) => {
      const prev = new Map(checksRef.current.map((c) => [c.id, c.pass]))
      checksRef.current = next
      setChecks(next)
      if (!quiet) {
        const gained = next.filter((c) => c.pass && prev.get(c.id) === false)
        const lost = next.filter((c) => !c.pass && prev.get(c.id) === true)
        const parts = [
          ...gained.map((c) => `Check passed: ${plainText(c.label)}.`),
          ...lost.map((c) => `Check no longer passing: ${plainText(c.label)}.`),
        ]
        if (parts.length) setAnnouncement(parts.join(' '))
      }
      if (next.length > 0 && next.every((c) => c.pass) && !completedRef.current) {
        completedRef.current = true
        completeLab(meta.id)
        if (!quiet) setAnnouncement('All checks pass. Lab complete.')
      }
    },
    [completeLab, meta.id],
  )

  // Start the engine worker for this visit.
  useEffect(() => {
    let live = true
    let c: EngineClient | null = null
    void (async () => {
      try {
        const mod = await import('@/engine/client')
        if (!live) return
        c = mod.createEngineClient()
        setClient(c)
        const load = await c.load(meta.id)
        if (!live) return
        setSession({ key: 1, load })
        applyChecks(load.checks, true)
      } catch (e) {
        if (live)
          setEngineError(`The simulated shell could not start: ${e instanceof Error ? e.message : String(e)}`)
      }
    })()
    return () => {
      live = false
      c?.dispose()
    }
  }, [meta.id, applyChecks])

  const onRun = useCallback(
    (_line: string, res: RunResult) => {
      labCommand(meta.id)
      applyChecks(res.checks)
      setRefreshKey((k) => k + 1)
    },
    [applyChecks, labCommand, meta.id],
  )

  const onOpenFile = useCallback((path: string) => {
    setFilesVisited(true)
    setTab('files')
    setOpenRequest((r) => ({ path, nonce: (r?.nonce ?? 0) + 1 }))
  }, [])

  const reset = async () => {
    setConfirmReset(false)
    if (!client) return
    try {
      const load = await client.reset()
      setSession((s) => ({ key: (s?.key ?? 0) + 1, load }))
      applyChecks(load.checks, true)
      setAnnouncement('Lab reset. The machine is back to its starting state.')
      setOpenRequest(null)
      setRefreshKey((k) => k + 1)
      setTab('terminal')
      requestAnimationFrame(() => terminalRef.current?.focus())
    } catch (e) {
      setEngineError(`Reset failed: ${e instanceof Error ? e.message : String(e)}`)
    }
  }

  const revealHint = () => {
    const next = Math.min(3, hintsShown + 1)
    setHintsShown(next)
    labHint(meta.id, next)
  }

  const showSolution = () => {
    setConfirmSolution(false)
    setSolutionShown(true)
    labSolutionViewed(meta.id)
  }

  const allPass = checks.length > 0 && checks.every((c) => c.pass)
  const passing = checks.filter((c) => c.pass).length
  const lesson = lessonOf(meta)
  const cs = caseStudyOf(meta)
  const diff = DIFFICULTY[meta.difficulty]
  const idx = labs.findIndex((l) => l.id === meta.id)
  const nextLab = idx >= 0 ? (labs[idx + 1] ?? null) : null

  return (
    <div>
      <header className="relative overflow-hidden border-b border-line">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 [background:radial-gradient(50%_90%_at_0%_0%,var(--accent-soft),transparent_65%)]"
        />
        <div className="relative mx-auto w-full max-w-[1480px] px-5 py-8 md:px-8 md:py-10">
          <nav aria-label="Breadcrumb" className="mb-4 flex items-center gap-2 text-sm text-ink-muted">
            <Link to="/labs" className="inline-flex items-center gap-1 hover:text-ink">
              <ArrowLeft className="size-4" aria-hidden /> Labs
            </Link>
            <span aria-hidden>/</span>
            <span>{kindLabel(meta)}</span>
          </nav>
          <p className="eyebrow mb-2">{kindLabel(meta)}</p>
          <h1 className="max-w-4xl font-display text-3xl font-semibold leading-tight tracking-tight md:text-[2.6rem]">
            {meta.title}
          </h1>
          <div className="mt-4 flex flex-wrap items-center gap-3 text-sm text-ink-muted">
            <Badge tone={diff.tone}>{diff.label}</Badge>
            <span className="inline-flex items-center gap-1.5">
              <Timer className="size-4" aria-hidden /> About {meta.minutes} min
            </span>
            {lesson && (
              <Link to={lessonUrl(lesson)} className="inline-flex items-center gap-1.5 hover:text-ink">
                <BookOpen className="size-4" aria-hidden /> Lesson {lesson.number} · {lesson.title}
              </Link>
            )}
            {cs && (
              <Link to={cs.url} className="inline-flex items-center gap-1.5 hover:text-ink">
                <FileSearch className="size-4" aria-hidden /> Case study: {cs.title}
              </Link>
            )}
          </div>
        </div>
      </header>

      <div className="mx-auto grid w-full max-w-[1480px] gap-8 px-5 py-8 md:px-8 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
        {/* Brief */}
        <section aria-labelledby={briefId} className="min-w-0">
          <h2 id={briefId} className="sr-only">
            Brief
          </h2>
          <div className="card p-5">
            <p className="eyebrow mb-2">Objective</p>
            <p className="font-display text-lg leading-snug">
              <InlineText text={meta.objective} />
            </p>
            <RichText text={lab.story} className="mt-4 text-[0.95rem] leading-relaxed text-ink-muted" />
            {lab.tasks && lab.tasks.length > 0 && (
              <ol className="mt-4 grid list-decimal gap-1.5 pl-5 text-[0.95rem] text-ink marker:text-ink-faint">
                {lab.tasks.map((t, i) => (
                  <li key={i}>
                    <InlineText text={t} />
                  </li>
                ))}
              </ol>
            )}
          </div>

          <div className="card mt-5 p-5">
            <div className="mb-3 flex items-baseline justify-between gap-3">
              <h3 className="font-display text-lg font-semibold">Checks</h3>
              <p className="text-sm text-ink-muted">
                {passing} of {checks.length} passing
              </p>
            </div>
            <ul role="list" className="grid gap-2">
              {checks.map((c) => (
                <li
                  key={c.id}
                  className={cn(
                    'flex items-start gap-2.5 rounded-[8px] border px-3 py-2 text-sm transition-colors duration-200',
                    c.pass
                      ? 'border-success/30 bg-success-soft text-success'
                      : 'border-line bg-surface-2/50 text-ink-muted',
                  )}
                >
                  {c.pass ? (
                    <CheckCircle2 className="mt-0.5 size-4 shrink-0" aria-hidden />
                  ) : (
                    <Circle className="mt-0.5 size-4 shrink-0 text-ink-faint" aria-hidden />
                  )}
                  <span>
                    <span className="sr-only">{c.pass ? 'Passing: ' : 'Not yet: '}</span>
                    <InlineText text={c.label} />
                  </span>
                </li>
              ))}
            </ul>
            <p className="mt-3 text-xs text-ink-faint">
              Checks look at the state of the machine after each command, never at what you typed.
            </p>
            <div className="sr-only" role="status" aria-live="polite" aria-atomic="true">
              {announcement}
            </div>
          </div>

          <div className="card mt-5 p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h3 className="font-display text-lg font-semibold">Hints</h3>
              {hintsShown < 3 && (
                <Button size="sm" variant="secondary" onClick={revealHint}>
                  <Lightbulb aria-hidden /> Show hint {hintsShown + 1} of 3
                </Button>
              )}
            </div>
            {hintsShown === 0 ? (
              <p className="mt-2 text-sm text-ink-muted">
                Stuck? Hints go from a nudge to nearly the answer, one at a time.
              </p>
            ) : (
              <ol className="mt-3 grid gap-3">
                {lab.hints.slice(0, hintsShown).map((h, i) => (
                  <motion.li
                    key={i}
                    initial={{ opacity: 0, y: 4 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.2 }}
                    className="rounded-[8px] border border-accent/25 bg-accent-soft/60 px-3 py-2.5 text-sm leading-relaxed"
                  >
                    <span className="eyebrow mb-1 block text-accent">Hint {i + 1}</span>
                    <InlineText text={h} />
                  </motion.li>
                ))}
              </ol>
            )}
          </div>

          <div className="card mt-5 p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h3 className="font-display text-lg font-semibold">Solution</h3>
              {!solutionShown && (
                <Button size="sm" variant="ghost" onClick={() => setConfirmSolution(true)}>
                  <Eye aria-hidden /> Show solution
                </Button>
              )}
            </div>
            {solutionShown ? (
              <ol className="mt-4 grid gap-5">
                {lab.solution.map((s, i) => (
                  <li key={i} className="grid gap-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="eyebrow">Step {i + 1}</span>
                      <Button
                        size="sm"
                        variant="ghost"
                        className="h-7 px-2 text-xs"
                        onClick={() => {
                          setTab('terminal')
                          terminalRef.current?.runCommand(s.command)
                        }}
                        disabled={!session}
                        aria-label={`Run step ${i + 1} in the terminal`}
                      >
                        <Play aria-hidden /> Run
                      </Button>
                    </div>
                    <CodeBlock code={`$ ${s.command}`} lang="bash" />
                    <p className="text-sm leading-relaxed text-ink-muted">
                      <InlineText text={s.why} />
                    </p>
                  </li>
                ))}
              </ol>
            ) : (
              <p className="mt-2 text-sm text-ink-muted">
                A walkthrough of one correct route, with the reason for each command.
              </p>
            )}
          </div>

          <nav aria-label="Related reading" className="mt-5 flex flex-wrap gap-3">
            {lesson && (
              <Button asChild variant="outline" size="sm">
                <Link to={lessonUrl(lesson)}>
                  <BookOpen aria-hidden /> Read lesson {lesson.number}
                </Link>
              </Button>
            )}
            {cs && (
              <Button asChild variant="outline" size="sm">
                <Link to={cs.url}>
                  <FileSearch aria-hidden /> Read the case study
                </Link>
              </Button>
            )}
          </nav>
        </section>

        {/* Workspace */}
        <section aria-labelledby={workId} className="min-w-0 lg:sticky lg:top-20 lg:self-start">
          <h2 id={workId} className="sr-only">
            Workspace
          </h2>
          <AnimatePresence initial={false}>
            {allPass && (
              <SuccessCard
                key="success"
                learned={lab.learned}
                commands={run?.commands ?? 0}
                hints={run?.hintsUsed ?? 0}
                solutionViewed={run?.solutionViewed ?? false}
                nextLab={nextLab}
                lessonLink={lesson ? { url: lessonUrl(lesson), label: `Lesson ${lesson.number}` } : null}
              />
            )}
          </AnimatePresence>

          <Tabs
            value={tab}
            onValueChange={(v) => {
              const t = v === 'files' ? 'files' : 'terminal'
              if (t === 'files') setFilesVisited(true)
              setTab(t)
            }}
          >
            <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
              <TabsList aria-label="Workspace views">
                <TabsTrigger value="terminal">
                  <SquareTerminal aria-hidden /> Terminal
                </TabsTrigger>
                <TabsTrigger value="files">
                  <FolderOpen aria-hidden /> Files
                </TabsTrigger>
              </TabsList>
              <Button size="sm" variant="ghost" onClick={() => setConfirmReset(true)} disabled={!client}>
                <RotateCcw aria-hidden /> Reset lab
              </Button>
            </div>
            <TabsContent value="terminal" forceMount className="data-[state=inactive]:hidden">
              <Suspense fallback={<TerminalSkeleton />}>
                <LabTerminal
                  ref={terminalRef}
                  backend={client}
                  session={session}
                  onRun={onRun}
                  onOpenFile={onOpenFile}
                  error={engineError}
                  className="h-[26rem] lg:h-[calc(100dvh-12.5rem)] lg:min-h-[28rem]"
                />
              </Suspense>
            </TabsContent>
            <TabsContent value="files" forceMount className="data-[state=inactive]:hidden">
              {filesVisited && (
                <Suspense fallback={<TerminalSkeleton label="Loading the editor…" />}>
                  <FilesPanel
                    backend={client}
                    home={session?.load.home ?? null}
                    pinned={lab.files}
                    request={openRequest}
                    refreshKey={refreshKey}
                    onSaved={(next) => {
                      applyChecks(next)
                      setRefreshKey((k) => k + 1)
                    }}
                    className="h-[30rem] lg:h-[calc(100dvh-12.5rem)] lg:min-h-[28rem]"
                  />
                </Suspense>
              )}
            </TabsContent>
          </Tabs>
        </section>
      </div>

      <Dialog open={confirmSolution} onOpenChange={setConfirmSolution}>
        <DialogContent
          title="Show the solution?"
          description="You learn more from the hints. The solution shows one correct route with the reason for each step, and the lab records that you viewed it."
        >
          <div className="flex justify-end gap-2">
            <DialogClose asChild>
              <Button variant="ghost">Keep trying</Button>
            </DialogClose>
            <Button variant="primary" onClick={showSolution}>
              <Eye aria-hidden /> Show solution
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={confirmReset} onOpenChange={setConfirmReset}>
        <DialogContent
          title="Reset the lab?"
          description="The simulated machine goes back to its starting state. Your hints, commands count and completion are kept."
        >
          <div className="flex justify-end gap-2">
            <DialogClose asChild>
              <Button variant="ghost">Cancel</Button>
            </DialogClose>
            <Button variant="danger" onClick={() => void reset()}>
              <RotateCcw aria-hidden /> Reset lab
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}

function SuccessCard({
  learned,
  commands,
  hints,
  solutionViewed,
  nextLab,
  lessonLink,
}: {
  learned: string
  commands: number
  hints: number
  solutionViewed: boolean
  nextLab: LabMeta | null
  lessonLink: { url: string; label: string } | null
}) {
  const calm = useReducedMotion()
  const headingId = useId()
  return (
    <motion.section
      aria-labelledby={headingId}
      initial={calm ? false : { opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={calm ? { opacity: 0 } : { opacity: 0, y: -6 }}
      transition={{ type: 'spring', stiffness: 260, damping: 26 }}
      className="card mb-5 overflow-hidden border-success/35"
    >
      <div className="flex items-start gap-4 bg-success-soft/70 p-5">
        <svg viewBox="0 0 48 48" className="size-12 shrink-0" aria-hidden>
          <motion.circle
            cx="24"
            cy="24"
            r="21"
            fill="none"
            stroke="var(--success)"
            strokeWidth="2.5"
            initial={calm ? false : { pathLength: 0, opacity: 0.4 }}
            animate={{ pathLength: 1, opacity: 1 }}
            transition={{ duration: 0.3, ease: 'easeOut' }}
          />
          <motion.path
            d="M15 24.5l6.2 6.2L33.5 18"
            fill="none"
            stroke="var(--success)"
            strokeWidth="3"
            strokeLinecap="round"
            strokeLinejoin="round"
            initial={calm ? false : { pathLength: 0 }}
            animate={{ pathLength: 1 }}
            transition={{ duration: 0.25, delay: calm ? 0 : 0.2, ease: 'easeOut' }}
          />
        </svg>
        <div className="min-w-0">
          <h3 id={headingId} className="font-display text-2xl font-semibold text-success">
            Lab complete
          </h3>
          <p className="mt-1 text-sm text-ink-muted">
            Every check passes. {plural(commands, 'command')} · {plural(hints, 'hint')}
            {solutionViewed ? ' · solution viewed' : ''}
          </p>
        </div>
      </div>
      <div className="p-5">
        <p className="eyebrow mb-2">What you learned</p>
        <RichText text={learned} className="text-[0.95rem] leading-relaxed" />
        <div className="mt-5 flex flex-wrap gap-2">
          {nextLab && (
            <Button asChild variant="primary" size="sm">
              <Link to={`/labs/${nextLab.id}`}>
                Next: {nextLab.title} <ArrowRight aria-hidden />
              </Link>
            </Button>
          )}
          {lessonLink && (
            <Button asChild variant="secondary" size="sm">
              <Link to={lessonLink.url}>
                <BookOpen aria-hidden /> Back to {lessonLink.label}
              </Link>
            </Button>
          )}
          <Button asChild variant="ghost" size="sm">
            <Link to="/labs">All labs</Link>
          </Button>
        </div>
      </div>
    </motion.section>
  )
}

function TerminalSkeleton({ label = 'Loading the terminal…' }: { label?: string }) {
  return (
    <div
      className="grid h-[26rem] place-items-center rounded-[var(--radius-card)] border border-line bg-term-bg lg:h-[calc(100dvh-12.5rem)] lg:min-h-[28rem]"
      role="status"
    >
      <span className="font-mono text-sm text-white/50">{label}</span>
    </div>
  )
}

function plainText(s: string) {
  return s.replace(/`([^`]+)`/g, '$1').replace(/\*\*([^*]+)\*\*/g, '$1')
}
