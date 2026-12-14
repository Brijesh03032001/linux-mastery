import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import {
  Building2,
  Check,
  Circle,
  KeyRound,
  Laptop,
  LoaderCircle,
  ShieldCheck,
  ShieldX,
  SquareTerminal,
} from 'lucide-react'
import { meta } from './meta'
import {
  CI_STAGES,
  DEFAULT_CONFIG,
  HOSTS,
  IMAGES,
  INSTANCE_ANSWER,
  INSTANCE_TYPES,
  KEY_PAIRS,
  launchEvents,
  LOGIN_USERS,
  METADATA_ADDRESS,
  MY_IP,
  PUBLIC_IP,
  SSH_RULES,
  sshAt,
  TROUBLE_STAGES,
  troubleStage,
  USER_DATA,
  type InstanceState,
  type LaunchConfig,
  type LaunchEvent,
  type Option,
  type SshResult,
  type TermLine,
} from './model'
import { LiveRegion, SimulatorFrame, Transport, useCalmMotion, useTimeline } from '../kit'
import { Button } from '@/components/ui/button'
import { Switch } from '@/components/ui/switch'
import { cn } from '@/lib/utils'

interface Attempt {
  at: number
  result: SshResult
}

export default function CloudLaunchSimulator() {
  const [config, setConfig] = useState<LaunchConfig>(DEFAULT_CONFIG)
  const events = useMemo(() => launchEvents(config), [config])
  const t = useTimeline(events.length, { intervalMs: 1600 })
  const index = Math.min(t.index, events.length - 1)
  const ev = events[index]!
  const [history, setHistory] = useState<Attempt[]>([])
  const final = sshAt(config, events, events.length - 1)
  const trouble = troubleStage(config)

  const set = <K extends keyof LaunchConfig>(k: K, v: LaunchConfig[K]) => {
    setConfig((c) => ({ ...c, [k]: v }))
    setHistory([])
    t.reset()
  }
  const trySsh = () => {
    const result = sshAt(config, events, index)
    setHistory((h) => [...h, { at: index, result }])
  }

  const last = history[history.length - 1]
  const stepMessage = `Step ${index + 1} of ${events.length}, t plus ${ev.t} seconds: ${ev.title}.`
  const message =
    last && last.at === index
      ? `ssh attempt ${history.length}: ${
          last.result.lines
            .filter((l) => l.kind === 'err')
            .map((l) => l.text)
            .join(' ') || last.result.why
        }`
      : stepMessage

  return (
    <SimulatorFrame
      meta={meta}
      timeline={t}
      simplifications={[
        'One cloud and four illustrative hosts. A real scheduler weighs much more than architecture and spare capacity.',
        'Times are illustrative. Real launches vary, and package installs can take much longer.',
        'Stage responsibilities follow Lesson 8.3’s table, which says "roughly what happens". The exact modules in each stage are set in /etc/cloud/cloud.cfg and differ a little from this split.',
        'systemd starts sshd alongside cloud-init’s later stages. It is shown after the config stage, the point from which your key works.',
        'Whether an architecture mismatch is caught at launch or only at boot depends on the cloud and the image. Here it is caught at launch.',
        'The security group is the only network control modelled. Network ACLs, routes, the public address and host firewalls are assumed correct.',
        'On a first connection the host key prompt is answered yes for you.',
      ]}
      controls={
        <div className="grid w-full gap-4">
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            <Choice
              n={1}
              title="Image"
              name="image"
              options={IMAGES}
              value={config.image}
              onChange={(v) => set('image', v)}
            />
            <Choice
              n={2}
              title="Instance type"
              name="type"
              options={INSTANCE_TYPES}
              value={config.type}
              onChange={(v) => set('type', v)}
            />
            <Choice
              n={3}
              title="Key pair"
              name="key"
              options={KEY_PAIRS}
              value={config.keyPair}
              onChange={(v) => set('keyPair', v)}
            />
            <Choice
              n={4}
              title="Security group"
              name="sg"
              options={SSH_RULES}
              value={config.sshRule}
              onChange={(v) => set('sshRule', v)}
            />
            <Choice
              n={5}
              title="User data"
              name="ud"
              options={USER_DATA}
              value={config.userData}
              onChange={(v) => set('userData', v)}
            >
              <UserDataPreview id={config.userData} />
            </Choice>
            <Choice
              n={6}
              title="Your laptop: log in as"
              name="user"
              options={LOGIN_USERS}
              value={config.loginUser}
              onChange={(v) => set('loginUser', v)}
            >
              <Switch
                className="mt-2 rounded-md border border-line px-2.5 py-2"
                label="known_hosts has an old key"
                description={`From an earlier instance that had ${PUBLIC_IP}`}
                checked={config.staleKnownHost}
                onChange={(v) => set('staleKnownHost', v)}
              />
            </Choice>
          </div>
          <Transport t={t} labels={events.map((e) => e.title)} className="w-full" />
        </div>
      }
      aside={
        <div className="grid gap-5">
          <div className="min-h-40">
            <p className="eyebrow mb-2">
              Step {index + 1} of {events.length} · {ev.where}
            </p>
            <p
              className={cn(
                'font-display text-lg leading-snug',
                ev.id === 'rejected'
                  ? 'text-danger'
                  : ev.id === 'done' && !ev.state.userDataProblem
                    ? 'text-success'
                    : 'text-ink',
              )}
            >
              {ev.title}
            </p>
            <p className="mt-1 text-ink-muted">{ev.detail}</p>
          </div>
          <div className="rounded-lg border border-accent/40 bg-accent-soft p-3">
            <p className="eyebrow mb-1">Interview: VM or container?</p>
            <p className="font-display text-lg font-semibold text-ink">{INSTANCE_ANSWER.short}</p>
            <p className="mt-1 text-xs leading-relaxed text-ink-muted">{INSTANCE_ANSWER.full}</p>
            <p className="mt-2 text-xs leading-relaxed text-ink-muted">{INSTANCE_ANSWER.why}</p>
            <p className="mt-2 text-xs leading-relaxed text-ink-muted">
              <span className="text-ink">The full answer:</span> {INSTANCE_ANSWER.nuance}
            </p>
            <p
              className={cn('mt-2 text-xs leading-relaxed', ev.state.booted ? 'text-ink' : 'text-ink-muted')}
            >
              {INSTANCE_ANSWER.proof}
            </p>
            <p className="mt-1 text-[0.68rem] text-ink-faint">Lesson 8.2</p>
          </div>
          <div>
            <p className="eyebrow mb-1.5">With these choices, once cloud-init is done</p>
            {final.outcome === 'ok' ? (
              <p className="text-success">ssh lets you in.</p>
            ) : (
              <code className="block break-words font-mono text-xs text-danger">
                {final.lines.find((l) => l.kind === 'err')?.text ?? final.lines[0]?.text}
              </code>
            )}
            <p className="mt-1 text-ink-muted">
              {final.why}
              {final.caseAttempt ? ` (Case Study 4, attempt ${final.caseAttempt}.)` : ''}
            </p>
          </div>
          <div>
            <p className="eyebrow mb-1.5">Where to look when it fails (Lesson 8.3)</p>
            <ol className="grid gap-1.5">
              {TROUBLE_STAGES.map((s, k) => (
                <li
                  key={s.id}
                  className={cn(
                    'rounded-md border px-2.5 py-1.5 text-xs',
                    trouble === s.id ? 'border-danger/50 bg-danger-soft' : 'border-line',
                  )}
                >
                  <span className="font-medium text-ink">
                    {k + 1}. {s.title}
                  </span>
                  {trouble === s.id && <span className="ml-1 text-danger">(your choices fail here)</span>}
                  <span className="block text-ink-muted">{s.look}</span>
                </li>
              ))}
            </ol>
          </div>
        </div>
      }
    >
      <LiveRegion message={message} />
      <div className="grid gap-8">
        <LaunchMap config={config} ev={ev} index={index} />
        <div className="grid gap-6 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
          <EventList events={events} index={index} onSeek={t.seek} />
          <LaptopPanel
            events={events}
            history={history}
            onTry={trySsh}
            onClear={() => setHistory([])}
            config={config}
          />
        </div>
      </div>
    </SimulatorFrame>
  )
}

