import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
  type RefObject,
} from 'react'
import { motion } from 'motion/react'
import { CornerDownLeft, Link2, Unlink } from 'lucide-react'
import { meta } from './meta'
import {
  CWD,
  DATA_MOUNT,
  lsLi,
  namesOf,
  PRESETS,
  replay,
  symlinkTarget,
  visibleDirs,
  visibleInodes,
  type DataBlock,
  type HistoryEntry,
  type Inode,
  type Step,
} from './model'
import { LiveRegion, SimulatorFrame, Transport, useCalmMotion, useTimeline, type Timeline } from '../kit'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

const PROMPT = 'asha@server:~$'

export default function LinksInodesSimulator() {
  const [history, setHistory] = useState<HistoryEntry[]>(PRESETS[0]!.history)
  const [presetId, setPresetId] = useState<string | null>(PRESETS[0]!.id)
  const steps = useMemo(() => replay(history), [history])
  const t = useTimeline(steps.length, { intervalMs: 1700 })
  const index = Math.min(t.index, steps.length - 1)
  const step = steps[index]!

  // After running a new command, jump to it once the timeline knows the new length.
  const [target, setTarget] = useState<{ n: number; i: number } | null>(null)
  const tRef = useRef<Timeline>(t)
  useLayoutEffect(() => {
    tRef.current = t
  })
  useEffect(() => {
    if (target) tRef.current.seek(target.i)
  }, [target])

  const runEntry = (entry: HistoryEntry) => {
    const kept = history.slice(0, index)
    setHistory([...kept, entry])
    setPresetId(null)
    setTarget((prev) => ({ n: (prev?.n ?? 0) + 1, i: kept.length + 1 }))
  }
  const applyPreset = (id: string) => {
    const p = PRESETS.find((x) => x.id === id)
    if (!p) return
    setHistory(p.history)
    setPresetId(id)
    t.reset()
  }
  const clear = () => {
    setHistory([])
    setPresetId(null)
    t.reset()
  }

  const names = useMemo(() => {
    const out: string[] = []
    for (const d of visibleDirs(step.state))
      for (const e of d.entries)
        out.push(
          d.path === CWD
            ? e.name
            : d.path.startsWith(CWD + '/')
              ? `${d.path.slice(CWD.length + 1)}/${e.name}`
              : `${d.path}/${e.name}`,
        )
    return out
  }, [step])
  const preset = PRESETS.find((p) => p.id === presetId)

  return (
    <SimulatorFrame
      meta={meta}
      timeline={t}
      simplifications={[
        'Two small ext4-like filesystems: the root filesystem (with /home/asha) and a second one mounted on /mnt/data. Inode numbers, data-block numbers, the owner, the host name and the dates are illustrative.',
        'Inode numbers count up and are never reused here; real filesystems pick and reuse them in their own way. lost+found and the other directories of each filesystem are not drawn.',
        'Each file has at most one data block. Short symlink paths are shown stored inside the inode, as ext4 does for paths under 60 bytes.',
        'ls -li output omits the "total" line that ls prints first, and sorts names as in the C locale.',
        'Only a handful of commands are understood. mv of directories and mv across filesystems (a copy plus a delete) are not modelled. fs.protected_hardlinks and permissions are ignored: asha owns everything.',
      ]}
      controls={
        <Controls
          presetId={presetId}
          applyPreset={applyPreset}
          clear={clear}
          runEntry={runEntry}
          names={names}
          openNow={step.state.open.length > 0}
          t={t}
          steps={steps}
        />
      }
      aside={<Aside step={step} index={index} story={preset?.story} />}
    >
      <LiveRegion
        message={
          index === 0
            ? step.note
            : `${step.display}. ${step.output.map((o) => o.text).join(' ')} ${step.note}`
        }
      />
      <div className="grid gap-8">
        <div className="grid gap-6 2xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
          <Transcript steps={steps} index={index} onSeek={t.seek} onRun={(cmd) => runEntry({ cmd })} />
          <Listing step={step} />
        </div>
        <InodeView step={step} />
      </div>
    </SimulatorFrame>
  )
}

