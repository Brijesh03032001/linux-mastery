import { useRef, useState, type KeyboardEvent } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { ArrowRight, Check, Timer, X } from 'lucide-react'
import { meta } from './meta'
import {
  ANALYZE,
  ANALYZE_LINES,
  ANALYZE_TOTAL,
  bootUntil,
  failureById,
  failuresAt,
  FAILURES,
  stageById,
  STAGES,
  TIMING_PARTS,
  type Failure,
  type Stage,
} from './model'
import { LiveRegion, series, SimulatorFrame, Transport, useCalmMotion, useTimeline } from '../kit'
import { Segmented } from '@/components/ui/segmented'
import { cn } from '@/lib/utils'

type Mode = 'walk' | 'break'

/** Node badges: the lesson numbers stage 4 and 5 twice, so they get a and b. */
const BADGE: Record<string, string> = {
  power: '0',
  firmware: '1',
  bootloader: '2',
  kernel: '3',
  initramfs: '4a',
  'switch-root': '4b',
  systemd: '5a',
  target: '5b',
  ready: '6',
}

export default function BootChainSimulator() {
  const [mode, setMode] = useState<Mode>('walk')
  const [failureId, setFailureId] = useState<string>(FAILURES[1]!.id)
  const failure = mode === 'break' ? (failureById(failureId) ?? null) : null
  const boot = bootUntil(failure?.id ?? null)
  const t = useTimeline(boot.reached.length, { intervalMs: 1500 })
  const stage = STAGES[t.index]!
  const brokenIndex = boot.brokenAt ? STAGES.findIndex((s) => s.id === boot.brokenAt) : -1
  const atFailure = !!failure && t.atEnd
  const next = STAGES[t.index + 1]

  const choose = (m: Mode, f?: string) => {
    setMode(m)
    if (f) setFailureId(f)
    t.reset()
  }

  const message = atFailure
    ? failure.kind === 'slow'
      ? `The boot reaches the login prompt, but slowly. ${failure.cause} First move: ${failure.firstMove}`
      : `The chain breaks at ${stage.name}. You see: ${failure.symptom}. Usual cause: ${failure.cause} First move: ${failure.firstMove}`
    : `Stage ${BADGE[stage.id]}: ${stage.name}. ${stage.job}${stage.handsOff ? ` It hands over: ${stage.handsOff}` : ''}`

  return (
    <SimulatorFrame
      meta={meta}
      timeline={t}
      simplifications={[
        'One machine, one path through the chain: an Ubuntu system with UEFI or BIOS firmware, GRUB, an initramfs and systemd. Other bootloaders and init systems are left out.',
        'Screens show only the text the lesson quotes. Real messages are longer and their wording varies between versions, so treat them as typical.',
        'The systemd-analyze timings are the lesson’s illustrative numbers, not from a real machine.',
        'Each failure is shown on its own. Real incidents can combine several, and the “first move” is where to start, not the whole fix.',
      ]}
      controls={
        <div className="grid w-full gap-4">
          <div className="flex flex-wrap items-center gap-3">
            <Segmented
              label="Mode"
              value={mode}
              onChange={(v) => choose(v)}
              options={[
                { value: 'walk', label: 'Walk the chain' },
                { value: 'break', label: 'Break the chain' },
              ]}
            />
            <Transport
              t={t}
              labels={boot.reached.map((id) => STAGES.find((s) => s.id === id)!.name)}
              className="min-w-[280px] flex-1"
            />
          </div>
          {mode === 'break' && (
            <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Choose what fails">
              <span className="text-sm text-ink-muted">What fails</span>
              {FAILURES.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => choose('break', f.id)}
                  aria-pressed={failureId === f.id}
                  className={cn(
                    'rounded-full border px-3 py-1 text-left text-xs transition-colors',
                    failureId === f.id
                      ? 'border-danger bg-danger-soft text-danger'
                      : 'border-line text-ink-muted hover:text-ink',
                  )}
                >
                  <span className="font-mono text-[0.68rem] opacity-80">{BADGE[f.stage]}</span> {f.symptom}
                </button>
              ))}
            </div>
          )}
        </div>
      }
      aside={<Aside stage={stage} failure={failure} />}
    >
      <LiveRegion message={message} />
      <div className="grid gap-6">
        <Chain
          index={t.index}
          reached={boot.reached.length}
          brokenIndex={brokenIndex}
          slowId={atFailure ? boot.slowAt : null}
          onSeek={t.seek}
        />
        {atFailure ? (
          <FailurePanel failure={failure} stage={stageById(failure.stage)} />
        ) : (
          <StagePanel stage={stage} next={next} mode={mode} onBreak={(id) => choose('break', id)} />
        )}
      </div>
    </SimulatorFrame>
  )
}

