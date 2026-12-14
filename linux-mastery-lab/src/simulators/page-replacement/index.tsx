import { useMemo, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { scaleLinear } from 'd3-scale'
import { line } from 'd3-shape'
import { meta } from './meta'
import {
  ALGORITHMS,
  ALGORITHM_LABEL,
  beladyPoints,
  faultCurve,
  parseReferenceString,
  PRESETS,
  simulate,
  type Algorithm,
  type Step,
} from './model'
import {
  LiveRegion,
  markerPath,
  MARKERS,
  series,
  SimulatorFrame,
  Transport,
  useCalmMotion,
  useTimeline,
} from '../kit'
import { Segmented } from '@/components/ui/segmented'
import { Slider } from '@/components/ui/slider'
import { cn } from '@/lib/utils'

const MAX_FRAMES = 7

export default function PageReplacementSimulator() {
  const [text, setText] = useState(PRESETS[0]!.refs)
  const [frames, setFrames] = useState(PRESETS[0]!.frames)
  const [algo, setAlgo] = useState<Algorithm>('LRU')
  const [preset, setPreset] = useState<string | null>(PRESETS[0]!.id)

  const { pages, error } = useMemo(() => parseReferenceString(text), [text])
  const run = useMemo(() => simulate(algo, pages, frames), [algo, pages, frames])
  const curve = useMemo(() => faultCurve(pages, MAX_FRAMES), [pages])
  const belady = useMemo(() => beladyPoints(pages, MAX_FRAMES), [pages])
  const t = useTimeline(run.steps.length, { intervalMs: 850 })
  const step = run.steps[t.index]
  const done = run.steps.slice(0, t.index + 1)
  const faultsSoFar = done.filter((s) => !s.hit).length

  const applyPreset = (id: string) => {
    const p = PRESETS.find((x) => x.id === id)
    if (!p) return
    setPreset(id)
    setText(p.refs)
    setFrames(p.frames)
    t.reset()
  }

  return (
    <SimulatorFrame
      meta={meta}
      timeline={t}
      simplifications={[
        'Real kernels do not run any of these algorithms literally. Linux approximates LRU with active and inactive lists per memory cgroup and node, sampling the hardware accessed bit (Lesson 2.2, section 6).',
        'Every page here is the same kind. Real reclaim treats clean file pages, dirty file pages and anonymous pages differently.',
        'OPT needs to know the future, so it is only a yardstick for comparison.',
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
          <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_220px]">
            <label className="grid gap-1.5 text-sm">
              <span className="text-ink-muted">Reference string (page numbers, up to 40)</span>
              <input
                value={text}
                onChange={(e) => {
                  setText(e.target.value)
                  setPreset(null)
                  t.reset()
                }}
                spellCheck={false}
                aria-invalid={!!error}
                aria-describedby="ref-error"
                className="h-10 rounded-[var(--radius-control)] border border-line bg-surface-2 px-3 font-mono text-sm text-ink outline-none focus:border-accent"
              />
              <span id="ref-error" className="min-h-4 text-xs text-danger">
                {error}
              </span>
            </label>
            <Slider
              label="Frames of RAM"
              value={frames}
              min={1}
              max={MAX_FRAMES}
              onChange={(v) => {
                setFrames(v)
                t.reset()
              }}
            />
          </div>
          <div className="flex flex-wrap items-center gap-4">
            <Segmented
              label="Algorithm"
              value={algo}
              onChange={(v) => {
                setAlgo(v)
                t.reset()
              }}
              options={ALGORITHMS.map((a) => ({ value: a, label: ALGORITHM_LABEL[a] }))}
            />
            <Transport t={t} labels={run.steps.map((s) => s.note)} className="min-w-[320px] flex-1" />
          </div>
        </div>
      }
      aside={
        <div className="grid gap-5">
          <div>
            <p className="eyebrow mb-2">This step</p>
            <p className={cn('font-display text-lg leading-snug', step?.hit ? 'text-success' : 'text-ink')}>
              {step ? (step.hit ? 'Hit' : 'Page fault') : '—'}
            </p>
            <p className="mt-1 text-ink-muted">{step?.note}</p>
          </div>
          <dl className="grid grid-cols-3 gap-2 text-center">
            <Stat label="Faults so far" value={faultsSoFar} tone="danger" />
            <Stat label="Hits so far" value={done.length - faultsSoFar} tone="success" />
            <Stat label="Total faults" value={run.faults} />
          </dl>
          <div className="text-ink-muted">
            <p className="eyebrow mb-1.5">{ALGORITHM_LABEL[algo]}</p>
            {algo === 'FIFO' && (
              <p>Evicts the page that arrived first. Cheap, but ignores use, and suffers Belady’s anomaly.</p>
            )}
            {algo === 'LRU' && (
              <p>
                Evicts the page unused for the longest time. Relies on locality of reference. Exact LRU is too
                costly in hardware, so kernels approximate it.
              </p>
            )}
            {algo === 'CLOCK' && (
              <p>
                Second chance: frames in a circle, one accessed bit each. A set bit is cleared and skipped;
                the first clear bit is evicted. An approximation of LRU.
              </p>
            )}
            {algo === 'OPT' && (
              <p>
                Evicts the page needed furthest in the future. Impossible in practice, so it is the yardstick
                the others are measured against.
              </p>
            )}
          </div>
          {preset && (
            <p className="rounded-md border border-line bg-surface-2 p-3 text-xs text-ink-muted">
              {PRESETS.find((p) => p.id === preset)?.why}
            </p>
          )}
        </div>
      }
    >
      <LiveRegion message={step ? `Reference ${t.index + 1}, page ${step.page}. ${step.note}` : ''} />
      <div className="grid gap-8">
        <FrameTable steps={run.steps} current={t.index} frames={frames} onSeek={t.seek} />
        {algo === 'CLOCK' && step?.bits && <ClockRing step={step} frames={frames} />}
        <FaultChart curve={curve} frames={frames} belady={belady} refs={pages.length} />
      </div>
    </SimulatorFrame>
  )
}

function Stat({ label, value, tone }: { label: string; value: number; tone?: 'danger' | 'success' }) {
  return (
    <div className="flex flex-col-reverse rounded-lg border border-line bg-surface-2 px-2 py-2.5">
      <dt className="mt-0.5 text-[0.68rem] leading-tight text-ink-faint">{label}</dt>
      <dd
        className={cn(
          'font-mono text-xl tabular-nums',
          tone === 'danger' && 'text-danger',
          tone === 'success' && 'text-success',
        )}
      >
        {value}
      </dd>
    </div>
  )
}

function FrameTable({
  steps,
  current,
  frames,
  onSeek,
}: {
  steps: Step[]
  current: number
  frames: number
  onSeek(i: number): void
}) {
  const calm = useCalmMotion()
  return (
    <div className="overflow-x-auto pb-2">
      <table
        className="border-separate border-spacing-1 font-mono text-sm"
        aria-label="Frame contents after each reference"
      >
        <thead>
          <tr>
            <th
              scope="col"
              className="sticky left-0 z-10 bg-surface pr-2 text-left text-[0.68rem] font-normal uppercase tracking-wider text-ink-faint"
            >
              Ref
            </th>
            {steps.map((s) => (
              <th key={s.i} scope="col" className="p-0">
                <button
                  type="button"
                  onClick={() => onSeek(s.i)}
                  aria-label={`Go to reference ${s.i + 1}, page ${s.page}`}
                  aria-current={s.i === current ? 'step' : undefined}
                  className={cn(
                    'grid size-9 place-items-center rounded-md border text-sm transition-colors',
                    s.i === current
                      ? 'border-accent bg-accent text-accent-ink'
                      : s.i < current
                        ? 'border-line text-ink'
                        : 'border-transparent text-ink-faint',
                  )}
                >
                  {s.page}
                </button>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {Array.from({ length: frames }, (_, f) => (
            <tr key={f}>
              <th
                scope="row"
                className="sticky left-0 z-10 bg-surface pr-2 text-left text-[0.68rem] font-normal text-ink-faint"
              >
                F{f}
              </th>
              {steps.map((s) => {
                const v = s.frames[f]
                const visible = s.i <= current
                const loaded = s.loadedInto === f
                return (
                  <td key={s.i} className="p-0">
                    <div
                      className={cn(
                        'relative grid size-9 place-items-center rounded-md border transition-colors duration-200',
                        !visible && 'border-dashed border-line opacity-30',
                        visible && v == null && 'border-dashed border-line text-ink-faint',
                        visible && v != null && !loaded && 'border-line bg-surface-2 text-ink-muted',
                        visible && loaded && 'border-danger/50 bg-danger-soft text-danger',
                        s.i === current && 'ring-1 ring-accent/60',
                      )}
                    >
                      <AnimatePresence mode="popLayout" initial={false}>
                        {visible && v != null && (
                          <motion.span
                            key={`${s.i}-${v}`}
                            initial={
                              calm || !loaded || s.i !== current ? false : { y: -10, opacity: 0, scale: 0.8 }
                            }
                            animate={{ y: 0, opacity: 1, scale: 1 }}
                          >
                            {v}
                          </motion.span>
                        )}
                      </AnimatePresence>
                    </div>
                  </td>
                )
              })}
            </tr>
          ))}
          <tr>
            <th
              scope="row"
              className="sticky left-0 z-10 bg-surface pr-2 text-left text-[0.68rem] font-normal text-ink-faint"
            >
              <span className="sr-only">Result</span>
            </th>
            {steps.map((s) => (
              <td key={s.i} className="p-0 text-center text-[0.7rem]">
                {s.i <= current ? (
                  s.hit ? (
                    <span className="text-success" aria-label="hit">
                      ✓
                    </span>
                  ) : (
                    <span
                      className="font-semibold text-danger"
                      aria-label={s.evicted != null ? `fault, evicted ${s.evicted}` : 'fault'}
                    >
                      F
                    </span>
                  )
                ) : null}
              </td>
            ))}
          </tr>
        </tbody>
      </table>
      <p className="mt-2 flex flex-wrap gap-4 text-xs text-ink-muted">
        <span>
          <span className="font-semibold text-danger">F</span> page fault (cell in coral: the frame that was
          loaded)
        </span>
        <span>
          <span className="text-success">✓</span> hit
        </span>
        <span>Click a reference to jump to it.</span>
      </p>
    </div>
  )
}

function ClockRing({ step, frames }: { step: Step; frames: number }) {
  const calm = useCalmMotion()
  const R = 78
  const C = 110
  const angle = (i: number) => (i / frames) * Math.PI * 2 - Math.PI / 2
  const handA = angle(step.hand ?? 0)
  return (
    <figure className="flex flex-wrap items-center gap-6">
      <svg
        viewBox="0 0 220 220"
        className="h-56 w-56"
        role="img"
        aria-label={`Clock: hand at frame ${step.hand}. Bits ${step.bits?.join(', ')}`}
      >
        <circle cx={C} cy={C} r={R} fill="none" stroke="var(--line-strong)" strokeDasharray="3 5" />
        <motion.line
          x1={C}
          y1={C}
          animate={{ x2: C + Math.cos(handA) * (R - 26), y2: C + Math.sin(handA) * (R - 26) }}
          transition={calm ? { duration: 0 } : { type: 'spring', stiffness: 120, damping: 16 }}
          stroke="var(--accent)"
          strokeWidth={3}
          strokeLinecap="round"
        />
        <circle cx={C} cy={C} r={5} fill="var(--accent)" />
        {Array.from({ length: frames }, (_, i) => {
          const x = C + Math.cos(angle(i)) * R
          const y = C + Math.sin(angle(i)) * R
          const bit = step.bits?.[i] ?? 0
          const page = step.frames[i]
          const cleared = step.cleared?.includes(i)
          return (
            <g key={i}>
              <circle
                cx={x}
                cy={y}
                r={22}
                fill={step.loadedInto === i ? 'var(--danger-soft)' : 'var(--surface-2)'}
                stroke={step.loadedInto === i ? 'var(--danger)' : 'var(--line-strong)'}
              />
              <text
                x={x}
                y={y + 1}
                textAnchor="middle"
                dominantBaseline="middle"
                className="fill-[var(--ink)] font-mono text-[13px]"
              >
                {page ?? '·'}
              </text>
              <text
                x={x}
                y={y + 36}
                textAnchor="middle"
                className={cn(
                  'font-mono text-[10px]',
                  cleared ? 'fill-[var(--info)]' : 'fill-[var(--ink-faint)]',
                )}
              >
                bit {bit}
                {cleared ? ' ↺' : ''}
              </text>
            </g>
          )
        })}
      </svg>
      <figcaption className="max-w-xs text-sm text-ink-muted">
        The hand points at the next candidate. <span className="text-info">↺</span> marks frames whose
        accessed bit the hand cleared during this search: they got a second chance.
      </figcaption>
    </figure>
  )
}

function FaultChart({
  curve,
  frames,
  belady,
  refs,
}: {
  curve: Record<Algorithm, number[]>
  frames: number
  belady: number[]
  refs: number
}) {
  const W = 640
  const H = 260
  const m = { t: 16, r: 18, b: 40, l: 44 }
  const x = scaleLinear()
    .domain([1, MAX_FRAMES])
    .range([m.l, W - m.r])
  const yMax = Math.max(1, refs)
  const y = scaleLinear()
    .domain([0, yMax])
    .nice()
    .range([H - m.b, m.t])
  const ticksY = y.ticks(5)
  return (
    <figure>
      <figcaption className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
        <span className="font-display text-lg font-semibold">Faults as memory grows</span>
        <span className="text-xs text-ink-muted">
          {belady.length > 0
            ? `Belady’s anomaly: FIFO faults more with ${belady.map((b) => b + 1).join(', ')} frames than with ${belady.join(', ')}.`
            : 'No Belady anomaly for this string.'}
        </span>
      </figcaption>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="w-full"
        role="img"
        aria-label={`Line chart of page faults for 1 to ${MAX_FRAMES} frames. ${ALGORITHMS.map((a) => `${ALGORITHM_LABEL[a]}: ${curve[a].join(', ')}`).join('. ')}`}
      >
        {ticksY.map((v) => (
          <g key={v}>
            <line x1={m.l} x2={W - m.r} y1={y(v)} y2={y(v)} stroke="var(--line)" />
            <text
              x={m.l - 8}
              y={y(v)}
              textAnchor="end"
              dominantBaseline="middle"
              className="fill-[var(--ink-faint)] font-mono text-[10px]"
            >
              {v}
            </text>
          </g>
        ))}
        {Array.from({ length: MAX_FRAMES }, (_, k) => k + 1).map((f) => (
          <text
            key={f}
            x={x(f)}
            y={H - m.b + 18}
            textAnchor="middle"
            className={cn(
              'font-mono text-[11px]',
              f === frames ? 'fill-[var(--accent)] font-semibold' : 'fill-[var(--ink-faint)]',
            )}
          >
            {f}
          </text>
        ))}
        <text
          x={(m.l + W - m.r) / 2}
          y={H - 4}
          textAnchor="middle"
          className="fill-[var(--ink-muted)] text-[11px]"
        >
          Frames of RAM
        </text>
        <line
          x1={x(frames)}
          x2={x(frames)}
          y1={m.t}
          y2={H - m.b}
          stroke="var(--accent)"
          strokeDasharray="4 4"
          opacity={0.6}
        />
        {ALGORITHMS.map((a, i) => {
          const pts = curve[a].map((v, k) => [x(k + 1), y(v)] as [number, number])
          return (
            <g key={a}>
              <path
                d={line()(pts) ?? ''}
                fill="none"
                stroke={series(i)}
                strokeWidth={2}
                strokeDasharray={a === 'OPT' ? '5 4' : undefined}
              />
              {pts.map(([px, py], k) => (
                <path
                  key={k}
                  d={markerPath(MARKERS[i]!, px, py, 4.2)}
                  fill={series(i)}
                  stroke="var(--surface)"
                  strokeWidth={1}
                />
              ))}
            </g>
          )
        })}
      </svg>
      <ul className="mt-2 flex flex-wrap gap-4 text-xs text-ink-muted" aria-hidden>
        {ALGORITHMS.map((a, i) => (
          <li key={a} className="inline-flex items-center gap-1.5">
            <svg width="14" height="14" viewBox="0 0 14 14">
              <path d={markerPath(MARKERS[i]!, 7, 7, 4.5)} fill={series(i)} />
            </svg>
            {ALGORITHM_LABEL[a]} ({curve[a][frames - 1]} faults at {frames})
          </li>
        ))}
      </ul>
    </figure>
  )
}