// ---------------------------------------------------------------------------------------------

function Controls({
  presetId,
  applyPreset,
  clear,
  runEntry,
  names,
  openNow,
  t,
  steps,
}: {
  presetId: string | null
  applyPreset(id: string): void
  clear(): void
  runEntry(e: HistoryEntry): void
  names: string[]
  openNow: boolean
  t: Timeline
  steps: Step[]
}) {
  const [name, setName] = useState('')
  const chosen = names.includes(name) ? name : (names[0] ?? '')
  const QUICK = [
    'echo hello > a.txt',
    'ln a.txt hard.txt',
    'ln -s a.txt soft.txt',
    'mkdir d',
    'ln d dhard',
    'ln -s d dsoft',
    'ln a.txt /mnt/data/a.txt',
    'ln -s /home/asha/a.txt /mnt/data/abs.txt',
    'ls -li',
  ]
  return (
    <div className="grid w-full gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-sm text-ink-muted">Scripts</span>
        {PRESETS.map((p) => (
          <button
            key={p.id}
            type="button"
            onClick={() => applyPreset(p.id)}
            aria-pressed={presetId === p.id}
            className={cn(
              'rounded-full border px-3 py-1 text-xs transition-colors',
              presetId === p.id
                ? 'border-accent bg-accent-soft text-accent'
                : 'border-line text-ink-muted hover:text-ink',
            )}
          >
            {p.label}
          </button>
        ))}
        <button
          type="button"
          onClick={clear}
          className="rounded-full border border-line px-3 py-1 text-xs text-ink-muted hover:text-ink"
        >
          Empty directory
        </button>
      </div>
      <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Run a command">
        <span className="mr-1 text-sm text-ink-muted">Run</span>
        {QUICK.map((cmd) => (
          <button
            key={cmd}
            type="button"
            onClick={() => runEntry({ cmd })}
            className="rounded border border-line bg-surface-2 px-2 py-1 font-mono text-[0.72rem] text-ink-muted transition-colors hover:border-line-strong hover:text-ink"
          >
            {cmd}
          </button>
        ))}
      </div>
      <div
        className="flex flex-wrap items-center gap-2"
        role="group"
        aria-label="Commands on an existing name"
      >
        <label className="inline-flex items-center gap-2 text-sm">
          <span className="text-ink-muted">Name</span>
          <select
            value={chosen}
            onChange={(e) => setName(e.target.value)}
            disabled={!names.length}
            className="h-8 max-w-[14rem] rounded-[var(--radius-control)] border border-line bg-surface-2 px-2 font-mono text-[0.8rem] text-ink outline-none focus:border-accent disabled:opacity-50"
          >
            {names.map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
        </label>
        {[
          { label: 'cat', cmd: `cat ${chosen}` },
          { label: 'echo more >>', cmd: `echo more >> ${chosen}` },
          { label: 'rm', cmd: `rm ${chosen}` },
          { label: 'readlink', cmd: `readlink ${chosen}` },
        ].map((a) => (
          <Button
            key={a.label}
            size="sm"
            variant="secondary"
            disabled={!chosen}
            onClick={() => runEntry({ cmd: a.cmd })}
            className="font-mono"
          >
            {a.label}
          </Button>
        ))}
        <Button
          size="sm"
          variant="outline"
          disabled={!chosen}
          onClick={() => runEntry({ proc: 'open', name: chosen })}
        >
          <Link2 /> A process opens it
        </Button>
        <Button size="sm" variant="ghost" disabled={!openNow} onClick={() => runEntry({ proc: 'close' })}>
          <Unlink /> Process closes it
        </Button>
      </div>
      {steps.length > 1 ? (
        <Transport t={t} labels={steps.map((s, i) => (i === 0 ? 'Start' : s.display))} className="w-full" />
      ) : (
        // A one-step timeline has nothing to scrub; keep the row's height so nothing shifts.
        <p className="flex h-9 items-center text-sm text-ink-muted">
          Run a command to start the step timeline.
        </p>
      )}
    </div>
  )
}

// ---------------------------------------------------------------------------------------------

function OutputLines({ step }: { step: Step }) {
  return (
    <>
      {step.output.map((o, i) => (
        <p
          key={i}
          className={cn(
            'whitespace-pre-wrap break-all',
            o.kind === 'err' && 'text-danger',
            o.kind === 'sim' && 'font-sans text-xs italic text-ink-faint',
          )}
        >
          {o.kind === 'sim' ? `(simulator) ${o.text}` : o.text}
        </p>
      ))}
    </>
  )
}

function Transcript({
  steps,
  index,
  onSeek,
  onRun,
}: {
  steps: Step[]
  index: number
  onSeek(i: number): void
  onRun(cmd: string): void
}) {
  const [draft, setDraft] = useState('')
  const listRef = useRef<HTMLOListElement>(null)
  useEffect(() => {
    // Keep the current command visible by scrolling the list only, never the page.
    const list = listRef.current
    const el = list?.querySelector<HTMLElement>('[aria-current="step"]')
    if (!list || !el) return
    const top = el.offsetTop
    if (top < list.scrollTop) list.scrollTop = top
    else if (top + el.offsetHeight > list.scrollTop + list.clientHeight)
      list.scrollTop = top + el.offsetHeight - list.clientHeight
  }, [index])
  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (!draft.trim()) return
    onRun(draft)
    setDraft('')
  }
  return (
    <section aria-labelledby="transcript-h" className="grid content-start gap-2">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="transcript-h" className="font-display text-lg font-semibold">
          Terminal
        </h2>
        <span className="text-xs text-ink-muted">
          Simulated shell in {CWD}. Click a command to jump to it.
        </span>
      </div>
      <div className="rounded-lg border border-line bg-term-bg font-mono text-[0.8rem] leading-relaxed text-term-ink">
        <ol
          ref={listRef}
          className="relative grid max-h-72 min-h-48 content-start gap-0.5 overflow-y-auto p-3"
          aria-label="Commands so far"
        >
          {steps.length === 1 && (
            <li className="text-ink-faint">No commands yet. Type one below or press a button above.</li>
          )}
          {steps.slice(1).map((s, k) => {
            const i = k + 1
            const current = i === index
            return (
              <li
                key={i}
                aria-current={current ? 'step' : undefined}
                className={cn(
                  'rounded px-1.5 py-0.5',
                  current && 'bg-white/5 ring-1 ring-accent/50',
                  i > index && 'dimmed',
                )}
              >
                <button
                  type="button"
                  onClick={() => onSeek(i)}
                  className="w-full text-left"
                  aria-label={`Go to step ${i}: ${s.display}`}
                >
                  {s.input && 'cmd' in s.input ? (
                    <span>
                      <span className="text-success">{PROMPT}</span> {s.display}
                    </span>
                  ) : (
                    <span className="font-sans text-xs italic text-info">
                      # {s.display} (simulated process)
                    </span>
                  )}
                </button>
                {i <= index && <OutputLines step={s} />}
              </li>
            )
          })}
        </ol>
        <form onSubmit={submit} className="flex items-center gap-2 border-t border-white/10 px-3 py-2">
          <label htmlFor="links-cmd" className="shrink-0 text-success">
            {PROMPT}
          </label>
          <input
            id="links-cmd"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="ln -s a.txt soft.txt"
            autoComplete="off"
            spellCheck={false}
            className="min-w-0 flex-1 bg-transparent text-term-ink outline-none placeholder:text-ink-faint"
          />
          <button
            type="submit"
            className="rounded p-1 text-ink-faint hover:text-term-ink"
            aria-label="Run command"
          >
            <CornerDownLeft className="size-4" />
          </button>
        </form>
      </div>
    </section>
  )
}