function Chain({
  index,
  reached,
  brokenIndex,
  slowId,
  onSeek,
}: {
  index: number
  reached: number
  brokenIndex: number
  slowId: string | null
  onSeek(i: number): void
}) {
  const calm = useCalmMotion()
  const refs = useRef<(HTMLButtonElement | null)[]>([])
  const go = (i: number) => {
    const j = Math.max(0, Math.min(reached - 1, i))
    onSeek(j)
    refs.current[j]?.focus()
  }
  const onKey = (e: KeyboardEvent, i: number) => {
    const map: Record<string, number> = {
      ArrowRight: i + 1,
      ArrowDown: i + 1,
      ArrowLeft: i - 1,
      ArrowUp: i - 1,
      Home: 0,
      End: reached - 1,
    }
    const to = map[e.key]
    if (to === undefined) return
    e.preventDefault()
    e.stopPropagation()
    go(to)
  }
  return (
    <div role="group" aria-label="The boot chain. Use the arrow keys to move between stages.">
      <ol className="grid lg:grid-cols-9">
        {STAGES.map((s, i) => {
          const reachable = i < reached
          const current = i === index
          const passed = i < index
          const broken = i === brokenIndex && index >= brokenIndex
          const slow = s.id === slowId
          const linkDone = i < index
          const linkBroken = i === brokenIndex && index >= brokenIndex
          return (
            <li key={s.id} className="relative pb-4 last:pb-0 lg:pb-0">
              {i < STAGES.length - 1 && (
                <span
                  aria-hidden
                  className={cn(
                    'absolute left-[21px] top-12 bottom-1 w-0.5 overflow-hidden rounded-full lg:left-[calc(50%_+_26px)] lg:right-[calc(-50%_+_26px)] lg:top-[21px] lg:bottom-auto lg:h-0.5 lg:w-auto',
                    linkBroken ? 'bg-transparent' : 'bg-line-strong',
                  )}
                >
                  {linkBroken ? (
                    <span className="block size-full border-l-2 border-dashed border-danger lg:border-l-0 lg:border-t-2" />
                  ) : (
                    <span
                      className={cn(
                        'block size-full origin-top bg-success lg:origin-left',
                        !calm && 'transition-transform duration-300 ease-out',
                        linkDone ? 'scale-100' : 'scale-y-0 lg:scale-x-0 lg:scale-y-100',
                      )}
                    />
                  )}
                </span>
              )}
              <button
                ref={(el) => {
                  refs.current[i] = el
                }}
                type="button"
                disabled={!reachable}
                onClick={() => go(i)}
                onKeyDown={(e) => onKey(e, i)}
                aria-current={current ? 'step' : undefined}
                aria-label={`Stage ${BADGE[s.id]}: ${s.name}${broken ? ', the chain breaks here' : passed ? ', done' : !reachable ? ', never reached' : ''}`}
                className="group relative flex w-full items-start gap-3 rounded-lg p-0 text-left disabled:cursor-not-allowed lg:flex-col lg:items-center lg:text-center"
              >
                <span
                  className={cn(
                    'relative z-10 grid size-11 shrink-0 place-items-center rounded-full border font-mono text-sm transition-colors duration-200',
                    broken
                      ? 'border-danger bg-danger-soft text-danger'
                      : current
                        ? 'border-accent bg-accent text-accent-ink shadow-[0_0_0_4px_var(--accent-soft)]'
                        : passed
                          ? 'border-success/50 bg-success-soft text-success'
                          : reachable
                            ? 'border-line-strong bg-surface text-ink-muted group-hover:border-accent'
                            : 'border-dashed border-line bg-surface text-ink-faint opacity-60',
                  )}
                >
                  {broken ? (
                    <X className="size-5" aria-hidden />
                  ) : passed ? (
                    <Check className="size-4" aria-hidden />
                  ) : (
                    BADGE[s.id]
                  )}
                  {current &&
                    !broken &&
                    (calm ? (
                      <span className="absolute -inset-1.5 rounded-full border border-accent" aria-hidden />
                    ) : (
                      <motion.span
                        layoutId="boot-baton"
                        className="absolute -inset-1.5 rounded-full border border-accent"
                        transition={{ type: 'spring', stiffness: 380, damping: 32 }}
                        aria-hidden
                      />
                    ))}
                  {slow && (
                    <Timer
                      className="absolute -right-1 -top-1 size-4 rounded-full bg-surface text-danger"
                      aria-hidden
                    />
                  )}
                </span>
                <span className="min-w-0 pt-1 lg:pt-2">
                  <span
                    className={cn(
                      'block text-sm font-medium',
                      current ? 'text-ink' : reachable ? 'text-ink-muted' : 'text-ink-faint',
                    )}
                  >
                    {s.short}
                  </span>
                  <span className="block text-xs text-ink-faint lg:hidden">{s.sub}</span>
                </span>
              </button>
            </li>
          )
        })}
      </ol>
    </div>
  )
}

