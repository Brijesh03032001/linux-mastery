import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router'
import {
  ArrowUpRight,
  Bookmark,
  Crosshair,
  Download,
  FileJson,
  NotebookPen,
  Search,
  Trash2,
  Upload,
} from 'lucide-react'
import type { Bookmark as BookmarkItem, Highlight as Item, HighlightColor } from '@/store/types'
import { useProgress } from '@/store/progress'
import { usePageMeta } from '@/lib/hooks'
import { PageHeader } from '@/components/layout/PageHeader'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Segmented } from '@/components/ui/segmented'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { cn, plural } from '@/lib/utils'
import {
  COLORS,
  colorLabel,
  download,
  fileDate,
  parseNotesFile,
  toJson,
  toMarkdown,
} from '@/features/notes/io'
import { ColorPicker, NoteField, saveItem, short, swatchOf } from '@/features/notes/parts'

type ColorFilter = 'all' | HighlightColor

const when = (t: number) =>
  new Date(t).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })

export default function NotesPage() {
  usePageMeta(
    'Notes and bookmarks',
    'Your highlights, notes and bookmarks from every page, with search, export and import.',
  )
  const highlights = useProgress((s) => s.highlights)
  const bookmarks = useProgress((s) => s.bookmarks)
  const hydrated = useProgress((s) => s.hydrated)
  const importHighlights = useProgress((s) => s.importHighlights)
  const remove = useProgress((s) => s.removeHighlight)
  const upsert = useProgress((s) => s.upsertHighlight)
  const toggleBookmark = useProgress((s) => s.toggleBookmark)

  const [query, setQuery] = useState('')
  const [color, setColor] = useState<ColorFilter>('all')
  const [status, setStatus] = useState<{
    text: string
    tone: 'ok' | 'error'
    undo?: Item | BookmarkItem
  } | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)
  const searchId = useId()

  const list = useMemo(() => Object.values(highlights), [highlights])
  const marks = list.filter((h) => h.type === 'hl').length
  const groups = useMemo(() => {
    const q = query.trim().toLowerCase()
    const match = (h: Item) =>
      (color === 'all' || (h.type === 'hl' && h.color === color)) &&
      (!q || [h.quote, h.note, h.pageTitle, h.heading].some((f) => f.toLowerCase().includes(q)))
    const byPage = new Map<string, Item[]>()
    for (const h of list) {
      if (!match(h)) continue
      const g = byPage.get(h.page) ?? []
      g.push(h)
      byPage.set(h.page, g)
    }
    return [...byPage.entries()]
      .map(([page, items]) => ({
        page,
        title: items[0]?.pageTitle ?? page,
        pageNote: items.find((i) => i.type === 'page'),
        items: items.filter((i) => i.type === 'hl').sort((a, b) => a.start - b.start),
        updated: Math.max(...items.map((i) => i.updatedAt)),
      }))
      .sort((a, b) => b.updated - a.updated)
  }, [list, query, color])
  const shown = groups.reduce((n, g) => n + g.items.length + (g.pageNote ? 1 : 0), 0)
  const bookmarkList = useMemo(
    () => Object.values(bookmarks).sort((a, b) => b.createdAt - a.createdAt),
    [bookmarks],
  )

  useEffect(() => {
    if (!status?.undo) return
    const t = setTimeout(() => setStatus((s) => (s?.undo ? null : s)), 8000)
    return () => clearTimeout(t)
  }, [status])

  const origin = `${window.location.origin}${import.meta.env.BASE_URL.replace(/\/$/, '')}`
  const exportMd = () =>
    download(`linux-mastery-lab-notes-${fileDate(new Date())}.md`, toMarkdown(list, origin), 'text/markdown')
  const exportJson = () =>
    download(`linux-mastery-lab-notes-${fileDate(new Date())}.json`, toJson(list), 'application/json')

  const onImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0]
    e.target.value = ''
    if (!f) return
    if (f.size > 5_000_000) {
      setStatus({
        text: 'That file is larger than 5 MB, which is too big for a notes export.',
        tone: 'error',
      })
      return
    }
    const res = parseNotesFile(await f.text())
    if (!res.ok) {
      setStatus({ text: res.error, tone: 'error' })
      return
    }
    importHighlights(res.items)
    setStatus({
      text: `Imported ${plural(res.items.length, 'item')}${res.skipped ? `; skipped ${res.skipped} that did not have the right shape` : ''}. Newer copies of the same item are kept.`,
      tone: 'ok',
    })
  }

  const deleteItem = (h: Item) => {
    remove(h.id)
    setStatus({ text: h.type === 'page' ? 'Page note deleted.' : 'Highlight deleted.', tone: 'ok', undo: h })
  }
  const removeBookmark = (b: BookmarkItem) => {
    toggleBookmark({ id: b.id, kind: b.kind, title: b.title, url: b.url })
    setStatus({ text: `Removed the bookmark for ${b.title}.`, tone: 'ok', undo: b })
  }
  const undo = () => {
    const u = status?.undo
    if (!u) return
    if ('quote' in u) upsert(u)
    else toggleBookmark({ id: u.id, kind: u.kind, title: u.title, url: u.url })
    setStatus(null)
  }

  return (
    <>
      <PageHeader eyebrow="Notes" title="Notes and bookmarks">
        Every highlight, note and bookmark you have made, from every page. They are stored only in this
        browser; export a copy to keep them or move them to another device.
      </PageHeader>
      <div className="container-page py-10">
        <Tabs defaultValue="notes">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <TabsList aria-label="Notes or bookmarks">
              <TabsTrigger value="notes">
                <NotebookPen aria-hidden /> Highlights and notes{' '}
                <span className="font-mono text-xs text-ink-faint">{list.length}</span>
              </TabsTrigger>
              <TabsTrigger value="bookmarks">
                <Bookmark aria-hidden /> Bookmarks{' '}
                <span className="font-mono text-xs text-ink-faint">{bookmarkList.length}</span>
              </TabsTrigger>
            </TabsList>
            <div className="flex flex-wrap items-center gap-2">
              <Button variant="secondary" size="sm" onClick={exportMd} disabled={!list.length}>
                <Download /> Markdown
              </Button>
              <Button variant="secondary" size="sm" onClick={exportJson} disabled={!list.length}>
                <FileJson /> JSON
              </Button>
              <Button variant="secondary" size="sm" onClick={() => fileRef.current?.click()}>
                <Upload /> Import JSON
              </Button>
              <input
                ref={fileRef}
                type="file"
                accept="application/json,.json"
                className="sr-only"
                tabIndex={-1}
                aria-hidden
                onChange={onImport}
              />
            </div>
          </div>

          <div role="status" aria-live="polite" className="min-h-0">
            {status && (
              <div
                className={cn(
                  'mt-4 flex flex-wrap items-center gap-3 rounded-[var(--radius-control)] border px-4 py-2.5 text-sm',
                  status.tone === 'error'
                    ? 'border-danger/30 bg-danger-soft text-danger'
                    : 'border-line bg-surface-2 text-ink',
                )}
              >
                <span className="flex-1">{status.text}</span>
                {status.undo && (
                  <button type="button" onClick={undo} className="font-medium text-accent hover:underline">
                    Undo
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setStatus(null)}
                  className="text-xs text-ink-muted hover:text-ink"
                >
                  Dismiss
                </button>
              </div>
            )}
          </div>

          <TabsContent value="notes" className="mt-6">
            <div className="flex flex-wrap items-end gap-4">
              <label htmlFor={searchId} className="grid min-w-[16rem] flex-1 gap-1.5">
                <span className="eyebrow">Search</span>
                <span className="relative">
                  <Search
                    className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-faint"
                    aria-hidden
                  />
                  <input
                    id={searchId}
                    type="search"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Quotes, notes, page titles…"
                    className="h-10 w-full rounded-[var(--radius-control)] border border-line bg-surface pl-9 pr-3 text-sm text-ink placeholder:text-ink-faint hover:border-line-strong focus-visible:border-accent focus-visible:outline-none"
                  />
                </span>
              </label>
              <div className="grid gap-1.5">
                <span className="eyebrow">Colour</span>
                <Segmented<ColorFilter>
                  label="Filter by colour"
                  value={color}
                  onChange={setColor}
                  options={[
                    { value: 'all', label: 'All' },
                    ...COLORS.map((c) => ({ value: c.id, label: c.label })),
                  ]}
                />
              </div>
            </div>
            <p className="mt-4 text-sm text-ink-muted" aria-live="polite">
              {query || color !== 'all'
                ? `${plural(shown, 'match', 'matches')} on ${plural(groups.length, 'page')}.`
                : `${plural(marks, 'highlight')} and ${plural(list.length - marks, 'page note')} on ${plural(groups.length, 'page')}.`}
            </p>

            {groups.length ? (
              <div className="mt-6 grid gap-6">
                {groups.map((g) => (
                  <section key={g.page} aria-label={g.title} className="card overflow-hidden">
                    <header className="flex flex-wrap items-baseline justify-between gap-3 border-b border-line bg-surface-2/50 px-5 py-3.5">
                      <h2 className="font-display text-lg font-semibold">
                        <Link to={g.page} className="hover:text-accent">
                          {g.title}
                        </Link>
                      </h2>
                      <span className="text-xs text-ink-faint">
                        {g.items.length ? plural(g.items.length, 'highlight') : ''}
                        {g.items.length && g.pageNote ? ' · ' : ''}
                        {g.pageNote ? 'page note' : ''}
                      </span>
                    </header>
                    <ul className="divide-y divide-line">
                      {g.pageNote && (
                        <NoteRow
                          key={g.pageNote.id}
                          item={g.pageNote}
                          onDelete={() => g.pageNote && deleteItem(g.pageNote)}
                        />
                      )}
                      {g.items.map((h) => (
                        <NoteRow key={h.id} item={h} onDelete={() => deleteItem(h)} />
                      ))}
                    </ul>
                  </section>
                ))}
              </div>
            ) : (
              <div className="mt-6 rounded-[var(--radius-card)] border border-dashed border-line-strong px-6 py-10 text-center">
                <p className="font-display text-xl font-semibold">
                  {list.length ? 'Nothing matches.' : hydrated ? 'No highlights yet.' : 'Loading…'}
                </p>
                <p className="mx-auto mt-2 max-w-md text-sm text-ink-muted">
                  {list.length
                    ? 'Try a different search or colour.'
                    : 'Select any passage in a lesson or guide and pick a colour. Highlights and notes from every page collect here.'}
                </p>
                {!list.length && (
                  <Button asChild variant="secondary" className="mt-5">
                    <Link to="/learn">Open the library</Link>
                  </Button>
                )}
              </div>
            )}
          </TabsContent>

          <TabsContent value="bookmarks" className="mt-6">
            {bookmarkList.length ? (
              <ul className="card divide-y divide-line overflow-hidden">
                {bookmarkList.map((b) => (
                  <li key={b.id} className="flex flex-wrap items-center gap-3 px-5 py-3.5">
                    <Badge className="capitalize">{b.kind}</Badge>
                    <Link to={b.url} className="min-w-0 flex-1 font-medium hover:text-accent">
                      {b.title}
                    </Link>
                    <span className="text-xs text-ink-faint">{when(b.createdAt)}</span>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => removeBookmark(b)}
                      aria-label={`Remove bookmark: ${b.title}`}
                    >
                      <Trash2 /> Remove
                    </Button>
                  </li>
                ))}
              </ul>
            ) : (
              <div className="rounded-[var(--radius-card)] border border-dashed border-line-strong px-6 py-10 text-center">
                <p className="font-display text-xl font-semibold">No bookmarks yet.</p>
                <p className="mx-auto mt-2 max-w-md text-sm text-ink-muted">
                  Use the Bookmark button at the top of any lesson to keep it here.
                </p>
              </div>
            )}
          </TabsContent>
        </Tabs>
      </div>
    </>
  )
}

