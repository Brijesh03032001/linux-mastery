import { useMemo, useState, type ReactNode } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { meta } from './meta'
import {
  availableActions,
  blockOnIo,
  closeTerminal,
  exitNormally,
  flattenTree,
  forkExecSteps,
  initialWorld,
  ioReturns,
  isAlive,
  JOB_TEMPLATES,
  label,
  parentCallsWait,
  SCENARIOS,
  sendSignal,
  startJob as startJobModel,
  SIGNAL_INFO,
  SIGNALS,
  STATE_INFO,
  STATES,
  type ForkDemo,
  type ForkStep,
  type LogEvent,
  type Outcome,
  type Proc,
  type ProcState,
  type World,
} from './model'
import {
  LiveRegion,
  markerPath,
  series,
  SimulatorFrame,
  Transport,
  useCalmMotion,
  useTimeline,
  type Marker,
} from '../kit'
import { Button } from '@/components/ui/button'
import { Segmented } from '@/components/ui/segmented'
import { cn } from '@/lib/utils'

type View = 'fork' | 'signals'

const STATE_STYLE: Record<ProcState, { color: string; shape: Marker; hollow?: boolean }> = {
  R: { color: series(1), shape: 'circle' },
  S: { color: series(2), shape: 'circle', hollow: true },
  D: { color: series(5), shape: 'diamond' },
  T: { color: series(6), shape: 'square' },
  Z: { color: 'var(--ink-faint)', shape: 'triangle' },
}

