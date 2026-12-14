import { useMemo, useState, type ReactNode } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { arc, type DefaultArcObject } from 'd3-shape'
import { Check, CircleDashed, Layers, Plus, ShieldCheck, TriangleAlert, X } from 'lucide-react'
import { meta } from './meta'
import {
  abilities,
  COMPARISON,
  featureOf,
  ILLUSTRATIVE,
  LIMITS,
  NAMESPACES,
  ONE_SENTENCE,
  PRESETS,
  processView,
  sameConfig,
  SECURITY,
  summarise,
  toggle,
  type Ability,
  type Config,
  type Feature,
  type Group,
} from './model'
import { LiveRegion, series, SimulatorFrame, useCalmMotion } from '../kit'
import { cn } from '@/lib/utils'

const CHIP: Record<string, string> = {
  cpu: 'CPU',
  memory: 'Memory',
  pids: 'Processes',
  io: 'I/O',
  capabilities: 'Drop capabilities',
  seccomp: 'seccomp',
  lsm: 'AppArmor / SELinux',
}

const GROUPS: { group: Group; title: string; sub: string; list: Feature<string>[] }[] = [
  { group: 'ns', title: 'Namespaces', sub: 'what it can see', list: NAMESPACES },
  { group: 'limits', title: 'cgroups', sub: 'what it can use', list: LIMITS },
  { group: 'security', title: 'Security layers', sub: 'what it is allowed to do', list: SECURITY },
]

const isOn = (c: Config, group: Group, id: string) =>
  group === 'ns'
    ? c.ns[id as keyof Config['ns']]
    : group === 'limits'
      ? c.limits[id as keyof Config['limits']]
      : c.security[id as keyof Config['security']]

