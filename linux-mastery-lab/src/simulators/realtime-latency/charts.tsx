import { motion } from 'motion/react'
import { scaleLinear, scaleLog } from 'd3-scale'
import { markerPath, series, useCalmMotion, type Marker } from '../kit'
import {
  DEADLINE_US,
  KERNEL_LABEL,
  TASK_NAME,
  TASKS,
  describeCell,
  type Kernel,
  type LatencyStats,
  type Schedule,
  type TaskId,
} from './model'
import { cn } from '@/lib/utils'

export const fmtUs = (v: number) =>
  !Number.isFinite(v) ? '–' : v >= 1000 ? `${(v / 1000).toFixed(1)} ms` : `${Math.round(v)} µs`

export const KERNEL_COLOR: Record<Kernel, string> = { standard: series(5), rt: series(4) }
export const STAT_MARKERS: { key: 'mean' | 'p99' | 'max'; label: string; marker: Marker }[] = [
  { key: 'mean', label: 'average', marker: 'circle' },
  { key: 'p99', label: 'p99', marker: 'triangle' },
  { key: 'max', label: 'maximum', marker: 'diamond' },
]

/** Histogram of wake-up latency, log scale on both axes, with average, p99, maximum and the deadline marked. */
export function LatencyHistogram({
  kernel,
  edges,
  counts,
  stats,
}: {
  kernel: Kernel
  edges: number[]
  counts: number[]
  stats: LatencyStats
}) {
  const calm = useCalmMotion()
  const W = 640
  const H = 200
  const m = { t: 30, r: 14, b: 34, l: 52 }
  const x = scaleLog()
    .domain([edges[0]!, edges.at(-1)!])
    .range([m.l, W - m.r])
  const y = scaleLog()
    .domain([0.5, 200_000])
    .range([H - m.b, m.t])
  const color = KERNEL_COLOR[kernel]
  const xTicks = [1, 10, 100, 1000, 10000]
  const yTicks = [1, 10, 100, 1000, 10000, 100000]
  const dl = x(DEADLINE_US)
  // Spread marker labels apart when they would overlap.
  const placed: { key: string; px: number; lx: number; label: string; marker: Marker }[] = []
  for (const s of STAT_MARKERS) {
    const px = x(Math.min(Math.max(stats[s.key], edges[0]!), edges.at(-1)!))
    let lx = px
    const prev = placed.at(-1)
    if (prev && lx - prev.lx < 46) lx = prev.lx + 46
    placed.push({ key: s.key, px, lx, label: s.label, marker: s.marker })
  }
  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      className="w-full min-w-[480px]"
      role="img"
      aria-label={`${KERNEL_LABEL[kernel]}: histogram of ${stats.count.toLocaleString('en')} wake-up latencies, log scale. Average ${fmtUs(stats.mean)}, p99 ${fmtUs(stats.p99)}, maximum ${fmtUs(stats.max)}, ${stats.misses} past the ${DEADLINE_US} µs deadline.`}
    >
      <rect x={dl} y={m.t - 6} width={W - m.r - dl} height={H - m.b - m.t + 6} fill="var(--danger-soft)" />
      {yTicks.map((v) => (
        <g key={v}>
          <line x1={m.l} x2={W - m.r} y1={y(v)} y2={y(v)} stroke="var(--line)" />
          <text
            x={m.l - 6}
            y={y(v)}
            textAnchor="end"
            dominantBaseline="middle"
            className="fill-[var(--ink-faint)] font-mono text-[9.5px]"
          >
            {v >= 1000 ? `${v / 1000}k` : v}
          </text>
        </g>
      ))}
      {counts.map((c, i) => {
        if (c === 0) return null
        const x0 = x(edges[i]!) + 0.5
        const w = Math.max(1, x(edges[i + 1]!) - x(edges[i]!) - 1)
        const top = y(c)
        return (
          <motion.rect
            key={i}
            x={x0}
            width={w}
            initial={false}
            animate={{ y: top, height: y(0.5) - top }}
            transition={calm ? { duration: 0 } : { type: 'spring', stiffness: 380, damping: 32 }}
            fill={color}
            fillOpacity={edges[i]! >= DEADLINE_US ? 1 : 0.8}
          />
        )
      })}
      <line
        x1={dl}
        x2={dl}
        y1={m.t - 8}
        y2={H - m.b}
        stroke="var(--danger)"
        strokeWidth={1.5}
        strokeDasharray="5 4"
      />
      <text x={dl + 5} y={H - m.b - 6} className="fill-[var(--danger)] text-[10px] font-medium">
        deadline {DEADLINE_US} µs
      </text>
      {placed.map((p) => (
        <g key={p.key}>
          <line
            x1={p.px}
            x2={p.px}
            y1={m.t - 4}
            y2={H - m.b}
            stroke="var(--ink-muted)"
            strokeWidth={1}
            strokeDasharray={p.key === 'max' ? undefined : '2 3'}
          />
          <path
            d={markerPath(p.marker, p.px, m.t - 8, 4.2)}
            fill="var(--ink)"
            stroke="var(--surface)"
            strokeWidth={1}
          />
          <text x={p.lx} y={m.t - 16} textAnchor="middle" className="fill-[var(--ink-muted)] text-[9.5px]">
            {p.label}
          </text>
        </g>
      ))}
      <line x1={m.l} x2={W - m.r} y1={H - m.b} y2={H - m.b} stroke="var(--line-strong)" />
      {xTicks.map((v) => (
        <text
          key={v}
          x={x(v)}
          y={H - m.b + 15}
          textAnchor="middle"
          className="fill-[var(--ink-faint)] font-mono text-[10px]"
        >
          {fmtUs(v)}
        </text>
      ))}
      <text
        x={(m.l + W - m.r) / 2}
        y={H - 3}
        textAnchor="middle"
        className="fill-[var(--ink-muted)] text-[10.5px]"
      >
        Wake-up latency (log scale)
      </text>
      <text
        x={12}
        y={(m.t + H - m.b) / 2}
        textAnchor="middle"
        transform={`rotate(-90 12 ${(m.t + H - m.b) / 2})`}
        className="fill-[var(--ink-muted)] text-[10.5px]"
      >
        Wake-ups (log)
      </text>
    </svg>
  )
}

