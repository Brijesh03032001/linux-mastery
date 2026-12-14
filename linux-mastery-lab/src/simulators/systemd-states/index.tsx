import { useEffect, useMemo, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { Ban, File, Link, Power } from 'lucide-react'
import { meta } from './meta'
import {
  activeLine,
  changedOnDisk,
  commandLabel,
  eventsFor,
  FILE_EDGES,
  fileState,
  fsEntries,
  QUERIES,
  run,
  RUNTIME_EDGES,
  SCENARIOS,
  statusLines,
  threeQuestions,
  unitArg,
  unitDef,
  unitState,
  VERBS,
  type Command,
  type EventKind,
  type Step,
  type UnitDef,
  type UnitState,
  type Verb,
  type World,
} from './model'
import { FILE_BENDS, FILE_NODES, RUNTIME_BENDS, RUNTIME_NODES, StateDiagram } from './StateDiagram'
import { LiveRegion, SimulatorFrame, Transport, useCalmMotion, useTimeline } from '../kit'
import { Segmented } from '@/components/ui/segmented'
import { cn } from '@/lib/utils'

const runtimeEdges = RUNTIME_EDGES.map((e) => ({ ...e, bend: RUNTIME_BENDS[e.id] ?? 0 }))
const fileEdges = FILE_EDGES.map((e) => ({ ...e, bend: FILE_BENDS[e.id] ?? 0 }))
const scenarioById = (id: string) => SCENARIOS.find((s) => s.id === id) ?? SCENARIOS[0]!

export default function SystemdStatesSimulator() {
  const [scenarioId, setScenarioId] = useState(SCENARIOS[0]!.id)
  const scenario = scenarioById(scenarioId)
  const [history, setHistory] = useState<Command[]>(scenario.script)
  const [focus, setFocus] = useState(scenario.focus)
  const { steps } = useMemo(() => run(scenario.world, history), [scenario, history])
  const t = useTimeline(steps.length + 1, { intervalMs: 1700 })
  const [pendingSeek, setPendingSeek] = useState<number | null>(null)

  // After a command is appended, jump to it once the timeline knows about the new step.
  useEffect(() => {
    if (pendingSeek !== null && pendingSeek < t.count) {
      t.seek(pendingSeek)
      setPendingSeek(null)
    }
  }, [pendingSeek, t])

  const step: Step | undefined = t.index > 0 ? steps[t.index - 1] : undefined
  const world: World = step?.world ?? scenario.world
  const def = unitDef(world, focus)
  const state = unitState(world, focus)

  const issue = (cmd: Command) => {
    const next = [...history.slice(0, t.index), cmd]
    setHistory(next)
    setPendingSeek(next.length)
  }
  const loadScenario = (id: string) => {
    const s = scenarioById(id)
    setScenarioId(id)
    setHistory(s.script)
    setFocus(s.focus)
    t.reset()
  }

  const events = useMemo(() => {
    const list: { kind: EventKind; unit?: string }[] = eventsFor(world, focus).map((kind) => ({
      kind,
      unit: kind === 'reboot' ? undefined : focus,
    }))
    for (const u of world.units) if (u.activates === focus) list.push({ kind: 'trigger', unit: u.name })
    return list
  }, [world, focus])

  const queries = QUERIES.filter((q) =>
    q === 'show-env' ? !!def.env : q === 'journal' ? def.kind === 'service' : true,
  )
  const labels = ['Initial state', ...steps.map((s) => s.label)]
  const q = threeQuestions(world, focus)

  return (
    <SimulatorFrame
      meta={meta}
      timeline={t}
      simplifications={[
        'One machine, a few units, and only the Loaded: and Active: lines of systemctl status. Where systemctl’s wording differs between versions, the output is described in words (italic) instead of quoted.',
        'The units have no Restart= policy, so a crash leaves them failed. With Restart=on-failure systemd would start a crashed service again (Lesson 6.1).',
        'Stopping is instant here. A real stop sends SIGTERM and waits (90 seconds by default) before SIGKILL.',
        'Boot simply starts every unit with a .wants link. Real boot orders units by After= and Before= and starts them in parallel.',
        'The [Install] targets of cups.socket (sockets.target) and cups.path (paths.target) follow systemd’s usual convention. Some packages also list their socket and path units in Also=, so disabling the service disables those too (they still keep running until stopped).',
        'Stopping a failed unit is shown as changing nothing; the failed state clears at the next start or reboot. mask --runtime, the indirect state and what a socket does after its service refuses to start are not modelled.',
      ]}
      controls={
        <div className="grid w-full gap-4">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm text-ink-muted">Scenarios</span>
            {SCENARIOS.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => loadScenario(s.id)}
                aria-pressed={scenarioId === s.id}
                className={cn(
                  'rounded-full border px-3 py-1 text-xs transition-colors',
                  scenarioId === s.id
                    ? 'border-accent bg-accent-soft text-accent'
                    : 'border-line text-ink-muted hover:text-ink',
                )}
              >
                {s.label}
              </button>
            ))}
          </div>

          {world.units.length > 1 && (
            <div className="flex flex-wrap items-center gap-3">
              <span className="text-sm text-ink-muted">Unit</span>
              <Segmented
                label="Unit to act on and to show"
                value={focus}
                onChange={setFocus}
                options={world.units.map((u) => ({ value: u.name, label: u.name }))}
              />
            </div>
          )}

          <div className="grid gap-3 lg:grid-cols-2">
            <fieldset className="min-w-0">
              <legend className="mb-1.5 text-sm text-ink-muted">
                <span className="font-mono">systemctl</span> on{' '}
                <span className="font-mono text-ink">{unitArg(focus)}</span>
              </legend>
              <div className="flex flex-wrap gap-1.5">
                {VERBS.map((v) => (
                  <CommandChip
                    key={v.verb}
                    verb={v.verb}
                    hint={v.hint}
                    onClick={() =>
                      issue({
                        type: 'systemctl',
                        verb: v.verb,
                        units: v.verb === 'daemon-reload' ? [] : [focus],
                      })
                    }
                    focus={focus}
                  />
                ))}
              </div>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {queries.map((v) => (
                  <CommandChip
                    key={v}
                    verb={v}
                    subtle
                    onClick={() => issue({ type: 'systemctl', verb: v, units: [focus] })}
                    focus={focus}
                  />
                ))}
              </div>
            </fieldset>
            <fieldset className="min-w-0">
              <legend className="mb-1.5 text-sm text-ink-muted">Things that happen</legend>
              <div className="flex flex-wrap gap-1.5">
                {events.map((e) => {
                  const cmd: Command = { type: 'event', event: e.kind, unit: e.unit }
                  return (
                    <button
                      key={`${e.kind}-${e.unit ?? ''}`}
                      type="button"
                      onClick={() => issue(cmd)}
                      className="inline-flex h-8 items-center gap-1.5 rounded-[var(--radius-control)] border border-line bg-surface-2 px-2.5 text-xs text-ink hover:border-line-strong"
                    >
                      {e.kind === 'reboot' && <Power className="size-3.5 text-ink-muted" aria-hidden />}
                      {commandLabel(cmd)}
                    </button>
                  )
                })}
              </div>
            </fieldset>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <Transport t={t} labels={labels} className="min-w-[280px] flex-1" />
          </div>
          <p className="min-h-4 text-xs text-ink-faint">
            {t.index < steps.length
              ? 'Running a command here replaces the steps after this point.'
              : 'Each command or event is one step. Step back at any time to compare.'}
          </p>
        </div>
      }
      aside={
        <div className="grid gap-5">
          <div>
            <p className="eyebrow mb-2">This step</p>
            <p className="font-mono text-[0.8rem] leading-snug text-ink">
              {step ? step.label : 'Initial state'}
            </p>
            <p className="mt-1.5 text-ink-muted">
              {step
                ? step.summary
                : `${scenario.label}. Step forward to replay it, or run your own commands.`}
            </p>
          </div>
          <div>
            <p className="eyebrow mb-2">The three questions for {focus}</p>
            <dl className="grid gap-2">
              <Question q="Running now?" a={q.now} by="start / stop" good={q.now === 'Yes'} />
              <Question
                q="Starts at boot?"
                a={q.boot}
                by="enable / disable"
                good={q.boot.startsWith('Yes')}
              />
              <Question q="Can anything start it?" a={q.atAll} by="mask / unmask" good={q.canStart} />
            </dl>
          </div>
          <p className="rounded-md border border-line bg-surface-2 p-3 text-xs text-ink-muted">
            {scenario.why}
          </p>
        </div>
      }
    >
      <LiveRegion
        message={
          step
            ? `Step ${t.index}: ${step.label.replace(/^\$ /, '')}. ${step.summary}`
            : `${scenario.label}: initial state.`
        }
      />
      <div className="grid gap-6">
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
          <StateDiagram
            title="Active: is it running now?"
            caption="Changed by start, stop, restart, a crash, a reboot, or anything that activates it."
            nodes={RUNTIME_NODES}
            edges={runtimeEdges}
            current={state.active}
            taken={step ? step.runtime.filter((r) => r.unit === focus).map((r) => r.edge) : []}
            stepKey={`${scenarioId}-${t.index}-${focus}`}
          />
          <StateDiagram
            title="Unit file: at boot, or at all?"
            caption="Changed only by enable, disable, mask and unmask: symlinks under /etc/systemd/system."
            nodes={FILE_NODES}
            edges={fileEdges}
            current={fileState(def, state)}
            taken={step ? step.file.filter((r) => r.unit === focus).map((r) => r.edge) : []}
            stepKey={`${scenarioId}-${t.index}-${focus}`}
          />
        </div>

        <div className="grid gap-6 lg:grid-cols-2">
          <section aria-label="Terminal">
            <h2 className="eyebrow mb-2">Terminal</h2>
            <Transcript steps={steps} index={t.index} />
            <p className="mt-2 text-xs text-ink-faint">
              <span className="font-mono text-ink-muted">Monospace</span> is literal output.{' '}
              <span className="italic">Italic</span> describes what happens where systemctl’s wording varies
              by version.
            </p>
          </section>
          <section aria-label="Readouts">
            <h2 className="eyebrow mb-2">Readouts for {focus}</h2>
            <Readouts def={def} state={state} />
          </section>
        </div>

        <section aria-label="Files under systemd's directories">
          <h2 className="eyebrow mb-2">On disk</h2>
          <FilesPanel world={world} step={step} />
        </section>
      </div>
    </SimulatorFrame>
  )
}

