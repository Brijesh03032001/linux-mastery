import { useId } from 'react'
import { motion } from 'motion/react'
import { useCalmMotion } from '../kit'

export interface DiagramNode {
  id: string
  x: number
  y: number
  /** Extra line under the label */
  sub?: string
}
export interface DiagramEdge {
  id: string
  from: string
  to: string
  label: string
  /** Curvature in viewBox units; positive bows to the left of the direction of travel */
  bend: number
}

const NODE_W = 108
const NODE_H = 32
const STEP_S = 0.34

function boundary(c: { x: number; y: number }, toward: { x: number; y: number }, pad: number) {
  const dx = toward.x - c.x
  const dy = toward.y - c.y
  const len = Math.hypot(dx, dy) || 1
  const ux = dx / len
  const uy = dy / len
  const tx = ux === 0 ? Infinity : (NODE_W / 2 + pad) / Math.abs(ux)
  const ty = uy === 0 ? Infinity : (NODE_H / 2 + pad) / Math.abs(uy)
  const t = Math.min(tx, ty)
  return { x: c.x + ux * t, y: c.y + uy * t }
}

function geometry(a: DiagramNode, b: DiagramNode, bend: number) {
  const dx = b.x - a.x
  const dy = b.y - a.y
  const len = Math.hypot(dx, dy) || 1
  const px = dy / len
  const py = -dx / len
  const cx = (a.x + b.x) / 2 + px * bend
  const cy = (a.y + b.y) / 2 + py * bend
  const p0 = boundary(a, { x: cx, y: cy }, 2)
  const p2 = boundary(b, { x: cx, y: cy }, 7)
  const mx = 0.25 * p0.x + 0.5 * cx + 0.25 * p2.x
  const my = 0.25 * p0.y + 0.5 * cy + 0.25 * p2.y
  const s = bend === 0 ? 0 : Math.sign(bend)
  // Offset the label away from the curve, on the side it bows towards (above for straight edges).
  const ox = s === 0 ? 0 : px * s
  const oy = s === 0 ? -1 : py * s
  const anchor: 'start' | 'middle' | 'end' = Math.abs(ox) > 0.6 ? (ox > 0 ? 'start' : 'end') : 'middle'
  const label = { x: mx + ox * 7, y: my + oy * 9 + (oy > 0.6 ? 7 : oy < -0.6 ? 0 : 3.5), anchor }
  const r = (n: number) => Math.round(n * 10) / 10
  return { d: `M${r(p0.x)},${r(p0.y)} Q${r(cx)},${r(cy)} ${r(p2.x)},${r(p2.y)}`, label }
}

/**
 * A small state machine. `taken` lists the edges followed in this step, in order: they are drawn
 * in amber one after another (all at once under reduced motion). `current` is the settled state.
 */
