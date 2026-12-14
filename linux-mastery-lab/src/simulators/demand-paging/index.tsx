import { useMemo, useState, type CSSProperties } from 'react'
import { LayoutGroup, motion } from 'motion/react'
import { scaleLog } from 'd3-scale'
import { line } from 'd3-shape'
import { AlertTriangle, Check, X } from 'lucide-react'
import { meta } from './meta'
import {
  BLOCK_GB,
  FAULT_NS,
  formatCount,
  formatSeconds,
  JOB,
  JOB_RAM_BLOCKS,
  LESSON_SLOWDOWN_TABLE,
  MAX_SWAP_GB,
  minSwapToPass,
  MODE_LABEL,
  PAGES_PER_BLOCK,
  pagesFor,
  PRESETS,
  PROGRAM_GB,
  RAM_GB,
  RAM_NS,
  RESERVED_GB,
  simulate,
  slowdown,
  averageAccessNs,
  STORAGE_LABEL,
  WORKERS,
  cellKey,
  type Cell,
  type CommitDecision,
  type Config,
  type OvercommitMode,
  type PageState,
  type Step,
  type Storage,
} from './model'
import { LiveRegion, markerPath, series, SimulatorFrame, Transport, useCalmMotion, useTimeline } from '../kit'
import { Badge } from '@/components/ui/badge'
import { Segmented } from '@/components/ui/segmented'
import { Slider } from '@/components/ui/slider'
import { cn } from '@/lib/utils'

const SPRING = { type: 'spring', stiffness: 260, damping: 30, mass: 0.8 } as const

