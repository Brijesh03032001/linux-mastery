// The command library: a Start-here strip, category navigation, and an instant filter by name,
// summary, tags and aliases plus level. The whole index is one lazy JSON chunk.
import { useDeferredValue, useEffect, useId, useMemo, useState, type KeyboardEvent } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'
import { ArrowRight, ListTree, Search, SquareTerminal, X } from 'lucide-react'
import type { CommandEntry } from '@/content/types'
import { PageHeader } from '@/components/layout/PageHeader'
import { Button } from '@/components/ui/button'
import { Kbd } from '@/components/ui/kbd'
import { Segmented } from '@/components/ui/segmented'
import { usePalette } from '@/components/search/palette-store'
import { usePageMeta } from '@/lib/hooks'
import { cn, plural } from '@/lib/utils'
import {
  groupByCategory,
  inLearningOrder,
  LEVELS,
  startHere,
  type CategoryGroup,
} from '@/features/commands/categories'
import { filterCommands, tokenize, type LevelFilter } from '@/features/commands/filter'
import { CommandCard, CommandCardSkeleton } from '@/features/commands/CommandCard'
import { useCommandIndex } from '@/features/commands/useCommandIndex'
import { useActiveSection } from '@/features/commands/useActiveSection'
import { commandSheets } from '@/features/cheatsheets/sheets'

const LEVEL_OPTIONS: { value: LevelFilter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'beginner', label: 'Beginner' },
  { value: 'intermediate', label: 'Intermediate' },
  { value: 'advanced', label: 'Advanced' },
]

const isLevel = (v: string | null): v is LevelFilter => v === 'all' || LEVELS.includes(v as never)