export default function ProcessSignalsSimulator() {
  const [view, setView] = useState<View>('fork')
  const [demo, setDemo] = useState<ForkDemo>('cat')
  const steps = useMemo(() => forkExecSteps(demo), [demo])
  const t = useTimeline(steps.length, { intervalMs: 1400 })
  const step = steps[t.index]!

  const [world, setWorld] = useState<World>(initialWorld)
  const [events, setEvents] = useState<LogEvent[]>([])
  const [selected, setSelected] = useState<number>(2160)
  const [scenario, setScenario] = useState<string | null>(null)
  const [announce, setAnnounce] = useState('')

  const apply = (o: Outcome) => {
    setWorld(o.world)
    setEvents(o.events)
    setAnnounce(o.events.map((e) => e.text).join(' '))
  }
  const reset = (focus?: number) => {
    setWorld(initialWorld())
    setEvents([])
    if (focus != null) setSelected(focus)
    setAnnounce('The process tree is reset.')
  }

  const sel = world.procs.find((p) => p.pid === selected)
  const actions = availableActions(world, selected)
  const shellAlive = world.procs.some((p) => p.isShell && p.state === 'S')
  const sessionAlive = world.procs.some((p) => p.ptyFor != null && isAlive(p))

  return (
    <SimulatorFrame
      meta={meta}
      timeline={view === 'fork' ? t : undefined}
      simplifications={[
        'PIDs are illustrative. Real PIDs depend on what else has run since boot.',
        'OpenSSH runs one or more processes per connection, and their names differ between versions. One box stands for your connection.',
        'Each program’s signal handlers are reduced to what it does with these six signals. Real programs may handle more.',
        'All jobs run in the background, so the terminal’s foreground process group is the shell itself.',
        'Linux also has a “killable” wait (still shown as D) that does end on SIGKILL. The lesson’s rule, used here, describes the classic uninterruptible wait.',
        'When the kernel signals a whole process group, members are handled one after another here; in reality they are signalled together.',
        'Threads, the I state (idle kernel threads), ptrace stops and Ctrl+Z (SIGTSTP) are not modelled.',
      ]}
      controls={
        <div className="grid w-full gap-4">
          <div className="flex flex-wrap items-center gap-3">
            <Segmented
              label="View"
              value={view}
              onChange={(v) => setView(v)}
              options={[
                { value: 'fork', label: 'fork, exec, wait' },
                { value: 'signals', label: 'Signals playground' },
              ]}
            />
            {view === 'fork' && (
              <Segmented
                size="sm"
                label="Command"
                value={demo}
                onChange={(v) => {
                  setDemo(v)
                  t.reset()
                }}
                options={[
                  { value: 'cat', label: 'cat /etc/hostname' },
                  { value: 'cd', label: 'cd /tmp (builtin)' },
                ]}
              />
            )}
          </div>
          {view === 'fork' ? (
            <Transport t={t} labels={steps.map((s) => s.title)} className="w-full" />
          ) : (
            <div className="grid gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-sm text-ink-muted">Scenarios</span>
                {SCENARIOS.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    aria-pressed={scenario === s.id}
                    onClick={() => {
                      setScenario(s.id)
                      reset(s.focus)
                    }}
                    className={cn(
                      'rounded-full border px-3 py-1 text-xs transition-colors',
                      scenario === s.id
                        ? 'border-accent bg-accent-soft text-accent'
                        : 'border-line text-ink-muted hover:text-ink',
                    )}
                  >
                    {s.label}
                  </button>
                ))}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Button size="sm" variant="outline" onClick={() => reset()}>
                  Reset tree
                </Button>
                <Button
                  size="sm"
                  variant="danger"
                  disabled={!sessionAlive}
                  onClick={() => apply(closeTerminal(world))}
                >
                  Close the terminal
                </Button>
                <span className="ml-1 text-sm text-ink-muted">Start a job:</span>
                {JOB_TEMPLATES.map((j) => (
                  <Button
                    key={j.id}
                    size="sm"
                    variant="ghost"
                    disabled={!shellAlive}
                    title={j.label}
                    aria-label={`Run ${j.command} in bash. ${j.label}`}
                    onClick={() => apply(startJobAndSelect(world, j.id, setSelected))}
                    className="font-mono text-xs"
                  >
                    {j.command}
                  </Button>
                ))}
              </div>
            </div>
          )}
        </div>
      }
      aside={
        view === 'fork' ? (
          <ForkAside step={step} index={t.index} count={steps.length} />
        ) : (
          <SignalAside
            proc={sel}
            world={world}
            scenarioHint={SCENARIOS.find((s) => s.id === scenario)?.hint}
          />
        )
      }
    >
      <LiveRegion
        message={
          view === 'fork' ? `Step ${t.index + 1} of ${steps.length}: ${step.title}. ${step.note}` : announce
        }
      />
      {view === 'fork' ? (
        <ForkStage step={step} />
      ) : (
        <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,0.9fr)]">
          <div className="grid content-start gap-3">
            <p className="eyebrow">Process tree (select one)</p>
            <ProcessTree world={world} selected={selected} onSelect={setSelected} />
            <StateLegend />
          </div>
          <div className="grid content-start gap-4">
            <ActionPanel
              proc={sel}
              selected={selected}
              actions={actions}
              onSignal={(s) => apply(sendSignal(world, selected, s))}
              onBlock={() => apply(blockOnIo(world, selected))}
              onUnblock={() => apply(ioReturns(world, selected))}
              onExit={() => apply(exitNormally(world, selected))}
              onFix={() => apply(parentCallsWait(world, selected))}
            />
            <EventLog events={events} leftovers={world.leftovers} terminal={world.terminal} />
          </div>
        </div>
      )}
    </SimulatorFrame>
  )
}

function startJobAndSelect(
  w: World,
  id: (typeof JOB_TEMPLATES)[number]['id'],
  select: (pid: number) => void,
): Outcome {
  const o = startJobModel(w, id)
  const fresh = o.world.procs.find((p) => !w.procs.some((q) => q.pid === p.pid))
  if (fresh) select(fresh.pid)
  return o
}

// ---------------------------------------------------------------------------------------------

function StateGlyph({ state, size = 14 }: { state: ProcState; size?: number }) {
  const s = STATE_STYLE[state]
  const r = size / 2 - 2
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden className="shrink-0">
      <path
        d={markerPath(s.shape, size / 2, size / 2, s.shape === 'diamond' ? r * 0.85 : r)}
        fill={s.hollow ? 'none' : s.color}
        stroke={s.color}
        strokeWidth={s.hollow ? 1.6 : 1}
      />
    </svg>
  )
}