function CommandChip({
  verb,
  hint,
  onClick,
  focus,
  subtle,
}: {
  verb: Verb
  hint?: string
  onClick(): void
  focus: string
  subtle?: boolean
}) {
  const line = commandLabel({
    type: 'systemctl',
    verb,
    units: verb === 'daemon-reload' ? [] : [focus],
  }).replace(/^\$ (sudo )?/, '')
  const short = verb === 'show-env' ? 'show -p Environment' : verb === 'journal' ? 'journalctl -u' : verb
  return (
    <button
      type="button"
      onClick={onClick}
      title={hint ? `${line}: ${hint}` : line}
      aria-label={hint ? `${line}. ${hint}` : line}
      className={cn(
        'inline-flex h-8 items-center rounded-[var(--radius-control)] border px-2.5 font-mono text-xs transition-colors',
        subtle
          ? 'border-dashed border-line text-ink-muted hover:border-line-strong hover:text-ink'
          : 'border-line-strong bg-surface-2 text-ink hover:border-accent hover:text-accent',
      )}
    >
      {short}
    </button>
  )
}

function Question({ q, a, by, good }: { q: string; a: string; by: string; good: boolean }) {
  return (
    <div className="rounded-md border border-line px-3 py-2">
      <dt className="flex items-baseline justify-between gap-2 text-xs text-ink-faint">
        <span>{q}</span>
        <span className="font-mono">{by}</span>
      </dt>
      <dd className={cn('mt-0.5 text-sm', good ? 'text-success' : 'text-ink')}>{a}</dd>
    </div>
  )
}