export default function CommandsPage() {
  usePageMeta(
    'Linux commands',
    'Learn the Linux commands you will actually use: what each one is for, the options that matter, examples you can run, and the usual mistakes.',
  )
  const { index, loading, error } = useCommandIndex()
  const location = useLocation()
  const navigate = useNavigate()
  const [query, setQuery] = useState(() => new URLSearchParams(location.search).get('q') ?? '')
  const [level, setLevel] = useState<LevelFilter>(() => {
    const l = new URLSearchParams(location.search).get('level')
    return isLevel(l) ? l : 'all'
  })
  const inputId = useId()
  const hintId = useId()

  // Keep the filter in the URL so it survives Back and can be shared. Navigate only when it changed,
  // and keep the #category hash, so arriving at /commands#networking stays at that category.
  useEffect(() => {
    const current = new URLSearchParams(location.search)
    const next = new URLSearchParams(location.search)
    if (query.trim()) next.set('q', query)
    else next.delete('q')
    if (level !== 'all') next.set('level', level)
    else next.delete('level')
    if (next.toString() === current.toString()) return
    const search = next.toString()
    navigate(
      { search: search ? `?${search}` : '', hash: location.hash },
      { replace: true, preventScrollReset: true },
    )
  }, [query, level, location.search, location.hash, navigate])

  const deferredQuery = useDeferredValue(query)
  const tokens = useMemo(() => tokenize(deferredQuery), [deferredQuery])
  const ordered = useMemo(() => (index ? inLearningOrder(index) : []), [index])
  const results = useMemo(
    () => (index ? filterCommands(index, { q: deferredQuery, level }) : []),
    [index, deferredQuery, level],
  )
  const groups = useMemo(() => groupByCategory(results.map((r) => r.entry)), [results])
  const allGroups = useMemo(() => groupByCategory(ordered), [ordered])
  const sheetIds = useMemo(() => new Set(index ? commandSheets(index).map((s) => s.id) : []), [index])
  const start = useMemo(() => startHere(ordered), [ordered])
  const filtering = tokens.length > 0 || level !== 'all'
  const active = useActiveSection(groups.map((g) => g.info.slug))
  const counts = useMemo(() => new Map(groups.map((g) => [g.info.slug, g.items.length])), [groups])

  const clear = () => {
    setQuery('')
    setLevel('all')
  }
  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Escape' && query) {
      e.preventDefault()
      setQuery('')
    } else if (e.key === 'Enter') {
      const top = results[0]
      if (top && query.trim()) navigate(`/commands/${top.entry.name}`)
    }
  }

  const total = index?.length ?? 0
  const summary = !index
    ? ''
    : filtering
      ? `${results.length} of ${plural(total, 'command')} match`
      : `${plural(total, 'command')} in ${plural(allGroups.length, 'category', 'categories')}`

  return (
    <div>
      <PageHeader eyebrow="Command library" title="Learn Linux commands">
        <p>
          Each page explains what a command is for, the options you will actually use, examples you can run in
          the playground, and the mistakes people make with it.
        </p>
        <div className="mt-6 flex flex-wrap gap-2">
          <Button asChild variant="primary">
            <Link to="/playground">
              <SquareTerminal aria-hidden /> Open the playground
            </Link>
          </Button>
          <Button asChild variant="secondary">
            <Link to="/cheatsheets">
              <ListTree aria-hidden /> Cheat sheets
            </Link>
          </Button>
        </div>
      </PageHeader>

      <div className="container-page py-10">
        {!filtering && start.length > 0 && <StartHere entries={start} />}

        <div
          className={cn(
            'grid gap-8 lg:grid-cols-[13.5rem_minmax(0,1fr)]',
            !filtering && start.length && 'mt-12',
          )}
        >
          <CategoryNav groups={allGroups} counts={counts} active={active} className="hidden lg:block" />

          <div className="min-w-0">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
              <div className="relative min-w-0 flex-1">
                <label htmlFor={inputId} className="sr-only">
                  Filter commands
                </label>
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-faint"
                  aria-hidden
                />
                <input
                  id={inputId}
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  onKeyDown={onKeyDown}
                  placeholder="Filter: grep, permissions, copy…"
                  aria-describedby={hintId}
                  autoComplete="off"
                  spellCheck={false}
                  className="h-11 w-full rounded-[var(--radius-control)] border border-line bg-surface pl-9 pr-10 text-[0.95rem] text-ink outline-none transition-colors placeholder:text-ink-faint hover:border-line-strong focus-visible:border-accent [&::-webkit-search-cancel-button]:appearance-none"
                />
                {query && (
                  <button
                    type="button"
                    onClick={() => setQuery('')}
                    aria-label="Clear the filter"
                    className="absolute right-2 top-1/2 grid size-7 -translate-y-1/2 place-items-center rounded-md text-ink-faint hover:bg-surface-2 hover:text-ink"
                  >
                    <X className="size-4" aria-hidden />
                  </button>
                )}
              </div>
              <Segmented<LevelFilter>
                label="Level"
                value={level}
                onChange={setLevel}
                options={LEVEL_OPTIONS}
              />
            </div>
            <div className="mt-2 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-xs text-ink-faint">
              <p role="status" aria-live="polite" className="text-ink-muted">
                {summary}
              </p>
              <p id={hintId} className="hidden sm:block">
                <Kbd>Enter</Kbd> opens the best match · <Kbd>Esc</Kbd> clears
              </p>
            </div>

            <CategoryChips groups={allGroups} counts={counts} className="mt-5 lg:hidden" />

            {error ? (
              <p
                role="alert"
                className="mt-8 rounded-[var(--radius-card)] border border-danger/30 bg-danger-soft p-4 text-danger"
              >
                The command library could not be loaded. Check your connection and reload the page.
              </p>
            ) : loading && !index ? (
              <div role="status" className="mt-8">
                <span className="sr-only">Loading the command library</span>
                <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                  {Array.from({ length: 6 }, (_, i) => (
                    <CommandCardSkeleton key={i} />
                  ))}
                </ul>
              </div>
            ) : groups.length === 0 ? (
              <EmptyState query={query} onClear={clear} />
            ) : (
              <div className="mt-8 grid gap-12">
                {groups.map((g) => (
                  <CategorySection
                    key={g.info.slug}
                    group={g}
                    tokens={tokens}
                    sheet={sheetIds.has(`cmd-${g.info.slug}`)}
                  />
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

function StartHere({ entries }: { entries: CommandEntry[] }) {
  const id = useId()
  return (
    <section aria-labelledby={id}>
      <p className="eyebrow mb-1">Start here</p>
      <h2 id={id} className="font-display text-2xl font-semibold tracking-tight">
        The first commands to learn
      </h2>
      <p className="mt-1 text-sm text-ink-muted">In this order: each one builds on the ones before it.</p>
      <ol className="-mx-5 mt-4 flex snap-x gap-3 overflow-x-auto px-5 pb-2 md:mx-0 md:grid md:grid-cols-4 md:overflow-visible md:px-0 md:pb-0 xl:grid-cols-8">
        {entries.map((e, i) => (
          <li key={e.name} className="w-[11rem] shrink-0 snap-start md:w-auto">
            <Link
              to={`/commands/${e.name}`}
              className="card group flex h-full flex-col gap-1.5 p-3.5 no-underline transition-[border-color,transform] duration-150 hover:-translate-y-px hover:border-line-strong focus-visible:border-accent"
            >
              <span className="flex items-baseline gap-2">
                <span className="font-mono text-xs tabular-nums text-ink-faint" aria-hidden>
                  {String(i + 1).padStart(2, '0')}
                </span>
                <span className="font-mono font-semibold text-ink group-hover:text-accent">{e.name}</span>
              </span>
              <span className="line-clamp-2 text-[0.8rem] leading-snug text-ink-muted">{e.summary}</span>
            </Link>
          </li>
        ))}
      </ol>
    </section>
  )
}

function CategoryNav({
  groups,
  counts,
  active,
  className,
}: {
  groups: CategoryGroup[]
  counts: Map<string, number>
  active: string | null
  className?: string
}) {
  return (
    <nav aria-label="Command categories" className={className}>
      <div className="sticky top-24 max-h-[calc(100vh-7rem)] overflow-y-auto pb-6">
        <p className="eyebrow mb-3">Categories</p>
        <ul className="grid gap-0.5 text-sm">
          {groups.map(({ info }) => {
            const n = counts.get(info.slug) ?? 0
            const current = active === info.slug
            const inner = (
              <>
                <span className="min-w-0 truncate">{info.name}</span>
                <span className="text-xs tabular-nums text-ink-faint">{n}</span>
              </>
            )
            return (
              <li key={info.slug}>
                {n > 0 ? (
                  <a
                    href={`#${info.slug}`}
                    aria-current={current ? 'location' : undefined}
                    className={cn(
                      'flex items-center justify-between gap-2 rounded-md border-l-2 px-2.5 py-1.5 no-underline transition-colors',
                      current
                        ? 'border-accent bg-surface-2 text-ink'
                        : 'border-transparent text-ink-muted hover:bg-surface-2 hover:text-ink',
                    )}
                  >
                    {inner}
                  </a>
                ) : (
                  <span className="flex items-center justify-between gap-2 border-l-2 border-transparent px-2.5 py-1.5 text-ink-faint">
                    {inner}
                    <span className="sr-only">(no match)</span>
                  </span>
                )}
              </li>
            )
          })}
        </ul>
      </div>
    </nav>
  )
}

function CategoryChips({
  groups,
  counts,
  className,
}: {
  groups: CategoryGroup[]
  counts: Map<string, number>
  className?: string
}) {
  const shown = groups.filter((g) => (counts.get(g.info.slug) ?? 0) > 0)
  if (shown.length < 2) return null
  return (
    <nav
      aria-label="Jump to a category"
      className={cn('-mx-5 overflow-x-auto px-5 pb-1 md:-mx-8 md:px-8', className)}
    >
      <ul className="flex w-max gap-2">
        {shown.map(({ info }) => (
          <li key={info.slug}>
            <a
              href={`#${info.slug}`}
              className="inline-flex h-8 items-center gap-1.5 rounded-full border border-line bg-surface px-3 text-[0.8rem] text-ink-muted no-underline hover:border-line-strong hover:text-ink"
            >
              {info.name}
              <span className="tabular-nums text-ink-faint">{counts.get(info.slug)}</span>
            </a>
          </li>
        ))}
      </ul>
    </nav>
  )
}

function CategorySection({
  group,
  tokens,
  sheet,
}: {
  group: CategoryGroup
  tokens: string[]
  sheet: boolean
}) {
  const { info, items } = group
  const headingId = `${info.slug}-heading`
  return (
    <section id={info.slug} aria-labelledby={headingId} className="scroll-mt-24">
      <div className="mb-4 border-b border-line pb-3">
        <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <h2 id={headingId} className="font-display text-xl font-semibold tracking-tight">
            {info.name}{' '}
            <span className="ml-1 text-sm font-normal tabular-nums text-ink-faint">{items.length}</span>
          </h2>
          {sheet && (
            <Link
              to={`/cheatsheets/cmd-${info.slug}`}
              className="inline-flex items-center gap-1 text-sm text-ink-muted no-underline hover:text-accent"
            >
              Cheat sheet <ArrowRight className="size-3.5" aria-hidden />
            </Link>
          )}
        </div>
        {info.blurb && <p className="mt-1 text-sm text-ink-muted">{info.blurb}</p>}
      </div>
      <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {items.map((e) => (
          <CommandCard key={e.name} entry={e} tokens={tokens} />
        ))}
      </ul>
    </section>
  )
}

function EmptyState({ query, onClear }: { query: string; onClear: () => void }) {
  const openPalette = usePalette((s) => s.setOpen)
  return (
    <div className="card mt-8 grid place-items-center gap-3 px-6 py-14 text-center">
      <h2 className="font-display text-xl font-semibold">No command matches</h2>
      <p className="max-w-md text-sm text-ink-muted">
        {query.trim()
          ? `Nothing in the library matches “${query.trim()}” at this level. Try a shorter word, or what you want to do (“copy”, “search”).`
          : 'No command has this level yet.'}
      </p>
      <div className="mt-2 flex flex-wrap justify-center gap-2">
        <Button variant="secondary" onClick={onClear}>
          Clear the filters
        </Button>
        <Button variant="ghost" onClick={() => openPalette(true)}>
          <Search aria-hidden /> Search the whole site
        </Button>
      </div>
    </div>
  )
}