// ---------------------------------------------------------------------------------------------

function Choice<T extends string>({
  n,
  title,
  name,
  options,
  value,
  onChange,
  children,
}: {
  n: number
  title: string
  name: string
  options: Option<T>[]
  value: T
  onChange(v: T): void
  children?: ReactNode
}) {
  return (
    <fieldset className="min-w-0 rounded-lg border border-line p-3">
      <legend className="px-1 text-sm">
        <span className="mr-1.5 font-mono text-accent">{n}</span>
        <span className="text-ink">{title}</span>
      </legend>
      <div className="grid gap-1.5">
        {options.map((o) => (
          <label
            key={o.id}
            className={cn(
              'flex cursor-pointer items-start gap-2 rounded-md border px-2.5 py-1.5 text-sm transition-colors',
              'has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-accent',
              value === o.id ? 'border-accent/60 bg-accent-soft' : 'border-line hover:border-line-strong',
            )}
          >
            <input
              type="radio"
              name={`cloud-launch-${name}`}
              value={o.id}
              checked={value === o.id}
              onChange={() => onChange(o.id)}
              className="mt-1 accent-[var(--accent)]"
            />
            <span className="min-w-0">
              <span className={cn('block', name === 'key' || name === 'user' ? 'font-mono' : '', 'text-ink')}>
                {o.label}
              </span>
              <span className="block text-xs text-ink-muted">{o.detail}</span>
            </span>
          </label>
        ))}
      </div>
      {children}
    </fieldset>
  )
}