export function StateDiagram({
  title,
  caption,
  nodes,
  edges,
  current,
  taken,
  stepKey,
  width = 470,
  height = 260,
}: {
  title: string
  caption: string
  nodes: DiagramNode[]
  edges: DiagramEdge[]
  current: string
  taken: string[]
  /** Changes whenever the step changes, so the animation replays */
  stepKey: string
  width?: number
  height?: number
}) {
  const calm = useCalmMotion()
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '')
  const byId = new Map(nodes.map((n) => [n.id, n]))
  const takenSet = new Set(taken)
  const settleDelay = calm ? 0 : taken.length * STEP_S
  const path = taken.length
    ? `${taken.map((id) => edges.find((e) => e.id === id)?.label ?? id).join(', then ')}`
    : 'no change'

  return (
    <figure className="min-w-0">
      <figcaption className="mb-2">
        <span className="font-display text-base font-semibold">{title}</span>
        <span className="block text-xs text-ink-muted">{caption}</span>
      </figcaption>
      <div className="overflow-x-auto">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="w-full min-w-[340px]"
          role="img"
          aria-label={`${title}. Current state: ${current}. This step: ${path}.`}
        >
          <defs>
            <marker
              id={`${uid}-a`}
              viewBox="0 0 10 10"
              refX="8"
              refY="5"
              markerWidth="7"
              markerHeight="7"
              orient="auto-start-reverse"
            >
              <path d="M0,0 L10,5 L0,10 z" fill="var(--ink-faint)" />
            </marker>
            <marker
              id={`${uid}-b`}
              viewBox="0 0 10 10"
              refX="8"
              refY="5"
              markerWidth="7"
              markerHeight="7"
              orient="auto-start-reverse"
            >
              <path d="M0,0 L10,5 L0,10 z" fill="var(--accent)" />
            </marker>
          </defs>

          {edges.map((e) => {
            const a = byId.get(e.from)
            const b = byId.get(e.to)
            if (!a || !b) return null
            const g = geometry(a, b, e.bend)
            const hot = takenSet.has(e.id)
            return (
              <g key={e.id}>
                <path
                  d={g.d}
                  fill="none"
                  stroke={hot ? 'var(--accent)' : 'var(--line-strong)'}
                  strokeOpacity={hot ? 0.35 : 1}
                  strokeWidth={1.25}
                  markerEnd={`url(#${uid}-${hot ? 'b' : 'a'})`}
                />
                <text
                  x={g.label.x}
                  y={g.label.y}
                  textAnchor={g.label.anchor}
                  className={
                    hot
                      ? 'fill-[var(--accent)] text-[10.5px] font-medium'
                      : 'fill-[var(--ink-faint)] text-[10.5px]'
                  }
                  style={{
                    paintOrder: 'stroke',
                    stroke: 'var(--surface)',
                    strokeWidth: 4,
                    strokeLinejoin: 'round',
                  }}
                >
                  {e.label}
                </text>
              </g>
            )
          })}

          {/* The path taken in this step, drawn edge by edge */}
          <g key={stepKey}>
            {taken.map((id, i) => {
              const e = edges.find((x) => x.id === id)
              const a = e && byId.get(e.from)
              const b = e && byId.get(e.to)
              if (!e || !a || !b) return null
              const g = geometry(a, b, e.bend)
              return (
                <motion.path
                  key={`${id}-${i}`}
                  d={g.d}
                  fill="none"
                  stroke="var(--accent)"
                  strokeWidth={2.5}
                  strokeLinecap="round"
                  initial={calm ? false : { pathLength: 0, opacity: 0 }}
                  animate={{ pathLength: 1, opacity: 1 }}
                  transition={calm ? { duration: 0 } : { duration: 0.28, delay: i * STEP_S, ease: 'easeOut' }}
                />
              )
            })}
          </g>

          {nodes.map((n) => {
            const isCurrent = n.id === current
            return (
              <g key={n.id}>
                <rect
                  x={n.x - NODE_W / 2}
                  y={n.y - NODE_H / 2}
                  width={NODE_W}
                  height={NODE_H}
                  rx={NODE_H / 2}
                  fill={isCurrent ? 'var(--accent-soft)' : 'var(--surface-2)'}
                  stroke={isCurrent ? 'var(--accent)' : 'var(--line-strong)'}
                  strokeWidth={isCurrent ? 2 : 1}
                  style={
                    calm
                      ? undefined
                      : {
                          transition:
                            'fill 220ms ease-out, stroke 220ms ease-out, stroke-width 220ms ease-out',
                          transitionDelay: `${isCurrent ? settleDelay : 0}s`,
                        }
                  }
                />
                <text
                  x={n.x}
                  y={n.sub ? n.y - 2 : n.y + 1}
                  textAnchor="middle"
                  dominantBaseline="middle"
                  className={
                    isCurrent
                      ? 'fill-[var(--accent)] font-mono text-[12.5px] font-semibold'
                      : 'fill-[var(--ink)] font-mono text-[12.5px]'
                  }
                >
                  {n.id}
                </text>
                {n.sub && (
                  <text
                    x={n.x}
                    y={n.y + 10}
                    textAnchor="middle"
                    dominantBaseline="middle"
                    className="fill-[var(--ink-faint)] text-[8.5px]"
                  >
                    {n.sub}
                  </text>
                )}
              </g>
            )
          })}
        </svg>
      </div>
    </figure>
  )
}

/** Layout of the runtime machine (Active:). */
export const RUNTIME_NODES: DiagramNode[] = [
  { id: 'inactive', x: 72, y: 130 },
  { id: 'activating', x: 235, y: 38, sub: 'passed through' },
  { id: 'active', x: 398, y: 130 },
  { id: 'deactivating', x: 235, y: 222, sub: 'passed through' },
  { id: 'failed', x: 235, y: 130 },
]
export const RUNTIME_BENDS: Record<string, number> = {
  start: 22,
  'start-failed-unit': 13,
  started: 22,
  'start-failed': 13,
  'oneshot-done': 22,
  stop: 22,
  stopped: 22,
  crash: 0,
  'new-boot': 0,
}

/** Layout of the unit file machine (is-enabled). */
export const FILE_NODES: DiagramNode[] = [
  { id: 'enabled', x: 80, y: 46, sub: '.wants link' },
  { id: 'disabled', x: 80, y: 214, sub: 'no link' },
  { id: 'masked', x: 290, y: 130, sub: 'link to /dev/null' },
  { id: 'static', x: 400, y: 226, sub: 'no [Install]' },
]
export const FILE_BENDS: Record<string, number> = {
  enable: 16,
  disable: 16,
  'mask-enabled': 13,
  'unmask-enabled': 13,
  'mask-disabled': 13,
  'unmask-disabled': 13,
  'mask-static': 12,
  'unmask-static': 12,
}
