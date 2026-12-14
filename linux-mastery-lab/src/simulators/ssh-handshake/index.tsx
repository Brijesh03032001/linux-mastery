import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { motion } from 'motion/react'
import {
  Check,
  Circle,
  CircleDot,
  CircleHelp,
  KeyRound,
  Laptop,
  Lock,
  LockOpen,
  Minus,
  Server,
  X,
} from 'lucide-react'
import { meta } from './meta'
import {
  buildTrace,
  COMMAND,
  FAILURES,
  failureById,
  PHASE_TITLE,
  PROTOCOL_ORDER,
  SCENARIOS,
  SECRET_LABEL,
  stageById,
  STAGES,
  stageStatus,
  terminalAt,
  WIRE_LABEL,
  type FailureId,
  type HandshakeEvent,
  type ScenarioId,
  type StageStatus,
  type TermLine,
  type Trace,
} from './model'
import { LiveRegion, SimulatorFrame, Transport, useCalmMotion, useTimeline } from '../kit'
import { Segmented } from '@/components/ui/segmented'
import { cn } from '@/lib/utils'

type Mode = 'handshake' | 'failures'
type HostMode = 'first-connection' | 'known-host'

export default function SshHandshakeSimulator() {
  const [mode, setMode] = useState<Mode>('handshake')
  const [hostMode, setHostMode] = useState<HostMode>('first-connection')
  const [failure, setFailure] = useState<FailureId>('timeout')
  const scenario: ScenarioId = mode === 'handshake' ? hostMode : failure
  const trace = useMemo(() => buildTrace(scenario), [scenario])
  const t = useTimeline(trace.events.length, { intervalMs: 1600 })
  const index = Math.min(t.index, trace.events.length - 1)
  const ev = trace.events[index]!
  const stage = stageById.get(ev.stage)!

  const choose = (m: Mode, f?: FailureId) => {
    setMode(m)
    if (f) setFailure(f)
    t.reset()
  }

  const announce = `Step ${index + 1} of ${trace.events.length}, ${stage.title}. ${ev.label}.${
    ev.kind === 'fail' && trace.error ? ` The client prints: ${trace.error}` : ''
  }`

  return (
    <SimulatorFrame
      meta={meta}
      timeline={t}
      simplifications={[
        'Message contents are summarised. Real SSH packets also carry lengths, padding, random cookies and sequence numbers.',
        'After the server’s key-exchange reply, a real client computes the secret, verifies the signature and looks up known_hosts while processing that one reply. They are shown as separate steps, in the order Lesson 7.2 explains them.',
        'Before user authentication the client also asks for the authentication service, and the server may send other optional messages. They are left out.',
        'Only one key is offered. A real client may try several keys (ssh -v shows which) before giving up.',
        'Algorithm names are examples. The actual choice depends on both sides’ versions and configuration.',
        'No timing is modelled. A real "Connection timed out" takes much longer, because TCP retries the SYN several times before giving up.',
      ]}
      controls={
        <div className="grid w-full gap-4">
          <div className="flex flex-wrap items-center gap-3">
            <Segmented
              label="Mode"
              value={mode}
              onChange={(v) => choose(v)}
              options={[
                { value: 'handshake', label: 'Handshake' },
                { value: 'failures', label: 'Break it (Case Study 4)' },
              ]}
            />
            {mode === 'handshake' ? (
              <Segmented
                label="known_hosts"
                value={hostMode}
                onChange={(v) => {
                  setHostMode(v)
                  t.reset()
                }}
                options={[
                  { value: 'first-connection', label: 'First connection' },
                  { value: 'known-host', label: 'Host seen before' },
                ]}
              />
            ) : (
              <div role="group" aria-label="Failure to inject" className="flex flex-wrap gap-2">
                {FAILURES.map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    aria-pressed={failure === f.id}
                    onClick={() => choose('failures', f.id)}
                    className={cn(
                      'rounded-full border px-3 py-1 text-xs transition-colors',
                      failure === f.id
                        ? 'border-accent bg-accent-soft text-accent'
                        : 'border-line text-ink-muted hover:text-ink',
                    )}
                  >
                    {f.attempt} · {FAILURE_SHORT[f.id]}
                  </button>
                ))}
              </div>
            )}
          </div>
          <p className="text-sm text-ink-muted">
            {mode === 'handshake'
              ? SCENARIOS.find((s) => s.id === scenario)?.blurb
              : `Case Study 4, attempt ${failureById.get(failure)!.attempt}: a new Ubuntu cloud instance, and ${COMMAND}.`}
          </p>
          <Transport t={t} labels={trace.events.map((e) => e.label)} className="w-full" />
        </div>
      }
      aside={<Explain trace={trace} index={index} />}
    >
      <LiveRegion message={announce} />
      <div className="grid gap-6">
        <StageRail trace={trace} index={index} />
        <SequenceDiagram trace={trace} index={index} onSeek={t.seek} />
        <Terminal lines={terminalAt(trace, index)} />
        <FailureMap
          scenario={scenario}
          onReproduce={(f) => choose('failures', f)}
          showDiagnosis={mode === 'failures'}
          reached={index === trace.events.length - 1}
        />
      </div>
    </SimulatorFrame>
  )
}

