// The lab terminal: xterm.js for rendering, our LineEditor for input, the engine worker for
// everything else. Loaded lazily by the lab page only.
import { useEffect, useId, useImperativeHandle, useRef, useState, type Ref } from 'react'
import { Terminal, type ITheme } from '@xterm/xterm'
import { FitAddon } from '@xterm/addon-fit'
import '@xterm/xterm/css/xterm.css'
import type { Completion, LoadResult, PromptInfo, RunResult } from '@/engine/protocol'
import { SimulatedBadge } from '@/components/ui/badge'
import { Kbd } from '@/components/ui/kbd'
import { cn } from '@/lib/utils'
import { formatColumns, LineEditor, parseInput, type EditorEvent, type Key } from './lineEditor'
import { promptAnsi, promptWidth, stripAnsi, toTerminal, trailingColumn } from './ansi'
import { DifferencesDialog } from './DifferencesDialog'

/** The part of EngineClient the terminal needs. */
export interface TerminalBackend {
  run(line: string): Promise<RunResult>
  complete(line: string, cursor: number): Promise<Completion>
  resize(cols: number): Promise<unknown>
}

/** A fresh shell. Changing `key` (after Reset lab) clears the terminal and prints the banner again. */
export interface TerminalSession {
  key: number
  load: LoadResult
}

export interface LabTerminalHandle {
  focus(): void
  /** Type and run a command as if the learner had entered it */
  runCommand(line: string): void
}

const SR_KEY = 'lml-terminal-screen-reader'

export interface LabTerminalProps {
  backend: TerminalBackend | null
  session: TerminalSession | null
  /** Called after every command the engine ran */
  onRun?: (line: string, result: RunResult) => void
  /** The engine asked to open a file (nano, vim, …): show it in the Files panel */
  onOpenFile?: (path: string) => void
  /** Engine start-up failure, shown instead of the prompt */
  error?: string | null
  className?: string
  ref?: Ref<LabTerminalHandle>
}

interface LogEntry {
  id: number
  text: string
}

const MAX_LOG = 4
const MAX_ANNOUNCE = 1500

// The terminal surface stays dark in both site themes, so the ANSI palette is fixed. Every colour is
// AA (4.5:1) or better on --term-bg; xterm's minimumContrastRatio guards odd combinations.
// The Tango palette, as in the terminal on a Linux Mint desktop, lightened where needed for AA.
const PALETTE: ITheme = {
  black: '#3c3f3c',
  red: '#f2777a',
  green: '#8ae234',
  yellow: '#fce94f',
  blue: '#729fcf',
  magenta: '#c99fd6',
  cyan: '#62c6c8',
  white: '#d9dcd6',
  brightBlack: '#9aa09a',
  brightRed: '#ff9b9b',
  brightGreen: '#a8f06a',
  brightYellow: '#fff27a',
  brightBlue: '#9ec1ef',
  brightMagenta: '#dcb7e6',
  brightCyan: '#8fe0e2',
  brightWhite: '#f3f4f1',
}

function readTheme(): ITheme {
  const css = getComputedStyle(document.documentElement)
  const v = (name: string, fallback: string) => css.getPropertyValue(name).trim() || fallback
  return {
    ...PALETTE,
    background: v('--term-bg', '#1e201e'),
    foreground: v('--term-ink', '#d9dcd6'),
    cursor: '#d9dcd6',
    cursorAccent: '#1e201e',
    selectionBackground: 'rgba(138, 226, 52, 0.28)',
    selectionForeground: '#f3f4f1',
  }
}