export default function DemandPagingSimulator() {
  const [config, setConfig] = useState<Config>(PRESETS[1]!.config)
  const [preset, setPreset] = useState<string | null>(PRESETS[1]!.id)
  const run = useMemo(() => simulate(config), [config])
  const t = useTimeline(run.steps.length, { intervalMs: 1500 })
  const step = run.steps[Math.min(t.index, run.steps.length - 1)]!

  const update = (patch: Partial<Config>) => {
    setConfig((c) => ({ ...c, ...patch }))
    setPreset(null)
    t.reset()
  }
  const applyPreset = (id: string) => {
    const p = PRESETS.find((x) => x.id === id)
    if (!p) return
    setPreset(id)
    setConfig(p.config)
    t.reset()
  }
  const story = PRESETS.find((p) => p.id === preset)?.story

  return (
    <SimulatorFrame
      meta={meta}
      timeline={t}
      simplifications={[
        `The machine is scaled: one block stands for 4 GB of pages that behave alike (${formatCount(PAGES_PER_BLOCK)} real 4 KiB pages). Fault counters are reported in real pages, but the kernel actually handles each page on its own.`,
        `16 GB of RAM is held by the kernel and other processes and is never reclaimed here (illustrative, chosen so the job’s RSS tops out near the 240 GB in case study 1). A real kernel also drops clean page cache first.`,
        'Reclaim picks the exact least recently used block. Linux approximates LRU with active and inactive lists and the hardware accessed bit (Lesson 2.2), and starts reclaiming before RAM is completely full (watermarks, kswapd).',
        'A swap slot is freed as soon as its block is read back in. Linux may keep it as swap cache. Readahead, compressed swap and transparent huge pages are left out.',
        'Mode 2 counts only the jobs shown here as committed memory, and the commit limit ignores huge pages. The second job’s size and its four workers are illustrative; the case study does not give them.',
        'The OOM killer’s badness score is reduced to memory use (RSS + swap), with oom_score_adj = 0 for every process.',
        'The stall time multiplies major faults by the lesson’s rounded per-fault cost. It is illustrative, not a prediction.',
      ]}
      controls={
        <div className="grid w-full gap-5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm text-ink-muted">Case study 1</span>
            {PRESETS.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => applyPreset(p.id)}
                aria-pressed={preset === p.id}
                className={cn(
                  'rounded-full border px-3 py-1 text-xs transition-colors',
                  preset === p.id
                    ? 'border-accent bg-accent-soft text-accent'
                    : 'border-line text-ink-muted hover:text-ink',
                )}
              >
                {p.label}
              </button>
            ))}
          </div>
          <div className="grid gap-x-6 gap-y-5 md:grid-cols-2 xl:grid-cols-3">
            <div className="grid gap-2">
              <Slider
                label="Swap size"
                value={config.swapGB}
                min={0}
                max={MAX_SWAP_GB}
                step={4}
                onChange={(v) => update({ swapGB: v })}
                format={(v) => (v === 0 ? 'none' : `${v} GB`)}
              />
              <div className="flex flex-wrap gap-1.5" role="group" aria-label="Swap size shortcuts">
                {[0, 44, 64, 172, 512].map((v) => (
                  <button
                    key={v}
                    type="button"
                    onClick={() => update({ swapGB: v })}
                    aria-pressed={config.swapGB === v}
                    className={cn(
                      'rounded border px-2 py-0.5 font-mono text-[0.7rem] transition-colors',
                      config.swapGB === v
                        ? 'border-accent text-accent'
                        : 'border-line text-ink-muted hover:text-ink',
                    )}
                  >
                    {v === 0 ? 'none' : `${v} GB`}
                  </button>
                ))}
              </div>
            </div>
            <div className="grid content-start gap-2">
              <span className="text-sm text-ink-muted">vm.overcommit_memory</span>
              <Segmented
                label="vm.overcommit_memory"
                value={String(config.mode)}
                onChange={(v) => update({ mode: Number(v) as OvercommitMode })}
                options={([0, 1, 2] as const).map((m) => ({
                  value: String(m),
                  label: `${m} ${MODE_LABEL[m]}`,
                }))}
              />
            </div>
            <Slider
              label="Working set (actively used)"
              value={config.workingSetGB}
              min={4}
              max={PROGRAM_GB}
              step={4}
              onChange={(v) => update({ workingSetGB: v })}
              format={(v) => `${v} GB`}
            />
            <div className="grid content-start gap-2">
              <span className="text-sm text-ink-muted">Swap device</span>
              <Segmented
                label="Swap device"
                value={config.storage}
                onChange={(v) => update({ storage: v as Storage })}
                options={[
                  { value: 'nvme', label: STORAGE_LABEL.nvme },
                  { value: 'hdd', label: STORAGE_LABEL.hdd },
                ]}
              />
            </div>
            <Slider
              label="Second job (Thursday)"
              value={config.secondJobGB}
              min={0}
              max={MAX_SWAP_GB}
              step={16}
              onChange={(v) => update({ secondJobGB: v })}
              format={(v) => (v === 0 ? 'none' : `${v} GB (${WORKERS} × ${v / WORKERS} GB)`)}
            />
          </div>
          <Transport t={t} labels={run.steps.map((s) => s.title)} className="w-full" />
        </div>
      }
      aside={<Aside config={config} step={step} story={story} />}
    >
      <LiveRegion message={`Step ${t.index + 1} of ${run.steps.length}: ${step.title}. ${step.note}`} />
      <div className="grid gap-8">
        <StepCard step={step} index={t.index} count={run.steps.length} />
        <LayoutGroup id="demand-paging">
          <AddressSpaces step={step} />
          <PhysicalMemory step={step} swapGB={config.swapGB} />
        </LayoutGroup>
        <CounterRow step={step} storage={config.storage} />
        <SlowdownChart storage={config.storage} />
      </div>
    </SimulatorFrame>
  )
}

// ---------------------------------------------------------------------------------------------

function faultBadge(step: Step) {
  if (step.kind === 'refused') return <Badge tone="danger">refused at malloc</Badge>
  if (step.kind === 'oom') return <Badge tone="danger">OOM killer</Badge>
  if (step.kind === 'thrashing') return <Badge tone="danger">thrashing</Badge>
  if (step.kind === 'steady') return <Badge tone="success">working set fits</Badge>
  if (step.fault === 'minor') return <Badge tone="info">minor fault</Badge>
  if (step.fault === 'major') return <Badge tone="accent">major fault</Badge>
  if (step.fault === 'none') return <Badge tone="success">no fault</Badge>
  return null
}