const FAILURE_SHORT: Record<FailureId, string> = {
  timeout: 'Timed out',
  refused: 'Refused',
  publickey: 'Permission denied',
  hostkey: 'Host key changed',
}

// ---------------------------------------------------------------------------------------------

const STATUS_TEXT: Record<StageStatus, string> = {
  done: 'done',
  current: 'in progress',
  failed: 'failed here',
  pending: 'not yet',
  skipped: 'not reached',
}

function StatusIcon({ s }: { s: StageStatus }) {
  const cls = 'size-4 shrink-0'
  if (s === 'done') return <Check className={cn(cls, 'text-success')} aria-hidden />
  if (s === 'current') return <CircleDot className={cn(cls, 'text-accent')} aria-hidden />
  if (s === 'failed') return <X className={cn(cls, 'text-danger')} aria-hidden />
  if (s === 'skipped') return <Minus className={cn(cls, 'text-ink-faint')} aria-hidden />
  return <Circle className={cn(cls, 'text-ink-faint')} aria-hidden />
}

function StageRail({ trace, index }: { trace: Trace; index: number }) {
  const status = stageStatus(trace, index)
  return (
    <ol aria-label="Handshake stages" className="grid grid-cols-2 gap-2 sm:grid-cols-4 xl:grid-cols-8">
      {STAGES.map((s) => {
        const st = status[s.id]
        return (
          <li
            key={s.id}
            className={cn(
              'flex min-w-0 items-center gap-2 rounded-lg border px-2.5 py-2 text-xs transition-colors duration-200',
              st === 'current' && 'border-accent/60 bg-accent-soft text-ink',
              st === 'done' && 'border-line text-ink',
              st === 'failed' && 'border-danger/50 bg-danger-soft text-danger',
              (st === 'pending' || st === 'skipped') && 'border-dashed border-line text-ink-faint',
            )}
          >
            <StatusIcon s={st} />
            <span className="min-w-0">
              <span className="block font-mono text-[0.62rem] uppercase tracking-wider text-ink-faint">
                Phase {s.phase}
              </span>
              <span className={cn('block truncate', st === 'skipped' && 'line-through')}>{s.short}</span>
              <span className="sr-only">: {STATUS_TEXT[st]}</span>
            </span>
          </li>
        )
      })}
    </ol>
  )
}

// ---------------------------------------------------------------------------------------------

