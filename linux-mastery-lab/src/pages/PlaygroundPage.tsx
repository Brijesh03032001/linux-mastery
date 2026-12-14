// The playground: a free simulated Linux terminal on a practice machine (features/playground/machine.ts),
// with "Things to try", Reset, the Files panel for editors, and ?cmd= to pre-run commands sent from
// command pages. The engine, xterm.js and the editor load only here.
import { lazy, Suspense, useCallback, useEffect, useId, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { ArrowLeft, FolderOpen, Play, RotateCcw, SquareTerminal, X } from 'lucide-react'
import type { EngineClient } from '@/engine/client'
import { usePageMeta, useMediaQuery } from '@/lib/hooks'
import { plural } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { SimulatedBadge } from '@/components/ui/badge'
import { Dialog, DialogClose, DialogContent } from '@/components/ui/dialog'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { DifferencesDialog } from '@/features/terminal/DifferencesDialog'
import type { LabTerminalHandle, TerminalSession } from '@/features/terminal/LabTerminal'
import { ThingsToTry } from '@/features/playground/ThingsToTry'
import { parseFrom, parseQueuedCommands } from '@/features/playground/commands'

const LabTerminal = lazy(() => import('@/features/terminal/LabTerminal'))
const FilesPanel = lazy(() => import('@/features/terminal/FilesPanel'))

const HOME = '/home/learner'
const PINNED = [
  `${HOME}/notes.txt`,
  `${HOME}/deploy.sh`,
  `${HOME}/logs/app.log`,
  `${HOME}/project/config.ini`,
]

const MACHINE_FACTS: { what: string; detail: string }[] = [
  { what: '~/notes.txt', detail: 'short notes on the first commands' },
  { what: '~/deploy.sh', detail: 'a script without execute permission' },
  { what: '~/logs/', detail: 'app.log and access.log, worth a grep' },
  { what: '~/project/', detail: 'a small project with data, a script and a config file' },
  { what: 'nginx', detail: 'running and enabled; inventory.service is stopped' },
  { what: 'python3', detail: 'a forgotten web server to find and stop' },
]

interface Queued {
  commands: string[]
  from: string | null
}

export default function PlaygroundPage() {
  usePageMeta(
    'Playground',
    'A free simulated Linux terminal in your browser: practise commands on a ready-made Ubuntu machine, then reset it.',
  )
  const headingId = useId()
  const workId = useId()
  const calm = useReducedMotion()
  const wide = useMediaQuery('(min-width: 1024px)')

  const [client, setClient] = useState<EngineClient | null>(null)
  const [session, setSession] = useState<TerminalSession | null>(null)
  const [engineError, setEngineError] = useState<string | null>(null)
  const [terminalReady, setTerminalReady] = useState(false)
  const [tab, setTab] = useState<'terminal' | 'files'>('terminal')
  const [filesVisited, setFilesVisited] = useState(false)
  const [openRequest, setOpenRequest] = useState<{ path: string; nonce: number } | null>(null)
  const [refreshKey, setRefreshKey] = useState(0)
  const [confirmReset, setConfirmReset] = useState(false)
  const [announcement, setAnnouncement] = useState('')
  const [notice, setNotice] = useState<Queued | null>(null)
  const [flush, setFlush] = useState(0)

  const terminalRef = useRef<LabTerminalHandle | null>(null)
  const workspaceRef = useRef<HTMLElement>(null)
  const pending = useRef<string[]>([])
  const handledSearch = useRef<string | null>(null)

  // The terminal is lazy: know when its handle exists so queued commands can be typed into it.
  const setTerminal = useCallback((h: LabTerminalHandle | null) => {
    terminalRef.current = h
    setTerminalReady(!!h)
  }, [])

  // Start the engine worker on the playground machine.
  useEffect(() => {
    let live = true
    let c: EngineClient | null = null
    void (async () => {
      try {
        const mod = await import('@/engine/client')
        if (!live) return
        c = mod.createEngineClient()
        setClient(c)
        const load = await c.playground()
        if (!live) return
        setSession({ key: 1, load })
      } catch (e) {
        if (live)
          setEngineError(`The simulated shell could not start: ${e instanceof Error ? e.message : String(e)}`)
      }
    })()
    return () => {
      live = false
      c?.dispose()
    }
  }, [])

  // ?cmd= (and ?from=): queue the commands once, then drop them from the address bar so a reload
  // or Back does not run them again.
  const [params, setParams] = useSearchParams()
  useEffect(() => {
    const search = params.toString()
    if (!params.has('cmd') && !params.has('from')) return
    if (handledSearch.current === search) return
    handledSearch.current = search
    const commands = parseQueuedCommands(params)
    if (commands.length) {
      pending.current.push(...commands)
      setNotice({ commands, from: parseFrom(params) })
      setFlush((n) => n + 1)
    }
    setParams(new URLSearchParams(), { replace: true, preventScrollReset: true })
  }, [params, setParams])

  // Type the queued commands once the shell is up.
  useEffect(() => {
    if (!session || !terminalReady || !pending.current.length) return
    const h = terminalRef.current
    if (!h) return
    const cmds = pending.current.splice(0)
    setTab('terminal')
    setAnnouncement(`Running ${plural(cmds.length, 'command')} in the terminal.`)
    for (const c of cmds) h.runCommand(c)
  }, [session, terminalReady, flush])

  const runFromPanel = (command: string) => {
    setTab('terminal')
    terminalRef.current?.runCommand(command)
    if (!wide) workspaceRef.current?.scrollIntoView({ block: 'start', behavior: calm ? 'auto' : 'smooth' })
  }

  const onOpenFile = useCallback((path: string) => {
    setFilesVisited(true)
    setTab('files')
    setOpenRequest((r) => ({ path, nonce: (r?.nonce ?? 0) + 1 }))
  }, [])

  const reset = async () => {
    setConfirmReset(false)
    if (!client) return
    try {
      const load = await client.reset()
      setSession((s) => ({ key: (s?.key ?? 0) + 1, load }))
      setAnnouncement('The playground machine is back to its starting state.')
      setOpenRequest(null)
      setRefreshKey((k) => k + 1)
      setTab('terminal')
      requestAnimationFrame(() => terminalRef.current?.focus())
    } catch (e) {
      setEngineError(`Reset failed: ${e instanceof Error ? e.message : String(e)}`)
    }
  }

  return (
    <div>
      <header className="border-b border-line">
        <div className="mx-auto w-full max-w-[1480px] px-5 py-8 md:px-8 md:py-10">
          <p className="eyebrow mb-2">Playground</p>
          <h1
            id={headingId}
            className="font-display text-3xl font-semibold leading-tight tracking-tight md:text-[2.6rem]"
          >
            Practise in a Linux terminal
          </h1>
          <p className="mt-3 max-w-3xl text-[1.05rem] leading-relaxed text-ink-muted">
            A simulated Ubuntu 22.04 server that runs in your browser, logged in as{' '}
            <code className="font-mono text-ink">learner</code>. Nothing you type reaches a real machine, so
            try anything; Reset puts everything back.
          </p>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <SimulatedBadge label="Simulated shell" />
            <DifferencesDialog triggerClassName="h-8 px-2.5 text-[0.8125rem]" />
            <Link to="/commands" className="text-sm text-ink-muted no-underline hover:text-accent">
              Command library
            </Link>
          </div>
        </div>
      </header>

      <div className="mx-auto grid w-full max-w-[1480px] gap-8 px-5 py-8 md:px-8 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <section
          ref={workspaceRef}
          aria-labelledby={workId}
          className="min-w-0 scroll-mt-20 lg:sticky lg:top-20 lg:self-start"
        >
          <h2 id={workId} className="sr-only">
            Terminal workspace
          </h2>
          <AnimatePresence initial={false}>
            {notice && (
              <motion.div
                key="notice"
                initial={calm ? { opacity: 0 } : { opacity: 0, y: -6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.2, ease: 'easeOut' }}
                className="mb-4 rounded-[var(--radius-card)] border border-accent/30 bg-accent-soft px-4 py-3"
              >
                <div className="flex items-start gap-3">
                  <Play className="mt-0.5 size-4 shrink-0 text-accent" aria-hidden />
                  <div className="min-w-0 flex-1 text-sm">
                    <p className="font-medium text-ink">
                      {notice.from ? (
                        <>
                          {plural(notice.commands.length, 'command')} from the{' '}
                          <code className="font-mono">{notice.from}</code> page, typed into the terminal
                        </>
                      ) : (
                        <>
                          {plural(notice.commands.length, 'command')} from your link, typed into the terminal
                        </>
                      )}
                    </p>
                    <ul className="mt-1.5 grid gap-0.5">
                      {notice.commands.map((c, i) => (
                        <li key={i} className="break-words font-mono text-[0.8rem] text-ink-muted">
                          <span aria-hidden className="select-none text-ink-faint">
                            ${' '}
                          </span>
                          {c}
                        </li>
                      ))}
                    </ul>
                    <p className="mt-2 text-xs text-ink-muted">
                      Example file names may not exist on this machine: create them with{' '}
                      <code className="font-mono">touch</code>, or use the files in your home directory.
                    </p>
                    {notice.from && (
                      <Link
                        to={`/commands/${notice.from}`}
                        className="mt-2 inline-flex items-center gap-1 text-sm text-accent no-underline hover:underline"
                      >
                        <ArrowLeft className="size-3.5" aria-hidden /> Back to {notice.from}
                      </Link>
                    )}
                  </div>
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    className="-mr-1.5 -mt-1 shrink-0"
                    aria-label="Dismiss"
                    onClick={() => setNotice(null)}
                  >
                    <X aria-hidden />
                  </Button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          <Tabs
            value={tab}
            onValueChange={(v) => {
              const t = v === 'files' ? 'files' : 'terminal'
              if (t === 'files') setFilesVisited(true)
              setTab(t)
            }}
          >
            <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
              <TabsList aria-label="Workspace views">
                <TabsTrigger value="terminal">
                  <SquareTerminal aria-hidden /> Terminal
                </TabsTrigger>
                <TabsTrigger value="files">
                  <FolderOpen aria-hidden /> Files
                </TabsTrigger>
              </TabsList>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => setConfirmReset(true)}
                disabled={!client || !session}
                aria-label="Reset the playground machine"
              >
                <RotateCcw aria-hidden /> Reset
              </Button>
            </div>
            <TabsContent value="terminal" forceMount className="data-[state=inactive]:hidden">
              <Suspense fallback={<TerminalSkeleton />}>
                <LabTerminal
                  ref={setTerminal}
                  backend={client}
                  session={session}
                  onRun={() => setRefreshKey((k) => k + 1)}
                  onOpenFile={onOpenFile}
                  error={engineError}
                  className="h-[26rem] sm:h-[30rem] lg:h-[calc(100dvh-12.5rem)] lg:min-h-[30rem]"
                />
              </Suspense>
            </TabsContent>
            <TabsContent value="files" forceMount className="data-[state=inactive]:hidden">
              {filesVisited && (
                <Suspense fallback={<TerminalSkeleton label="Loading the editor…" />}>
                  <FilesPanel
                    backend={client}
                    home={session?.load.home ?? null}
                    pinned={PINNED}
                    request={openRequest}
                    refreshKey={refreshKey}
                    onSaved={() => setRefreshKey((k) => k + 1)}
                    className="h-[30rem] lg:h-[calc(100dvh-12.5rem)] lg:min-h-[30rem]"
                  />
                </Suspense>
              )}
            </TabsContent>
          </Tabs>
          <div className="sr-only" role="status" aria-live="polite" aria-atomic="true">
            {announcement}
          </div>
        </section>

        <aside aria-label="Practice guide" className="min-w-0">
          <section aria-labelledby={`${headingId}-machine`} className="card p-4">
            <h2 id={`${headingId}-machine`} className="font-display text-lg font-semibold">
              On this machine
            </h2>
            <dl className="mt-3 grid gap-2 text-sm">
              {MACHINE_FACTS.map((f) => (
                <div key={f.what} className="grid grid-cols-[6.5rem_minmax(0,1fr)] gap-2">
                  <dt className="font-mono text-[0.8rem] text-ink">{f.what}</dt>
                  <dd className="text-ink-muted">{f.detail}</dd>
                </div>
              ))}
            </dl>
            <p className="mt-3 text-xs text-ink-muted">
              You are <code className="font-mono">learner</code>, in the{' '}
              <code className="font-mono">sudo</code> group; <code className="font-mono">sudo</code> does not
              ask for a password here.
            </p>
          </section>
          <ThingsToTry className="mt-6" onRun={runFromPanel} disabled={!session || !terminalReady} />
        </aside>
      </div>

      <Dialog open={confirmReset} onOpenChange={setConfirmReset}>
        <DialogContent
          title="Reset the playground?"
          description="The machine goes back to its starting state: your files, processes, services and shell history are all replaced."
        >
          <div className="flex justify-end gap-2">
            <DialogClose asChild>
              <Button variant="ghost">Cancel</Button>
            </DialogClose>
            <Button variant="danger" onClick={() => void reset()}>
              <RotateCcw aria-hidden /> Reset
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}

function TerminalSkeleton({ label = 'Loading the terminal…' }: { label?: string }) {
  return (
    <div
      className="grid h-[26rem] place-items-center rounded-[var(--radius-card)] border border-line bg-term-bg sm:h-[30rem] lg:h-[calc(100dvh-12.5rem)] lg:min-h-[30rem]"
      role="status"
    >
      <span className="font-mono text-sm text-ink-muted">{label}</span>
    </div>
  )
}