function Transcript({ steps, index }: { steps: Step[]; index: number }) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = ref.current
    if (el) el.scrollTop = el.scrollHeight
  }, [index, steps])
  const shown = steps.slice(0, index)
  return (
    <div
      ref={ref}
      tabIndex={0}
      role="log"
      aria-live="off"
      aria-label="Commands and output up to this step"
      className="h-72 overflow-y-auto rounded-lg border border-line bg-surface-2 p-3 font-mono text-[0.76rem] leading-relaxed text-ink"
    >
      {shown.length === 0 && (
        <p className="font-sans text-ink-faint">No commands yet. Step forward, or run a command above.</p>
      )}
      {shown.map((s, i) => (
        <div
          key={i}
          className={cn(
            'border-l-2 py-1 pl-2.5',
            i === index - 1 ? 'border-accent' : 'border-transparent opacity-80',
          )}
        >
          {s.command.type === 'event' ? (
            <p className="font-sans text-[0.7rem] font-medium uppercase tracking-wider text-info">
              {s.label}
            </p>
          ) : (
            <p className="break-words">
              <span className="text-accent">$</span>
              {s.label.slice(1)}
            </p>
          )}
          {s.out.map((o, j) =>
            o.kind === 'note' ? (
              <p key={j} className="font-sans text-[0.74rem] italic text-ink-muted">
                {o.text}
              </p>
            ) : (
              <p
                key={j}
                className={cn('whitespace-pre-wrap break-words', o.kind === 'stderr' && 'text-danger')}
              >
                {o.text}
              </p>
            ),
          )}
        </div>
      ))}
    </div>
  )
}