export default function ContainersVmsSimulator() {
  const [config, setConfig] = useState<Config>(PRESETS[0]!.config)
  const [last, setLast] = useState<{ group: Group; id: string } | null>(null)
  const [message, setMessage] = useState('')
  const view = useMemo(() => processView(config), [config])
  const able = useMemo(() => abilities(config), [config])
  const sum = summarise(config)
  const preset = PRESETS.find((p) => sameConfig(p.config, config)) ?? null

  const flip = (group: Group, id: string) => {
    const next = toggle(config, group, id)
    const f = featureOf(group, id)!
    const on = isOn(next, group, id)
    setConfig(next)
    setLast({ group, id })
    setMessage(
      `${f.label} ${on ? 'on' : 'off'}. ${on ? f.note : 'That isolation is removed.'} The kernel is still the host’s.`,
    )
  }
  const applyPreset = (id: string) => {
    const p = PRESETS.find((x) => x.id === id)!
    setConfig(p.config)
    setLast(null)
    setMessage(`${p.label}. ${p.why}`)
  }
  const lastFeature = last ? featureOf(last.group, last.id) : undefined
  const lastOn = last ? isOn(config, last.group, last.id) : false

  return (
    <SimulatorFrame
      meta={meta}
      simplifications={[
        'One process, assumed to run as root inside the container, as many do. PIDs, addresses, the hostname, the UID mapping and the kernel version are illustrative.',
        'A runtime applies these features together when it starts a container. Here they are switched one at a time to show what each adds.',
        'Each feature is shown on its own. In reality they interact: for example, changing the hostname inside a UTS namespace also needs the right capability.',
        'seccomp, AppArmor and SELinux profiles vary. The model only says what kind of thing each one restricts.',
        'Image layers, networking (bridge, NAT, port publishing) and cgroup settings are summarised in a line each.',
      ]}
      controls={
        <div className="grid w-full gap-4">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm text-ink-muted">Presets</span>
            {PRESETS.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => applyPreset(p.id)}
                aria-pressed={preset?.id === p.id}
                className={cn(
                  'rounded-full border px-3 py-1 text-xs transition-colors',
                  preset?.id === p.id
                    ? 'border-accent bg-accent-soft text-accent'
                    : 'border-line text-ink-muted hover:text-ink',
                )}
              >
                {p.label}
              </button>
            ))}
          </div>
          <div className="grid gap-4 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)_minmax(0,1fr)]">
            {GROUPS.map((g) => (
              <fieldset key={g.group} className="min-w-0">
                <legend className="mb-2 text-sm">
                  <span className="text-ink">{g.title}</span>{' '}
                  <span className="text-ink-muted">· {g.sub}</span>
                </legend>
                <div className="flex flex-wrap gap-1.5">
                  {g.list.map((f) => {
                    const on = isOn(config, g.group, f.id)
                    const text = g.group === 'ns' ? f.short : (CHIP[f.id] ?? f.short)
                    return (
                      <button
                        key={f.id}
                        type="button"
                        aria-pressed={on}
                        aria-label={`${text}: ${f.label}`}
                        onClick={() => flip(g.group, f.id)}
                        className={cn(
                          'inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs transition-colors duration-150',
                          g.group === 'ns' && 'font-mono',
                          on
                            ? 'border-accent bg-accent-soft text-accent'
                            : 'border-line text-ink-muted hover:border-line-strong hover:text-ink',
                        )}
                      >
                        {on ? (
                          <Check className="size-3" aria-hidden />
                        ) : (
                          <Plus className="size-3" aria-hidden />
                        )}
                        {text}
                      </button>
                    )
                  })}
                </div>
              </fieldset>
            ))}
          </div>
        </div>
      }
      aside={
        <div className="grid gap-5">
          <div>
            <p className="eyebrow mb-2">The one-sentence answer</p>
            <p className="font-display text-lg leading-snug">{ONE_SENTENCE}</p>
            <p className="mt-1 text-xs text-ink-faint">Lesson 8.1</p>
          </div>
          <div className="min-h-28">
            <p className="eyebrow mb-1.5">{lastFeature ? 'What you just changed' : 'Try this'}</p>
            {lastFeature ? (
              <>
                <p className="font-medium text-ink">
                  {lastFeature.label} {lastOn ? 'on' : 'off'}
                </p>
                <p className="text-ink-muted">
                  <span className="text-ink">{last?.group === 'ns' ? 'Isolates' : 'Controls'}:</span>{' '}
                  {lastFeature.isolates}. {lastFeature.note}
                </p>
              </>
            ) : (
              <p className="text-ink-muted">
                {preset ? preset.why : 'Switch features on and off.'} Add the namespaces one by one and watch
                the views on the left change. Then look at the kernel row.
              </p>
            )}
          </div>
          <dl className="grid grid-cols-3 gap-2 text-center">
            <Stat label="Namespaces" value={`${sum.namespaces}/${NAMESPACES.length}`} />
            <Stat label="cgroup limits" value={`${sum.limits}/${LIMITS.length}`} />
            <Stat label="Security" value={`${sum.security}/${SECURITY.length}`} />
          </dl>
          <div className="rounded-md border border-accent/40 bg-accent-soft p-3 text-xs leading-relaxed text-ink-muted">
            <p className="mb-1 font-medium text-ink">Still the host’s kernel</p>
            Whatever you switch on, <code className="font-mono">uname -r</code> inside shows the host’s kernel
            ({ILLUSTRATIVE.hostKernel}, illustrative). A kernel bug or a misconfiguration such as{' '}
            <code className="font-mono">--privileged</code> can let a container escape to the host. That is
            why untrusted tenants are often put in VMs, or in containers inside VMs.
          </div>
        </div>
      }
    >
      <LiveRegion message={message} />
      <div className="grid gap-8">
        <div className="grid gap-6 lg:grid-cols-[minmax(0,300px)_minmax(0,1fr)]">
          <IsolationRings config={config} />
          <ProcessView items={view} />
        </div>
        <Abilities list={able} />
        <Stacks config={config} />
      </div>
    </SimulatorFrame>
  )
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-line bg-surface-2 px-2 py-2.5">
      <dd className="font-mono text-xl tabular-nums text-ink">{value}</dd>
      <dt className="mt-0.5 text-[0.68rem] leading-tight text-ink-faint">{label}</dt>
    </div>
  )
}

// ---------------------------------------------------------------------------------------------

const RINGS: {
  group: Group
  list: Feature<string>[]
  inner: number
  outer: number
  colour: string
  offset: number
}[] = [
  { group: 'ns', list: NAMESPACES, inner: 44, outer: 76, colour: series(1), offset: 0 },
  { group: 'limits', list: LIMITS, inner: 82, outer: 106, colour: series(0), offset: 0 },
  // Offset so a segment boundary sits at the bottom, where the system-call line passes.
  { group: 'security', list: SECURITY, inner: 112, outer: 134, colour: series(6), offset: Math.PI / 3 },
]

const RING_TEXT: Record<string, string> = {
  capabilities: 'caps',
  lsm: 'LSM',
  memory: 'mem',
  pids: 'pids',
  cpu: 'cpu',
  io: 'io',
  seccomp: 'seccomp',
}