function StepCard({ step, index, count }: { step: Step; index: number; count: number }) {
  const calm = useCalmMotion()
  return (
    <div className="grid min-h-[19rem] content-start gap-3 md:min-h-[15rem]">
      <div className="flex flex-wrap items-center gap-2">
        <span className="eyebrow">
          Step {index + 1} of {count}
        </span>
        {faultBadge(step)}
      </div>
      <motion.div
        key={`${index}-${step.title}`}
        initial={calm ? false : { opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
        className="grid gap-3"
      >
        <h2 className="font-display text-2xl font-semibold leading-tight tracking-tight">{step.title}</h2>
        <p className="max-w-3xl leading-relaxed text-ink-muted">{step.note}</p>
        {step.decisions.length > 0 && <Decisions decisions={step.decisions} />}
        {step.log.length > 0 && (
          <div className="rounded-lg border border-line bg-term-bg p-3 font-mono text-[0.8rem] text-term-ink">
            {step.log.map((l) => (
              <div key={l.text} className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                <span className="text-[0.65rem] uppercase tracking-[0.14em] text-ink-faint">
                  {l.kind === 'kernel' ? 'kernel log (dmesg), from the case study' : 'what the program sees'}
                </span>
                <span className={l.kind === 'kernel' ? 'text-danger' : ''}>{l.text}</span>
              </div>
            ))}
          </div>
        )}
      </motion.div>
    </div>
  )
}

function Decisions({ decisions }: { decisions: CommitDecision[] }) {
  return (
    <ul className="grid gap-1.5" aria-label="Overcommit checks">
      {decisions.map((d) => (
        <li
          key={d.who}
          className={cn(
            'flex items-start gap-2 rounded-md border px-3 py-2 font-mono text-[0.78rem] leading-snug',
            d.allowed
              ? 'border-success/30 bg-success-soft text-ink'
              : 'border-danger/30 bg-danger-soft text-ink',
          )}
        >
          {d.allowed ? (
            <Check className="mt-0.5 size-3.5 shrink-0 text-success" aria-hidden />
          ) : (
            <X className="mt-0.5 size-3.5 shrink-0 text-danger" aria-hidden />
          )}
          <span>
            <span className="sr-only">{d.allowed ? 'Accepted. ' : 'Refused. '}</span>
            <span className="text-ink-muted">{d.who}: </span>
            {d.rule}
          </span>
        </li>
      ))}
    </ul>
  )
}

// ---------------------------------------------------------------------------------------------
// Block visuals: colour plus pattern, never colour alone

const HATCH = 'repeating-linear-gradient(135deg, transparent 0 3px, rgb(0 0 0 / 0.28) 3px 5px)'
const CROSS =
  'repeating-linear-gradient(45deg, transparent 0 3px, var(--line-strong) 3px 4px), repeating-linear-gradient(135deg, transparent 0 3px, var(--line-strong) 3px 4px)'

function blockStyle(owner: Cell['owner']): CSSProperties {
  if (owner === 'job') return { background: 'var(--accent)' }
  if (owner === 'job2') return { backgroundColor: series(1), backgroundImage: HATCH }
  return { backgroundColor: 'var(--surface-3)', backgroundImage: CROSS }
}

const OWNER_LABEL: Record<Cell['owner'], string> = {
  job: JOB.name,
  job2: 'second job',
  other: 'kernel and other processes',
}

function Block({ cell, changed }: { cell: Cell; changed: boolean }) {
  const calm = useCalmMotion()
  const key = cellKey(cell)
  return (
    <motion.div
      layoutId={calm || cell.owner === 'other' ? undefined : key}
      transition={calm ? { duration: 0 } : SPRING}
      className={cn(
        'absolute inset-0 rounded-[3px]',
        changed && 'outline outline-2 outline-offset-1 outline-[var(--ink)]',
      )}
      style={blockStyle(cell.owner)}
      title={
        cell.owner === 'other'
          ? 'Kernel and other processes (illustrative)'
          : `${OWNER_LABEL[cell.owner]}, block ${cell.block} (4 GB)`
      }
    />
  )
}

function Grid({
  cells,
  changed,
  label,
  cols = 16,
}: {
  cells: (Cell | null)[]
  changed: Set<string>
  label: string
  cols?: number
}) {
  return (
    <div
      role="img"
      aria-label={label}
      className="grid gap-[3px]"
      style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}
    >
      {cells.map((c, i) => (
        <div
          key={i}
          className={cn(
            'relative aspect-square rounded-[3px]',
            !c && 'border border-dashed border-line-strong/70',
          )}
        >
          {c && <Block key={cellKey(c)} cell={c} changed={changed.has(cellKey(c))} />}
        </div>
      ))}
    </div>
  )
}

function PhysicalMemory({ step, swapGB }: { step: Step; swapGB: number }) {
  const changed = new Set(step.changed)
  const used = (cells: (Cell | null)[]) => cells.filter(Boolean).length * BLOCK_GB
  const ramLabel = `RAM: ${used(step.ram)} of ${RAM_GB} GB in use. ${countOwner(step.ram, 'job')} blocks of ${JOB.name}, ${countOwner(step.ram, 'job2')} of the second job, ${countOwner(step.ram, 'other')} held by the kernel and other processes.`
  const swapLabel = `Swap: ${used(step.swap)} of ${swapGB} GB in use. ${countOwner(step.swap, 'job')} blocks of ${JOB.name}, ${countOwner(step.swap, 'job2')} of the second job.`
  return (
    <div className="grid gap-6">
      <div className="grid gap-6 lg:grid-cols-2">
        <figure className="grid content-start gap-2">
          <figcaption className="flex items-baseline justify-between gap-2">
            <span className="font-display text-lg font-semibold">Physical RAM</span>
            <span className="font-mono text-xs tabular-nums text-ink-muted">
              {used(step.ram)} / {RAM_GB} GB
            </span>
          </figcaption>
          <Grid cells={step.ram} changed={changed} label={ramLabel} />
        </figure>
        <figure className="grid content-start gap-2">
          <figcaption className="flex items-baseline justify-between gap-2">
            <span className="font-display text-lg font-semibold">Swap on disk</span>
            <span className="font-mono text-xs tabular-nums text-ink-muted">
              {swapGB ? `${used(step.swap)} / ${swapGB} GB` : 'none configured'}
            </span>
          </figcaption>
          {swapGB >= BLOCK_GB ? (
            <Grid cells={step.swap} changed={changed} label={swapLabel} />
          ) : (
            <p className="grid min-h-24 place-items-center rounded-md border border-dashed border-line-strong p-4 text-center text-sm text-ink-muted">
              No swap: anonymous pages have nowhere to go when RAM is full.
            </p>
          )}
        </figure>
      </div>
      <ul className="flex flex-wrap gap-x-5 gap-y-2 text-xs text-ink-muted">
        <Legend style={blockStyle('job')} label={`${JOB.name} (PID ${JOB.pid})`} />
        <Legend style={blockStyle('job2')} label="second job (striped)" />
        <Legend
          style={blockStyle('other')}
          label="kernel and other processes (cross-hatched, illustrative)"
        />
        <Legend style={{}} dashed label="free frame or slot" />
        <li className="inline-flex items-center gap-1.5">
          <span
            aria-hidden
            className="size-3 rounded-[2px] bg-accent outline outline-2 outline-offset-1 outline-[var(--ink)]"
          />
          changed in this step
        </li>
        <li className="text-ink-faint">
          One block = 4 GB = {formatCount(PAGES_PER_BLOCK)} pages of 4 KiB (scaled).
        </li>
      </ul>
    </div>
  )
}

const countOwner = (cells: (Cell | null)[], owner: Cell['owner']) =>
  cells.filter((c) => c?.owner === owner).length

function Legend({ style, label, dashed }: { style: CSSProperties; label: string; dashed?: boolean }) {
  return (
    <li className="inline-flex items-center gap-1.5">
      <span
        aria-hidden
        className={cn('size-3 rounded-[2px]', dashed && 'border border-dashed border-line-strong')}
        style={style}
      />
      {label}
    </li>
  )
}

// ---------------------------------------------------------------------------------------------
// Page-table view of each address space

const PAGE_STYLE: Record<PageState, { className: string; style?: CSSProperties; label: string }> = {
  none: { className: 'border border-dotted border-line', label: 'not allocated' },
  untouched: {
    className: 'border border-dashed border-line-strong',
    label: 'allocated, never touched (no frame)',
  },
  ram: { className: '', style: { background: 'var(--accent)' }, label: 'present: in RAM' },
  swap: {
    className: 'border border-accent',
    style: { backgroundImage: 'repeating-linear-gradient(135deg, transparent 0 2px, var(--accent) 2px 3px)' },
    label: 'not present: in swap',
  },
}

function AddressSpaces({ step }: { step: Step }) {
  const n = (s: PageState, arr: PageState[]) => arr.filter((p) => p === s).length
  return (
    <div className="grid gap-4">
      <Strip
        title={`${JOB.name} (PID ${JOB.pid}): virtual address space`}
        sub={
          step.jobAlive
            ? `VSZ ${step.counters.vszGB} GB · RSS ${step.counters.rssGB} GB`
            : step.kind === 'refused'
              ? 'never started'
              : 'not running'
        }
        pages={step.pages}
        cols={25}
        label={`${JOB.name} page table: ${n('ram', step.pages)} blocks in RAM, ${n('swap', step.pages)} in swap, ${n('untouched', step.pages)} never touched.`}
      />
      {step.pages2.length > 0 && (
        <Strip
          title={`Second job (${WORKERS} workers): virtual address space`}
          sub={`VSZ ${step.counters.job2VszGB} GB · RSS ${step.counters.job2RssGB} GB`}
          pages={step.pages2}
          cols={step.pages2.length > 75 ? 32 : 25}
          label={`Second job page tables: ${n('ram', step.pages2)} blocks in RAM, ${n('swap', step.pages2)} in swap, ${n('untouched', step.pages2)} never touched, ${n('none', step.pages2)} not allocated.`}
        />
      )}
      <ul className="flex flex-wrap gap-x-5 gap-y-2 text-xs text-ink-muted">
        {(Object.keys(PAGE_STYLE) as PageState[]).map((k) => (
          <li key={k} className="inline-flex items-center gap-1.5">
            <span
              aria-hidden
              className={cn('size-3 rounded-[2px]', PAGE_STYLE[k].className)}
              style={PAGE_STYLE[k].style}
            />
            {PAGE_STYLE[k].label}
          </li>
        ))}
      </ul>
    </div>
  )
}

function Strip({
  title,
  sub,
  pages,
  cols,
  label,
}: {
  title: string
  sub: string
  pages: PageState[]
  cols: number
  label: string
}) {
  return (
    <figure className="grid gap-2">
      <figcaption className="flex flex-wrap items-baseline justify-between gap-2">
        <span className="text-sm font-medium">{title}</span>
        <span className="font-mono text-xs tabular-nums text-ink-muted">{sub}</span>
      </figcaption>
      <div
        role="img"
        aria-label={label}
        className="grid gap-[2px]"
        style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}
      >
        {pages.map((p, i) => (
          <div
            key={i}
            className={cn(
              'aspect-square rounded-[2px] transition-colors duration-200',
              PAGE_STYLE[p].className,
            )}
            style={PAGE_STYLE[p].style}
          />
        ))}
      </div>
    </figure>
  )
}

