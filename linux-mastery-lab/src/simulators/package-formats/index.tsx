import { useState } from 'react'
import { motion } from 'motion/react'
import { Ban, Check, CircleDot, Minus } from 'lucide-react'
import { meta } from './meta'
import {
  DIMENSIONS,
  FORMAT_INFO,
  FORMATS,
  NEEDS,
  OTHER_FORMATS,
  patchPlan,
  recommend,
  SCENARIOS,
  type Fit,
  type Format,
  type Need,
  type Recommendation,
} from './model'
import {
  LiveRegion,
  markerPath,
  series,
  SimulatorFrame,
  Transport,
  useCalmMotion,
  useTimeline,
  type Marker,
} from '../kit'
import { cn } from '@/lib/utils'

const STYLE: Record<Format, { color: string; marker: Marker }> = {
  deb: { color: series(4), marker: 'square' },
  snap: { color: series(5), marker: 'triangle' },
  flatpak: { color: series(1), marker: 'diamond' },
}

const DIAGRAM_STEPS = [
  {
    title: 'Where the libraries live',
    note: 'Three apps in each model. deb shares one copy of each system library; a snap bundles its own; Flatpak apps share a runtime.',
  },
  {
    title: 'A flaw is found in libssl',
    note: 'Every copy of the vulnerable library is marked. Count how many copies exist in each model.',
  },
  {
    title: 'Who ships the fix',
    note: 'deb: the distribution, once. Snap: each publisher, per snap. Flatpak: the runtime maintainers, once.',
  },
]

function Mark({ f, size = 12 }: { f: Format; size?: number }) {
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden className="shrink-0">
      <path d={markerPath(STYLE[f].marker, size / 2, size / 2, size / 2 - 1.5)} fill={STYLE[f].color} />
    </svg>
  )
}

