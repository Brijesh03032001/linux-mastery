// Every cheat sheet in one place: command sheets generated from the command library's examples, the
// lesson cheat sheets grouped by module, and the two complete sheets. /cheatsheets/:id deep-links one
// sheet; each sheet has a row filter, Copy on every command and a print stylesheet.
import { useDeferredValue, useId, useMemo, useState, type ReactNode } from 'react'
import { Link, useParams } from 'react-router'
import { motion } from 'motion/react'
import { ArrowRight, ChevronRight, ExternalLink, Printer, Search, X } from 'lucide-react'
import type { Block, CommandEntry } from '@/content/types'
import { loadGuide, loadLesson } from '@/content'
import { useAsync, usePageMeta } from '@/lib/hooks'
import { cn, plural } from '@/lib/utils'
import { PageLoader } from '@/components/layout/PageLoader'
import { Button } from '@/components/ui/button'
import { tokenize } from '@/features/commands/filter'
import { useCommandIndex } from '@/features/commands/useCommandIndex'
import {
  allSheets,
  commandsOfSheet,
  GROUP_COMMANDS,
  GROUP_GUIDES,
  groupSheets,
  guideSheets,
  parseSheetId,
  topicSheets,
  type SheetRef,
} from '@/features/cheatsheets/sheets'
import { countRows, filterGroups, sheetGroups } from '@/features/cheatsheets/rows'
import { filterBlocks } from '@/features/cheatsheets/filterBlocks'
import { CommandSheet } from '@/features/cheatsheets/CommandSheet'
import { DocSheet } from '@/features/cheatsheets/DocSheet'
import { SheetNav, SheetPicker } from '@/features/cheatsheets/SheetNav'
import { PRINT_CSS } from '@/features/cheatsheets/print'
import NotFoundPage from './NotFoundPage'

export default function CheatSheetsPage() {
  const { id } = useParams()
  const { index, error } = useCommandIndex()
  const sheets = useMemo(() => (index ? allSheets(index) : [...guideSheets(), ...topicSheets()]), [index])
  const current = id ? (sheets.find((s) => s.id === id) ?? null) : null
  usePageMeta(
    current ? `${current.title} · Cheat sheet` : 'Cheat sheets',
    current
      ? `${current.title}: a printable cheat sheet with a Copy button on every command.`
      : 'Printable Linux cheat sheets: commands by category, every lesson’s cheat sheet, and the complete sheets.',
  )

  if (id && !current) {
    // Command sheets exist once the index has loaded.
    if (!index && !error && parseSheetId(id)?.kind === 'command') return <PageLoader />
    return <NotFoundPage />
  }

  return (
    <div>
      {!current && (
        <header className="border-b border-line">
          <div className="mx-auto w-full max-w-[1480px] px-5 py-10 md:px-8 md:py-14">
            <p className="eyebrow mb-2">Cheat sheets</p>
            <h1 className="font-display text-3xl font-semibold leading-tight tracking-tight md:text-[2.6rem]">
              Every cheat sheet, in one place
            </h1>
            <p className="mt-3 max-w-3xl text-[1.05rem] leading-relaxed text-ink-muted">
              Commands by category, the cheat sheet of every lesson, and the two complete sheets. Search
              inside a sheet, copy any command, and print it: only the sheet is printed, in black and white.
            </p>
          </div>
        </header>
      )}
      <div className="mx-auto grid w-full max-w-[1480px] gap-8 px-5 py-8 md:px-8 lg:grid-cols-[16.5rem_minmax(0,1fr)] print:block print:p-0">
        <SheetNav sheets={sheets} className="hidden lg:block print:hidden" />
        <div className="min-w-0">
          <SheetPicker
            key={current?.id ?? 'none'}
            sheets={sheets}
            current={current}
            className="mb-6 lg:hidden print:hidden"
          />
          {current ? (
            <SheetView key={current.id} sheet={current} index={index} />
          ) : (
            <Overview sheets={sheets} loadingCommands={!index && !error} />
          )}
        </div>
      </div>
    </div>
  )
}

type SheetContent =
  | { state: 'loading' }
  | { state: 'missing' }
  | { state: 'commands'; entries: CommandEntry[] }
  | { state: 'doc'; blocks: Block[] }

function useSheetContent(sheet: SheetRef, index: CommandEntry[] | undefined): SheetContent {
  const target = parseSheetId(sheet.id)
  const doc = useAsync(async (): Promise<Block[] | null> => {
    if (target?.kind === 'topic')
      return (await loadLesson(target.module, target.lesson))?.cheat?.blocks ?? null
    if (target?.kind === 'guide') return (await loadGuide('cheat-sheets', target.slug))?.doc.blocks ?? null
    return null
  }, [sheet.id])
  if (target?.kind === 'command') {
    if (!index) return { state: 'loading' }
    return { state: 'commands', entries: commandsOfSheet(index, target.slug) }
  }
  if (doc.loading) return { state: 'loading' }
  return doc.data ? { state: 'doc', blocks: doc.data } : { state: 'missing' }
}