function SequenceDiagram({ trace, index, onSeek }: { trace: Trace; index: number; onSeek(i: number): void }) {
  const calm = useCalmMotion()
  const scroller = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const box = scroller.current
    const row = box?.querySelector<HTMLElement>(`[data-step="${index}"]`)
    if (!box || !row) return
    const top =
      box.scrollTop +
      row.getBoundingClientRect().top -
      box.getBoundingClientRect().top -
      box.clientHeight * 0.4
    if (typeof box.scrollTo === 'function')
      box.scrollTo({ top: Math.max(0, top), behavior: calm ? 'auto' : 'smooth' })
    else box.scrollTop = Math.max(0, top)
  }, [index, calm, trace])

  const rows: ReactNode[] = []
  let phase = 0
  trace.events.forEach((e, i) => {
    const p = stageById.get(e.stage)!.phase
    if (p !== phase) {
      phase = p
      rows.push(
        <li key={`phase-${p}`} className="relative z-10 px-3 pb-1 pt-3">
          <span className="inline-block rounded bg-surface px-1.5 font-mono text-[0.65rem] uppercase tracking-[0.12em] text-ink-faint">
            Phase {p} · {PHASE_TITLE[p]}
          </span>
        </li>,
      )
    }
    rows.push(<Row key={i} e={e} i={i} index={index} onSeek={onSeek} calm={calm} />)
  })

  return (
    <figure className="min-w-0">
      <figcaption className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
        <span className="font-display text-lg font-semibold">Client and server, message by message</span>
        <span className="text-xs text-ink-muted">Select a message to jump to it.</span>
      </figcaption>
      <div className="overflow-hidden rounded-xl border border-line bg-surface-2/40">
        <div className="flex items-center justify-between border-b border-line bg-surface px-1 py-2 text-xs">
          <LaneHead icon={<Laptop className="size-4" aria-hidden />} title="Client" sub="ssh" />
          <LaneHead icon={<Server className="size-4" aria-hidden />} title="Server" sub="sshd, port 22" />
        </div>
        <div
          ref={scroller}
          role="region"
          aria-label="Message sequence between client and server"
          tabIndex={0}
          className="relative h-[26rem] overflow-y-auto overscroll-contain focus-visible:outline-2 focus-visible:outline-accent"
        >
          <ol className="relative pb-4">
            <span aria-hidden className="absolute inset-y-0 left-8 w-px bg-line-strong sm:left-14" />
            <span aria-hidden className="absolute inset-y-0 right-8 w-px bg-line-strong sm:right-14" />
            {rows}
          </ol>
        </div>
      </div>
      <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-ink-muted" aria-label="Legend">
        <li className="inline-flex items-center gap-1.5">
          <span aria-hidden className="inline-block w-6 border-t border-dashed border-ink-muted" /> clear text
        </li>
        <li className="inline-flex items-center gap-1.5">
          <span aria-hidden className="inline-block w-6 border-t-2 border-accent" />
          <Lock className="size-3 text-accent" aria-hidden /> encrypted and integrity-protected
        </li>
        <li className="inline-flex items-center gap-1.5">
          <X className="size-3 text-danger" aria-hidden /> dropped, no reply
        </li>
        <li className="inline-flex items-center gap-1.5">
          <KeyRound className="size-3 text-info" aria-hidden /> uses a secret that stays on that machine
        </li>
      </ul>
    </figure>
  )
}

function LaneHead({ icon, title, sub }: { icon: ReactNode; title: string; sub: string }) {
  return (
    <div className="flex w-16 flex-col items-center text-center sm:w-28">
      <span className="inline-flex items-center gap-1 font-medium text-ink">
        {icon}
        {title}
      </span>
      <span className="font-mono text-[0.62rem] leading-tight text-ink-faint">{sub}</span>
    </div>
  )
}

