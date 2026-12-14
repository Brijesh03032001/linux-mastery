// The Files panel: pinned lab files, a lazy tree of the home directory, and a CodeMirror editor
// that saves back through the engine worker.
import { useCallback, useEffect, useId, useRef, useState } from 'react'
import { ChevronRight, File, FileSymlink, Folder, FolderOpen, Pin, RotateCcw, Save } from 'lucide-react'
import type { CheckResult, DirEntry, DirList, FileRead, FileWrite } from '@/engine/protocol'
import { Button } from '@/components/ui/button'
import { Kbd } from '@/components/ui/kbd'
import { cn } from '@/lib/utils'
import { CodeEditor } from './CodeEditor'

export interface FilesBackend {
  listDir(path: string): Promise<DirList>
  readFile(path: string): Promise<FileRead>
  writeFile(path: string, content: string): Promise<FileWrite>
}

export interface FilesPanelProps {
  backend: FilesBackend | null
  /** Root of the tree, usually the lab user's home directory */
  home: string | null
  /** Absolute paths pinned above the tree (lab.files) */
  pinned?: string[]
  /** Open this path (for example after `nano fo.sh`). Change `nonce` to reopen the same path. */
  request?: { path: string; nonce: number } | null
  /** Change to re-read directories and the open file (after a command ran) */
  refreshKey?: number
  /** Called with the engine's checks after a successful save */
  onSaved?: (checks: CheckResult[]) => void
  className?: string
}

interface OpenFile {
  path: string
  /** Bumped when the text is replaced from outside, to recreate the editor */
  rev: number
  saved: string
  draft: string
}

type Status =
  { kind: 'idle' } | { kind: 'saving' } | { kind: 'saved'; note?: string } | { kind: 'error'; text: string }