export default function LabTerminal({
  backend,
  session,
  onRun,
  onOpenFile,
  error,
  className,
  ref,
}: LabTerminalProps) {
  const headingId = useId()
  const containerRef = useRef<HTMLDivElement>(null)
  const backendRef = useRef(backend)
  const onRunRef = useRef(onRun)
  const onOpenRef = useRef(onOpenFile)
  const ctlRef = useRef<Controller | null>(null)
  const [log, setLog] = useState<LogEntry[]>([])
  const [focused, setFocused] = useState(false)
  const [screenReader, setScreenReader] = useState(() => {
    try {
      return localStorage.getItem(SR_KEY) === '1'
    } catch {
      return false
    }
  })
  const toggleScreenReader = () => {
    const next = !screenReader
    setScreenReader(next)
    ctlRef.current?.setScreenReader(next)
    try {
      localStorage.setItem(SR_KEY, next ? '1' : '0')
    } catch {
      /* ignore */
    }
  }

  useEffect(() => {
    backendRef.current = backend
    onRunRef.current = onRun
    onOpenRef.current = onOpenFile
  })

  useImperativeHandle(
    ref,
    () => ({
      focus: () => ctlRef.current?.focus(),
      runCommand: (line: string) => ctlRef.current?.typeAndRun(line),
    }),
    [],
  )

  // Create the xterm instance once.
  useEffect(() => {
    const el = containerRef.current
    if (!el) return
    let seq = 0
    const announce = (line: string, output: string) => {
      const plain = stripAnsi(output).replace(/\r/g, '').trimEnd()
      const body = plain.length > MAX_ANNOUNCE ? `${plain.slice(0, MAX_ANNOUNCE)} … output shortened` : plain
      const text = `${line}\n${body || 'No output.'}`
      setLog((l) => [...l.slice(-(MAX_LOG - 1)), { id: ++seq, text }])
    }
    const ctl = createController(el, {
      backend: () => backendRef.current,
      onRun: (line, res) => {
        announce(line, res.output)
        onRunRef.current?.(line, res)
      },
      onOpen: (path) => onOpenRef.current?.(path),
      onFocusChange: setFocused,
      screenReader,
    })
    ctlRef.current = ctl
    return () => {
      ctl.dispose()
      ctlRef.current = null
    }
    // Created once; later changes to screen-reader mode go through setScreenReader.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Start (or restart) a shell session.
  useEffect(() => {
    if (session) ctlRef.current?.start(session.load)
  }, [session])

  // Tell the engine the width once a backend is available (ls column layout, completions).
  useEffect(() => {
    if (backend) ctlRef.current?.syncSize()
  }, [backend])

  return (
    <section
      aria-labelledby={headingId}
      className={cn(
        'flex h-[28rem] min-h-0 flex-col overflow-hidden rounded-[var(--radius-card)] border bg-term-bg shadow-[0_8px_24px_-12px_rgb(0_0_0/0.35)] transition-[border-color,box-shadow] duration-150',
        focused
          ? 'border-accent/60 shadow-[0_0_0_1px_color-mix(in_oklab,var(--accent)_35%,transparent)]'
          : 'border-line',
        className,
      )}
    >
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-white/[0.07] px-3 py-1.5">
        <h2 id={headingId} className="font-mono text-[0.68rem] uppercase tracking-[0.16em] text-white/55">
          Terminal
        </h2>
        <SimulatedBadge label="Simulated shell" />
        <DifferencesDialog triggerClassName="ml-auto h-7 px-2 text-xs text-white/60 hover:bg-white/10 hover:text-white" />
      </div>
      <div className="relative min-h-0 flex-1">
        <div
          ref={containerRef}
          className="absolute inset-0 px-3 pb-1 pt-2 [&_.xterm]:h-full [&_.xterm-viewport]:!bg-transparent"
        />
        {error && (
          <div
            role="alert"
            className="absolute inset-x-3 top-3 rounded-md border border-danger/40 bg-danger-soft px-3 py-2 font-mono text-sm text-danger"
          >
            {error}
          </div>
        )}
      </div>
      <p className="flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-white/[0.07] px-3 py-1.5 text-[0.7rem] text-white/50">
        <span>
          <Kbd>Tab</Kbd> completes
        </span>
        <span>
          <Kbd>↑</Kbd> <Kbd>↓</Kbd> history
        </span>
        <span>
          <Kbd>Ctrl</Kbd>+<Kbd>C</Kbd> cancels the line
        </span>
        <span>
          <Kbd>Esc</Kbd> leaves the terminal
        </span>
        <button
          type="button"
          onClick={toggleScreenReader}
          aria-pressed={screenReader}
          className="ml-auto rounded px-1.5 py-0.5 text-white/60 hover:bg-white/10 hover:text-white"
        >
          Screen reader mode: {screenReader ? 'on' : 'off'}
        </button>
      </p>
      <div role="log" aria-live="polite" aria-label="Terminal output" className="sr-only">
        {log.map((e) => (
          <p key={e.id} className="whitespace-pre-wrap">
            {e.text}
          </p>
        ))}
      </div>
    </section>
  )
}

interface Controller {
  start(load: LoadResult): void
  focus(): void
  typeAndRun(line: string): void
  setScreenReader(on: boolean): void
  syncSize(): void
  dispose(): void
}

interface ControllerDeps {
  backend: () => TerminalBackend | null
  onRun: (line: string, result: RunResult) => void
  onOpen: (path: string) => void
  onFocusChange: (focused: boolean) => void
  screenReader: boolean
}

function createController(el: HTMLElement, deps: ControllerDeps): Controller {
  const calm = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches
  const term = new Terminal({
    screenReaderMode: deps.screenReader,
    cursorBlink: !calm,
    cursorStyle: 'block',
    cursorInactiveStyle: 'outline',
    fontFamily:
      "'Ubuntu Sans Mono Variable', 'Ubuntu Mono', ui-monospace, 'SFMono-Regular', Menlo, monospace",
    fontSize: 13.5,
    lineHeight: 1.25,
    scrollback: 3000,
    minimumContrastRatio: 4.5,
    allowTransparency: false,
    theme: readTheme(),
  })
  const fit = new FitAddon()
  term.loadAddon(fit)
  term.open(el)
  const safeFit = () => {
    try {
      fit.fit()
    } catch {
      /* not visible yet */
    }
  }
  safeFit()

  const editor = new LineEditor({ cols: term.cols })
  let prompt: PromptInfo | null = null
  let ready = false
  let busy = false
  let disposed = false
  let lastCols = 0
  const queue: Key[] = []

  const showPrompt = (startCol: number) => {
    if (!prompt) return
    term.write(promptAnsi(prompt))
    editor.begin(startCol + promptWidth(prompt))
  }

  const syncSize = () => {
    safeFit()
    editor.setCols(term.cols)
    const backend = deps.backend()
    if (backend && term.cols !== lastCols) {
      lastCols = term.cols
      void backend.resize(term.cols).catch(() => undefined)
    }
  }

  const runLine = async (line: string) => {
    const backend = deps.backend()
    if (!line.trim() || !backend) {
      showPrompt(0)
      return
    }
    let res: RunResult
    try {
      res = await backend.run(line)
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e)
      term.write(`\x1b[31m(simulated shell error) ${msg}\x1b[0m\r\n`)
      showPrompt(0)
      return
    }
    if (disposed) return
    if (res.actions.some((a) => a.type === 'clear')) term.write('\x1b[H\x1b[2J\x1b[3J')
    term.write(toTerminal(res.output))
    prompt = res.prompt
    showPrompt(trailingColumn(res.output, term.cols))
    deps.onRun(line, res)
    for (const a of res.actions) if (a.type === 'open') deps.onOpen(a.path)
  }

  const complete = async (ev: Extract<EditorEvent, { type: 'tab' }>) => {
    const backend = deps.backend()
    if (!backend) return
    let c: Completion
    try {
      c = await backend.complete(ev.line, ev.cursor)
    } catch {
      return
    }
    if (disposed) return
    if (c.line !== ev.line || c.cursor !== ev.cursor) {
      term.write(editor.setLine(c.line, c.cursor))
      return
    }
    if (c.candidates.length > 1 && ev.double && prompt) {
      term.write(editor.exitLine())
      term.write(formatColumns(c.candidates, term.cols) + '\r\n')
      term.write(promptAnsi(prompt))
      term.write(editor.resume(promptWidth(prompt)))
    }
  }

  const step = async (key: Key) => {
    const ev = editor.handle(key)
    switch (ev.type) {
      case 'render':
        term.write(ev.out)
        break
      case 'submit':
        term.write(ev.out)
        await runLine(ev.line)
        break
      case 'cancel':
        term.write(ev.out)
        showPrompt(0)
        break
      case 'tab':
        await complete(ev)
        break
      case 'clear':
        if (prompt) {
          term.write('\x1b[H\x1b[2J' + promptAnsi(prompt))
          term.write(editor.resume(promptWidth(prompt)))
        }
        break
      case 'eof':
        // bash prints "logout" (or "exit") itself when Ctrl+D ends a shell
        await runLine('exit')
        break
      case 'escape':
        term.blur()
        break
      case 'none':
        break
    }
  }

  const pump = async () => {
    if (busy || !ready) return
    busy = true
    try {
      while (queue.length && !disposed) {
        await step(queue.shift() as Key)
      }
    } finally {
      busy = false
    }
  }

  const dataSub = term.onData((data) => {
    queue.push(...parseInput(data))
    if (queue.length > 4000) queue.splice(0, queue.length - 4000)
    void pump()
  })

  // Release keyboard focus on Escape even though xterm normally keeps it.
  term.attachCustomKeyEventHandler((e) => {
    if (e.type === 'keydown' && e.key === 'Escape' && !e.ctrlKey && !e.altKey && !e.metaKey) {
      term.blur()
      return false
    }
    return true
  })

  const textarea = term.textarea
  const onFocus = () => deps.onFocusChange(true)
  const onBlur = () => deps.onFocusChange(false)
  textarea?.addEventListener('focus', onFocus)
  textarea?.addEventListener('blur', onBlur)
  // Text that arrives as an insertion containing a line break (phone keyboards, dictation, some
  // IMEs) or as an explicit line-break event never reaches xterm's onData as Enter. Take it here.
  const onBeforeInput = (e: InputEvent) => {
    const lineBreak = e.inputType === 'insertLineBreak' || e.inputType === 'insertParagraph'
    const multiLine = e.inputType === 'insertText' && typeof e.data === 'string' && /[\r\n]/.test(e.data)
    if (!lineBreak && !multiLine) return
    e.preventDefault()
    queue.push(...(lineBreak ? parseInput('\r') : parseInput(e.data ?? '')))
    void pump()
  }
  textarea?.addEventListener('beforeinput', onBeforeInput)

  let raf = 0
  const ro = new ResizeObserver(() => {
    cancelAnimationFrame(raf)
    raf = requestAnimationFrame(syncSize)
  })
  ro.observe(el)
  void document.fonts?.ready.then(() => !disposed && syncSize())

  // Follow the site theme (the terminal background differs slightly between light and dark).
  const mo = new MutationObserver(() => {
    term.options.theme = readTheme()
  })
  mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme', 'class'] })

  term.write('\x1b[90mStarting the simulated shell…\x1b[0m')

  return {
    start(load: LoadResult) {
      queue.length = 0
      term.reset()
      // Writes are queued, so the "Starting…" line can land after reset(): clear the screen in order.
      term.write('\x1b[2J\x1b[3J\x1b[H')
      prompt = load.prompt
      if (load.banner) {
        const banner = toTerminal(load.banner)
        term.write(banner.endsWith('\r\n') ? banner : banner + '\r\n')
      }
      ready = true
      lastCols = 0
      syncSize()
      showPrompt(0)
      void pump()
    },
    focus() {
      term.focus()
    },
    typeAndRun(line: string) {
      queue.push({ t: 'ctrl', k: 'e' }, { t: 'ctrl', k: 'u' }, { t: 'text', s: line }, { t: 'enter' })
      term.focus()
      void pump()
    },
    setScreenReader(on: boolean) {
      term.options.screenReaderMode = on
    },
    syncSize,
    dispose() {
      disposed = true
      cancelAnimationFrame(raf)
      ro.disconnect()
      mo.disconnect()
      dataSub.dispose()
      textarea?.removeEventListener('focus', onFocus)
      textarea?.removeEventListener('blur', onBlur)
      textarea?.removeEventListener('beforeinput', onBeforeInput)
      term.dispose()
    },
  }
}