function UserDataPreview({ id }: { id: LaunchConfig['userData'] }) {
  const text = USER_DATA.find((u) => u.id === id)!.text
  return (
    <pre
      tabIndex={0}
      aria-label="User data"
      className="mt-2 h-32 overflow-auto rounded-md border border-line bg-term-bg p-2 font-mono text-[0.7rem] leading-relaxed text-term-ink"
    >
      {text
        ? text.split('\n').map((line, k) => {
            const bad = id === 'broken' && line === ' runcmd:'
            return (
              <span
                key={k}
                className={cn('block', bad && 'bg-[#ff8a7a]/15 text-[#ff8a7a] underline decoration-wavy')}
              >
                {line || ' '}
                {bad && <span className="sr-only"> (YAML error: wrong indentation)</span>}
              </span>
            )
          })
        : '(no user data)'}
    </pre>
  )
}

// ---------------------------------------------------------------------------------------------

function LaunchMap({ config, ev, index }: { config: LaunchConfig; ev: LaunchEvent; index: number }) {
  const calm = useCalmMotion()
  const s = ev.state
  const scheduling = ev.id === 'schedule'
  return (
    <figure className="grid min-w-0 gap-3">
      <figcaption className="flex flex-wrap items-baseline justify-between gap-2">
        <span className="font-display text-lg font-semibold">From the click to a running VM</span>
        <span className="text-xs text-ink-muted">Hosts and their load are illustrative.</span>
      </figcaption>
      <div
        className={cn(
          'flex items-start gap-3 rounded-lg border p-3 text-sm transition-colors duration-200',
          ev.where === 'control plane' ? 'border-accent/60 bg-accent-soft' : 'border-line',
          ev.id === 'rejected' && 'border-danger/50 bg-danger-soft',
        )}
      >
        <Building2 className="mt-0.5 size-4 shrink-0 text-ink-muted" aria-hidden />
        <p className="min-h-10 text-ink-muted">
          <span className="font-medium text-ink">Control plane (scheduler). </span>
          {ev.id === 'request'
            ? 'Request received. Choosing a host…'
            : ev.id === 'rejected'
              ? 'Launch refused: image and instance type architectures differ.'
              : `Placed on ${s.host}: the right architecture, with spare capacity.`}
        </p>
      </div>
      <ol aria-label="Physical hosts" className="grid grid-cols-2 gap-2 md:grid-cols-4">
        {HOSTS.map((h) => {
          const chosen = s.host === h.id
          const full = h.used >= 100
          return (
            <li
              key={h.id}
              className={cn(
                'rounded-lg border p-2.5 text-xs transition-colors duration-200',
                chosen ? 'border-accent bg-surface-2' : 'border-line',
                scheduling && !chosen && 'opacity-60',
              )}
            >
              <div className="flex items-baseline justify-between gap-1">
                <span className="font-mono text-ink">{h.id}</span>
                <span className="font-mono text-ink-faint">{h.arch}</span>
              </div>
              <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-surface-3" aria-hidden>
                <div
                  className={cn('h-full rounded-full', full ? 'bg-danger' : 'bg-ink-muted')}
                  style={{ width: `${h.used}%` }}
                />
              </div>
              <p className="mt-1 text-ink-faint">
                {h.used}% used{full ? ', full' : ''}
                <span className="sr-only">{chosen ? '. Chosen for this instance.' : ''}</span>
              </p>
              <div className="mt-2 grid h-10 place-items-center rounded-md border border-dashed border-line text-[0.68rem] text-ink-faint">
                <AnimatePresence initial={false}>
                  {chosen && s.vm ? (
                    <motion.span
                      key="vm"
                      initial={calm ? false : { opacity: 0, scale: 0.85 }}
                      animate={{ opacity: 1, scale: 1 }}
                      transition={calm ? { duration: 0 } : { type: 'spring', stiffness: 320, damping: 24 }}
                      className="rounded border border-accent bg-accent-soft px-2 py-1 font-medium text-ink"
                    >
                      your VM{s.booted ? ' (running)' : ''}
                    </motion.span>
                  ) : (
                    <span>hypervisor</span>
                  )}
                </AnimatePresence>
              </div>
            </li>
          )
        })}
      </ol>
      <VmPanel config={config} ev={ev} index={index} calm={calm} />
    </figure>
  )
}