export default function PackageFormatsSimulator() {
  const [selected, setSelected] = useState<Format[]>([...FORMATS])
  const [scenario, setScenario] = useState<string | null>('browser')
  const [needs, setNeeds] = useState<Need[]>(SCENARIOS.find((s) => s.id === 'browser')!.needs)
  const t = useTimeline(DIAGRAM_STEPS.length, { intervalMs: 1800 })
  const rec = recommend(needs)

  const toggleFormat = (f: Format) =>
    setSelected((s) =>
      s.includes(f)
        ? s.length > 1
          ? s.filter((x) => x !== f)
          : s
        : FORMATS.filter((x) => s.includes(x) || x === f),
    )
  const toggleNeed = (n: Need) => {
    setScenario(null)
    setNeeds((s) =>
      s.includes(n)
        ? s.filter((x) => x !== n)
        : NEEDS.map((x) => x.id).filter((x) => s.includes(x) || x === n),
    )
  }
  const choose = (id: string) => {
    const s = SCENARIOS.find((x) => x.id === id)!
    setScenario(id)
    setNeeds(s.needs)
  }
  const sc = SCENARIOS.find((s) => s.id === scenario)

  return (
    <SimulatorFrame
      meta={meta}
      timeline={t}
      simplifications={[
        'Each value restates Lesson 5.3. Real tools have more options than a table can show (for example snap tracks, Flatpak permissions overrides).',
        'The recommendation scores each format against the needs you pick (best 2, acceptable 1, weak 0, unsuitable rules it out). It is a teaching aid, not a policy.',
        'The diagram shows three apps per model. Real snaps share some libraries through base and content snaps, and Flatpak apps can also bundle their own libraries.',
      ]}
      controls={
        <div className="grid w-full gap-4">
          <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Formats to compare">
            <span className="text-sm text-ink-muted">Compare</span>
            {FORMATS.map((f) => (
              <button
                key={f}
                type="button"
                aria-pressed={selected.includes(f)}
                onClick={() => toggleFormat(f)}
                className={cn(
                  'inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs transition-colors',
                  selected.includes(f)
                    ? 'border-accent bg-accent-soft text-ink'
                    : 'border-line text-ink-muted hover:text-ink',
                )}
              >
                <Mark f={f} size={10} />
                {FORMAT_INFO[f].label}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Scenarios">
            <span className="text-sm text-ink-muted">Scenario</span>
            {SCENARIOS.map((s) => (
              <button
                key={s.id}
                type="button"
                aria-pressed={scenario === s.id}
                onClick={() => choose(s.id)}
                className={cn(
                  'rounded-full border px-3 py-1 text-xs transition-colors',
                  scenario === s.id
                    ? 'border-accent bg-accent-soft text-accent'
                    : 'border-line text-ink-muted hover:text-ink',
                )}
              >
                {s.label}
              </button>
            ))}
          </div>
        </div>
      }
      aside={<Aside rec={rec} note={sc?.note} />}
    >
      <LiveRegion
        message={`Recommendation: ${rec.verdict} Diagram step ${t.index + 1}: ${DIAGRAM_STEPS[t.index]!.title}.`}
      />
      <div className="grid gap-10">
        <Recommender needs={needs} onToggle={toggleNeed} rec={rec} />
        <Comparison formats={selected} />
        <section aria-labelledby="deps-h" className="grid gap-4 border-t border-line pt-6">
          <div className="flex flex-wrap items-baseline justify-between gap-3">
            <h2 id="deps-h" className="font-display text-xl font-semibold">
              Where dependencies live
            </h2>
            <Transport
              t={t}
              labels={DIAGRAM_STEPS.map((s) => s.title)}
              className="min-w-[280px] flex-1 md:max-w-md"
              showSpeed={false}
            />
          </div>
          <p className="min-h-[3rem] text-sm text-ink-muted">
            <span className="font-medium text-ink">{DIAGRAM_STEPS[t.index]!.title}.</span>{' '}
            {DIAGRAM_STEPS[t.index]!.note}
          </p>
          <div className="grid gap-4 md:grid-cols-3">
            {FORMATS.map((f) => (
              <DependencyPanel key={f} f={f} step={t.index} />
            ))}
          </div>
        </section>
      </div>
    </SimulatorFrame>
  )
}

// ---------------------------------------------------------------------------------------------

const FIT_STYLE: Record<Fit, { label: string; cls: string; Icon: typeof Check }> = {
  best: { label: 'strong', cls: 'border-success/40 bg-success-soft text-success', Icon: Check },
  ok: { label: 'acceptable', cls: 'border-info/40 bg-info-soft text-info', Icon: CircleDot },
  poor: { label: 'weak', cls: 'border-line text-ink-muted', Icon: Minus },
  unsuitable: { label: 'rules it out', cls: 'border-danger/40 bg-danger-soft text-danger', Icon: Ban },
}

function Recommender({
  needs,
  onToggle,
  rec,
}: {
  needs: Need[]
  onToggle(n: Need): void
  rec: Recommendation
}) {
  const calm = useCalmMotion()
  const max = Math.max(1, needs.length * 2)
  return (
    <section aria-labelledby="rec-h" className="grid gap-4">
      <h2 id="rec-h" className="font-display text-xl font-semibold">
        Which format fits?
      </h2>
      <div className="flex flex-wrap gap-1.5" role="group" aria-label="Needs">
        {NEEDS.map((n) => (
          <button
            key={n.id}
            type="button"
            aria-pressed={needs.includes(n.id)}
            onClick={() => onToggle(n.id)}
            className={cn(
              'inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-left text-xs transition-colors',
              needs.includes(n.id)
                ? 'border-accent bg-accent-soft text-ink'
                : 'border-line text-ink-muted hover:text-ink',
            )}
          >
            <span
              className={cn(
                'inline-flex size-3.5 items-center justify-center rounded-sm border',
                needs.includes(n.id) ? 'border-accent bg-accent text-accent-ink' : 'border-line-strong',
              )}
              aria-hidden
            >
              {needs.includes(n.id) && <Check className="size-3" />}
            </span>
            {n.label}
          </button>
        ))}
      </div>
      <p className="min-h-[3rem] rounded-md border border-accent/30 bg-accent-soft p-3 text-sm text-ink">
        <span className="font-medium">Recommendation: </span>
        {rec.verdict}
      </p>
      <ul className="grid gap-3 lg:grid-cols-3" aria-label="How each format scores">
        {rec.ranked.map((r) => {
          const out = r.excludedBy.length > 0
          const isBest = rec.best.includes(r.format)
          return (
            <li
              key={r.format}
              className={cn(
                'rounded-lg border p-3',
                isBest ? 'border-accent' : 'border-line',
                out && 'border-dashed',
              )}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 font-medium">
                  <Mark f={r.format} />
                  {FORMAT_INFO[r.format].label}
                </span>
                <span className="text-xs text-ink-muted">
                  {out ? 'ruled out' : isBest ? 'best fit' : `${r.score} of ${max}`}
                </span>
              </div>
              <div className="mt-2 h-2 rounded-full bg-surface-3" aria-hidden>
                <motion.div
                  className="h-full rounded-full"
                  style={{ background: STYLE[r.format].color }}
                  initial={false}
                  animate={{
                    width: out || needs.length === 0 ? '0%' : `${Math.max(4, (r.score / max) * 100)}%`,
                  }}
                  transition={calm ? { duration: 0 } : { type: 'spring', stiffness: 200, damping: 26 }}
                />
              </div>
              <ul className="mt-3 grid gap-2">
                {r.reasons.map((x) => {
                  const s = FIT_STYLE[x.fit]
                  return (
                    <li key={x.need} className="text-xs">
                      <span
                        className={cn(
                          'mr-1.5 inline-flex items-center gap-1 rounded-full border px-1.5 py-px',
                          s.cls,
                        )}
                      >
                        <s.Icon className="size-3" aria-hidden />
                        {s.label}
                      </span>
                      <span className="text-ink-muted">{x.why}</span>
                    </li>
                  )
                })}
                {r.reasons.length === 0 && <li className="text-xs text-ink-muted">Pick a need above.</li>}
              </ul>
            </li>
          )
        })}
      </ul>
    </section>
  )
}

function Comparison({ formats }: { formats: Format[] }) {
  return (
    <section aria-labelledby="cmp-h" className="grid gap-3 border-t border-line pt-6">
      <h2 id="cmp-h" className="font-display text-xl font-semibold">
        Side by side
      </h2>
      {/* Wide screens: a table. Narrow screens: one card per dimension. */}
      <div className="hidden md:block">
        <table className="w-full table-fixed border-collapse text-sm">
          <caption className="sr-only">
            Comparison of {formats.map((f) => FORMAT_INFO[f].label).join(', ')}
          </caption>
          <thead>
            <tr>
              <th
                scope="col"
                className="w-[11rem] border-b border-line-strong pb-2 text-left text-xs font-normal text-ink-muted"
              >
                Dimension
              </th>
              {formats.map((f) => (
                <th key={f} scope="col" className="border-b border-line-strong pb-2 text-left font-medium">
                  <span className="inline-flex items-center gap-1.5">
                    <Mark f={f} />
                    {FORMAT_INFO[f].label}
                  </span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {DIMENSIONS.map((d) => (
              <tr key={d.id} className="border-b border-line align-top">
                <th scope="row" className="py-2 pr-3 text-left text-xs font-normal text-ink-muted">
                  {d.label}
                </th>
                {formats.map((f) => (
                  <td key={f} className="py-2 pr-3 text-[0.82rem] leading-snug">
                    {d.values[f]}
                  </td>
                ))}
              </tr>
            ))}
            <tr className="align-top">
              <th scope="row" className="py-2 pr-3 text-left text-xs font-normal text-ink-muted">
                Tools and backers
              </th>
              {formats.map((f) => (
                <td key={f} className="py-2 pr-3 text-[0.82rem] leading-snug">
                  <span className="font-mono text-[0.75rem]">{FORMAT_INFO[f].tools}</span>
                  <span className="block text-ink-muted">{FORMAT_INFO[f].backer}</span>
                </td>
              ))}
            </tr>
          </tbody>
        </table>
      </div>
      <dl className="grid gap-3 md:hidden">
        {DIMENSIONS.map((d) => (
          <div key={d.id} className="rounded-lg border border-line p-3">
            <dt className="eyebrow mb-1.5">{d.label}</dt>
            {formats.map((f) => (
              <dd key={f} className="mt-1 flex gap-2 text-sm">
                <span className="mt-1">
                  <Mark f={f} size={10} />
                </span>
                <span>
                  <span className="font-medium">{FORMAT_INFO[f].short}:</span> {d.values[f]}
                </span>
              </dd>
            ))}
          </div>
        ))}
      </dl>
    </section>
  )
}

// ---------------------------------------------------------------------------------------------
// Dependency diagrams

type LibState = 'normal' | 'flaw' | 'fixed'
const LIB_FILL: Record<LibState, { fill: string; stroke: string; tag: string }> = {
  normal: { fill: 'var(--surface-2)', stroke: 'var(--line-strong)', tag: '' },
  flaw: { fill: 'var(--danger-soft)', stroke: 'var(--danger)', tag: 'flaw' },
  fixed: { fill: 'var(--success-soft)', stroke: 'var(--success)', tag: 'fixed' },
}

function DependencyPanel({ f, step }: { f: Format; step: number }) {
  const calm = useCalmMotion()
  const lib: LibState = step === 0 ? 'normal' : step === 1 ? 'flaw' : 'fixed'
  const plan = patchPlan(f, 3)
  const W = 300
  const H = 230
  const apps = ['App A', 'App B', 'App C']
  const ax = (i: number) => 18 + i * 94
  const copies = f === 'snap' ? 3 : 1
  // CSS transitions interpolate the theme colours; under reduced motion the change is instant.
  const transition = (i: number) =>
    calm
      ? 'none'
      : `fill 300ms ease-out ${f === 'snap' && step === 2 ? i * 250 : 0}ms, stroke 300ms ease-out ${f === 'snap' && step === 2 ? i * 250 : 0}ms`

  const libBox = (x: number, y: number, w: number, label: string, i = 0) => (
    <g key={`${x}-${y}`}>
      <rect
        x={x}
        y={y}
        width={w}
        height={30}
        rx={5}
        fill={LIB_FILL[lib].fill}
        stroke={LIB_FILL[lib].stroke}
        style={{ transition: transition(i) }}
        strokeWidth={1.5}
      />
      <text x={x + w / 2} y={y + 13} textAnchor="middle" className="fill-[var(--ink)] font-mono text-[11px]">
        {label}
      </text>
      <text x={x + w / 2} y={y + 25} textAnchor="middle" className="fill-[var(--ink-muted)] text-[10px]">
        {LIB_FILL[lib].tag || ' '}
      </text>
    </g>
  )

  return (
    <figure className="rounded-lg border border-line p-3">
      <figcaption className="mb-2 flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 font-medium">
          <Mark f={f} />
          {FORMAT_INFO[f].label}
        </span>
        <span className="text-xs text-ink-muted">
          {copies} {copies === 1 ? 'copy' : 'copies'} of libssl
        </span>
      </figcaption>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="w-full"
        role="img"
        aria-label={
          f === 'deb'
            ? `Three apps use one shared libssl in /usr/lib. ${lib === 'fixed' ? 'The distribution patched it once.' : lib === 'flaw' ? 'It has a flaw.' : ''}`
            : f === 'snap'
              ? `Three snaps, each with its own libssl copy, on a shared base snap. ${lib === 'fixed' ? 'Each publisher rebuilt their snap.' : lib === 'flaw' ? 'All three copies have the flaw.' : ''}`
              : `Three Flatpak apps on one shared runtime that contains libssl. ${lib === 'fixed' ? 'The runtime maintainers updated it once.' : lib === 'flaw' ? 'The runtime copy has the flaw.' : ''}`
        }
      >
        {f === 'deb' && (
          <g>
            {apps.map((a, i) => (
              <g key={a}>
                <rect
                  x={ax(i)}
                  y={14}
                  width={76}
                  height={34}
                  rx={5}
                  fill="var(--surface-2)"
                  stroke="var(--line-strong)"
                />
                <text x={ax(i) + 38} y={35} textAnchor="middle" className="fill-[var(--ink)] text-[12px]">
                  {a}
                </text>
                <line x1={ax(i) + 38} y1={48} x2={150} y2={120} stroke="var(--line-strong)" />
              </g>
            ))}
            {libBox(85, 120, 130, 'libssl.so.3')}
            <text x={150} y={170} textAnchor="middle" className="fill-[var(--ink-muted)] text-[11px]">
              /usr/lib/x86_64-linux-gnu, one copy
            </text>
            <text x={150} y={200} textAnchor="middle" className="fill-[var(--ink-muted)] text-[10px]">
              shared system libraries, from the distro
            </text>
          </g>
        )}
        {f === 'snap' && (
          <g>
            {apps.map((a, i) => (
              <g key={a}>
                <rect
                  x={ax(i) - 4}
                  y={6}
                  width={84}
                  height={122}
                  rx={6}
                  fill="none"
                  stroke={STYLE.snap.color}
                  strokeDasharray="4 3"
                />
                <text
                  x={ax(i) + 38}
                  y={20}
                  textAnchor="middle"
                  className="fill-[var(--ink-muted)] font-mono text-[10px]"
                >
                  /snap/app-{a.slice(-1).toLowerCase()}/…
                </text>
                <rect
                  x={ax(i)}
                  y={28}
                  width={76}
                  height={30}
                  rx={5}
                  fill="var(--surface-2)"
                  stroke="var(--line-strong)"
                />
                <text x={ax(i) + 38} y={47} textAnchor="middle" className="fill-[var(--ink)] text-[12px]">
                  {a}
                </text>
                {libBox(ax(i), 66, 76, 'libssl', i)}
                <line x1={ax(i) + 38} y1={128} x2={ax(i) + 38} y2={150} stroke="var(--line-strong)" />
              </g>
            ))}
            <rect
              x={14}
              y={150}
              width={272}
              height={28}
              rx={5}
              fill="var(--surface-2)"
              stroke="var(--line-strong)"
            />
            <text x={150} y={168} textAnchor="middle" className="fill-[var(--ink)] font-mono text-[11px]">
              base snap (core24)
            </text>
            <text x={150} y={200} textAnchor="middle" className="fill-[var(--ink-muted)] text-[10px]">
              each snap is a read-only SquashFS image
            </text>
          </g>
        )}
        {f === 'flatpak' && (
          <g>
            {apps.map((a, i) => (
              <g key={a}>
                <rect
                  x={ax(i)}
                  y={14}
                  width={76}
                  height={34}
                  rx={5}
                  fill="var(--surface-2)"
                  stroke="var(--line-strong)"
                />
                <text x={ax(i) + 38} y={35} textAnchor="middle" className="fill-[var(--ink)] text-[12px]">
                  {a}
                </text>
                <line x1={ax(i) + 38} y1={48} x2={ax(i) + 38} y2={96} stroke="var(--line-strong)" />
              </g>
            ))}
            <rect
              x={14}
              y={96}
              width={272}
              height={82}
              rx={6}
              fill="none"
              stroke={STYLE.flatpak.color}
              strokeDasharray="4 3"
            />
            <text x={24} y={113} className="fill-[var(--ink-muted)] text-[11px]">
              shared runtime, e.g. Freedesktop
            </text>
            {libBox(85, 126, 130, 'libssl')}
            <text x={150} y={200} textAnchor="middle" className="fill-[var(--ink-muted)] text-[10px]">
              OSTree stores identical files once
            </text>
          </g>
        )}
      </svg>
      <div className="min-h-[4.5rem] text-xs">
        {step === 2 ? (
          <>
            <p className="font-medium text-ink">
              {plan.actor}: {plan.fixes} {plan.fixes === 1 ? 'fix' : 'fixes'}
            </p>
            <p className="mt-0.5 text-ink-muted">{plan.steps.join(' ')}</p>
          </>
        ) : step === 1 ? (
          <p className="text-ink-muted">
            {copies} vulnerable {copies === 1 ? 'copy' : 'copies'}. Who ships the fix? Step forward.
          </p>
        ) : (
          <p className="text-ink-muted">
            {f === 'deb'
              ? 'Libraries come from the distribution.'
              : f === 'snap'
                ? 'Libraries come inside each snap.'
                : 'Libraries come from a shared runtime.'}
          </p>
        )}
      </div>
    </figure>
  )
}

function Aside({ rec, note }: { rec: Recommendation; note?: string }) {
  return (
    <div className="grid gap-5">
      <div>
        <p className="eyebrow mb-2">Best fit</p>
        <p className="flex min-h-[2rem] flex-wrap items-center gap-2 font-display text-xl">
          {rec.best.length ? (
            rec.best.map((f) => (
              <span key={f} className="inline-flex items-center gap-1.5">
                <Mark f={f} size={14} />
                {FORMAT_INFO[f].label}
              </span>
            ))
          ) : (
            <span className="text-ink-muted">None yet</span>
          )}
        </p>
        {note && <p className="mt-2 text-xs text-ink-muted">{note}</p>}
      </div>
      <div className="grid gap-2 text-ink-muted">
        <p className="eyebrow">The real question</p>
        <p>
          Who owns the dependencies? deb and rpm share the system’s libraries and are tied to a release. Snap
          and Flatpak bundle their own or use a runtime, and sandbox the app.
        </p>
        <p>
          They are complements, not replacements: distributions keep deb or rpm for the base system and
          increasingly use Snap or Flatpak for fast-moving desktop apps.
        </p>
      </div>
      <div className="text-xs text-ink-muted">
        <p className="eyebrow mb-1.5">Also asked about</p>
        <ul className="grid gap-1.5">
          {OTHER_FORMATS.map((o) => (
            <li key={o.name}>
              <span className="font-medium text-ink">{o.name}:</span> {o.note}
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}