function StateBadge({ state }: { state: ProcState }) {
  return (
    <span
      className="inline-flex items-center gap-1 rounded border border-line bg-surface-2 px-1.5 py-0.5 font-mono text-[0.7rem] text-ink"
      title={STATE_INFO[state].name}
    >
      <StateGlyph state={state} size={12} />
      {state}
    </span>
  )
}

function StateLegend() {
  return (
    <ul
      className="mt-1 flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-ink-muted"
      aria-label="Process state legend"
    >
      {STATES.map((s) => (
        <li key={s} className="inline-flex items-center gap-1.5">
          <StateGlyph state={s} size={12} />
          <span className="font-mono text-ink">{s}</span> {STATE_INFO[s].name}
        </li>
      ))}
    </ul>
  )
}

// ---------------------------------------------------------------------------------------------
// fork / exec / wait view

function ForkStage({ step }: { step: ForkStep }) {
  const calm = useCalmMotion()
  const depth = (pid: number): number => {
    const p = step.procs.find((x) => x.pid === pid)
    return p && p.ppid ? 1 + depth(p.ppid) : 0
  }
  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <div>
        <p className="eyebrow mb-3">Processes</p>
        <ul className="grid min-h-[16.5rem] content-start gap-1.5" aria-label="Process tree at this step">
          <AnimatePresence initial={false}>
            {step.procs.map((p) => {
              const active = p.pid === step.active
              return (
                <motion.li
                  key={p.pid}
                  layout={!calm}
                  initial={calm ? false : { opacity: 0, x: -12 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={calm ? { opacity: 0, transition: { duration: 0 } } : { opacity: 0, x: 12 }}
                  transition={{ type: 'spring', stiffness: 260, damping: 28 }}
                  style={{ paddingLeft: `${depth(p.pid) * 1.1}rem` }}
                  className="relative"
                >
                  <div
                    className={cn(
                      'flex min-h-11 items-center gap-2 rounded-md border px-3 py-1.5 transition-colors duration-200',
                      active ? 'border-accent bg-accent-soft' : 'border-line bg-surface-2',
                      p.state === 'Z' && 'border-dashed',
                    )}
                    aria-current={active ? 'step' : undefined}
                  >
                    {depth(p.pid) > 0 && (
                      <span className="font-mono text-ink-muted" aria-hidden>
                        └
                      </span>
                    )}
                    <StateBadge state={p.state} />
                    <span className="relative inline-flex min-w-12 font-mono text-sm text-ink">
                      <AnimatePresence mode="popLayout" initial={false}>
                        <motion.span
                          key={p.name}
                          initial={calm ? false : { opacity: 0, y: -8 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={calm ? { opacity: 0, transition: { duration: 0 } } : { opacity: 0, y: 8 }}
                          transition={{ duration: 0.22 }}
                        >
                          {p.name}
                        </motion.span>
                      </AnimatePresence>
                    </span>
                    <span className="font-mono text-xs text-ink-muted">PID {p.pid}</span>
                    <span className="hidden font-mono text-xs text-ink-muted sm:inline">PPID {p.ppid}</span>
                    {p.note && <span className="ml-auto truncate text-xs text-ink-muted">{p.note}</span>}
                  </div>
                </motion.li>
              )
            })}
          </AnimatePresence>
        </ul>
        <p className="mt-3 text-xs text-ink-muted">PIDs are illustrative.</p>
      </div>
      <div className="grid content-start gap-4">
        <div>
          <p className="eyebrow mb-2">System call</p>
          <div className="flex min-h-10 items-center rounded-md border border-line bg-surface-2 px-3 font-mono text-sm text-ink">
            {step.syscall ?? <span className="text-ink-muted">none in this step</span>}
          </div>
        </div>
        <div>
          <p className="eyebrow mb-2">Terminal (simulated)</p>
          <pre
            tabIndex={0}
            className="min-h-32 overflow-x-auto rounded-md bg-term-bg p-3 font-mono text-sm leading-relaxed text-term-ink"
          >
            {step.terminal.join('\n')}
          </pre>
        </div>
      </div>
    </div>
  )
}

function ForkAside({ step, index, count }: { step: ForkStep; index: number; count: number }) {
  return (
    <div className="grid gap-5">
      <div>
        <p className="eyebrow mb-2">
          Step {index + 1} of {count}
        </p>
        <p className="font-display text-lg leading-snug">{step.title}</p>
        <p className="mt-2 min-h-[7.5rem] text-ink-muted">{step.note}</p>
      </div>
      <div className="grid gap-2 text-ink-muted">
        <p className="eyebrow">The three calls</p>
        <p>
          <span className="font-mono text-ink">fork</span> copies the calling process: same point, new PID.
        </p>
        <p>
          <span className="font-mono text-ink">exec</span> replaces the program: same PID, new code.
        </p>
        <p>
          <span className="font-mono text-ink">wait</span> lets the parent collect the child’s exit status.
        </p>
      </div>
    </div>
  )
}

// ---------------------------------------------------------------------------------------------
// Signals playground

function ProcessTree({
  world,
  selected,
  onSelect,
}: {
  world: World
  selected: number
  onSelect(pid: number): void
}) {
  const calm = useCalmMotion()
  const rows = flattenTree(world)
  return (
    <ul className="grid min-h-[28rem] content-start gap-1.5" aria-label="Processes">
      <AnimatePresence initial={false}>
        {rows.map(({ proc: p, depth }) => {
          const isSel = p.pid === selected
          return (
            <motion.li
              key={p.pid}
              layout={!calm}
              initial={calm ? false : { opacity: 0, x: -10 }}
              animate={{ opacity: 1, x: 0 }}
              exit={
                calm
                  ? { opacity: 0, transition: { duration: 0 } }
                  : { opacity: 0, x: 10, transition: { duration: 0.2 } }
              }
              transition={{ type: 'spring', stiffness: 300, damping: 30 }}
              style={{ paddingLeft: `${Math.min(depth, 5) * 0.9}rem` }}
            >
              <button
                type="button"
                onClick={() => onSelect(p.pid)}
                aria-pressed={isSel}
                aria-label={`${p.name}, PID ${p.pid}, parent ${p.ppid}, state ${p.state} ${STATE_INFO[p.state].name}${p.adopted ? ', re-parented to PID 1' : ''}${p.pending.length ? `, pending ${p.pending.map((s) => 'SIG' + s).join(' ')}` : ''}`}
                className={cn(
                  'flex min-h-11 w-full items-center gap-2 rounded-md border px-2.5 py-1.5 text-left transition-colors duration-150',
                  isSel
                    ? 'border-accent bg-accent-soft'
                    : 'border-line bg-surface-2 hover:border-line-strong',
                  p.state === 'Z' && 'border-dashed',
                )}
              >
                {depth > 0 && (
                  <span className="font-mono text-ink-muted" aria-hidden>
                    └
                  </span>
                )}
                <StateBadge state={p.state} />
                <span className="font-mono text-sm text-ink">{p.name}</span>
                <span className="font-mono text-xs text-ink-muted">{p.pid}</span>
                <span className="ml-auto flex flex-wrap items-center justify-end gap-1">
                  {p.job != null && <Tag>job [{p.job}]</Tag>}
                  {p.adopted && <Tag tone="info">adopted by 1</Tag>}
                  {p.pending.length > 0 && <Tag tone="danger">pending {p.pending.join(', ')}</Tag>}
                  {p.state === 'Z' && <Tag>defunct</Tag>}
                </span>
              </button>
            </motion.li>
          )
        })}
      </AnimatePresence>
    </ul>
  )
}

function Tag({ children, tone }: { children: ReactNode; tone?: 'info' | 'danger' }) {
  return (
    <span
      className={cn(
        'rounded-full border px-1.5 py-px font-mono text-[0.65rem] leading-4',
        tone === 'info'
          ? 'border-info/30 bg-info-soft text-info'
          : tone === 'danger'
            ? 'border-danger/30 bg-danger-soft text-danger'
            : 'border-line text-ink-muted',
      )}
    >
      {children}
    </span>
  )
}

function ActionPanel({
  proc,
  selected,
  actions,
  onSignal,
  onBlock,
  onUnblock,
  onExit,
  onFix,
}: {
  proc: Proc | undefined
  selected: number
  actions: ReturnType<typeof availableActions>
  onSignal(s: (typeof SIGNALS)[number]): void
  onBlock(): void
  onUnblock(): void
  onExit(): void
  onFix(): void
}) {
  return (
    <div className="rounded-lg border border-line bg-surface-2 p-3">
      <p className="eyebrow mb-2">
        {proc ? (
          <>
            Send a signal to <span className="text-ink">{label(proc)}</span>
          </>
        ) : (
          <>PID {selected} no longer exists</>
        )}
      </p>
      <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-6" role="group" aria-label="Signals">
        {SIGNALS.map((s) => {
          const info = SIGNAL_INFO[s]
          return (
            <Button
              key={s}
              size="sm"
              variant={s === 'KILL' ? 'danger' : 'secondary'}
              disabled={!proc || !actions.signals}
              onClick={() => onSignal(s)}
              title={`${info.meaning}. ${info.catchable ? 'Can be caught.' : 'Cannot be caught.'}`}
              aria-label={
                proc ? `Send SIG${s} (${info.number}) to ${label(proc)}. ${info.meaning}.` : `SIG${s}`
              }
              className="h-auto flex-col gap-0 px-1 py-1.5 font-mono"
            >
              <span>{s}</span>
              <span className="text-[0.65rem] text-ink-muted">{info.number}</span>
            </Button>
          )
        })}
      </div>
      {proc?.init && <p className="mt-2 text-xs text-ink-muted">PID 1 is protected in this simulation.</p>}
      <div className="mt-3 flex flex-wrap gap-1.5">
        {actions.block && (
          <Button size="sm" variant="outline" onClick={onBlock}>
            NFS server hangs (enter D)
          </Button>
        )}
        {actions.unblock && (
          <Button size="sm" variant="success" onClick={onUnblock}>
            I/O returns
          </Button>
        )}
        {actions.exit && (
          <Button size="sm" variant="outline" onClick={onExit}>
            Finish: exit(0)
          </Button>
        )}
        {actions.fixParent && (
          <Button size="sm" variant="success" onClick={onFix}>
            Fix the parent: call wait()
          </Button>
        )}
      </div>
    </div>
  )
}

const EVENT_STYLE: Record<LogEvent['kind'], string> = {
  signal: 'text-accent',
  handler: 'text-success',
  state: 'text-info',
  exit: 'text-danger',
  reap: 'text-success',
  reparent: 'text-info',
  info: 'text-ink-muted',
  warn: 'text-danger',
  fork: 'text-info',
  exec: 'text-info',
}

function EventLog({
  events,
  leftovers,
  terminal,
}: {
  events: LogEvent[]
  leftovers: string[]
  terminal: string[]
}) {
  const calm = useCalmMotion()
  return (
    <div className="grid gap-3">
      <div>
        <p className="eyebrow mb-2">What happened</p>
        <ol
          tabIndex={0}
          className="grid max-h-80 min-h-40 content-start gap-1.5 overflow-y-auto rounded-md border border-line p-3 text-sm"
          aria-label="Events from the last action"
        >
          {events.length === 0 && <li className="text-ink-muted">Select a process and send it a signal.</li>}
          {events.map((e, i) => (
            <motion.li
              key={`${i}-${e.text}`}
              initial={calm ? false : { opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.18, delay: calm ? 0 : Math.min(i * 0.05, 0.6) }}
              className={cn('leading-snug', EVENT_STYLE[e.kind], e.text.startsWith('$ ') && 'font-mono')}
            >
              {e.text}
            </motion.li>
          ))}
        </ol>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <p className="eyebrow mb-1.5">Shell output</p>
          <pre
            tabIndex={0}
            className="h-24 overflow-y-auto rounded-md bg-term-bg p-2.5 font-mono text-xs leading-relaxed text-term-ink"
          >
            {terminal.slice(-6).join('\n')}
          </pre>
        </div>
        <div>
          <p className="eyebrow mb-1.5">Left behind</p>
          <div className="h-24 rounded-md border border-line p-2.5 font-mono text-xs">
            {leftovers.length ? (
              leftovers.map((f, i) => (
                <p key={`${f}-${i}`} className="text-danger">
                  {f}
                </p>
              ))
            ) : (
              <p className="font-sans text-ink-muted">Nothing. Cleanup handlers ran.</p>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

function SignalAside({
  proc,
  world,
  scenarioHint,
}: {
  proc: Proc | undefined
  world: World
  scenarioHint?: string
}) {
  const parent = proc ? world.procs.find((p) => p.pid === proc.ppid) : undefined
  return (
    <div className="grid gap-5">
      {scenarioHint && (
        <p className="rounded-md border border-accent/30 bg-accent-soft p-3 text-xs text-ink">
          {scenarioHint}
        </p>
      )}
      {proc ? (
        <div>
          <p className="eyebrow mb-2">Selected</p>
          <p className="font-display text-lg leading-snug">
            {proc.name} <span className="font-mono text-sm text-ink-muted">PID {proc.pid}</span>
          </p>
          <p className="mt-1 font-mono text-xs text-ink-muted">{proc.cmd}</p>
          <p className="mt-2 text-ink-muted">{proc.role}</p>
          <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-xs">
            <dt className="text-ink-muted">PPID</dt>
            <dd className="font-mono">
              {proc.ppid}
              {parent ? ` (${parent.name})` : ''}
            </dd>
            <dt className="text-ink-muted">State</dt>
            <dd>
              <span className="font-mono">{proc.state}</span> {STATE_INFO[proc.state].name}
              {proc.exit ? `: ${proc.exit}` : ''}
            </dd>
            <dt className="text-ink-muted">Handlers</dt>
            <dd>
              {Object.keys(proc.handlers).length
                ? Object.entries(proc.handlers)
                    .map(([s, d]) => `${s}: ${d === 'ignore' ? 'ignored' : d?.replace('-', ' ')}`)
                    .join(', ')
                : 'none (default actions)'}
            </dd>
          </dl>
          <p className="mt-2 text-xs text-ink-muted">{STATE_INFO[proc.state].note}</p>
        </div>
      ) : (
        <p className="text-ink-muted">The selected process no longer exists. Pick another one in the tree.</p>
      )}
      <div>
        <p className="eyebrow mb-2">Signals (Linux numbers)</p>
        <table className="w-full text-xs">
          <thead>
            <tr className="text-left text-ink-muted">
              <th scope="col" className="font-normal">
                Signal
              </th>
              <th scope="col" className="font-normal">
                No.
              </th>
              <th scope="col" className="font-normal">
                Catchable
              </th>
            </tr>
          </thead>
          <tbody>
            {SIGNALS.map((s) => (
              <tr key={s} className="border-t border-line">
                <td className="py-1 font-mono">SIG{s}</td>
                <td className="font-mono tabular-nums">{SIGNAL_INFO[s].number}</td>
                <td className={SIGNAL_INFO[s].catchable ? 'text-ink-muted' : 'font-semibold text-danger'}>
                  {SIGNAL_INFO[s].catchable ? 'Yes' : 'No'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="mt-2 text-xs text-ink-muted">
          Try TERM first, wait, and use KILL as a last resort. Numbers differ on other systems, so use names:{' '}
          <span className="font-mono">kill -TERM</span>.
        </p>
      </div>
    </div>
  )
}