/** Horizontal bars for the illustrative throughput index. */
export function ThroughputBars({ values }: { values: Record<Kernel, number> }) {
  const calm = useCalmMotion()
  const x = scaleLinear().domain([0, 100]).range([0, 100])
  return (
    <div
      className="grid gap-2"
      role="img"
      aria-label={`Illustrative throughput of an ordinary workload: standard kernel ${values.standard}, PREEMPT_RT ${values.rt} (standard = 100).`}
    >
      {(['standard', 'rt'] as Kernel[]).map((k) => (
        <div key={k} className="grid grid-cols-[7.5rem_minmax(0,1fr)_2.5rem] items-center gap-2 text-xs">
          <span className="inline-flex items-center gap-1.5 text-ink-muted">
            <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden>
              <path d={markerPath('square', 6, 6, 4.5)} fill={KERNEL_COLOR[k]} />
            </svg>
            {k === 'standard' ? 'Standard' : 'PREEMPT_RT'}
          </span>
          <div className="h-3 overflow-hidden rounded-full bg-surface-3">
            <motion.div
              className="h-full rounded-full"
              style={{ background: KERNEL_COLOR[k] }}
              initial={false}
              animate={{ width: `${x(values[k])}%` }}
              transition={calm ? { duration: 0 } : { type: 'spring', stiffness: 380, damping: 32 }}
            />
          </div>
          <span className="text-right font-mono tabular-nums">{values[k]}</span>
        </div>
      ))}
    </div>
  )
}

export const TASK_COLOR: Record<TaskId, string> = { H: series(5), M: series(1), L: series(2) }
export const TASK_MARKER: Record<TaskId, Marker> = { H: 'triangle', M: 'square', L: 'circle' }