function Row({
  e,
  i,
  index,
  onSeek,
  calm,
}: {
  e: HandshakeEvent
  i: number
  index: number
  onSeek(i: number): void
  calm: boolean
}) {
  const visible = i <= index
  const current = i === index
  const usesSecret = e.uses.length > 0
  const label = (
    <motion.span
      className="inline"
      initial={false}
      animate={{ opacity: visible ? 1 : 0 }}
      transition={{ duration: calm ? 0 : 0.22 }}
    >
      <span className="sr-only">Step {i + 1}: </span>
      {e.encrypted && <Lock className="mr-1 inline size-3 -translate-y-px text-accent" aria-hidden />}
      {usesSecret && <KeyRound className="mr-1 inline size-3 -translate-y-px text-info" aria-hidden />}
      {e.label}
      {e.encrypted && <span className="sr-only"> (encrypted)</span>}
    </motion.span>
  )
  const seek = visible
    ? { onClick: () => onSeek(i), 'aria-current': current ? ('step' as const) : undefined }
    : { tabIndex: -1, disabled: true }

  const ring = current ? 'ring-2 ring-accent/70' : ''
  const shell = cn('relative', e.encrypted && visible && 'bg-accent-soft/40', !visible && 'opacity-40')

  if (e.kind === 'send' || e.kind === 'drop') {
    const dir = e.lane === 'client' ? 'right' : 'left'
    return (
      <li data-step={i} className={cn(shell, 'px-10 pb-6 pt-2 sm:px-16')} aria-hidden={!visible}>
        <button
          type="button"
          {...seek}
          className={cn(
            'mx-auto block max-w-full rounded-md px-2 py-0.5 text-center text-xs leading-snug transition-colors sm:text-sm',
            visible ? 'text-ink hover:bg-surface-3' : 'pointer-events-none',
            current && 'bg-surface-3 font-medium',
            ring,
          )}
        >
          {label}
        </button>
        <Arrow
          dir={dir}
          encrypted={e.encrypted}
          dropped={e.kind === 'drop'}
          visible={visible}
          animate={current && !calm}
        />
      </li>
    )
  }

  const boxTone =
    e.kind === 'fail'
      ? 'border-danger/50 bg-danger-soft text-danger'
      : e.kind === 'done'
        ? 'border-success/40 bg-success-soft text-success'
        : e.kind === 'prompt'
          ? 'border-info/40 bg-info-soft text-ink'
          : e.kind === 'both'
            ? 'border-dashed border-line-strong bg-surface text-ink'
            : 'border-line-strong bg-surface text-ink'
  const spanning = e.kind === 'both' || e.kind === 'fail' || e.kind === 'done'
  return (
    <li data-step={i} className={cn(shell, 'z-10 px-2 py-2 sm:px-4')} aria-hidden={!visible}>
      <div
        className={cn(
          'flex',
          spanning ? 'justify-center' : e.lane === 'server' ? 'justify-end' : 'justify-start',
        )}
      >
        <motion.button
          type="button"
          {...seek}
          initial={false}
          animate={{ opacity: visible ? 1 : 0, y: visible || calm ? 0 : 4 }}
          transition={{ duration: calm ? 0 : 0.22, ease: 'easeOut' }}
          className={cn(
            'relative rounded-md border px-2.5 py-1.5 text-xs leading-snug sm:text-sm',
            spanning ? 'w-full max-w-[92%] text-center' : 'max-w-[78%] text-left',
            visible ? boxTone : 'pointer-events-none border-dashed border-line',
            ring,
          )}
        >
          {e.kind === 'prompt' && (
            <CircleHelp className="mr-1 inline size-3.5 -translate-y-px text-info" aria-hidden />
          )}
          {e.kind === 'fail' && <X className="mr-1 inline size-3.5 -translate-y-px" aria-hidden />}
          {e.kind === 'done' && <Check className="mr-1 inline size-3.5 -translate-y-px" aria-hidden />}
          {label}
          {e.kind === 'fail' && e.term?.[0] && (
            <code className="mt-1 block break-words font-mono text-[0.7rem] text-danger">
              {e.term.find((l) => l.kind === 'err')?.text}
            </code>
          )}
        </motion.button>
      </div>
    </li>
  )
}