function NoteRow({ item, onDelete }: { item: Item; onDelete(): void }) {
  const [editing, setEditing] = useState(false)
  const isPage = item.type === 'page'
  return (
    <li className="relative py-4 pl-6 pr-5">
      <span
        aria-hidden
        className="absolute inset-y-3 left-0 w-1 rounded-r-full"
        style={{ background: isPage ? 'var(--line-strong)' : swatchOf(item.color) }}
      />
      {isPage ? (
        <p className="eyebrow">Note on the whole page</p>
      ) : (
        <>
          <span className="sr-only">{colorLabel(item.color)} highlight: </span>
          <blockquote className="font-display text-[1.04rem] leading-relaxed">
            “{short(item.quote, 600)}”
          </blockquote>
          <p className="mt-1 text-xs text-ink-faint">
            {item.heading ? `${item.heading} · ` : ''}
            {when(item.createdAt)}
          </p>
        </>
      )}
      {editing ? (
        <NoteField
          className="mt-2"
          label={isPage ? 'Note on the whole page' : 'Note on this highlight'}
          value={item.note}
          onCommit={(note) => (isPage && !note.trim() ? onDelete() : saveItem(item.id, { note }))}
          autoFocus
        />
      ) : (
        item.note && (
          <p
            className={cn(
              'mt-2 whitespace-pre-wrap text-sm leading-relaxed',
              isPage ? 'text-ink' : 'rounded-[var(--radius-control)] bg-surface-2 px-3 py-2 text-ink-muted',
            )}
          >
            {item.note}
          </p>
        )
      )}
      <div className="mt-2.5 flex flex-wrap items-center gap-1">
        {!isPage && (
          <Button asChild variant="ghost" size="sm">
            <Link to={item.page} state={{ highlight: item.id }}>
              <Crosshair /> Go to
            </Link>
          </Button>
        )}
        {isPage && (
          <Button asChild variant="ghost" size="sm">
            <Link to={item.page}>
              <ArrowUpRight /> Open page
            </Link>
          </Button>
        )}
        <Button variant="ghost" size="sm" onClick={() => setEditing((v) => !v)} aria-expanded={editing}>
          {editing ? 'Done' : item.note ? 'Edit note' : 'Add note'}
        </Button>
        {!isPage && <ColorPicker value={item.color} onChange={(c) => saveItem(item.id, { color: c })} />}
        <Button
          variant="ghost"
          size="sm"
          className="ml-auto text-danger hover:text-danger"
          onClick={onDelete}
        >
          <Trash2 /> Delete
        </Button>
      </div>
    </li>
  )
}