function Pill({
  on,
  children,
  tone = 'accent',
}: {
  on: boolean
  children: ReactNode
  tone?: 'accent' | 'success' | 'danger'
}) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[0.7rem] transition-colors duration-200',
        !on && 'border-dashed border-line text-ink-faint',
        on && tone === 'accent' && 'border-accent/50 bg-accent-soft text-ink',
        on && tone === 'success' && 'border-success/40 bg-success-soft text-success',
        on && tone === 'danger' && 'border-danger/40 bg-danger-soft text-danger',
      )}
    >
      {children}
    </span>
  )
}

function stageState(s: InstanceState, id: (typeof CI_STAGES)[number]['id']) {
  if (s.ciDone.includes(id)) return 'done'
  if (s.ciStage === id) return 'running'
  return 'pending'
}

function VmPanel({
  config,
  ev,
  index,
  calm,
}: {
  config: LaunchConfig
  ev: LaunchEvent
  index: number
  calm: boolean
}) {
  const s = ev.state
  const fetching = ev.id === 'ci-network'
  const blocked = config.sshRule === 'none'
  return (
    <div className="grid gap-3 rounded-xl border border-line bg-surface-2/50 p-3 md:p-4">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <span className="eyebrow">Inside the VM</span>
        <span className="text-xs text-ink-muted">Boot:</span>
        {['firmware', 'bootloader', 'kernel', 'systemd (PID 1)'].map((b) => (
          <Pill key={b} on={s.booted}>
            {b}
          </Pill>
        ))}
      </div>
      <div>
        <p className="mb-1.5 text-xs text-ink-muted">
          cloud-init stages{s.datasource ? ` · datasource ${s.datasource}` : ''}
          {s.ci !== 'not started' && <span className="ml-1 font-mono">· status: {s.ci}</span>}
        </p>
        <ol className="grid grid-cols-2 gap-2 lg:grid-cols-4" aria-label="cloud-init stages">
          {CI_STAGES.map((st) => {
            const state = stageState(s, st.id)
            return (
              <li
                key={st.id}
                className={cn(
                  'rounded-lg border p-2 text-xs transition-colors duration-200',
                  state === 'done' && 'border-success/40 bg-success-soft',
                  state === 'running' && 'border-accent bg-accent-soft',
                  state === 'pending' && 'border-dashed border-line',
                )}
              >
                <span className="flex items-center gap-1.5 font-mono font-medium text-ink">
                  {state === 'done' ? (
                    <Check className="size-3.5 text-success" aria-hidden />
                  ) : state === 'running' ? (
                    <LoaderCircle className="size-3.5 text-accent motion-safe:animate-spin" aria-hidden />
                  ) : (
                    <Circle className="size-3.5 text-ink-faint" aria-hidden />
                  )}
                  {st.title}
                  <span className="sr-only">: {state}</span>
                </span>
                <span className="mt-1 block leading-snug text-ink-muted">{st.does}</span>
              </li>
            )
          })}
        </ol>
      </div>
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <span className="rounded-md border border-line bg-surface px-2 py-1 font-mono text-ink">VM</span>
        <div className="relative h-4 min-w-16 flex-1" aria-hidden>
          <div
            className={cn(
              'absolute inset-x-0 top-1/2 border-t border-dashed',
              s.metadata ? 'border-accent' : 'border-line-strong',
            )}
          />
          {fetching && !calm && (
            <motion.span
              key={index}
              className="absolute top-1/2 size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-accent"
              initial={{ left: '0%' }}
              animate={{ left: ['0%', '100%', '0%'] }}
              transition={{ duration: 0.6, times: [0, 0.5, 1], ease: 'easeInOut' }}
            />
          )}
        </div>
        <span
          className={cn(
            'rounded-md border px-2 py-1',
            s.metadata ? 'border-accent/60 bg-accent-soft text-ink' : 'border-line text-ink-muted',
          )}
        >
          Metadata service <span className="font-mono">{METADATA_ADDRESS}</span>
        </span>
        <span className="w-full text-ink-muted sm:w-auto">
          {s.metadata ? 'Read: instance ID, hostname, network, public SSH key, user data.' : 'Not read yet.'}
        </span>
      </div>
      <div className="flex flex-wrap gap-2">
        <Pill on={s.hostname !== 'not set'}>hostname: {s.hostname === 'not set' ? '…' : s.hostname}</Pill>
        <Pill on={s.keyInstalled}>
          <KeyRound className="size-3" aria-hidden /> authorized_keys:{' '}
          {s.keyInstalled ? 'your public key' : 'empty'}
        </Pill>
        <Pill on={s.sshd} tone="success">
          sshd :22 {s.sshd ? 'listening' : 'not yet'}
        </Pill>
        <Pill
          on={s.nginx === 'running' || s.nginx === 'installing' || s.nginx === 'not installed'}
          tone={s.nginx === 'not installed' ? 'danger' : s.nginx === 'running' ? 'success' : 'accent'}
        >
          nginx: {s.nginx}
        </Pill>
        {s.userDataProblem && (
          <Pill on tone="danger">
            user data: not valid YAML
          </Pill>
        )}
      </div>
      <div className="flex flex-wrap items-center gap-2 border-t border-line pt-3 text-xs">
        <span className="inline-flex items-center gap-1 rounded-md border border-line bg-surface px-2 py-1 text-ink">
          <Laptop className="size-3.5" aria-hidden /> You{' '}
          <span className="font-mono text-ink-faint">{MY_IP}</span>
        </span>
        <span aria-hidden className="text-ink-faint">
          →
        </span>
        <span
          className={cn(
            'inline-flex items-center gap-1 rounded-md border px-2 py-1',
            blocked
              ? 'border-danger/50 bg-danger-soft text-danger'
              : 'border-success/40 bg-success-soft text-success',
          )}
        >
          {blocked ? (
            <ShieldX className="size-3.5" aria-hidden />
          ) : (
            <ShieldCheck className="size-3.5" aria-hidden />
          )}
          Security group:{' '}
          {blocked
            ? 'drops port 22'
            : config.sshRule === 'anywhere'
              ? 'allows 22 from anywhere'
              : 'allows 22 from your IP'}
        </span>
        <span aria-hidden className="text-ink-faint">
          →
        </span>
        <span className="rounded-md border border-line bg-surface px-2 py-1 font-mono text-ink">
          {PUBLIC_IP}:22 {s.sshd ? '(sshd)' : s.networkUp ? '(nothing listening)' : '(no reply)'}
        </span>
      </div>
    </div>
  )
}