function Arrow({
  dir,
  encrypted,
  dropped,
  visible,
  animate,
}: {
  dir: 'left' | 'right'
  encrypted: boolean
  dropped: boolean
  visible: boolean
  animate: boolean
}) {
  const stroke = dropped ? 'border-danger' : encrypted ? 'border-accent' : 'border-ink-muted'
  const end = dropped ? '52%' : dir === 'right' ? '100%' : '0%'
  return (
    <div aria-hidden className="absolute bottom-2 left-8 right-8 h-3 sm:left-14 sm:right-14">
      <div
        className={cn(
          'absolute top-1/2 -translate-y-1/2',
          encrypted ? 'border-t-2 border-solid' : 'border-t border-dashed',
          stroke,
        )}
        style={{ left: 0, right: dropped ? '48%' : 0 }}
      />
      {visible && !dropped && (
        <svg
          viewBox="0 0 10 10"
          className={cn('absolute top-0 size-3', encrypted ? 'text-accent' : 'text-ink-muted')}
          style={dir === 'right' ? { right: -1 } : { left: -1 }}
        >
          <path d={dir === 'right' ? 'M0,0 L10,5 L0,10 Z' : 'M10,0 L0,5 L10,10 Z'} fill="currentColor" />
        </svg>
      )}
      {visible && dropped && (
        <X
          className="absolute top-1/2 size-4 -translate-x-1/2 -translate-y-1/2 text-danger"
          style={{ left: '52%' }}
          strokeWidth={3}
        />
      )}
      {animate && (
        <motion.span
          key={`${dir}-${dropped}`}
          className={cn(
            'absolute top-1/2 size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full shadow',
            encrypted ? 'bg-accent' : 'bg-ink',
          )}
          initial={{ left: dir === 'right' ? '0%' : '100%', opacity: 1 }}
          animate={{ left: end, opacity: dropped ? [1, 1, 0] : 1 }}
          transition={{ duration: 0.3, ease: 'easeOut' }}
        />
      )}
    </div>
  )
}

// ---------------------------------------------------------------------------------------------

function Terminal({ lines }: { lines: TermLine[] }) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (ref.current) ref.current.scrollTop = ref.current.scrollHeight
  }, [lines])
  return (
    <figure className="min-w-0">
      <figcaption className="mb-2 flex items-baseline justify-between gap-2">
        <span className="eyebrow">Client terminal</span>
        <span className="text-xs text-ink-faint">Lines in italics describe what you would see.</span>
      </figcaption>
      <div
        ref={ref}
        role="region"
        aria-label="Client terminal, simulated"
        tabIndex={0}
        className="h-32 overflow-y-auto rounded-lg border border-line bg-term-bg p-3 font-mono text-xs leading-relaxed text-term-ink focus-visible:outline-2 focus-visible:outline-accent"
      >
        {lines.length === 0 && <p className="text-term-ink/50">&nbsp;</p>}
        {lines.map((l, k) => (
          <p
            key={k}
            className={cn(
              'break-words',
              l.kind === 'err' && 'text-[#ff8a7a]',
              l.kind === 'note' && 'font-sans italic text-term-ink/65',
            )}
          >
            {l.kind === 'cmd' && <span className="text-[#8ae234]">$ </span>}
            {l.text}
          </p>
        ))}
      </div>
    </figure>
  )
}

// ---------------------------------------------------------------------------------------------

function FailureMap({
  scenario,
  onReproduce,
  showDiagnosis,
  reached,
}: {
  scenario: ScenarioId
  onReproduce(f: FailureId): void
  showDiagnosis: boolean
  reached: boolean
}) {
  const f = failureById.get(scenario as FailureId)
  return (
    <section aria-labelledby="ssh-four-errors" className="grid gap-3">
      <div>
        <h2 id="ssh-four-errors" className="font-display text-lg font-semibold">
          Four errors, four stages
        </h2>
        <p className="text-sm text-ink-muted">
          Case Study 4 puts them in protocol order: reach the machine, find the service, trust the server,
          prove who you are.
        </p>
      </div>
      <ol className="grid gap-2">
        {PROTOCOL_ORDER.map((id) => {
          const x = failureById.get(id)!
          const active = scenario === id
          return (
            <li
              key={id}
              className={cn(
                'grid items-center gap-2 rounded-lg border p-3 text-sm md:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_auto]',
                active ? 'border-danger/50 bg-danger-soft' : 'border-line',
              )}
            >
              <code className="break-words font-mono text-xs text-ink">{x.message}</code>
              <span className="text-xs text-ink-muted">
                {x.whereItBreaks}. <span className="text-ink">Stops at: {stageById.get(x.stage)!.short}</span>{' '}
                ({x.layer})
              </span>
              <button
                type="button"
                onClick={() => onReproduce(id)}
                aria-pressed={active}
                className={cn(
                  'justify-self-start rounded-full border px-3 py-1 text-xs transition-colors md:justify-self-end',
                  active
                    ? 'border-accent bg-accent-soft text-accent'
                    : 'border-line text-ink-muted hover:text-ink',
                )}
              >
                Attempt {x.attempt}
                <span className="sr-only">: reproduce this failure</span>
              </button>
            </li>
          )
        })}
      </ol>
      {showDiagnosis && f && (
        <div
          className={cn(
            'rounded-xl border p-4 transition-colors',
            reached ? 'border-danger/40 bg-surface-2' : 'border-line bg-surface-2/60',
          )}
        >
          <p className="eyebrow mb-1">Case Study 4, attempt {f.attempt}: diagnosis</p>
          <p className="text-sm text-ink">{f.meaning}</p>
          <p className="mt-3 text-xs font-medium uppercase tracking-wider text-ink-faint">Check</p>
          <ul className="mt-1 list-disc space-y-1 pl-5 text-sm text-ink-muted">
            {f.checks.map((c) => (
              <li key={c}>{c}</li>
            ))}
          </ul>
          <p className="mt-3 text-xs font-medium uppercase tracking-wider text-ink-faint">Fix</p>
          <p className="mt-1 text-sm text-ink">{f.fix}</p>
          <blockquote className="mt-3 border-l-2 border-accent pl-3 text-sm italic text-ink-muted">
            Say it like this: “{f.narration}”
          </blockquote>
        </div>
      )}
    </section>
  )
}

