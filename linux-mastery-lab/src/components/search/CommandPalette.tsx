import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router'
import { Command } from 'cmdk'
import { Dialog } from 'radix-ui'
import {
  BookOpen,
  Cpu,
  FileText,
  FlaskConical,
  Hash,
  Moon,
  Search,
  SquareTerminal,
  Sun,
  Navigation,
} from 'lucide-react'
import type MiniSearch from 'minisearch'
import type { SearchHit } from '@/content/types'
import { catalog, loadFullIndex, PAGES, searchCatalog, type CatalogItem } from './search'
import { useTheme } from '@/lib/theme'
import { Kbd } from '@/components/ui/kbd'

import { usePalette } from './palette-store'

const ICONS = {
  lesson: BookOpen,
  simulator: Cpu,
  lab: FlaskConical,
  guide: FileText,
  page: Navigation,
  command: SquareTerminal,
}

export default function CommandPalette() {
  const { open, setOpen } = usePalette()
  const [q, setQ] = useState('')
  const [index, setIndex] = useState<MiniSearch<SearchHit> | null>(null)
  const navigate = useNavigate()
  const { resolved, setPref } = useTheme()

  useEffect(() => {
    if (open && !index) void loadFullIndex().then(setIndex)
    if (!open) setQ('')
  }, [open, index])

  const [items, setItems] = useState<CatalogItem[]>([])
  useEffect(() => {
    void catalog().then(setItems)
  }, [])
  const quick = useMemo(
    () => (q.trim() && items.length ? searchCatalog(items, q.trim(), 24) : []),
    [q, items],
  )
  // Commands get their own group, listed first: the name and what it does.
  const quickCommands = useMemo(() => quick.filter((c) => c.kind === 'command').slice(0, 6), [quick])
  const quickPages = useMemo(() => quick.filter((c) => c.kind !== 'command').slice(0, 12), [quick])
  const full = useMemo(() => {
    if (!index || q.trim().length < 2) return []
    const shown = new Set(quickCommands.map((c) => c.url))
    return (
      index
        .search(q.trim(), {
          prefix: true,
          fuzzy: 0.15,
          boost: { heading: 2, title: 1.5 },
          combineWith: 'AND',
        })
        .slice(0, 12) as unknown as SearchHit[]
    ).filter((h) => !(h.kind === 'command' && shown.has(h.url)))
  }, [index, q, quickCommands])
  const defaults = useMemo(
    () => ({ pages: PAGES.slice(1, 8), sims: items.filter((c) => c.kind === 'simulator').slice(0, 6) }),
    [items],
  )

  const go = (url: string) => {
    setOpen(false)
    navigate(url)
  }

  const item = (c: CatalogItem) => {
    const Icon = ICONS[c.kind]
    if (c.kind === 'command')
      return (
        <Command.Item key={c.id} value={c.id} onSelect={() => go(c.url)} className="palette-item">
          <Icon className="size-4 shrink-0 text-ink-faint" aria-hidden />
          <span className="shrink-0 font-mono font-semibold text-ink">{c.title}</span>
          <span className="min-w-0 truncate text-xs text-ink-muted">{c.subtitle}</span>
        </Command.Item>
      )
    return (
      <Command.Item key={c.id} value={c.id} onSelect={() => go(c.url)} className="palette-item">
        <Icon className="size-4 shrink-0 text-ink-faint" aria-hidden />
        <span className="truncate text-ink">{c.title}</span>
        <span className="ml-auto shrink-0 text-xs text-ink-faint">{c.subtitle}</span>
      </Command.Item>
    )
  }

  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/55 backdrop-blur-[2px]" />
        <Dialog.Content
          className="card fixed left-1/2 top-[12vh] z-50 w-[calc(100vw-2rem)] max-w-2xl -translate-x-1/2 overflow-hidden p-0"
          aria-describedby={undefined}
        >
          <Dialog.Title className="sr-only">Search</Dialog.Title>
          <Command shouldFilter={false} label="Search the site" loop>
            <div className="flex items-center gap-3 border-b border-line px-4">
              <Search className="size-4 text-ink-faint" aria-hidden />
              <Command.Input
                value={q}
                onValueChange={setQ}
                placeholder="Search lessons, commands, simulators, labs…"
                className="h-14 w-full bg-transparent text-base text-ink outline-none placeholder:text-ink-faint"
              />
              <Kbd>Esc</Kbd>
            </div>
            <Command.List className="max-h-[60vh] overflow-y-auto p-2 [&_[cmdk-group-heading]]:px-2 [&_[cmdk-group-heading]]:pb-1 [&_[cmdk-group-heading]]:pt-3 [&_[cmdk-group-heading]]:font-mono [&_[cmdk-group-heading]]:text-[0.68rem] [&_[cmdk-group-heading]]:uppercase [&_[cmdk-group-heading]]:tracking-[0.14em] [&_[cmdk-group-heading]]:text-ink-faint">
              <Command.Empty className="px-3 py-8 text-center text-sm text-ink-muted">
                {index
                  ? 'No matches. Try a command name such as chmod or systemctl.'
                  : 'Loading the search index…'}
              </Command.Empty>
              {!q.trim() && (
                <>
                  <Command.Group heading="Go to">{defaults.pages.map(item)}</Command.Group>
                  <Command.Group heading="Simulators">{defaults.sims.map(item)}</Command.Group>
                  <Command.Group heading="Actions">
                    <Command.Item
                      value="toggle-theme"
                      onSelect={() => setPref(resolved === 'dark' ? 'light' : 'dark')}
                      className="palette-item"
                    >
                      {resolved === 'dark' ? (
                        <Sun className="size-4 text-ink-faint" />
                      ) : (
                        <Moon className="size-4 text-ink-faint" />
                      )}
                      <span className="text-ink">
                        Switch to {resolved === 'dark' ? 'light' : 'dark'} theme
                      </span>
                    </Command.Item>
                  </Command.Group>
                </>
              )}
              {quickCommands.length > 0 && (
                <Command.Group heading="Commands">{quickCommands.map(item)}</Command.Group>
              )}
              {quickPages.length > 0 && <Command.Group heading="Pages">{quickPages.map(item)}</Command.Group>}
              {full.length > 0 && (
                <Command.Group heading="In the text">
                  {full.map((h) => (
                    <Command.Item
                      key={h.id}
                      value={h.id}
                      onSelect={() => go(h.url)}
                      className="palette-item items-start"
                    >
                      <Hash className="mt-0.5 size-4 shrink-0 text-ink-faint" aria-hidden />
                      <span className="min-w-0">
                        <span className="block truncate text-ink">{h.heading}</span>
                        <span className="block truncate text-xs text-ink-faint">
                          {h.title} ·{' '}
                          {h.kind === 'interview'
                            ? 'Interview answer'
                            : h.kind === 'cheatsheet'
                              ? 'Cheat sheet'
                              : h.kind === 'guide'
                                ? 'Guide'
                                : h.kind === 'command'
                                  ? 'Command'
                                  : 'Lesson'}
                        </span>
                        <span className="mt-0.5 line-clamp-1 block text-xs text-ink-muted">{h.excerpt}</span>
                      </span>
                    </Command.Item>
                  ))}
                </Command.Group>
              )}
            </Command.List>
          </Command>
          <style>{`.palette-item{display:flex;align-items:center;gap:.75rem;padding:.6rem .75rem;border-radius:8px;cursor:pointer;font-size:.9rem}.palette-item[data-selected=true]{background:var(--surface-2)}`}</style>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
