import { useMemo } from 'react'
import { scaleQuantize } from 'd3-scale'
import { today as isoDay } from '@/store/progress'
import { plural } from '@/lib/utils'

const CELL = 13
const GAP = 3
const LEFT = 30
const TOP = 18
/** One hue (the accent) at rising strength; colour-blind safe because only lightness changes. */
const FILLS = [
  'var(--surface-3)',
  'color-mix(in oklab, var(--accent) 30%, var(--surface-2))',
  'color-mix(in oklab, var(--accent) 52%, var(--surface-2))',
  'color-mix(in oklab, var(--accent) 76%, var(--surface-2))',
  'var(--accent)',
]
const DAY_NAMES = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

interface Cell {
  key: string
  date: Date
  week: number
  day: number
  count: number
  level: number
}

export function buildHeatmap(activity: Record<string, number>, now: number, weeks: number) {
  const end = new Date(now)
  end.setHours(12, 0, 0, 0)
  const dow = (end.getDay() + 6) % 7 // Monday = 0
  const start = new Date(end)
  start.setDate(end.getDate() - dow - (weeks - 1) * 7)
  const cells: Cell[] = []
  for (let w = 0; w < weeks; w++)
    for (let d = 0; d < 7; d++) {
      const date = new Date(start)
      date.setDate(start.getDate() + w * 7 + d)
      if (date > end) continue
      const key = isoDay(date)
      cells.push({ key, date, week: w, day: d, count: activity[key] ?? 0, level: 0 })
    }
  const max = Math.max(0, ...cells.map((c) => c.count))
  const q = scaleQuantize<number>()
    .domain([1, Math.max(2, max)])
    .range([1, 2, 3, 4])
  for (const c of cells) c.level = c.count > 0 ? q(c.count) : 0
  return {
    cells,
    max,
    active: cells.filter((c) => c.count > 0).length,
    total: cells.reduce((n, c) => n + c.count, 0),
  }
}

const fmt = (d: Date) =>
  d.toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })

/** Calendar heatmap of study activity. Every square carries its date and count for screen readers and as a tooltip. */
export function ActivityHeatmap({
  activity,
  now,
  weeks = 20,
}: {
  activity: Record<string, number>
  now: number
  weeks?: number
}) {
  const { cells, active, total } = useMemo(() => buildHeatmap(activity, now, weeks), [activity, now, weeks])
  const width = LEFT + weeks * (CELL + GAP)
  const height = TOP + 7 * (CELL + GAP)
  const months: { x: number; label: string }[] = []
  let prev = -1
  for (const c of cells)
    if (c.day === 0 && c.date.getMonth() !== prev) {
      prev = c.date.getMonth()
      if (c.week < weeks - 1)
        months.push({
          x: LEFT + c.week * (CELL + GAP),
          label: c.date.toLocaleDateString(undefined, { month: 'short' }),
        })
    }

  return (
    <figure className="grid gap-3">
      <div className="overflow-x-auto">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          width={width}
          height={height}
          role="group"
          aria-label={`Study activity over the last ${weeks} weeks: ${plural(active, 'active day')}`}
          className="block"
        >
          {months.map((m) => (
            <text
              key={m.x}
              x={m.x}
              y={11}
              className="fill-[var(--ink-faint)] font-mono text-[9px]"
              aria-hidden
            >
              {m.label}
            </text>
          ))}
          {[0, 2, 4].map((d) => (
            <text
              key={d}
              x={0}
              y={TOP + d * (CELL + GAP) + CELL - 3}
              className="fill-[var(--ink-faint)] font-mono text-[9px]"
              aria-hidden
            >
              {DAY_NAMES[d]}
            </text>
          ))}
          {cells.map((c) => {
            const label = `${fmt(c.date)}: ${c.count ? `${c.count} activity ${c.count === 1 ? 'point' : 'points'}` : 'no activity'}`
            return (
              <rect
                key={c.key}
                x={LEFT + c.week * (CELL + GAP)}
                y={TOP + c.day * (CELL + GAP)}
                width={CELL}
                height={CELL}
                rx={3}
                fill={FILLS[c.level]}
                stroke="var(--line)"
                strokeWidth={c.level ? 0 : 1}
                role="img"
                aria-label={label}
              >
                <title>{label}</title>
              </rect>
            )
          })}
        </svg>
      </div>
      <figcaption className="flex flex-wrap items-center justify-between gap-3 text-xs text-ink-muted">
        <span>
          {plural(active, 'active day')} · {plural(total, 'activity point')} in {weeks} weeks
        </span>
        <span className="inline-flex items-center gap-1.5" aria-hidden>
          Less
          {FILLS.map((f, i) => (
            <span
              key={i}
              className="inline-block size-[11px] rounded-[3px] border border-line"
              style={{ background: f }}
            />
          ))}
          More
        </span>
      </figcaption>
    </figure>
  )
}
