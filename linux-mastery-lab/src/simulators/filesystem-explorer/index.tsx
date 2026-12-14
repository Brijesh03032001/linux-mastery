import { useRef, useState } from 'react'
import { AnimatePresence, motion, useDragControls } from 'motion/react'
import { Check, GripVertical, RotateCcw, X } from 'lucide-react'
import { meta } from './meta'
import {
  answersFor,
  BINS,
  GROUPS,
  groupIndex,
  itemById,
  newRound,
  nodeByPath,
  place,
  score,
  THREE_QUESTIONS,
  treeParent,
  type FsNode,
  type GameItem,
  type GameState,
} from './model'
import { Tree } from './Tree'
import { GroupGlyph } from './glyph'
import { LiveRegion, SimulatorFrame, useCalmMotion } from '../kit'
import { Button } from '@/components/ui/button'
import { ProgressRing } from '@/components/ui/progress-ring'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { cn } from '@/lib/utils'

type Tab = 'explore' | 'game'

export default function FilesystemExplorer() {
  const [tab, setTab] = useState<Tab>('explore')
  const [selected, setSelected] = useState('/')
  const [expanded, setExpanded] = useState<Set<string>>(() => new Set(['/', '/var']))
  const [seed, setSeed] = useState(1)
  const [game, setGame] = useState<GameState>(() => newRound(1))
  const [current, setCurrent] = useState<string | null>(() => newRound(1).order[0] ?? null)
  const [last, setLast] = useState<{ itemId: string; dir: string; correct: boolean } | null>(null)
  const [message, setMessage] = useState('')

  const node = nodeByPath(selected) ?? nodeByPath('/')!

  const toggle = (p: string, open?: boolean) =>
    setExpanded((s) => {
      const next = new Set(s)
      const want = open ?? !next.has(p)
      if (want) next.add(p)
      else next.delete(p)
      return next
    })

  const select = (p: string) => {
    setSelected(p)
    const n = nodeByPath(p)
    if (n) setMessage(`${n.path}: ${n.purpose}`)
  }

  /** Select a path from anywhere (details, table): open its ancestors so it is visible. */
  const reveal = (p: string) => {
    setExpanded((s) => {
      const next = new Set(s)
      for (let q = treeParent(p); q; q = treeParent(q)) next.add(q)
      return next
    })
    select(p)
  }

  const putItem = (itemId: string, dir: string) => {
    const item = itemById(itemId)
    if (!item || game.placed[itemId]) return
    const next = place(game, itemId, dir)
    const ok = next.placed[itemId]!.correct
    setGame(next)
    setLast({ itemId, dir, correct: ok })
    const remaining = next.order.filter((id) => !next.placed[id])
    setCurrent(remaining[0] ?? null)
    const s = score(next)
    setMessage(
      `${ok ? 'Correct' : 'Not quite'}: ${item.label} goes in ${item.answers.join(' or ')}. ${item.explain} Score ${s.correct} of ${s.placed}.${s.done ? ' Round complete.' : ''}`,
    )
  }

  const newGame = () => {
    const s = seed + 1
    const g = newRound(s)
    setSeed(s)
    setGame(g)
    setCurrent(g.order[0] ?? null)
    setLast(null)
    setMessage('New round: ten files to place.')
  }

  return (
    <Tabs value={tab} onValueChange={(v) => setTab(v as Tab)}>
      <SimulatorFrame
        meta={meta}
        simplifications={[
          'One typical Ubuntu layout. The Filesystem Hierarchy Standard is a convention, not a law: details vary between systems, and a package may put things elsewhere, so confirm in its own documentation.',
          'Only the directories and examples the lesson mentions are shown. A real tree holds far more.',
          'Mount points are not drawn. Any directory can be where another disk is attached (for example /home on a second disk); findmnt -T <path> or df <path> tells you which filesystem holds a path.',
          'The three answers appear only where the lesson’s table gives them, or for a folder inside (or a link into) one of those directories.',
        ]}
        controls={
          <div className="flex w-full flex-wrap items-center justify-between gap-3">
            <TabsList aria-label="Mode">
              <TabsTrigger value="explore">Explore the tree</TabsTrigger>
              <TabsTrigger value="game">Where does it go?</TabsTrigger>
            </TabsList>
            <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-ink-muted" aria-label="Groups">
              {GROUPS.map((g, i) => (
                <li key={g.id} className="inline-flex items-center gap-1.5">
                  <GroupGlyph index={i} />
                  {g.name}
                </li>
              ))}
            </ul>
          </div>
        }
        aside={tab === 'explore' ? <Details node={node} onSelect={reveal} /> : <GameAside last={last} />}
      >
        <LiveRegion message={message} />
        <TabsContent value="explore" className="grid gap-6 xl:grid-cols-[minmax(0,0.95fr)_minmax(0,1.05fr)]">
          <div className="min-w-0">
            <p className="mb-2 text-sm text-ink-muted">
              One tree, starting at /. Use the arrow keys: Up and Down move, Right opens, Left closes.
            </p>
            <div className="h-[30rem] overflow-y-auto rounded-lg border border-line p-2">
              <Tree selected={selected} onSelect={select} expanded={expanded} onToggle={toggle} />
            </div>
          </div>
          <ThreeQuestionsTable selected={selected} onSelect={reveal} />
        </TabsContent>
        <TabsContent value="game">
          <Game game={game} current={current} onCurrent={setCurrent} onPlace={putItem} onNewRound={newGame} />
        </TabsContent>
      </SimulatorFrame>
    </Tabs>
  )
}