function SheetView({ sheet, index }: { sheet: SheetRef; index: CommandEntry[] | undefined }) {
  const content = useSheetContent(sheet, index)
  const [query, setQuery] = useState('')
  const deferred = useDeferredValue(query)
  const inputId = useId()
  const tokens = useMemo(() => tokenize(deferred), [deferred])

  const groups = useMemo(() => (content.state === 'commands' ? sheetGroups(content.entries) : []), [content])
  const filteredGroups = useMemo(() => filterGroups(groups, deferred), [groups, deferred])
  const docBlocks = content.state === 'doc' ? content.blocks : null
  const filteredDoc = useMemo(
    () => (docBlocks ? filterBlocks(docBlocks, deferred) : null),
    [docBlocks, deferred],
  )

  const searching = tokens.length > 0
  let status = ''
  let empty = false
  if (content.state === 'commands') {
    const total = countRows(groups)
    const shown = countRows(filteredGroups)
    status = searching ? `${shown} of ${plural(total, 'row')} match` : `${plural(total, 'row')}`
    empty = shown === 0
  } else if (filteredDoc) {
    status = searching ? `${plural(filteredDoc.hits, 'matching line')}` : ''
    empty = searching && filteredDoc.blocks.length === 0
  }

  const kindLabel =
    sheet.kind === 'command'
      ? 'Command cheat sheet'
      : sheet.kind === 'topic'
        ? 'Lesson cheat sheet'
        : 'Complete sheet'

  return (
    <motion.article
      data-print-sheet
      initial={{ opacity: 0, y: 4 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2, ease: 'easeOut' }}
      aria-labelledby={`${inputId}-title`}
    >
      <style>{PRINT_CSS}</style>
      <nav
        aria-label="Breadcrumb"
        data-print-hide
        className="mb-3 flex flex-wrap items-center gap-1.5 text-sm text-ink-muted"
      >
        <Link to="/cheatsheets" className="no-underline hover:text-ink">
          Cheat sheets
        </Link>
        <ChevronRight className="size-3.5 text-ink-faint" aria-hidden />
        <span>{sheet.group}</span>
      </nav>
      <p className="eyebrow mb-1.5">{kindLabel}</p>
      <h1
        id={`${inputId}-title`}
        className="font-display text-3xl font-semibold leading-tight tracking-tight md:text-4xl"
      >
        {sheet.title}
      </h1>
      <p className="mt-2 text-sm text-ink-muted">
        {sheet.subtitle}
        {sheet.blurb && sheet.kind === 'command' ? ` · ${sheet.blurb}` : ''}
      </p>

      <div data-print-hide className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative min-w-0 flex-1">
          <label htmlFor={inputId} className="sr-only">
            Search this sheet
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
            onKeyDown={(e) => {
              if (e.key === 'Escape' && query) {
                e.preventDefault()
                setQuery('')
              }
            }}
            placeholder={
              sheet.kind === 'command'
                ? 'Search tasks and commands: recursive, -l, log…'
                : 'Search this sheet…'
            }
            autoComplete="off"
            spellCheck={false}
            className="h-10 w-full rounded-[var(--radius-control)] border border-line bg-surface pl-9 pr-9 text-[0.92rem] text-ink outline-none placeholder:text-ink-faint hover:border-line-strong focus-visible:border-accent [&::-webkit-search-cancel-button]:appearance-none"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="Clear the search"
              className="absolute right-1.5 top-1/2 grid size-7 -translate-y-1/2 place-items-center rounded-md text-ink-faint hover:bg-surface-2 hover:text-ink"
            >
              <X className="size-4" aria-hidden />
            </button>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" onClick={() => window.print()}>
            <Printer aria-hidden /> Print
          </Button>
          <Button asChild variant="ghost">
            <Link to={sheet.source.url}>
              <ExternalLink aria-hidden />
              {sheet.kind === 'topic'
                ? 'Read the lesson'
                : sheet.kind === 'command'
                  ? 'Command pages'
                  : 'Open as a guide'}
            </Link>
          </Button>
        </div>
      </div>
      <p
        role="status"
        aria-live="polite"
        data-print-hide
        className="mt-2 min-h-[1.25rem] text-xs text-ink-muted"
      >
        {status}
      </p>

      <div className={cn('mt-4', content.state === 'commands' && 'mt-5')}>
        {content.state === 'loading' ? (
          <div role="status" className="grid gap-3">
            <span className="sr-only">Loading the sheet</span>
            {Array.from({ length: 4 }, (_, i) => (
              <span
                key={i}
                aria-hidden
                className="h-24 animate-pulse rounded-[var(--radius-card)] bg-surface-2"
              />
            ))}
          </div>
        ) : content.state === 'missing' ? (
          <p className="text-ink-muted">This cheat sheet could not be loaded.</p>
        ) : empty ? (
          <div className="card grid place-items-center gap-2 px-6 py-12 text-center">
            <p className="font-display text-lg font-semibold">
              Nothing on this sheet matches “{query.trim()}”
            </p>
            <p className="text-sm text-ink-muted">Try a shorter word, or another sheet from the list.</p>
            <Button variant="secondary" size="sm" className="mt-2" onClick={() => setQuery('')}>
              Clear the search
            </Button>
          </div>
        ) : content.state === 'commands' ? (
          <CommandSheet groups={filteredGroups} tokens={tokens} />
        ) : filteredDoc ? (
          <DocSheet blocks={filteredDoc.blocks} />
        ) : null}
      </div>
    </motion.article>
  )
}