// ---------------------------------------------------------------------------------------------

const NOTHING_SENT: Record<HandshakeEvent['kind'], string> = {
  send: 'Nothing.',
  drop: 'Nothing arrives.',
  local: 'Nothing: this happens on the LANE alone.',
  prompt: 'Nothing: this happens on the LANE, with you.',
  both: 'Nothing: each side does this on its own.',
  fail: 'Nothing more: the attempt ends here.',
  done: 'Nothing new: the session is open.',
}

function Explain({ trace, index }: { trace: Trace; index: number }) {
  const e = trace.events[index]!
  const stage = stageById.get(e.stage)!
  return (
    <div className="grid gap-5">
      <div>
        <p className="eyebrow mb-2">
          Step {index + 1} of {trace.events.length} · Phase {stage.phase}
        </p>
        <p
          className={cn(
            'font-display text-lg leading-snug',
            e.kind === 'fail' ? 'text-danger' : e.kind === 'done' ? 'text-success' : 'text-ink',
          )}
        >
          {e.label}
        </p>
        <p className="mt-1 text-ink-muted">{e.detail}</p>
      </div>
      <div>
        <p className="eyebrow mb-1.5">Crosses the network</p>
        {e.carries.length ? (
          <ul className="grid gap-1.5">
            {e.carries.map((w) => (
              <li key={w} className="flex items-start gap-2 text-ink">
                {e.encrypted ? (
                  <Lock className="mt-0.5 size-3.5 shrink-0 text-accent" aria-hidden />
                ) : (
                  <LockOpen className="mt-0.5 size-3.5 shrink-0 text-ink-faint" aria-hidden />
                )}
                <span>
                  {WIRE_LABEL[w]}
                  <span className="sr-only">{e.encrypted ? ' (encrypted)' : ' (clear text)'}</span>
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-ink-muted">{NOTHING_SENT[e.kind].replace('LANE', e.lane ?? 'client')}</p>
        )}
      </div>
      <div>
        <p className="eyebrow mb-1.5">Used here, never sent</p>
        {e.uses.length ? (
          <ul className="grid gap-1.5">
            {e.uses.map((s) => (
              <li key={s} className="flex items-start gap-2 text-ink">
                <KeyRound className="mt-0.5 size-3.5 shrink-0 text-info" aria-hidden />
                {SECRET_LABEL[s]}
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-ink-muted">No secret is used on this step.</p>
        )}
      </div>
      <div className="rounded-md border border-line bg-surface-2 p-3 text-xs leading-relaxed text-ink-muted">
        <p className="mb-1 font-medium text-ink">Never on the wire</p>
        The shared secret is computed on both sides from public values. Your private key only signs, on your
        machine. Remember the distinction: <span className="text-ink">refused</span> means reached but nobody
        home, <span className="text-ink">timed out</span> means never reached.
      </div>
    </div>
  )
}