function Readouts({ def, state }: { def: UnitDef; state: UnitState }) {
  const lines = statusLines(def, state)
  const dot =
    state.active === 'active' ? 'text-success' : state.active === 'failed' ? 'text-danger' : 'text-ink-faint'
  return (
    <div className="grid gap-3 rounded-lg border border-line bg-surface-2 p-3 font-mono text-[0.76rem]">
      <ReadoutRow
        cmd={`systemctl is-active ${unitArg(def.name)}`}
        value={state.active}
        tone={state.active === 'active' ? 'success' : state.active === 'failed' ? 'danger' : undefined}
      />
      <ReadoutRow
        cmd={`systemctl is-enabled ${unitArg(def.name)}`}
        value={fileState(def, state)}
        tone={
          fileState(def, state) === 'masked'
            ? 'danger'
            : fileState(def, state) === 'enabled'
              ? 'success'
              : undefined
        }
      />
      <div>
        <p className="text-ink-muted">
          <span className="text-accent">$</span> systemctl status {unitArg(def.name)}{' '}
          <span className="font-sans text-[0.68rem] text-ink-faint">(simplified)</span>
        </p>
        <pre tabIndex={0} className="mt-1 overflow-x-auto whitespace-pre text-ink">
          <span className={dot}>●</span>
          {lines[0]!.slice(1)}
          {'\n'}
          {lines[1]}
          {'\n'}
          {lines[2]}
        </pre>
        <p className="mt-1 min-h-[1.2em] font-sans text-[0.72rem] italic text-ink-muted">
          {changedOnDisk(state)
            ? 'Also: a warning that the unit file changed on disk, suggesting systemctl daemon-reload.'
            : ''}
        </p>
      </div>
      {def.env && (
        <div className="grid gap-1 border-t border-line pt-2">
          <p className="font-sans text-xs text-ink-muted">Environment= in each place</p>
          <EnvRow label="Unit file on disk" value={def.env[state.disk]} />
          <EnvRow label="Loaded by systemd" value={def.env[state.loaded]} stale={state.loaded < state.disk} />
          <EnvRow
            label="Running process"
            value={state.running === null ? '(not running)' : def.env[state.running]}
            stale={state.running !== null && state.running < state.disk}
          />
        </div>
      )}
      <p className="font-sans text-[0.72rem] text-ink-faint">
        Loaded: is about configuration. Active: is about now ({activeLine(def, state)}).
      </p>
    </div>
  )
}