function Overview({ sheets, loadingCommands }: { sheets: SheetRef[]; loadingCommands: boolean }) {
  const groups = groupSheets(sheets)
  const guides = groups.find((g) => g.group === GROUP_GUIDES)?.sheets ?? []
  const commands = groups.find((g) => g.group === GROUP_COMMANDS)?.sheets ?? []
  const modules = groups.filter((g) => g.group !== GROUP_GUIDES && g.group !== GROUP_COMMANDS)
  return (
    <div className="grid gap-12">
      <OverviewSection
        title="Complete sheets"
        intro="The two long sheets: every interview question, and every command."
      >
        <ul className="grid gap-3 md:grid-cols-2">
          {guides.map((s) => (
            <SheetCard key={s.id} sheet={s} large />
          ))}
        </ul>
      </OverviewSection>

      <OverviewSection
        title="Command cheat sheets"
        intro="Generated from the examples on each command page: the task on the left, the command to type, a Copy button."
      >
        {loadingCommands ? (
          <ul aria-hidden className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {Array.from({ length: 3 }, (_, i) => (
              <li key={i} className="h-24 animate-pulse rounded-[var(--radius-card)] bg-surface-2" />
            ))}
          </ul>
        ) : commands.length ? (
          <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {commands.map((s) => (
              <SheetCard key={s.id} sheet={s} />
            ))}
          </ul>
        ) : (
          <p className="text-sm text-ink-muted">Command sheets appear here as command pages are written.</p>
        )}
      </OverviewSection>

      <OverviewSection
        title="Lesson cheat sheets"
        intro="The one-page summary at the end of every lesson, by module."
      >
        <div className="grid gap-6 md:grid-cols-2">
          {modules.map((m) => (
            <div key={m.group} className="min-w-0">
              <h3 className="mb-2 text-sm font-semibold text-ink">{m.group}</h3>
              <ul className="grid gap-px overflow-hidden rounded-[var(--radius-card)] border border-line bg-line">
                {m.sheets.map((s) => (
                  <li key={s.id} className="bg-surface">
                    <Link
                      to={`/cheatsheets/${s.id}`}
                      className="group flex items-baseline gap-3 px-3.5 py-2.5 text-sm no-underline transition-colors hover:bg-surface-2"
                    >
                      <span className="w-8 shrink-0 font-mono text-xs tabular-nums text-ink-faint">
                        {s.subtitle.replace('Lesson ', '')}
                      </span>
                      <span className="min-w-0 flex-1 text-ink group-hover:text-accent">{s.title}</span>
                      <ArrowRight className="size-3.5 shrink-0 self-center text-ink-faint" aria-hidden />
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </OverviewSection>
    </div>
  )
}

function OverviewSection({ title, intro, children }: { title: string; intro: string; children: ReactNode }) {
  const id = useId()
  return (
    <section aria-labelledby={id}>
      <h2 id={id} className="font-display text-xl font-semibold tracking-tight">
        {title}
      </h2>
      <p className="mb-4 mt-1 text-sm text-ink-muted">{intro}</p>
      {children}
    </section>
  )
}

function SheetCard({ sheet, large }: { sheet: SheetRef; large?: boolean }) {
  return (
    <li className="min-w-0">
      <Link
        to={`/cheatsheets/${sheet.id}`}
        className={cn(
          'card group flex h-full flex-col gap-1.5 p-4 no-underline transition-[border-color,transform] duration-150 hover:-translate-y-px hover:border-line-strong focus-visible:border-accent',
          large && 'p-5',
        )}
      >
        <span
          className={cn('font-semibold text-ink group-hover:text-accent', large && 'font-display text-lg')}
        >
          {sheet.title}
        </span>
        <span className="text-xs text-ink-faint">{sheet.subtitle}</span>
        {sheet.blurb && <span className="text-sm leading-snug text-ink-muted">{sheet.blurb}</span>}
      </Link>
    </li>
  )
}