function Details({ node, onSelect }: { node: FsNode; onSelect(p: string): void }) {
  const calm = useCalmMotion()
  const a = answersFor(node.path)
  const gi = node.group ? groupIndex(node.group) : -1
  const crumbs: string[] = []
  for (let q: string | null = node.path; q; q = treeParent(q)) crumbs.unshift(q)
  return (
    <AnimatePresence mode="wait" initial={false}>
      <motion.div
        key={node.path}
        initial={calm ? false : { opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        exit={calm ? { opacity: 0, transition: { duration: 0 } } : { opacity: 0, y: -4 }}
        transition={{ duration: calm ? 0 : 0.18 }}
        className="grid gap-4"
      >
        <nav aria-label="Path" className="flex flex-wrap items-center gap-1 font-mono text-xs text-ink-faint">
          {crumbs.map((c, i) => (
            <span key={c} className="inline-flex items-center gap-1">
              {i > 0 && <span aria-hidden>›</span>}
              <button
                type="button"
                onClick={() => onSelect(c)}
                className={cn('rounded px-1 hover:text-ink', c === node.path && 'text-ink')}
              >
                {c === '/' ? '/' : c.slice(c.lastIndexOf('/') + 1)}
              </button>
            </span>
          ))}
        </nav>
        <div>
          {gi >= 0 ? (
            <p className="eyebrow inline-flex items-center gap-1.5">
              <GroupGlyph index={gi} /> {GROUPS[gi]!.name}
            </p>
          ) : (
            <p className="eyebrow">The root of the tree</p>
          )}
          <h2 className="mt-1 break-all font-mono text-xl font-semibold text-ink">{node.path}</h2>
          <p className="mt-1 flex flex-wrap gap-1.5 text-xs">
            <span className="rounded-full border border-line px-2 py-0.5 text-ink-muted">
              {node.kind === 'symlink'
                ? `symlink → ${node.target}`
                : node.kind === 'file'
                  ? 'file'
                  : 'directory'}
            </span>
            {node.virtual && (
              <span className="rounded-full border border-info/30 bg-info-soft px-2 py-0.5 text-info">
                virtual: made by the kernel
              </span>
            )}
          </p>
        </div>
        <p className="leading-relaxed">{node.purpose}</p>
        <section>
          <h3 className="eyebrow mb-2">The three questions</h3>
          {a ? (
            <>
              <dl className="grid gap-1.5">
                <QA q="Who supplies it?" a={a.answers.who} />
                <QA q="Does it change while running?" a={a.answers.changes} />
                <QA q="Must it survive a reboot?" a={a.answers.survives} />
              </dl>
              <p className="mt-1.5 text-xs text-ink-faint">
                {a.from === node.path
                  ? 'From the lesson’s table.'
                  : node.kind === 'symlink'
                    ? `It is a link into ${a.from}, so ${a.from}’s answers apply.`
                    : `It lives inside ${a.from}, so the lesson’s answers for ${a.from} apply.`}
              </p>
            </>
          ) : (
            <p className="text-sm text-ink-faint">
              The lesson’s table does not answer the three questions for this directory.
            </p>
          )}
        </section>
        {node.children && node.children.length > 0 && (
          <section>
            <h3 className="eyebrow mb-2">Inside</h3>
            <ul className="flex flex-wrap gap-1.5">
              {node.children.map((c) => (
                <li key={c.path}>
                  <button
                    type="button"
                    onClick={() => onSelect(c.path)}
                    className="rounded-md border border-line bg-surface-2 px-2 py-0.5 font-mono text-xs text-ink-muted hover:border-accent hover:text-ink"
                  >
                    {c.name}
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )}
      </motion.div>
    </AnimatePresence>
  )
}

function QA({ q, a }: { q: string; a: string }) {
  return (
    <div className="flex flex-wrap items-baseline justify-between gap-x-3 rounded-md border border-line px-2.5 py-1.5">
      <dt className="text-xs text-ink-faint">{q}</dt>
      <dd className="text-sm text-ink">{a}</dd>
    </div>
  )
}

function ThreeQuestionsTable({ selected, onSelect }: { selected: string; onSelect(p: string): void }) {
  const from = answersFor(selected)?.from
  return (
    <div className="min-w-0">
      <p className="mb-2 text-sm text-ink-muted">
        The layout answers three questions about any file. The lesson’s table:
      </p>
      <div className="overflow-x-auto rounded-lg border border-line">
        <table className="w-full min-w-[28rem] border-collapse text-sm">
          <thead>
            <tr className="border-b border-line bg-surface-2 text-left text-xs text-ink-faint">
              <th scope="col" className="px-3 py-2 font-normal">
                Directory
              </th>
              <th scope="col" className="px-3 py-2 font-normal">
                Who supplies it
              </th>
              <th scope="col" className="px-3 py-2 font-normal">
                Changes while running?
              </th>
              <th scope="col" className="px-3 py-2 font-normal">
                Survives a reboot?
              </th>
            </tr>
          </thead>
          <tbody>
            {THREE_QUESTIONS.map((r) => {
              const hot = !!from && r.paths.includes(from)
              return (
                <tr
                  key={r.paths.join()}
                  className={cn(
                    'border-b border-line last:border-b-0 transition-colors',
                    hot && 'bg-accent-soft',
                  )}
                >
                  <th scope="row" className="px-3 py-2 text-left font-normal">
                    <span className="flex flex-wrap gap-1">
                      {r.paths.map((p) => (
                        <button
                          key={p}
                          type="button"
                          onClick={() => onSelect(p)}
                          aria-pressed={p === from}
                          className={cn(
                            'inline-flex min-h-6 min-w-6 items-center justify-center rounded px-1 font-mono text-[0.8rem] hover:text-accent',
                            p === from ? 'text-accent' : 'text-ink',
                          )}
                        >
                          {p}
                        </button>
                      ))}
                    </span>
                  </th>
                  <td className={cn('px-3 py-2', hot ? 'text-ink' : 'text-ink-muted')}>{r.answers.who}</td>
                  <td className={cn('px-3 py-2', hot ? 'text-ink' : 'text-ink-muted')}>
                    {r.answers.changes}
                  </td>
                  <td className={cn('px-3 py-2', hot ? 'text-ink' : 'text-ink-muted')}>
                    {r.answers.survives}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      <p className="mt-3 text-sm text-ink-muted">
        <span className="text-ink">Rule of thumb:</span> settings in /etc, changing data in /var, software in
        /usr, people in /home.
      </p>
    </div>
  )
}

function Game({
  game,
  current,
  onCurrent,
  onPlace,
  onNewRound,
}: {
  game: GameState
  current: string | null
  onCurrent(id: string): void
  onPlace(itemId: string, dir: string): void
  onNewRound(): void
}) {
  const calm = useCalmMotion()
  const [dragging, setDragging] = useState<string | null>(null)
  const s = score(game)
  const todo = game.order.filter((id) => !game.placed[id]).map((id) => itemById(id)!)
  const done = game.order
    .filter((id) => game.placed[id])
    .map((id) => ({ item: itemById(id)!, p: game.placed[id]! }))
  const currentItem = current ? itemById(current) : undefined
  return (
    <div className="grid gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <ProgressRing
            value={s.total ? s.placed / s.total : 0}
            size={44}
            label={`${s.placed} of ${s.total} placed`}
            tone={s.done ? 'success' : 'accent'}
          />
          <p className="text-sm">
            <span className="font-mono text-lg tabular-nums text-ink">{s.correct}</span>
            <span className="text-ink-muted">
              {' '}
              correct of {s.placed} placed · {s.total - s.placed} left
            </span>
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={onNewRound}>
          <RotateCcw /> New round
        </Button>
      </div>

      <div className="grid gap-6 md:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)]">
        <section aria-label="Files to place" className="min-w-0">
          <h2 className="eyebrow mb-2">Files to place</h2>
          <ul className="grid min-h-[6rem] gap-1.5">
            <AnimatePresence initial={false}>
              {todo.map((item) => (
                <ItemCard
                  key={item.id}
                  item={item}
                  active={item.id === current}
                  onSelect={() => onCurrent(item.id)}
                  onDrop={onPlace}
                  onDragging={setDragging}
                />
              ))}
            </AnimatePresence>
          </ul>
          {s.done && (
            <p className="mt-2 rounded-md border border-success/30 bg-success-soft p-3 text-sm text-ink">
              Round complete: {s.correct} of {s.total} in the right place. Start a new round for a different
              set.
            </p>
          )}
        </section>

        <section aria-label="Directories" className="min-w-0">
          <h2 className="eyebrow mb-2">Put it in</h2>
          <p className="mb-2 min-h-[2.6rem] rounded-md border border-line bg-surface-2 px-3 py-2 text-sm">
            {currentItem ? (
              <>
                <span className="text-ink-muted">Now placing: </span>
                <span className="text-ink">{currentItem.label}</span>
              </>
            ) : (
              <span className="text-ink-faint">{s.done ? 'All placed.' : 'Choose a file on the left.'}</span>
            )}
          </p>
          <div className="grid gap-3">
            {BINS.map((b) => {
              const gi = groupIndex(b.group)
              return (
                <div key={b.group}>
                  <p className="mb-1 inline-flex items-center gap-1.5 text-xs text-ink-faint">
                    <GroupGlyph index={gi} /> {GROUPS[gi]!.name}
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {b.paths.map((p) => (
                      <button
                        key={p}
                        type="button"
                        data-bin={p}
                        aria-disabled={!currentItem}
                        aria-label={
                          currentItem ? `Put “${currentItem.label}” in ${p}` : `${p} (choose a file first)`
                        }
                        onClick={() => currentItem && onPlace(currentItem.id, p)}
                        className={cn(
                          'h-9 rounded-[var(--radius-control)] border px-3 font-mono text-[0.8rem] transition-[border-color,background-color,box-shadow] duration-150',
                          dragging
                            ? 'border-accent bg-accent-soft text-ink'
                            : currentItem
                              ? 'border-line-strong bg-surface-2 text-ink hover:border-accent hover:text-accent'
                              : 'cursor-not-allowed border-line text-ink-faint',
                        )}
                      >
                        {p}
                      </button>
                    ))}
                  </div>
                </div>
              )
            })}
          </div>
          <p className="mt-3 text-xs text-ink-faint">
            Keyboard: choose a file, then a directory. With a mouse or touch, you can also drag a file by its
            handle onto a directory.
          </p>
        </section>
      </div>

      {done.length > 0 && (
        <section aria-label="Results">
          <h2 className="eyebrow mb-2">Results</h2>
          <ul className="grid gap-1.5">
            <AnimatePresence initial={false}>
              {[...done].reverse().map(({ item, p }) => (
                <motion.li
                  key={item.id}
                  layout={!calm}
                  initial={calm ? false : { opacity: 0, y: -6 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: calm ? 0 : 0.2 }}
                  className={cn(
                    'grid grid-cols-[auto_minmax(0,1fr)] gap-x-2.5 rounded-md border px-3 py-2 text-sm',
                    p.correct ? 'border-success/30' : 'border-danger/30',
                  )}
                >
                  {p.correct ? (
                    <Check className="mt-0.5 size-4 text-success" aria-label="correct" />
                  ) : (
                    <X className="mt-0.5 size-4 text-danger" aria-label="wrong" />
                  )}
                  <div>
                    <p>
                      {item.label}{' '}
                      <span className="font-mono text-xs text-ink-muted">
                        → {p.dir}
                        {!p.correct && (
                          <span className="text-success"> (answer: {item.answers.join(' or ')})</span>
                        )}
                      </span>
                    </p>
                    <p className="text-xs text-ink-muted">{item.explain}</p>
                  </div>
                </motion.li>
              ))}
            </AnimatePresence>
          </ul>
        </section>
      )}
    </div>
  )
}

function ItemCard({
  item,
  active,
  onSelect,
  onDrop,
  onDragging,
}: {
  item: GameItem
  active: boolean
  onSelect(): void
  onDrop(itemId: string, dir: string): void
  onDragging(id: string | null): void
}) {
  const calm = useCalmMotion()
  const controls = useDragControls()
  const dragged = useRef(false)
  return (
    <motion.li
      layout={!calm}
      drag
      dragControls={controls}
      dragListener={false}
      dragSnapToOrigin
      dragMomentum={false}
      dragTransition={calm ? { bounceStiffness: 10000, bounceDamping: 100 } : undefined}
      whileDrag={{ scale: 1.03, zIndex: 30 }}
      onDragStart={() => {
        dragged.current = true
        onDragging(item.id)
      }}
      onDragEnd={(_e, info) => {
        onDragging(null)
        setTimeout(() => (dragged.current = false), 0)
        if (typeof document.elementsFromPoint !== 'function') return
        const x = info.point.x - window.scrollX
        const y = info.point.y - window.scrollY
        const bin = document
          .elementsFromPoint(x, y)
          .map((el) => (el instanceof HTMLElement ? el.closest<HTMLElement>('[data-bin]') : null))
          .find((el): el is HTMLElement => !!el)
        if (bin?.dataset.bin) onDrop(item.id, bin.dataset.bin)
      }}
      initial={calm ? false : { opacity: 0, x: -6 }}
      animate={{ opacity: 1, x: 0 }}
      exit={
        calm
          ? { opacity: 0, transition: { duration: 0 } }
          : { opacity: 0, x: 12, transition: { duration: 0.15 } }
      }
      className={cn(
        'relative flex items-stretch rounded-lg border bg-surface',
        active ? 'border-accent shadow-[0_0_0_3px_var(--accent-soft)]' : 'border-line',
      )}
    >
      <span
        onPointerDown={(e) => controls.start(e)}
        className="grid w-7 shrink-0 cursor-grab touch-none place-items-center rounded-l-lg text-ink-faint hover:text-ink active:cursor-grabbing"
        aria-hidden
      >
        <GripVertical className="size-4" />
      </span>
      <button
        type="button"
        aria-pressed={active}
        onClick={() => {
          if (!dragged.current) onSelect()
        }}
        className="min-h-10 flex-1 rounded-r-lg py-2 pr-3 text-left text-sm text-ink"
      >
        {item.label}
      </button>
    </motion.li>
  )
}

function GameAside({ last }: { last: { itemId: string; dir: string; correct: boolean } | null }) {
  const item = last ? itemById(last.itemId) : undefined
  return (
    <div className="grid gap-5">
      <div>
        <p className="eyebrow mb-2">Last answer</p>
        {item && last ? (
          <div
            className={cn(
              'rounded-md border p-3',
              last.correct ? 'border-success/30 bg-success-soft' : 'border-danger/30 bg-danger-soft',
            )}
          >
            <p className={cn('font-display text-lg', last.correct ? 'text-success' : 'text-danger')}>
              {last.correct ? 'Correct' : 'Not quite'}
            </p>
            <p className="mt-1 text-sm text-ink">
              {item.label}: <span className="font-mono">{item.answers.join(' or ')}</span>
            </p>
            <p className="mt-1 text-sm text-ink-muted">{item.explain}</p>
          </div>
        ) : (
          <p className="text-ink-muted">Place a file to see the lesson’s reason.</p>
        )}
      </div>
      <div>
        <p className="eyebrow mb-2">Ask the three questions</p>
        <ol className="list-decimal space-y-1 pl-5 text-ink-muted">
          <li>Who supplies it: the package manager, the administrator, a person, or the running system?</li>
          <li>Does it change while the system runs?</li>
          <li>Does it have to survive a reboot?</li>
        </ol>
      </div>
      <p className="rounded-md border border-line bg-surface-2 p-3 text-xs text-ink-muted">
        These are conventions, not guarantees. A package may put things elsewhere, so confirm in the
        application’s own documentation and configuration.
      </p>
    </div>
  )
}