// ---------------------------------------------------------------------------------------------

function CounterRow({ step, storage }: { step: Step; storage: Storage }) {
  const c = step.counters
  const items: { label: string; value: string; hint?: string; tone?: 'danger' | 'accent' | 'info' }[] = [
    { label: 'VSZ (asked for)', value: `${c.vszGB} GB` },
    { label: 'RSS (in RAM)', value: `${c.rssGB} GB`, tone: 'accent' },
    { label: `${JOB.name} in swap`, value: `${c.jobSwapGB} GB` },
    { label: 'Minor faults (pages)', value: formatCount(c.minorFaults), tone: 'info' },
    { label: 'Major faults (pages)', value: formatCount(c.majorFaults), tone: 'danger' },
    { label: 'Swap used (machine)', value: `${c.swapUsedGB} GB` },
  ]
  return (
    <div className="grid gap-2">
      <dl className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-6">
        {items.map((it) => (
          <div key={it.label} className="rounded-lg border border-line bg-surface-2 px-3 py-2.5">
            <dd
              className={cn(
                'font-mono text-lg tabular-nums leading-tight',
                it.tone === 'danger' && 'text-danger',
                it.tone === 'accent' && 'text-accent',
                it.tone === 'info' && 'text-info',
              )}
            >
              {it.value}
            </dd>
            <dt className="mt-1 text-[0.7rem] leading-tight text-ink-faint">{it.label}</dt>
          </div>
        ))}
      </dl>
      <p className="text-xs text-ink-muted">
        Counters are for {JOB.name}, as <code className="font-mono">ps -o vsz,rss,min_flt,maj_flt</code> would
        report them. Time stalled on its major faults, at about {storage === 'nvme' ? '100 µs' : '10 ms'} each
        ({STORAGE_LABEL[storage]}):{' '}
        <span className="font-mono text-ink">{formatSeconds(c.stallSeconds)}</span> (illustrative).
      </p>
    </div>
  )
}