/** Gantt chart of one schedule, revealed up to `index`. */
export function Gantt({
  title,
  sched,
  index,
  inversionLabel,
}: {
  title: string
  sched: Schedule
  index: number
  inversionLabel?: boolean
}) {
  const calm = useCalmMotion()
  const n = sched.ticks.length
  const W = 660
  const labelW = 96
  const top = 40
  const rowH = 34
  const H = top + rowH * 3 + 8
  const cw = (W - labelW - 8) / Math.max(1, n)
  const cx = (t: number) => labelW + t * cw
  const rowY = (i: number) => top + i * rowH
  const uid = title.replace(/[^a-z]/gi, '')
  const inv = sched.inversion.filter((t) => t <= index)
  const tick = sched.ticks[index]
  return (
    <figure className="min-w-0">
      <figcaption className="mb-1 flex flex-wrap items-baseline justify-between gap-2">
        <span className="font-display text-base font-semibold">{title}</span>
        <span className="text-xs text-ink-muted">
          H waits for the lock {sched.blocked.H} ticks, finishes at tick {sched.finish.H}
        </span>
      </figcaption>
      <div className="overflow-x-auto">
        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="w-full min-w-[520px]"
          role="img"
          aria-label={`${title}. Tick ${index}: ${tick ? TASKS.map((id) => describeCell(tick, id)).join('; ') : ''}.`}
        >
          <defs>
            {TASKS.map((id) => (
              <pattern
                key={id}
                id={`${uid}-hatch-${id}`}
                width="6"
                height="6"
                patternUnits="userSpaceOnUse"
                patternTransform="rotate(45)"
              >
                <line
                  x1="0"
                  y1="0"
                  x2="0"
                  y2="6"
                  stroke={TASK_COLOR[id]}
                  strokeWidth="2"
                  strokeOpacity="0.8"
                />
              </pattern>
            ))}
          </defs>
          {sched.ticks.map((tk) => (
            <text
              key={tk.t}
              x={cx(tk.t) + cw / 2}
              y={top - 6}
              textAnchor="middle"
              className={cn(
                'font-mono text-[9.5px]',
                tk.t === index ? 'fill-[var(--accent)] font-semibold' : 'fill-[var(--ink-faint)]',
              )}
            >
              {tk.t}
            </text>
          ))}
          {inversionLabel && inv.length > 0 && (
            <g>
              <line
                x1={cx(inv[0]!) + 2}
                x2={cx(inv.at(-1)!) + cw - 2}
                y1={12}
                y2={12}
                stroke="var(--danger)"
                strokeWidth={1.5}
              />
              <line
                x1={cx(inv[0]!) + 2}
                x2={cx(inv[0]!) + 2}
                y1={12}
                y2={18}
                stroke="var(--danger)"
                strokeWidth={1.5}
              />
              <line
                x1={cx(inv.at(-1)!) + cw - 2}
                x2={cx(inv.at(-1)!) + cw - 2}
                y1={12}
                y2={18}
                stroke="var(--danger)"
                strokeWidth={1.5}
              />
              <text x={cx(inv[0]!) + 4} y={8} className="fill-[var(--danger)] text-[10px] font-medium">
                inversion: H waits while M runs
              </text>
            </g>
          )}
          {TASKS.map((id, r) => (
            <g key={id}>
              <line x1={labelW} x2={W - 8} y1={rowY(r) + rowH} y2={rowY(r) + rowH} stroke="var(--line)" />
              <path d={markerPath(TASK_MARKER[id], 12, rowY(r) + rowH / 2, 4.5)} fill={TASK_COLOR[id]} />
              <text
                x={22}
                y={rowY(r) + rowH / 2}
                dominantBaseline="middle"
                className="fill-[var(--ink)] text-[11.5px]"
              >
                {TASK_NAME[id]} ({id})
              </text>
              {sched.ticks.map((tk) => {
                if (tk.t > index) return null
                const s = tk.state[id]
                const x0 = cx(tk.t) + 1.5
                const y0 = rowY(r) + 5
                const w = cw - 3
                const h = rowH - 10
                const fresh = tk.t === index && !calm
                if (s === 'running') {
                  const boosted = tk.boosted
                  return (
                    <motion.g
                      key={tk.t}
                      initial={fresh ? { opacity: 0, scaleY: 0.4 } : false}
                      animate={{ opacity: 1, scaleY: 1 }}
                      style={{ transformOrigin: `${x0 + w / 2}px ${y0 + h / 2}px` }}
                      transition={{ duration: 0.2 }}
                    >
                      <rect
                        x={x0}
                        y={y0}
                        width={w}
                        height={h}
                        rx={3}
                        fill={TASK_COLOR[id]}
                        stroke={boosted ? 'var(--accent)' : 'none'}
                        strokeWidth={boosted ? 2.5 : 0}
                      />
                      {tk.holdsLock && <Padlock x={x0 + w / 2} y={y0 + h / 2} />}
                      {boosted && (
                        <path
                          d={`M${x0 + 2},${y0 + 8} L${x0 + 2},${y0 + 2} L${x0 + 8},${y0 + 2} Z`}
                          fill="var(--accent)"
                        />
                      )}
                    </motion.g>
                  )
                }
                if (s === 'blocked')
                  return (
                    <rect
                      key={tk.t}
                      x={x0}
                      y={y0}
                      width={w}
                      height={h}
                      rx={3}
                      fill={`url(#${uid}-hatch-${id})`}
                      stroke={TASK_COLOR[id]}
                      strokeDasharray="3 2"
                    />
                  )
                if (s === 'ready')
                  return (
                    <rect
                      key={tk.t}
                      x={x0}
                      y={y0 + h / 2 - 1.5}
                      width={w}
                      height={3}
                      rx={1.5}
                      fill={TASK_COLOR[id]}
                      fillOpacity={0.45}
                    />
                  )
                return null
              })}
            </g>
          ))}
          <motion.rect
            initial={false}
            animate={{ x: cx(index) }}
            transition={calm ? { duration: 0 } : { type: 'spring', stiffness: 380, damping: 32 }}
            y={top}
            width={cw}
            height={rowH * 3}
            fill="none"
            stroke="var(--accent)"
            strokeWidth={1.5}
            rx={4}
          />
        </svg>
      </div>
    </figure>
  )
}