function IsolationRings({ config }: { config: Config }) {
  const calm = useCalmMotion()
  const sum = summarise(config)
  const C = 150
  const gen = arc<DefaultArcObject>()
  const transition = { duration: calm ? 0 : 0.22 }
  const label = `Diagram: the process wrapped in ${sum.namespaces} of 8 namespaces${sum.isolated.length ? ` (${sum.isolated.join(', ')})` : ''}, ${sum.limits} of 4 cgroup limits and ${sum.security} of 3 security layers. Its system calls still go straight to the one shared host kernel.`
  return (
    <figure className="mx-auto w-full max-w-[300px]">
      <svg viewBox="0 0 300 352" className="w-full" role="img" aria-label={label}>
        {RINGS.map((r) => {
          const step = (Math.PI * 2) / r.list.length
          return r.list.map((f, k) => {
            const d: DefaultArcObject = {
              innerRadius: r.inner,
              outerRadius: r.outer,
              startAngle: r.offset + k * step,
              endAngle: r.offset + (k + 1) * step,
              padAngle: 0.035,
            }
            const on = isOn(config, r.group, f.id)
            const [cx, cy] = gen.centroid(d)
            return (
              <g key={`${r.group}-${f.id}`} transform={`translate(${C},${C})`}>
                <motion.path
                  d={gen(d) ?? ''}
                  initial={false}
                  animate={{ fillOpacity: on ? 0.28 : 0, strokeOpacity: on ? 1 : 0.9 }}
                  transition={transition}
                  fill={r.colour}
                  stroke={on ? r.colour : 'var(--line-strong)'}
                  strokeWidth={on ? 1.5 : 1}
                  strokeDasharray={on ? undefined : '3 3'}
                />
                <text
                  x={cx}
                  y={cy}
                  textAnchor="middle"
                  dominantBaseline="middle"
                  className={cn(
                    'font-mono text-[9px]',
                    on ? 'fill-[var(--ink)] font-semibold' : 'fill-[var(--ink-faint)]',
                  )}
                >
                  {r.group === 'ns' ? f.short : (RING_TEXT[f.id] ?? f.short)}
                </text>
              </g>
            )
          })
        })}
        {/* the process */}
        <circle cx={C} cy={C} r={36} fill="var(--surface-2)" stroke="var(--ink-muted)" />
        <text x={C} y={C - 6} textAnchor="middle" className="fill-[var(--ink)] text-[11px] font-medium">
          process
        </text>
        <text x={C} y={C + 10} textAnchor="middle" className="fill-[var(--ink-muted)] font-mono text-[10px]">
          {config.ns.pid ? 'PID 1' : `PID ${ILLUSTRATIVE.hostPid}`}
        </text>
        {/* system calls go straight to the shared kernel */}
        <line
          x1={C}
          x2={C}
          y1={C + 37}
          y2={316}
          stroke="var(--accent)"
          strokeWidth={1.5}
          strokeDasharray="4 3"
        />
        <path
          d={`M${C - 4},${310} L${C},${316} L${C + 4},${310}`}
          fill="none"
          stroke="var(--accent)"
          strokeWidth={1.5}
        />
        <text x={C + 8} y={300} className="fill-[var(--ink-muted)] text-[9px]">
          system calls
        </text>
        {config.security.seccomp && (
          <g>
            <rect x={C - 14} y={291} width={28} height={6} rx={2} fill={series(6)} />
            <text x={C - 18} y={297} textAnchor="end" className="fill-[var(--ink-muted)] text-[9px]">
              filtered
            </text>
          </g>
        )}
        <rect
          x={20}
          y={318}
          width={260}
          height={30}
          rx={6}
          fill="var(--accent-soft)"
          stroke="var(--accent)"
        />
        <text x={C} y={337} textAnchor="middle" className="fill-[var(--ink)] text-[11px] font-semibold">
          ONE host kernel, shared ({ILLUSTRATIVE.hostKernel})
        </text>
      </svg>
      <figcaption className="mt-2 grid gap-1 text-xs text-ink-muted">
        {RINGS.map((r) => (
          <span key={r.group} className="inline-flex items-center gap-2">
            <svg width="14" height="10" aria-hidden>
              <rect
                x="1"
                y="1"
                width="12"
                height="8"
                rx="2"
                fill={r.colour}
                fillOpacity={0.3}
                stroke={r.colour}
              />
            </svg>
            {GROUPS.find((g) => g.group === r.group)!.title}: {GROUPS.find((g) => g.group === r.group)!.sub}
          </span>
        ))}
        <span>Dashed outline: switched off. Filled: switched on.</span>
      </figcaption>
    </figure>
  )
}