// ---------------------------------------------------------------------------------------------
// Slowdown versus fault share (Lesson 2.1, section 7)

const P_VALUES = [0.0001, 0.0002, 0.0005, 0.001, 0.002, 0.005, 0.01, 0.02, 0.05, 0.1]
const pct = (p: number) => `${+(p * 100).toPrecision(2)}%`
const times = (x: number) => `${x < 10 ? x.toFixed(x < 1.05 ? 2 : 1) : formatCount(Math.round(x))}×`

function SlowdownChart({ storage }: { storage: Storage }) {
  const [pi, setPi] = useState(P_VALUES.indexOf(0.01))
  const p = P_VALUES[pi]!
  const W = 480
  const H = 300
  const m = { t: 16, r: 14, b: 46, l: 60 }
  const x = scaleLog()
    .domain([1e-4, 1e-1])
    .range([m.l, W - m.r])
  const y = scaleLog()
    .domain([1, 2e4])
    .range([H - m.b, m.t])
  const curve = (faultNs: number) =>
    line()(
      Array.from({ length: 61 }, (_, i) => 10 ** (-4 + (3 * i) / 60)).map(
        (q) => [x(q), y(slowdown(q, faultNs))] as [number, number],
      ),
    ) ?? ''
  const SERIES = [
    {
      key: 'nvme' as const,
      label: 'NVMe swap (fault ≈ 100 µs)',
      color: series(1),
      marker: 'circle' as const,
    },
    {
      key: 'hdd' as const,
      label: 'Spinning-disk swap (fault ≈ 10 ms)',
      color: series(5),
      marker: 'square' as const,
    },
  ]
  const observed = 540 / 40 // case study: 40 minutes became about 9 hours
  return (
    <figure className="grid gap-4 border-t border-line pt-6">
      <figcaption className="grid gap-1">
        <span className="font-display text-lg font-semibold">
          What a fault costs: slowdown versus the share of accesses that fault
        </span>
        <span className="text-sm text-ink-muted">
          average access time = (1 − p) × RAM time + p × fault time, with the lesson’s rounded figures: RAM
          about 100 ns, a fault from NVMe about 100 µs, from a spinning disk about 10 ms. The block simulation
          above counts faults per 4 GB block; the share of individual accesses that fault depends on locality
          inside pages, so here p is an input.
        </span>
      </figcaption>
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_260px]">
        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="w-full"
          role="img"
          aria-label={`Log-log chart of slowdown against fault share. At 0.1%: NVMe 2 times, spinning disk 101 times. At 1%: NVMe 11 times, spinning disk 1001 times. Selected ${pct(p)}: NVMe ${times(slowdown(p, FAULT_NS.nvme))}, spinning disk ${times(slowdown(p, FAULT_NS.hdd))}.`}
        >
          {[1, 10, 100, 1000, 10000].map((v) => (
            <g key={v}>
              <line x1={m.l} x2={W - m.r} y1={y(v)} y2={y(v)} stroke="var(--line)" />
              <text
                x={m.l - 8}
                y={y(v)}
                textAnchor="end"
                dominantBaseline="middle"
                className="fill-[var(--ink-faint)] font-mono text-[12px]"
              >
                {formatCount(v)}×
              </text>
            </g>
          ))}
          {[1e-4, 1e-3, 1e-2, 1e-1].map((v) => (
            <g key={v}>
              <line x1={x(v)} x2={x(v)} y1={m.t} y2={H - m.b} stroke="var(--line)" />
              <text
                x={x(v)}
                y={H - m.b + 18}
                textAnchor="middle"
                className="fill-[var(--ink-faint)] font-mono text-[12px]"
              >
                {pct(v)}
              </text>
            </g>
          ))}
          <text
            x={(m.l + W - m.r) / 2}
            y={H - 6}
            textAnchor="middle"
            className="fill-[var(--ink-muted)] text-[13px]"
          >
            Share of memory accesses that fault (p)
          </text>
          <line
            x1={m.l}
            x2={W - m.r}
            y1={y(observed)}
            y2={y(observed)}
            stroke="var(--ink-muted)"
            strokeDasharray="2 4"
          />
          <text
            x={m.l + 44}
            y={y(observed) + 15}
            textAnchor="start"
            className="fill-[var(--ink-muted)] text-[12px]"
          >
            Wednesday, observed: roughly 13×
          </text>
          <line x1={x(p)} x2={x(p)} y1={m.t} y2={H - m.b} stroke="var(--accent)" strokeDasharray="4 4" />
          {SERIES.map((s) => (
            <g key={s.key} opacity={storage === s.key ? 1 : 0.55}>
              <path
                d={curve(FAULT_NS[s.key])}
                fill="none"
                stroke={s.color}
                strokeWidth={storage === s.key ? 2.6 : 1.6}
              />
              {LESSON_SLOWDOWN_TABLE.map((row) => {
                const px = x(row.p)
                const py = y(slowdown(row.p, FAULT_NS[s.key]))
                return (
                  <g key={row.p}>
                    <path
                      d={markerPath(s.marker, px, py, 4.5)}
                      fill={s.color}
                      stroke="var(--surface)"
                      strokeWidth={1}
                    />
                    <text
                      x={px + 8}
                      y={py + (s.key === 'nvme' ? 14 : -8)}
                      className="fill-[var(--ink)] font-mono text-[12px]"
                    >
                      {row[s.key]}×
                    </text>
                  </g>
                )
              })}
              <path
                d={markerPath(s.marker, x(p), y(slowdown(p, FAULT_NS[s.key])), 5.5)}
                fill="var(--surface)"
                stroke={s.color}
                strokeWidth={2}
              />
            </g>
          ))}
        </svg>
        <div className="grid content-start gap-4 text-sm">
          <Slider
            label="Fault share p"
            value={pi}
            min={0}
            max={P_VALUES.length - 1}
            onChange={setPi}
            format={(i) => pct(P_VALUES[i] ?? 0)}
          />
          <ul className="grid gap-2">
            {SERIES.map((s) => (
              <li
                key={s.key}
                className={cn(
                  'rounded-md border p-2.5',
                  storage === s.key ? 'border-line-strong bg-surface-2' : 'border-line',
                )}
              >
                <span className="flex items-center gap-2 text-xs text-ink-muted">
                  <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden>
                    <path d={markerPath(s.marker, 7, 7, 4.5)} fill={s.color} />
                  </svg>
                  {s.label}
                  {storage === s.key && <span className="text-accent">· your swap</span>}
                </span>
                <span className="mt-1 block font-mono text-[0.78rem] leading-snug">
                  {formatCount(+averageAccessNs(p, FAULT_NS[s.key]).toFixed(1))} ns average →{' '}
                  <span className="text-ink">{times(slowdown(p, FAULT_NS[s.key]))} slower</span>
                </span>
              </li>
            ))}
          </ul>
          <table className="w-full border-collapse text-left text-xs">
            <caption className="mb-1 text-left text-ink-muted">
              Computed, rounded as in the lesson’s table
            </caption>
            <thead>
              <tr className="border-b border-line text-ink-faint">
                <th scope="col" className="py-1 font-normal">
                  p
                </th>
                <th scope="col" className="py-1 font-normal">
                  NVMe
                </th>
                <th scope="col" className="py-1 font-normal">
                  Spinning disk
                </th>
              </tr>
            </thead>
            <tbody className="font-mono">
              {LESSON_SLOWDOWN_TABLE.map((row) => (
                <tr key={row.p} className="border-b border-line">
                  <th scope="row" className="py-1 font-normal">
                    {pct(row.p)}
                  </th>
                  <td className="py-1">{Math.round(slowdown(row.p, FAULT_NS.nvme))}× slower</td>
                  <td className="py-1">{Math.round(slowdown(row.p, FAULT_NS.hdd))}× slower</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </figure>
  )
}

// ---------------------------------------------------------------------------------------------

function Aside({ config, step, story }: { config: Config; step: Step; story?: string }) {
  const need = minSwapToPass(config.mode, PROGRAM_GB)
  return (
    <div className="grid gap-5">
      <div>
        <p className="eyebrow mb-2">The scale</p>
        <p className="text-ink-muted">
          One block stands for <span className="text-ink">4 GB</span>, that is {formatCount(PAGES_PER_BLOCK)}{' '}
          real pages of 4 KiB. RAM is {RAM_GB} GB (64 blocks); {JOB.name} asks for {PROGRAM_GB} GB (75 blocks,
          about {Math.round(pagesFor(PROGRAM_GB) / 1e6)} million pages). {RESERVED_GB} GB of RAM is held by
          the kernel and other processes (illustrative), so the job can use at most{' '}
          {JOB_RAM_BLOCKS * BLOCK_GB} GB.
        </p>
      </div>
      <div>
        <p className="eyebrow mb-2">vm.overcommit_memory = {config.mode}</p>
        {config.mode === 0 && (
          <p className="text-ink-muted">
            Heuristic (the default): refuse <em>one</em> request larger than RAM plus swap. A 300 GB request
            needs at least <span className="font-mono text-ink">{need} GB</span> of swap. Passing the check
            reserves nothing.
          </p>
        )}
        {config.mode === 1 && (
          <p className="text-ink-muted">
            Always: never refuse. Shortages appear later, when pages are touched.
          </p>
        )}
        {config.mode === 2 && (
          <p className="text-ink-muted">
            Never overcommit: everything committed must fit in swap + 50% of RAM. A 300 GB request needs at
            least <span className="font-mono text-ink">{need} GB</span> of swap. Programs get errors at
            allocation time instead of being killed later.
          </p>
        )}
      </div>
      <div>
        <p className="eyebrow mb-2">Faults, by one question</p>
        <p className="mb-2 text-ink-muted">“Do I have to read from the disk to fix this?”</p>
        <dl className="grid gap-1.5 text-ink-muted">
          <div>
            <dt className="inline font-medium text-info">Minor: </dt>
            <dd className="inline">
              no. First touch (a zero-filled frame), or data already in RAM. About a microsecond.
            </dd>
          </div>
          <div>
            <dt className="inline font-medium text-accent">Major: </dt>
            <dd className="inline">
              yes. Swap-in, or a file page not yet in memory. About 100 µs (NVMe) to 10 ms (spinning disk).
            </dd>
          </div>
          <div>
            <dt className="inline font-medium text-danger">Invalid: </dt>
            <dd className="inline">the address is in no valid mapping. The process gets SIGSEGV.</dd>
          </div>
        </dl>
      </div>
      {story && (
        <p className="rounded-md border border-line bg-surface-2 p-3 text-xs leading-relaxed text-ink-muted">
          <AlertTriangle className="mr-1 inline size-3.5 align-[-2px] text-accent" aria-hidden />
          {story}
        </p>
      )}
      {step.kind === 'refused' && (
        <p className="text-xs text-ink-muted">
          Fixes from the case study: more swap (about 44 GB or more for this one check), allocate in smaller
          pieces, or memory-map a file.
        </p>
      )}
      <p className="text-xs text-ink-faint">
        Average access at {RAM_NS} ns for RAM is the lesson’s rounded figure, as are the fault costs.
      </p>
    </div>
  )
}