function Listing({ step }: { step: Step }) {
  const lines = lsLi(step.state)
  const changed = new Set(step.changed)
  const rows = visibleDirs(step.state)[0]?.entries ?? []
  return (
    <section aria-labelledby="ls-h" className="grid content-start gap-2">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="ls-h" className="font-display text-lg font-semibold">
          <span className="font-mono text-base">ls -li</span> in {CWD}
        </h2>
        <span className="text-xs text-ink-muted">
          Simulated; the “total” line is omitted. Updates every step.
        </span>
      </div>
      <div className="min-h-48 overflow-x-auto rounded-lg border border-line bg-surface-2 p-3">
        {lines.length === 0 ? (
          <p className="font-mono text-[0.8rem] text-ink-faint">(empty)</p>
        ) : (
          <pre className="font-mono text-[0.78rem] leading-relaxed">
            {lines.map((l, i) => (
              <span
                key={i}
                className={cn('block', rows[i] && changed.has(rows[i]!.key) ? 'text-accent' : 'text-ink')}
              >
                {l}
              </span>
            ))}
          </pre>
        )}
        <p className="mt-2 text-xs text-ink-muted">
          Columns: inode, mode, link count, owner, group, size in bytes, date, name.
        </p>
      </div>
    </section>
  )
}

// ---------------------------------------------------------------------------------------------
// The three panels and their arrows