// ---------------------------------------------------------------------------------------------

function EventList({
  events,
  index,
  onSeek,
}: {
  events: LaunchEvent[]
  index: number
  onSeek(i: number): void
}) {
  return (
    <section aria-labelledby="cl-timeline" className="min-w-0">
      <h2 id="cl-timeline" className="mb-2 font-display text-lg font-semibold">
        Timeline
      </h2>
      <ol className="relative grid gap-0.5 border-l border-line pl-3">
        {events.map((e, i) => (
          <li key={e.id} className="relative">
            <span
              aria-hidden
              className={cn(
                'absolute -left-[17px] top-3 size-2 rounded-full border',
                i < index && 'border-success bg-success',
                i === index && 'border-accent bg-accent',
                i > index && 'border-line-strong bg-surface',
              )}
            />
            <button
              type="button"
              onClick={() => onSeek(i)}
              aria-current={i === index ? 'step' : undefined}
              className={cn(
                'grid w-full grid-cols-[3.25rem_minmax(0,1fr)] gap-2 rounded-md px-2 py-1.5 text-left text-sm transition-colors',
                i === index
                  ? 'bg-surface-3 text-ink'
                  : i < index
                    ? 'text-ink hover:bg-surface-2'
                    : 'text-ink-faint hover:bg-surface-2 hover:text-ink-muted',
              )}
            >
              <span className="font-mono text-xs tabular-nums leading-5">t+{e.t}s</span>
              <span className="min-w-0">
                {e.title}
                <span className="block text-[0.7rem] text-ink-faint">{e.where}</span>
              </span>
            </button>
          </li>
        ))}
      </ol>
      <p className="mt-2 text-xs text-ink-faint">Times are illustrative. Select a step to jump to it.</p>
    </section>
  )
}