export function FilesPanel({
  backend,
  home,
  pinned = [],
  request,
  refreshKey = 0,
  onSaved,
  className,
}: FilesPanelProps) {
  const headingId = useId()
  const [open, setOpen] = useState<OpenFile | null>(null)
  const [readError, setReadError] = useState<{ path: string; text: string } | null>(null)
  const [status, setStatus] = useState<Status>({ kind: 'idle' })
  const openRef = useRef(open)
  useEffect(() => {
    openRef.current = open
  })

  const openPath = useCallback(
    async (path: string) => {
      if (!backend) return
      const res = await backend
        .readFile(path)
        .catch((e: unknown) => ({ ok: false as const, error: String(e) }))
      if (!res.ok) {
        setReadError({ path, text: res.error })
        setOpen(null)
        return
      }
      setReadError(null)
      setStatus({ kind: 'idle' })
      setOpen((cur) => ({
        path: res.path || path,
        rev: (cur?.rev ?? 0) + 1,
        saved: res.content,
        draft: res.content,
      }))
    },
    [backend],
  )

  // Requests from the terminal (nano, vim, …)
  useEffect(() => {
    if (request) void openPath(request.path)
  }, [request, openPath])

  // After a command: re-read the open file unless the learner has unsaved edits.
  useEffect(() => {
    const cur = openRef.current
    if (!backend || !cur || cur.draft !== cur.saved) return
    let live = true
    void backend.readFile(cur.path).then((res) => {
      if (!live || !res.ok) return
      setOpen((o) =>
        o && o.path === cur.path && o.draft === o.saved && res.content !== o.saved
          ? { ...o, rev: o.rev + 1, saved: res.content, draft: res.content }
          : o,
      )
    })
    return () => {
      live = false
    }
  }, [refreshKey, backend])

  const save = useCallback(async () => {
    const cur = openRef.current
    if (!backend || !cur) return
    setStatus({ kind: 'saving' })
    const res = await backend
      .writeFile(cur.path, cur.draft)
      .catch((e: unknown) => ({ ok: false as const, error: String(e) }))
    if (!res.ok) {
      setStatus({ kind: 'error', text: res.error })
      return
    }
    setOpen((o) => (o && o.path === cur.path ? { ...o, saved: cur.draft } : o))
    setStatus({ kind: 'saved', note: res.note })
    onSaved?.(res.checks)
  }, [backend, onSaved])

  const dirty = !!open && open.draft !== open.saved

  return (
    <section
      aria-labelledby={headingId}
      className={cn('card flex min-h-0 flex-col overflow-hidden', className)}
    >
      <h2 id={headingId} className="sr-only">
        Files
      </h2>
      <div className="grid min-h-0 flex-1 md:grid-cols-[15rem_minmax(0,1fr)]">
        <nav
          aria-label="Lab files"
          className="min-h-0 overflow-auto border-b border-line bg-surface-2/40 p-2 md:border-b-0 md:border-r"
        >
          {pinned.length > 0 && (
            <div className="mb-3">
              <p className="eyebrow px-2 pb-1.5 pt-1">Pinned</p>
              <ul className="grid gap-0.5">
                {pinned.map((p) => (
                  <li key={p}>
                    <button
                      type="button"
                      onClick={() => void openPath(p)}
                      aria-current={open?.path === p ? 'true' : undefined}
                      className={cn(
                        'flex w-full items-center gap-2 rounded-md px-2 py-1 text-left font-mono text-[0.78rem] text-ink-muted hover:bg-surface-3 hover:text-ink',
                        open?.path === p && 'bg-accent-soft text-accent',
                      )}
                      title={p}
                    >
                      <Pin className="size-3.5 shrink-0" aria-hidden />
                      <span className="truncate">{p}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {home && backend ? (
            <>
              <p className="eyebrow px-2 pb-1.5 pt-1">Home</p>
              <ul className="grid gap-0.5">
                <TreeNode
                  backend={backend}
                  entry={{ name: home, path: home, type: 'dir', size: 0 }}
                  depth={0}
                  defaultOpen
                  refreshKey={refreshKey}
                  activePath={open?.path ?? null}
                  onOpen={(p) => void openPath(p)}
                />
              </ul>
            </>
          ) : (
            <p className="px-2 py-3 text-sm text-ink-faint">Starting the simulated shell…</p>
          )}
        </nav>

        <div className="flex min-h-[16rem] min-w-0 flex-col">
          {open ? (
            <>
              <div className="flex flex-wrap items-center gap-2 border-b border-line px-3 py-2">
                <p className="min-w-0 flex-1 truncate font-mono text-[0.8rem] text-ink" title={open.path}>
                  {open.path}
                </p>
                <span className="text-xs text-ink-faint" aria-live="polite">
                  {status.kind === 'saving'
                    ? 'Saving…'
                    : status.kind === 'error'
                      ? ''
                      : dirty
                        ? 'Unsaved changes'
                        : status.kind === 'saved'
                          ? 'Saved'
                          : ''}
                </span>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => void openPath(open.path)}
                  aria-label="Reload from disk"
                >
                  <RotateCcw aria-hidden />
                </Button>
                <Button
                  size="sm"
                  variant={dirty ? 'primary' : 'secondary'}
                  onClick={() => void save()}
                  disabled={!dirty || status.kind === 'saving'}
                >
                  <Save aria-hidden /> Save
                </Button>
              </div>
              {(status.kind === 'error' || (status.kind === 'saved' && status.note)) && (
                <p
                  role={status.kind === 'error' ? 'alert' : 'status'}
                  className={cn(
                    'border-b border-line px-3 py-1.5 font-mono text-xs',
                    status.kind === 'error' ? 'bg-danger-soft text-danger' : 'bg-info-soft text-info',
                  )}
                >
                  {status.kind === 'error' ? status.text : status.kind === 'saved' ? status.note : ''}
                </p>
              )}
              <CodeEditor
                className="min-h-0 flex-1 overflow-hidden"
                docKey={`${open.path}#${open.rev}`}
                value={open.saved}
                label={`Editing ${open.path}`}
                onChange={(draft) => {
                  setOpen((o) => (o ? { ...o, draft } : o))
                  setStatus((s) => (s.kind === 'saved' || s.kind === 'error' ? { kind: 'idle' } : s))
                }}
                onSave={() => void save()}
              />
              <p className="flex flex-wrap gap-x-3 gap-y-1 border-t border-line px-3 py-1.5 text-[0.7rem] text-ink-faint">
                <span>
                  <Kbd>Ctrl</Kbd>/<Kbd>⌘</Kbd>+<Kbd>S</Kbd> saves
                </span>
                <span>
                  <Kbd>Esc</Kbd> then <Kbd>Tab</Kbd> leaves the editor
                </span>
              </p>
            </>
          ) : (
            <div className="grid flex-1 place-items-center p-6 text-center">
              {readError ? (
                <div role="alert">
                  <p className="font-mono text-sm text-danger">{readError.text}</p>
                  <p className="mt-1 font-mono text-xs text-ink-faint">{readError.path}</p>
                </div>
              ) : (
                <p className="max-w-xs text-sm text-ink-muted">
                  Choose a file to open it in the editor. Saving writes it back into the simulated machine.
                </p>
              )}
            </div>
          )}
        </div>
      </div>
    </section>
  )
}

function TreeNode({
  backend,
  entry,
  depth,
  defaultOpen = false,
  refreshKey,
  activePath,
  onOpen,
}: {
  backend: FilesBackend
  entry: DirEntry
  depth: number
  defaultOpen?: boolean
  refreshKey: number
  activePath: string | null
  onOpen: (path: string) => void
}) {
  const [expanded, setExpanded] = useState(defaultOpen)
  const [children, setChildren] = useState<DirEntry[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const isDir = entry.type === 'dir'

  useEffect(() => {
    if (!isDir || !expanded) return
    let live = true
    void backend.listDir(entry.path).then(
      (res) => {
        if (!live) return
        if (res.ok) {
          setChildren(res.entries)
          setError(null)
        } else {
          setChildren([])
          setError(res.error)
        }
      },
      (e: unknown) => live && setError(String(e)),
    )
    return () => {
      live = false
    }
  }, [backend, entry.path, expanded, isDir, refreshKey])

  const pad = { paddingLeft: `${0.5 + depth * 0.85}rem` }
  const label = depth === 0 ? entry.path : entry.name

  if (!isDir) {
    const Icon = entry.type === 'symlink' ? FileSymlink : File
    return (
      <li>
        <button
          type="button"
          style={pad}
          onClick={() => onOpen(entry.path)}
          aria-current={activePath === entry.path ? 'true' : undefined}
          className={cn(
            'flex w-full items-center gap-2 rounded-md py-1 pr-2 text-left font-mono text-[0.78rem] text-ink-muted hover:bg-surface-3 hover:text-ink',
            activePath === entry.path && 'bg-accent-soft text-accent',
          )}
          title={entry.target ? `${entry.path} -> ${entry.target}` : entry.path}
        >
          <Icon className="size-3.5 shrink-0" aria-hidden />
          <span className="truncate">{label}</span>
          {entry.target && <span className="truncate text-ink-faint">→ {entry.target}</span>}
        </button>
      </li>
    )
  }

  return (
    <li>
      <button
        type="button"
        style={pad}
        aria-expanded={expanded}
        onClick={() => setExpanded((v) => !v)}
        className="flex w-full items-center gap-1.5 rounded-md py-1 pr-2 text-left font-mono text-[0.78rem] text-ink hover:bg-surface-3"
        title={entry.path}
      >
        <ChevronRight
          className={cn(
            'size-3.5 shrink-0 text-ink-faint transition-transform duration-150',
            expanded && 'rotate-90',
          )}
          aria-hidden
        />
        {expanded ? (
          <FolderOpen className="size-3.5 shrink-0 text-accent" aria-hidden />
        ) : (
          <Folder className="size-3.5 shrink-0 text-accent" aria-hidden />
        )}
        <span className="truncate">{label}</span>
      </button>
      {expanded && (
        <ul className="grid gap-0.5">
          {error && (
            <li
              className="py-1 pr-2 font-mono text-[0.72rem] text-danger"
              style={{ paddingLeft: `${1.4 + depth * 0.85}rem` }}
            >
              {error}
            </li>
          )}
          {children === null && !error && (
            <li
              className="py-1 text-[0.72rem] text-ink-faint"
              style={{ paddingLeft: `${1.4 + depth * 0.85}rem` }}
            >
              Loading…
            </li>
          )}
          {children?.length === 0 && !error && (
            <li
              className="py-1 text-[0.72rem] text-ink-faint"
              style={{ paddingLeft: `${1.4 + depth * 0.85}rem` }}
            >
              Empty
            </li>
          )}
          {children?.map((c) => (
            <TreeNode
              key={c.path}
              backend={backend}
              entry={c}
              depth={depth + 1}
              refreshKey={refreshKey}
              activePath={activePath}
              onOpen={onOpen}
            />
          ))}
        </ul>
      )}
    </li>
  )
}

export default FilesPanel