// ---------------------------------------------------------------------------------------------

function ProcessView({ items }: { items: ReturnType<typeof processView> }) {
  const calm = useCalmMotion()
  return (
    <section aria-labelledby="cvm-sees" className="min-w-0">
      <h2 id="cvm-sees" className="mb-1 font-display text-lg font-semibold">
        What the process sees
      </h2>
      <p className="mb-3 text-xs text-ink-muted">
        Values are illustrative. The command is what you could run inside to look.
      </p>
      <ul className="grid gap-2 sm:grid-cols-2">
        {items.map((v) => {
          const kernel = v.id === 'kernel'
          return (
            <li
              key={v.id}
              className={cn(
                'grid grid-cols-[auto_minmax(0,1fr)] gap-x-2.5 rounded-lg border px-3 py-2.5 transition-colors duration-200',
                kernel
                  ? 'border-accent/50 bg-accent-soft sm:col-span-2'
                  : v.isolated
                    ? 'border-success/40 bg-success-soft'
                    : 'border-line',
              )}
            >
              {kernel ? (
                <Layers className="mt-0.5 size-4 text-accent" aria-hidden />
              ) : v.isolated ? (
                <ShieldCheck className="mt-0.5 size-4 text-success" aria-hidden />
              ) : (
                <CircleDashed className="mt-0.5 size-4 text-ink-faint" aria-hidden />
              )}
              <div className="min-w-0">
                <div className="flex flex-wrap items-baseline justify-between gap-x-2">
                  <span className="text-sm font-medium text-ink">
                    {v.label}
                    <span className="sr-only">
                      :{' '}
                      {kernel
                        ? 'always shared with the host'
                        : v.isolated
                          ? 'isolated'
                          : 'shared with the host'}
                    </span>
                  </span>
                  <code className="font-mono text-[0.68rem] text-ink-faint">{v.probe}</code>
                </div>
                <AnimatePresence mode="wait" initial={false}>
                  <motion.p
                    key={v.value}
                    initial={calm ? false : { opacity: 0, y: 3 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={calm ? { opacity: 1 } : { opacity: 0, y: -3 }}
                    transition={{ duration: calm ? 0 : 0.16 }}
                    className="min-h-10 text-sm text-ink"
                  >
                    {v.value}
                  </motion.p>
                </AnimatePresence>
                <p className="min-h-8 text-xs text-ink-muted">{v.detail}</p>
              </div>
            </li>
          )
        })}
      </ul>
    </section>
  )
}

// ---------------------------------------------------------------------------------------------

function Answer({ a }: { a: Ability }) {
  // Mint when isolation is doing its job, coral when a "yes" is a risk, neutral otherwise.
  const good = a.kind === 'benefit' ? (a.can ? true : null) : a.kind === 'risk' ? !a.can : null
  const tone =
    good === null
      ? 'border-line text-ink-muted'
      : good
        ? 'border-success/40 bg-success-soft text-success'
        : 'border-danger/40 bg-danger-soft text-danger'
  const Icon = good === null ? X : good ? (a.can ? Check : ShieldCheck) : TriangleAlert
  return (
    <span
      className={cn(
        'inline-flex shrink-0 items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-medium',
        tone,
      )}
    >
      <Icon className="size-3" aria-hidden />
      {a.can ? 'Yes' : 'No'}
    </span>
  )
}

function Abilities({ list }: { list: Ability[] }) {
  return (
    <section aria-labelledby="cvm-can" className="min-w-0">
      <h2 id="cvm-can" className="mb-1 font-display text-lg font-semibold">
        What can it do?
      </h2>
      <p className="mb-3 text-xs text-ink-muted">
        Assuming its main process runs as root inside. Coral marks a risk to the host or its neighbours, mint
        marks isolation doing its job.
      </p>
      <ul className="grid gap-2 md:grid-cols-2">
        {list.map((a) => (
          <li key={a.id} className="rounded-lg border border-line px-3 py-2.5">
            <div className="flex items-start justify-between gap-3">
              <span className="text-sm text-ink">{a.question}?</span>
              <Answer a={a} />
            </div>
            <p className="mt-1 text-xs text-ink-muted">{a.because}</p>
          </li>
        ))}
      </ul>
    </section>
  )
}

// ---------------------------------------------------------------------------------------------

function Layer({
  children,
  tone,
  className,
}: {
  children: ReactNode
  tone: 'app' | 'own' | 'shared' | 'hv' | 'hw' | 'runtime'
  className?: string
}) {
  return (
    <div
      className={cn(
        'rounded-md border px-2.5 py-2 text-center text-xs leading-snug',
        tone === 'app' && 'border-line-strong bg-surface text-ink',
        tone === 'own' && 'border-info/50 bg-info-soft text-ink',
        tone === 'shared' && 'border-accent bg-accent-soft font-semibold text-ink',
        tone === 'hv' && 'border-line-strong bg-surface-3 text-ink',
        tone === 'hw' && 'border-line bg-surface-2 text-ink-muted',
        tone === 'runtime' && 'border-dashed border-line-strong text-ink-muted',
        className,
      )}
    >
      {children}
    </div>
  )
}

function Stacks({ config }: { config: Config }) {
  const sum = summarise(config)
  const tags = [
    ...NAMESPACES.filter((n) => config.ns[n.id]).map((n) => n.short),
    ...LIMITS.filter((l) => config.limits[l.id]).map((l) => RING_TEXT[l.id] ?? l.short),
    ...SECURITY.filter((s) => config.security[s.id]).map((s) => RING_TEXT[s.id] ?? s.short),
  ]
  return (
    <section aria-labelledby="cvm-stacks" className="grid gap-4">
      <div>
        <h2 id="cvm-stacks" className="font-display text-lg font-semibold">
          Two stacks, side by side
        </h2>
        <p className="text-xs text-ink-muted">
          Read each stack from the hardware up. The difference is where the kernel sits.
        </p>
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <div className="grid content-start gap-1.5 rounded-xl border border-line p-3">
          <p className="eyebrow mb-1">Virtual machines: each has its own kernel</p>
          <div className="grid grid-cols-2 gap-1.5">
            <Layer tone="app">App A + libraries</Layer>
            <Layer tone="app">App B + libraries</Layer>
            <Layer tone="own">Guest OS with its own kernel</Layer>
            <Layer tone="own">Guest OS with its own kernel</Layer>
          </div>
          <Layer tone="hv">Hypervisor (KVM, Xen, Hyper-V, ESXi) presents virtual hardware</Layer>
          <Layer tone="hw">Physical hardware</Layer>
        </div>
        <div className="grid content-start gap-1.5 rounded-xl border border-line p-3">
          <p className="eyebrow mb-1">Containers: all share the host kernel</p>
          <div className="grid grid-cols-2 gap-1.5">
            <Layer tone="app" className="ring-1 ring-accent/60">
              App A + libraries
              <span className="mt-1 block font-mono text-[0.62rem] leading-tight text-ink-muted">
                {tags.length ? tags.join(' · ') : 'plain process: nothing isolated'}
              </span>
              <span className="sr-only">
                This is the process you are building, with {sum.namespaces} namespaces.
              </span>
            </Layer>
            <Layer tone="app">App B + libraries</Layer>
          </div>
          <Layer tone="runtime">
            Container runtime (containerd, runc, Docker, LXD) sets up the namespaces and cgroups
          </Layer>
          <Layer tone="shared">ONE shared host kernel (Linux)</Layer>
          <Layer tone="hw">Physical hardware</Layer>
        </div>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[320px] border-collapse text-left text-xs sm:text-sm">
          <caption className="sr-only">Virtual machine and container compared, from Lesson 8.1</caption>
          <thead>
            <tr className="border-b border-line-strong text-ink-faint">
              <th scope="col" className="py-2 pr-3 font-normal">
                <span className="sr-only">Aspect</span>
              </th>
              <th scope="col" className="py-2 pr-3 font-medium text-ink">
                Virtual machine
              </th>
              <th scope="col" className="py-2 font-medium text-ink">
                Container
              </th>
            </tr>
          </thead>
          <tbody>
            {COMPARISON.map((r) => (
              <tr key={r.aspect} className="border-b border-line align-top">
                <th scope="row" className="py-2 pr-3 font-normal text-ink-muted">
                  {r.aspect}
                </th>
                <td className="py-2 pr-3 text-ink">{r.vm}</td>
                <td className={cn('py-2 text-ink', r.aspect === 'Kernel' && 'font-semibold text-accent')}>
                  {r.container}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}