function ReadoutRow({ cmd, value, tone }: { cmd: string; value: string; tone?: 'success' | 'danger' }) {
  return (
    <div className="flex flex-wrap items-baseline justify-between gap-x-3">
      <span className="text-ink-muted">
        <span className="text-accent">$</span> {cmd}
      </span>
      <span
        className={cn(
          'font-semibold',
          tone === 'success' && 'text-success',
          tone === 'danger' && 'text-danger',
        )}
      >
        {value}
      </span>
    </div>
  )
}

function EnvRow({ label, value, stale }: { label: string; value: string | undefined; stale?: boolean }) {
  return (
    <div className="flex flex-wrap items-baseline justify-between gap-x-3">
      <span className="font-sans text-xs text-ink-faint">{label}</span>
      <span className={cn(stale ? 'text-danger' : 'text-ink')}>
        {value}
        {stale ? ' (old)' : ''}
      </span>
    </div>
  )
}

function FilesPanel({ world, step }: { world: World; step: Step | undefined }) {
  const calm = useCalmMotion()
  const entries = fsEntries(world)
  const created = new Set(step?.fs.filter((f) => f.op === 'create').map((f) => f.path))
  const removed = (step?.fs.filter((f) => f.op === 'remove') ?? []).filter(
    (r) => !entries.some((e) => e.path === r.path),
  )
  const rows = [
    ...entries.map((e) => ({ ...e, removed: false })),
    ...removed.map((r) => ({
      path: r.path,
      target: r.target as string | null,
      kind: r.target === '/dev/null' ? ('mask' as const) : ('wants' as const),
      unit: '',
      removed: true,
    })),
  ].sort((a, b) => a.path.localeCompare(b.path))
  return (
    <ul
      className="grid min-h-[7.5rem] gap-1.5 rounded-lg border border-line p-3 font-mono text-[0.74rem]"
      aria-label="Unit files and symlinks"
    >
      <AnimatePresence initial={false}>
        {rows.map((r) => {
          const Icon = r.kind === 'unit' ? File : r.kind === 'mask' ? Ban : Link
          const isNew = created.has(r.path)
          return (
            <motion.li
              key={r.path}
              layout={!calm}
              initial={calm ? false : { opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={calm ? { opacity: 0, transition: { duration: 0 } } : { opacity: 0, y: -6 }}
              transition={{ duration: calm ? 0 : 0.22 }}
              className={cn(
                'grid grid-cols-[auto_minmax(0,1fr)_auto] items-start gap-2 rounded-md px-2 py-1.5',
                isNew && 'bg-success-soft',
                r.removed && 'bg-danger-soft',
              )}
            >
              <Icon
                className={cn(
                  'mt-0.5 size-3.5',
                  r.kind === 'mask' ? 'text-danger' : r.kind === 'wants' ? 'text-accent' : 'text-ink-faint',
                )}
                aria-hidden
              />
              <span className={cn('break-all', r.removed && 'text-ink-muted line-through')}>
                {r.path}
                {r.target && <span className="text-ink-muted"> → {r.target}</span>}
              </span>
              <span className="font-sans text-[0.68rem] text-ink-faint">
                {isNew ? (
                  <span className="text-success">created</span>
                ) : r.removed ? (
                  <span className="text-danger">removed</span>
                ) : r.kind === 'unit' ? (
                  'unit file'
                ) : r.kind === 'mask' ? (
                  'mask'
                ) : (
                  'boot link'
                )}
              </span>
            </motion.li>
          )
        })}
      </AnimatePresence>
    </ul>
  )
}