interface Link {
  from: string
  to: string
  kind: 'entry' | 'data' | 'symlink'
}

function InodeView({ step }: { step: Step }) {
  const calm = useCalmMotion()
  const s = step.state
  const dirs = visibleDirs(s)
  const inodes = visibleInodes(s)
  const changed = new Set(step.changed)
  const added = new Set(step.added)
  const blocks: DataBlock[] = inodes.flatMap((n) =>
    n.block && s.blocks[n.block] ? [s.blocks[n.block]!] : [],
  )
  const ghosts = step.freed

  const links: Link[] = []
  for (const d of dirs)
    for (const e of d.entries) links.push({ from: `e:${d.key}/${e.name}`, to: `i:${e.key}`, kind: 'entry' })
  for (const n of inodes) {
    if (n.block) links.push({ from: `i:${n.key}`, to: `b:${n.block}`, kind: 'data' })
    if (n.type === 'symlink') {
      const r = symlinkTarget(s, n.key)
      if (!r.dangling && r.dir && r.name)
        links.push({ from: `i:${n.key}`, to: `e:${r.dir}/${r.name}`, kind: 'symlink' })
    }
  }

  const containerRef = useRef<HTMLDivElement>(null)
  const geometry = useArrowGeometry(containerRef, links, step)

  return (
    <section aria-labelledby="panels-h" className="grid gap-3">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="panels-h" className="font-display text-lg font-semibold">
          Names, inodes and data
        </h2>
        <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-ink-muted" aria-label="Legend">
          <li className="inline-flex items-center gap-1.5">
            <svg width="22" height="8" aria-hidden>
              <line x1="0" y1="4" x2="22" y2="4" stroke="var(--ink-muted)" strokeWidth="1.5" />
            </svg>
            name → inode, inode → data
          </li>
          <li className="inline-flex items-center gap-1.5">
            <svg width="22" height="8" aria-hidden>
              <line
                x1="0"
                y1="4"
                x2="22"
                y2="4"
                stroke="var(--info)"
                strokeWidth="1.5"
                strokeDasharray="4 3"
              />
            </svg>
            symlink path → the name it leads to
          </li>
        </ul>
      </div>
      <div ref={containerRef} className="relative">
        <svg className="pointer-events-none absolute inset-0 z-0 h-full w-full overflow-visible" aria-hidden>
          <defs>
            <marker
              id="li-arrow"
              viewBox="0 0 8 8"
              refX="7"
              refY="4"
              markerWidth="7"
              markerHeight="7"
              orient="auto-start-reverse"
            >
              <path d="M0,0 L8,4 L0,8 Z" fill="var(--ink-muted)" />
            </marker>
            <marker
              id="li-arrow-sym"
              viewBox="0 0 8 8"
              refX="7"
              refY="4"
              markerWidth="7"
              markerHeight="7"
              orient="auto-start-reverse"
            >
              <path d="M0,0 L8,4 L0,8 Z" fill="var(--info)" />
            </marker>
          </defs>
          {geometry.map((g) => (
            <motion.path
              key={`${g.from}->${g.to}`}
              d={g.d}
              fill="none"
              stroke={g.kind === 'symlink' ? 'var(--info)' : 'var(--ink-muted)'}
              strokeWidth={g.kind === 'symlink' ? 1.4 : 1.3}
              strokeDasharray={g.kind === 'symlink' ? '5 4' : undefined}
              markerEnd={`url(#${g.kind === 'symlink' ? 'li-arrow-sym' : 'li-arrow'})`}
              initial={calm ? false : { pathLength: 0, opacity: 0 }}
              animate={{ pathLength: 1, opacity: g.kind === 'symlink' ? 0.9 : 0.75 }}
              transition={calm ? { duration: 0 } : { duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
            />
          ))}
        </svg>
        <div className="relative z-10 grid gap-6 md:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)_minmax(0,0.9fr)] md:gap-x-14">
          <Panel title="Directory entries" sub="name → inode number">
            {dirs.map((d) => (
              <div key={d.key} className="grid gap-1">
                <p className="flex flex-wrap items-center gap-1.5 font-mono text-[0.72rem] text-ink-muted">
                  {d.path}/{d.fs === 'data' && <Badge tone="info">other filesystem</Badge>}
                </p>
                {d.entries.length === 0 && <p className="pl-2 text-xs text-ink-faint">(no entries)</p>}
                {d.entries.map((e) => {
                  const n = s.inodes[e.key]
                  const isNew = added.has(`${d.key}/${e.name}`)
                  return (
                    <Row
                      key={e.name}
                      anchor={`e:${d.key}/${e.name}`}
                      highlight={isNew}
                      calm={calm}
                      layoutKey={`e:${d.key}/${e.name}`}
                    >
                      <span className="truncate font-mono text-[0.82rem] text-ink">{e.name}</span>
                      <span className="shrink-0 font-mono text-[0.72rem] text-ink-muted">
                        → {n?.ino ?? '?'}
                      </span>
                    </Row>
                  )
                })}
              </div>
            ))}
          </Panel>
          <Panel title="Inode table" sub="everything but the name">
            {inodes.length === 0 && ghosts.length === 0 && (
              <p className="text-xs text-ink-faint">(no inodes in view)</p>
            )}
            {inodes.map((n) => (
              <InodeRow key={n.key} n={n} step={step} highlight={changed.has(n.key)} calm={calm} />
            ))}
            {ghosts.map((g) => (
              <div
                key={`ghost-${g.inode.key}`}
                className="rounded-md border border-dashed border-danger/40 px-2.5 py-1.5 text-xs text-danger"
              >
                <span className="font-mono line-through">{g.inode.ino}</span> freed: link count 0 and not open
              </div>
            ))}
          </Panel>
          <Panel title="Data blocks" sub="the contents">
            {blocks.length === 0 && ghosts.every((g) => !g.block) && (
              <p className="text-xs text-ink-faint">(no data blocks in use)</p>
            )}
            {blocks.map((b) => (
              <Row
                key={b.key}
                anchor={`b:${b.key}`}
                highlight={inodes.some((n) => n.block === b.key && changed.has(n.key))}
                calm={calm}
                layoutKey={`b:${b.key}`}
                column
              >
                <span className="font-mono text-[0.7rem] text-ink-faint">
                  block {b.id} · {b.fs === 'root' ? 'root fs' : DATA_MOUNT}
                </span>
                <span className="whitespace-pre-wrap break-all font-mono text-[0.8rem] text-ink">
                  {b.content.replace(/\n$/, '').replace(/\n/g, '⏎\n')}⏎
                </span>
              </Row>
            ))}
            {ghosts
              .filter((g) => g.block)
              .map((g) => (
                <div
                  key={`ghost-${g.block!.key}`}
                  className="rounded-md border border-dashed border-danger/40 px-2.5 py-1.5 text-xs text-danger"
                >
                  block {g.block!.id} freed
                </div>
              ))}
          </Panel>
        </div>
      </div>
      <p className="text-xs text-ink-muted md:hidden">
        On a narrow screen the arrows are hidden; follow the inode numbers instead.
      </p>
    </section>
  )
}

function Panel({ title, sub, children }: { title: string; sub: string; children: ReactNode }) {
  return (
    <div className="grid min-h-40 content-start gap-2 rounded-xl border border-line bg-surface/80 p-3 backdrop-blur-[1px]">
      <p className="flex items-baseline justify-between gap-2">
        <span className="font-display text-base font-semibold">{title}</span>
        <span className="text-[0.68rem] text-ink-faint">{sub}</span>
      </p>
      {children}
    </div>
  )
}

function Row({
  anchor,
  highlight,
  calm,
  layoutKey,
  column,
  children,
}: {
  anchor: string
  highlight: boolean
  calm: boolean
  layoutKey: string
  column?: boolean
  children: ReactNode
}) {
  return (
    <motion.div
      key={layoutKey}
      initial={calm ? false : { opacity: 0, x: -6 }}
      animate={{ opacity: 1, x: 0 }}
      transition={calm ? { duration: 0 } : { type: 'spring', stiffness: 320, damping: 30 }}
      data-anchor={anchor}
      className={cn(
        'flex gap-2 rounded-md border px-2.5 py-1.5',
        column ? 'flex-col' : 'items-center justify-between',
        highlight ? 'border-accent/60 bg-accent-soft' : 'border-line bg-surface-2',
      )}
    >
      {children}
    </motion.div>
  )
}

function InodeRow({ n, step, highlight, calm }: { n: Inode; step: Step; highlight: boolean; calm: boolean }) {
  const s = step.state
  const open = s.open.includes(n.key)
  const sym = n.type === 'symlink' ? symlinkTarget(s, n.key) : null
  const names = namesOf(s, n.key)
  return (
    <Row anchor={`i:${n.key}`} highlight={highlight} calm={calm} layoutKey={`i:${n.key}`} column>
      <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <span className="font-mono text-[0.85rem] font-semibold text-ink">{n.ino}</span>
        <Badge tone={n.type === 'symlink' ? 'info' : n.type === 'dir' ? 'neutral' : 'accent'}>
          {n.type === 'file' ? 'regular file' : n.type === 'dir' ? 'directory' : 'symlink'}
        </Badge>
        {open && <Badge tone="success">open by a process</Badge>}
        {sym?.dangling && <Badge tone="danger">dangling</Badge>}
      </span>
      <span className="grid grid-cols-[auto_auto] justify-start gap-x-3 font-mono text-[0.72rem] text-ink-muted">
        <span>
          links <span className={cn('text-ink', n.nlink === 0 && 'text-danger')}>{n.nlink}</span>
        </span>
        <span>
          size <span className="text-ink">{n.size}</span> B
        </span>
      </span>
      <span className="font-mono text-[0.72rem] text-ink-muted">
        {n.type === 'file' && (n.block ? `data → block ${s.blocks[n.block]?.id}` : 'no data yet')}
        {n.type === 'symlink' && (
          <>
            stored path: <span className="text-info">“{n.target}”</span>
          </>
        )}
        {n.type === 'dir' && 'data: its own entries (left)'}
      </span>
      <span className="text-[0.68rem] text-ink-faint">
        {names.length ? `names: ${names.join(', ')}` : 'no names left'}
      </span>
    </Row>
  )
}

interface ArrowGeom extends Link {
  d: string
}

/** Measure anchors after layout and draw curves between them (wide layouts only). */
function useArrowGeometry(ref: RefObject<HTMLDivElement | null>, links: Link[], step: Step): ArrowGeom[] {
  const [geom, setGeom] = useState<ArrowGeom[]>([])
  const signature = links.map((l) => `${l.from}>${l.to}`).join('|')
  const linksRef = useRef(links)
  useLayoutEffect(() => {
    linksRef.current = links
  })
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const compute = () => {
      const base = el.getBoundingClientRect()
      const anchors = new Map<string, DOMRect>()
      el.querySelectorAll<HTMLElement>('[data-anchor]').forEach((a) =>
        anchors.set(a.dataset.anchor!, a.getBoundingClientRect()),
      )
      const out: ArrowGeom[] = []
      for (const l of linksRef.current) {
        const a = anchors.get(l.from)
        const b = anchors.get(l.to)
        if (!a || !b) continue
        if (l.kind === 'symlink') {
          // From the inode's left edge back to the entry's right edge, bowed so it reads apart.
          const x1 = a.left - base.left
          const y1 = a.top - base.top + Math.min(26, a.height / 2)
          const x2 = b.right - base.left + 2
          const y2 = b.top - base.top + b.height / 2
          if (x2 >= x1) continue
          const dx = (x1 - x2) / 2
          out.push({ ...l, d: `M${x1},${y1} C${x1 - dx},${y1 + 18} ${x2 + dx},${y2 + 18} ${x2},${y2}` })
        } else {
          const x1 = a.right - base.left
          const y1 = a.top - base.top + (l.kind === 'data' ? Math.min(14, a.height / 2) : a.height / 2)
          const x2 = b.left - base.left - 2
          const y2 = b.top - base.top + Math.min(14, b.height / 2)
          if (x2 <= x1) continue // stacked layout: no arrows
          const dx = (x2 - x1) / 2
          out.push({ ...l, d: `M${x1},${y1} C${x1 + dx},${y1} ${x2 - dx},${y2} ${x2},${y2}` })
        }
      }
      setGeom(out)
    }
    compute()
    // Rows animate into place; measure again once they settle.
    const timer = window.setTimeout(compute, 260)
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(compute) : null
    ro?.observe(el)
    return () => {
      window.clearTimeout(timer)
      ro?.disconnect()
    }
  }, [ref, signature, step])
  return geom
}