function StagePanel({
  stage,
  next,
  mode,
  onBreak,
}: {
  stage: Stage
  next: Stage | undefined
  mode: Mode
  onBreak(id: string): void
}) {
  const calm = useCalmMotion()
  const fails = failuresAt(stage.id)
  return (
    <div className="min-h-[26rem]">
      <AnimatePresence mode="wait" initial={false}>
        <motion.article
          key={stage.id}
          initial={calm ? false : { opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={calm ? { opacity: 0, transition: { duration: 0 } } : { opacity: 0, y: -6 }}
          transition={{ duration: calm ? 0 : 0.2 }}
          className="grid gap-6 md:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]"
          aria-label={`Stage ${BADGE[stage.id]}: ${stage.name}`}
        >
          <div className="grid content-start gap-4">
            <header>
              <p className="eyebrow">Stage {stage.lessonStage} in the lesson</p>
              <h2 className="mt-1 font-display text-2xl font-semibold leading-tight">{stage.name}</h2>
              <p className="text-sm text-ink-muted">{stage.sub}</p>
            </header>
            <section>
              <h3 className="eyebrow mb-1">Job</h3>
              <p className="leading-relaxed">{stage.job}</p>
              {stage.details.length > 0 && (
                <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-ink-muted">
                  {stage.details.map((d) => (
                    <li key={d}>{d}</li>
                  ))}
                </ul>
              )}
            </section>
            <div className="grid gap-3 sm:grid-cols-2">
              <section className="rounded-lg border border-line bg-surface-2 p-3">
                <h3 className="eyebrow mb-1">Limit</h3>
                <p className="text-sm text-ink-muted">
                  {stage.limit ?? 'The lesson names no limit here: this stage finishes the job.'}
                </p>
              </section>
              <section className="rounded-lg border border-accent/30 bg-accent-soft p-3">
                <h3 className="eyebrow mb-1 inline-flex items-center gap-1.5">
                  Hands to {next ? next.short : 'you'} <ArrowRight className="size-3.5" aria-hidden />
                </h3>
                <p className="text-sm text-ink">{stage.handsOff ?? 'The machine is ready for use.'}</p>
              </section>
            </div>
          </div>
          <div className="grid content-start gap-4">
            <section>
              <h3 className="eyebrow mb-1">In the restaurant story</h3>
              <p className="border-l-2 border-line-strong pl-3 font-display text-[1.05rem] italic leading-snug text-ink-muted">
                {stage.story}
              </p>
            </section>
            <section>
              <h3 className="eyebrow mb-1.5">Inspect it</h3>
              {stage.inspect.length ? (
                <ul className="grid gap-1.5">
                  {stage.inspect.map((c) => (
                    <li key={c.cmd} className="rounded-md border border-line bg-surface-2 px-2.5 py-1.5">
                      <code className="block break-all text-[0.78rem] text-ink">
                        <span className="text-accent">$ </span>
                        {c.cmd}
                      </code>
                      <span className="text-xs text-ink-faint">{c.what}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-ink-faint">
                  Nothing to inspect yet: no operating system is running.
                </p>
              )}
            </section>
            <section>
              <h3 className="eyebrow mb-1.5">What typically fails here</h3>
              {fails.length ? (
                <ul className="grid gap-1.5">
                  {fails.map((f) => (
                    <li key={f.id}>
                      <button
                        type="button"
                        onClick={() => onBreak(f.id)}
                        className="w-full rounded-md border border-danger/25 px-2.5 py-1.5 text-left text-sm text-ink hover:bg-danger-soft"
                      >
                        {f.symptom}
                        <span className="block text-xs text-ink-faint">
                          {mode === 'break' ? 'Show this failure' : 'Break the chain here'}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-ink-faint">
                  The lesson’s failure table has no entry for this stage.
                </p>
              )}
            </section>
          </div>
        </motion.article>
      </AnimatePresence>
    </div>
  )
}

function FailurePanel({ failure, stage }: { failure: Failure; stage: Stage }) {
  const calm = useCalmMotion()
  return (
    <motion.article
      key={failure.id}
      initial={calm ? false : { opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: calm ? 0 : 0.22 }}
      className="grid min-h-[26rem] content-start gap-5 md:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]"
      aria-label="What you would see"
    >
      <div className="grid content-start gap-3">
        <p className="eyebrow text-danger">
          {failure.kind === 'slow' ? 'The chain holds, slowly' : `The chain breaks at ${stage.name}`}
        </p>
        <h2 className="font-display text-2xl font-semibold leading-tight">{failure.symptom}</h2>
        <div
          className="rounded-lg border border-line bg-term-bg p-4 font-mono text-[0.8rem] leading-relaxed text-term-ink"
          role="img"
          aria-label={`Simulated screen: ${failure.screen.join(' ') || failure.symptom}`}
        >
          <p className="mb-2 font-sans text-[0.65rem] uppercase tracking-[0.14em] opacity-60">
            Simulated screen
          </p>
          {failure.screen.length ? (
            failure.screen.map((l, i) => (
              <p key={i} className="min-h-[1.3em] whitespace-pre-wrap break-words">
                {l}
              </p>
            ))
          ) : (
            <p className="font-sans italic opacity-75">
              {failure.kind === 'slow'
                ? 'The login prompt appears, much later than it should.'
                : 'The lesson describes this in words: the new kernel misbehaves or does not boot.'}
            </p>
          )}
        </div>
        <p className="text-xs text-ink-faint">
          The wording varies between versions, so treat this text as typical (Lesson 1.2, section 8).
        </p>
      </div>
      <dl className="grid content-start gap-3">
        <div className="rounded-lg border border-line p-3">
          <dt className="eyebrow mb-1">Stage in the lesson’s table</dt>
          <dd className="text-sm">{failure.lessonStageLabel}</dd>
        </div>
        <div className="rounded-lg border border-line p-3">
          <dt className="eyebrow mb-1">Usual cause</dt>
          <dd className="text-sm">{failure.cause}</dd>
        </div>
        <div className="rounded-lg border border-accent/30 bg-accent-soft p-3">
          <dt className="eyebrow mb-1">First move</dt>
          <dd className="text-sm">{failure.firstMove}</dd>
        </div>
        <div className="rounded-lg border border-line p-3">
          <dt className="eyebrow mb-1">Why this stage</dt>
          <dd className="text-sm text-ink-muted">
            Boot is a chain, so the last thing you see tells you which link broke.{' '}
            {stage.limit ? `This stage’s limit: ${stage.limit}` : `This stage’s job: ${stage.job}`}
          </dd>
        </div>
      </dl>
    </motion.article>
  )
}

function Aside({ stage, failure }: { stage: Stage; failure: Failure | null }) {
  return (
    <div className="grid grid-cols-1 gap-5">
      <div>
        <p className="eyebrow mb-2">The one big idea</p>
        <p className="text-ink-muted">
          Boot is a <span className="text-ink">chain</span>. Each stage is only clever enough to load the
          next, cleverer one. Every stage has a <span className="text-ink">job</span> and a{' '}
          <span className="text-ink">limit</span>, and the limit is the reason the next stage exists.
        </p>
      </div>
      <div>
        <p className="eyebrow mb-2">systemd-analyze (illustrative)</p>
        <pre
          tabIndex={0}
          aria-label="systemd-analyze output (illustrative)"
          className="overflow-x-auto rounded-md border border-line bg-surface-2 p-2.5 font-mono text-[0.68rem] leading-relaxed text-ink"
        >
          {ANALYZE_LINES.join('\n')}
        </pre>
        <TimingBar part={stage.timing} />
      </div>
      {failure ? (
        <p className="rounded-md border border-line bg-surface-2 p-3 text-xs text-ink-muted">
          Breaking at <span className="text-ink">{failure.lessonStageLabel}</span>. Step forward: the stages
          before it hand over normally, and nothing after it ever runs.
        </p>
      ) : (
        <p className="rounded-md border border-line bg-surface-2 p-3 text-xs text-ink-muted">
          A container skips this whole chain: it is just a process on the host’s running kernel. A VM,
          including a cloud instance, boots through every stage.
        </p>
      )}
    </div>
  )
}

function TimingBar({ part }: { part: Stage['timing'] }) {
  return (
    <figure className="mt-3">
      <div
        className="flex h-5 overflow-hidden rounded-md border border-line"
        role="img"
        aria-label={`Boot time split: ${TIMING_PARTS.map((p) => `${p} ${ANALYZE[p]} s`).join(', ')}. ${part ? `This stage counts towards ${part}.` : 'This stage is not timed.'}`}
      >
        {TIMING_PARTS.map((p, i) => (
          <div
            key={p}
            className={cn(
              'h-full border-r border-surface transition-opacity duration-200 last:border-r-0',
              part && part !== p && 'opacity-35',
            )}
            style={{ width: `${(ANALYZE[p] / ANALYZE_TOTAL) * 100}%`, background: series(i) }}
          />
        ))}
      </div>
      <figcaption className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1 text-[0.72rem] text-ink-muted">
        {TIMING_PARTS.map((p, i) => (
          <span
            key={p}
            className={cn('inline-flex items-center gap-1.5', part === p && 'font-semibold text-ink')}
          >
            <span
              className="inline-block size-2.5 rounded-sm"
              style={{ background: series(i) }}
              aria-hidden
            />
            {i + 1}. {p} {ANALYZE[p]} s
          </span>
        ))}
      </figcaption>
    </figure>
  )
}