function LaptopPanel({
  events,
  history,
  onTry,
  onClear,
  config,
}: {
  events: LaunchEvent[]
  history: Attempt[]
  onTry(): void
  onClear(): void
  config: LaunchConfig
}) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (ref.current) ref.current.scrollTop = ref.current.scrollHeight
  }, [history])
  const last = history[history.length - 1]
  const lines: (TermLine | { kind: 'sep'; text: string })[] = history.flatMap((h) => [
    { kind: 'sep' as const, text: `at t+${events[h.at]?.t ?? 0}s: ${events[h.at]?.title ?? ''}` },
    ...h.result.lines,
  ])
  return (
    <section aria-labelledby="cl-laptop" className="min-w-0">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <h2 id="cl-laptop" className="font-display text-lg font-semibold">
          Your laptop
        </h2>
        <div className="flex gap-1">
          <Button size="sm" variant="primary" onClick={onTry}>
            <SquareTerminal aria-hidden /> Try ssh now
          </Button>
          <Button size="sm" variant="ghost" onClick={onClear} disabled={!history.length}>
            Clear
          </Button>
        </div>
      </div>
      <p className="mb-2 font-mono text-xs text-ink-muted">
        $ ssh -i mykey.pem {config.loginUser}@{PUBLIC_IP}
      </p>
      <div
        ref={ref}
        role="region"
        aria-label="Laptop terminal, simulated"
        tabIndex={0}
        className="h-48 overflow-y-auto rounded-lg border border-line bg-term-bg p-3 font-mono text-xs leading-relaxed text-term-ink focus-visible:outline-2 focus-visible:outline-accent"
      >
        {lines.length === 0 && (
          <p className="font-sans italic text-term-ink/60">Step to any moment of the launch, then try ssh.</p>
        )}
        {lines.map((l, k) =>
          l.kind === 'sep' ? (
            <p
              key={k}
              className="mt-2 border-t border-white/10 pt-1 font-sans text-[0.68rem] uppercase tracking-wider text-term-ink/50 first:mt-0 first:border-0 first:pt-0"
            >
              {l.text}
            </p>
          ) : (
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
          ),
        )}
      </div>
      <p className="mt-2 min-h-10 text-sm text-ink-muted">
        {last ? (
          <>
            {last.result.why}
            {last.result.caseAttempt ? (
              <span className="text-ink"> Case Study 4, attempt {last.result.caseAttempt}.</span>
            ) : null}
          </>
        ) : (
          'Italic lines describe what you would see rather than quote it.'
        )}
      </p>
    </section>
  )
}