// ---------------------------------------------------------------------------------------------

function Aside({ step, index, story }: { step: Step; index: number; story?: string }) {
  return (
    <div className="grid gap-5">
      <div>
        <p className="eyebrow mb-2">{index === 0 ? 'Start' : `Step ${index}`}</p>
        {index > 0 && (
          <p className={cn('font-mono text-sm', step.failed ? 'text-danger' : 'text-ink')}>
            {step.input && 'cmd' in step.input ? `$ ${step.display}` : step.display}
          </p>
        )}
        <p className="mt-2 text-ink-muted">{step.note}</p>
      </div>
      {story && (
        <p className="rounded-md border border-line bg-surface-2 p-3 text-xs leading-relaxed text-ink-muted">
          {story}
        </p>
      )}
      <div className="text-xs text-ink-muted">
        <p className="eyebrow mb-1.5">Rule of thumb</p>
        <p>
          A hard link is <span className="text-ink">another name for the same inode</span>. A symlink is{' '}
          <span className="text-ink">a separate small file that contains a path</span>. Data is freed only
          when the link count reaches 0 and no process has the file open.
        </p>
      </div>
      <table className="w-full border-collapse text-left text-xs">
        <caption className="sr-only">Hard link versus symlink</caption>
        <thead>
          <tr className="border-b border-line text-ink-faint">
            <th scope="col" className="py-1 font-normal" />
            <th scope="col" className="py-1 font-normal">
              Hard link
            </th>
            <th scope="col" className="py-1 font-normal">
              Symlink
            </th>
          </tr>
        </thead>
        <tbody className="text-ink-muted">
          {[
            ['Inode', 'same', 'its own'],
            ['Size', 'the file’s', 'path length'],
            ['Other filesystem', 'no', 'yes'],
            ['To a directory', 'no', 'yes'],
            ['Original removed', 'still works', 'dangles'],
          ].map(([k, a, b]) => (
            <tr key={k} className="border-b border-line">
              <th scope="row" className="py-1 pr-2 font-normal text-ink">
                {k}
              </th>
              <td className="py-1 pr-2">{a}</td>
              <td className="py-1">{b}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