function Padlock({ x, y }: { x: number; y: number }) {
  return (
    <g aria-hidden>
      <path
        d={`M${x - 3},${y - 1} v-2.5 a3,3 0 0 1 6,0 v2.5`}
        fill="none"
        stroke="var(--surface)"
        strokeWidth={1.6}
      />
      <rect x={x - 4.5} y={y - 1} width={9} height={7} rx={1.5} fill="var(--surface)" />
    </g>
  )
}

export function GanttLegend() {
  return (
    <ul className="flex flex-wrap gap-x-5 gap-y-1.5 text-xs text-ink-muted" aria-label="Legend">
      <li className="inline-flex items-center gap-1.5">
        <svg width="22" height="14" viewBox="0 0 22 14" aria-hidden>
          <rect x="1" y="1" width="20" height="12" rx="2" fill={TASK_COLOR.L} />
        </svg>
        runs
      </li>
      <li className="inline-flex items-center gap-1.5">
        <svg width="22" height="14" viewBox="0 0 22 14" aria-hidden>
          <rect x="1" y="1" width="20" height="12" rx="2" fill={TASK_COLOR.L} />
          <Padlock x={11} y={6} />
        </svg>
        runs holding the lock
      </li>
      <li className="inline-flex items-center gap-1.5">
        <svg width="22" height="14" viewBox="0 0 22 14" aria-hidden>
          <rect
            x="1.5"
            y="1.5"
            width="19"
            height="11"
            rx="2"
            fill={TASK_COLOR.L}
            stroke="var(--accent)"
            strokeWidth="2"
          />
          <path d="M3,8 L3,3 L8,3 Z" fill="var(--accent)" />
        </svg>
        runs at an inherited priority (amber outline)
      </li>
      <li className="inline-flex items-center gap-1.5">
        <svg width="22" height="14" viewBox="0 0 22 14" aria-hidden>
          <rect
            x="1"
            y="1"
            width="20"
            height="12"
            rx="2"
            fill="none"
            stroke={TASK_COLOR.H}
            strokeDasharray="3 2"
          />
          <line x1="5" y1="12" x2="12" y2="2" stroke={TASK_COLOR.H} strokeWidth="2" />
          <line x1="11" y1="12" x2="18" y2="2" stroke={TASK_COLOR.H} strokeWidth="2" />
        </svg>
        waits for the lock (hatched)
      </li>
      <li className="inline-flex items-center gap-1.5">
        <svg width="22" height="14" viewBox="0 0 22 14" aria-hidden>
          <rect x="1" y="5.5" width="20" height="3" rx="1.5" fill={TASK_COLOR.M} fillOpacity="0.45" />
        </svg>
        ready, but outranked
      </li>
    </ul>
  )
}
