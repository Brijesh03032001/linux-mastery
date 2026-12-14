import { useMemo } from 'react'
import { scaleLinear, scaleTime } from 'd3-scale'
import { curveMonotoneX, line } from 'd3-shape'
import { MARKERS, markerPath, series } from '@/simulators/kit/chart'
import { RESULT_LABEL, type ResultRow } from './attempts'

const W = 640
const H = 230
const M = { top: 14, right: 16, bottom: 28, left: 40 }
const KINDS: ResultRow['kind'][] = ['full-run', 'rapid-fire', 'follow-up-drill', 'quiz']

const day = (t: number) => new Date(t).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })

/** Score history: one line per format, each with its own colour and marker shape (never colour alone). */
export function ScoreHistory({ rows }: { rows: ResultRow[] }) {
  const { x, y, groups, ticks } = useMemo(() => {
    const sorted = [...rows].sort((a, b) => a.at - b.at)
    const first = sorted[0]?.at ?? 0
    const last = sorted[sorted.length - 1]?.at ?? 0
    const pad = last - first < 86_400_000 ? 43_200_000 : 0
    const x = scaleTime()
      .domain([new Date(first - pad), new Date(last + pad)])
      .range([M.left, W - M.right])
    const y = scaleLinear()
      .domain([0, 1])
      .range([H - M.bottom, M.top])
    const groups = KINDS.map((kind, i) => ({
      kind,
      i,
      points: sorted.filter((r) => r.kind === kind),
    })).filter((g) => g.points.length)
    return { x, y, groups, ticks: x.ticks(4) }
  }, [rows])

  const path = line<ResultRow>()
    .x((r) => x(new Date(r.at)))
    .y((r) => y(r.pct))
    .curve(curveMonotoneX)

  const summary = groups
    .map((g) => {
      const lastPoint = g.points[g.points.length - 1]
      return `${RESULT_LABEL[g.kind]}: ${g.points.length} attempts, latest ${Math.round((lastPoint?.pct ?? 0) * 100)}%`
    })
    .join('; ')

  return (
    <figure className="grid gap-3">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="h-auto w-full"
        role="img"
        aria-label={`Score history. ${summary}.`}
      >
        {[0, 0.5, 1].map((t) => (
          <g key={t}>
            <line
              x1={M.left}
              x2={W - M.right}
              y1={y(t)}
              y2={y(t)}
              stroke="var(--line)"
              strokeDasharray={t === 0 ? undefined : '3 4'}
            />
            <text
              x={M.left - 8}
              y={y(t) + 3.5}
              textAnchor="end"
              className="fill-[var(--ink-faint)] font-mono text-[10px]"
            >
              {t * 100}%
            </text>
          </g>
        ))}
        {ticks.map((t) => (
          <text
            key={t.getTime()}
            x={x(t)}
            y={H - 8}
            textAnchor="middle"
            className="fill-[var(--ink-faint)] font-mono text-[10px]"
          >
            {day(t.getTime())}
          </text>
        ))}
        {groups.map((g) => (
          <g key={g.kind}>
            {g.points.length > 1 && (
              <path
                d={path(g.points) ?? ''}
                fill="none"
                stroke={series(g.i)}
                strokeWidth={2}
                strokeLinejoin="round"
              />
            )}
            {g.points.map((r) => (
              <path
                key={r.id}
                d={markerPath(MARKERS[g.i % MARKERS.length] ?? 'circle', x(new Date(r.at)), y(r.pct), 4.5)}
                fill={series(g.i)}
                stroke="var(--surface)"
                strokeWidth={1.5}
              >
                <title>{`${RESULT_LABEL[r.kind]}${r.detail ? ` (${r.detail})` : ''}, ${day(r.at)}: ${r.score} of ${r.max}`}</title>
              </path>
            ))}
          </g>
        ))}
      </svg>
      <figcaption className="flex flex-wrap gap-x-5 gap-y-1.5 text-xs text-ink-muted">
        {groups.map((g) => (
          <span key={g.kind} className="inline-flex items-center gap-1.5">
            <svg width="22" height="10" viewBox="0 0 22 10" aria-hidden>
              <line x1="0" x2="22" y1="5" y2="5" stroke={series(g.i)} strokeWidth="2" />
              <path
                d={markerPath(MARKERS[g.i % MARKERS.length] ?? 'circle', 11, 5, 3.5)}
                fill={series(g.i)}
              />
            </svg>
            {RESULT_LABEL[g.kind]}
          </span>
        ))}
      </figcaption>
      <details className="text-sm">
        <summary className="cursor-pointer text-xs text-ink-muted hover:text-ink">
          Show the scores as a table
        </summary>
        <div className="mt-2 max-h-64 overflow-auto rounded-[var(--radius-control)] border border-line">
          <table className="w-full text-left text-xs">
            <thead className="sticky top-0 bg-surface-2">
              <tr>
                <th scope="col" className="px-3 py-2 font-medium">
                  Date
                </th>
                <th scope="col" className="px-3 py-2 font-medium">
                  Format
                </th>
                <th scope="col" className="px-3 py-2 font-medium">
                  Score
                </th>
              </tr>
            </thead>
            <tbody>
              {[...rows]
                .sort((a, b) => b.at - a.at)
                .map((r) => (
                  <tr key={r.id} className="border-t border-line">
                    <td className="px-3 py-1.5 text-ink-muted">{day(r.at)}</td>
                    <td className="px-3 py-1.5">
                      {RESULT_LABEL[r.kind]}
                      {r.detail ? <span className="text-ink-faint"> · {r.detail}</span> : null}
                    </td>
                    <td className="px-3 py-1.5 font-mono tabular-nums">
                      {r.score}/{r.max} ({Math.round(r.pct * 100)}%)
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      </details>
    </figure>
  )
}
