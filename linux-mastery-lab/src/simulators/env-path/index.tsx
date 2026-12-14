import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { ArrowDown, ArrowUp, Check, CircleSlash, Minus, X } from 'lucide-react'
import { meta } from './meta'
import {
  clearHash,
  commandVOutput,
  CONTEXTS,
  ENV_SCRIPTS,
  execute,
  initialLookupShell,
  LOOKUP_PRESETS,
  moveFile,
  PATH_PRESETS,
  pathDirs,
  PROJECT,
  realDir,
  runScript,
  setPath,
  typeAllOutput,
  typeOutput,
  whichOutput,
  type Check as LookupCheck,
  type CheckStage,
  type EnvStep,
  type LookupShell,
  type PathPreset,
  type Resolution,
  type Shell,
} from './model'
import { LiveRegion, SimulatorFrame, Transport, useCalmMotion, useTimeline, type Timeline } from '../kit'
import { Button } from '@/components/ui/button'
import { Segmented } from '@/components/ui/segmented'
import { cn } from '@/lib/utils'

type View = 'env' | 'lookup'

export default function EnvPathSimulator() {
  const [view, setView] = useState<View>('env')

  // Part A
  const [scriptId, setScriptId] = useState(ENV_SCRIPTS[0]!.id)
  const script = ENV_SCRIPTS.find((s) => s.id === scriptId)!
  const steps = useMemo(() => runScript(script.lines), [script])
  const te = useTimeline(steps.length, { intervalMs: 1800 })
  const step = steps[te.index]!
  const [contextId, setContextId] = useState(CONTEXTS[3]!.id)

  // Part B
  const lookup = useLookup()

  const t = view === 'env' ? te : lookup.t
  const live =
    view === 'env'
      ? `Command ${te.index + 1} of ${steps.length}: ${step.command}. ${step.output.length ? `Output: ${step.output.map((o) => o || 'an empty line').join(', ')}.` : 'No output.'} ${step.note}`
      : lookup.announce

  return (
    <SimulatorFrame
      meta={meta}
      timeline={t}
      simplifications={[
        'The demo shell understands only the commands its scenarios use: assignments, export, unset, echo, pwd, cd, source, cat, bash -c, printenv and env.',
        'Values are illustrative: HOME is /home/user, LANG is en_US.UTF-8, and PS1 shows the core of Ubuntu’s prompt without colour codes.',
        'Ubuntu’s command-not-found package can replace bash’s “command not found” line with suggestions. The simulation shows bash’s own message.',
        'Keywords (if, for), the POSIX-mode order for special builtins, and checkhash are left out. bash also expands aliases only in interactive shells.',
        'A real PATH search also skips directories with the same name; files here are only executable or not.',
      ]}
      controls={
        <div className="grid w-full gap-4">
          <Segmented
            label="Part"
            value={view}
            onChange={(v) => setView(v)}
            options={[
              { value: 'env', label: 'A. Environment inheritance' },
              { value: 'lookup', label: 'B. Command lookup' },
            ]}
          />
          {view === 'env' ? (
            <div className="flex flex-wrap items-center gap-3">
              <Segmented
                size="sm"
                label="Scenario"
                value={scriptId}
                onChange={(v) => {
                  setScriptId(v)
                  te.reset()
                }}
                options={ENV_SCRIPTS.map((s) => ({ value: s.id, label: s.label }))}
              />
              <Transport t={te} labels={steps.map((s) => s.command)} className="min-w-[300px] flex-1" />
            </div>
          ) : (
            <LookupControls lookup={lookup} />
          )}
        </div>
      }
      aside={view === 'env' ? <EnvAside step={step} /> : <LookupAside lookup={lookup} />}
    >
      <LiveRegion message={live} />
      {view === 'env' ? (
        <div className="grid gap-8">
          <EnvStage steps={steps} index={te.index} onSeek={te.seek} />
          <ContextExplorer value={contextId} onChange={setContextId} />
        </div>
      ) : (
        <LookupStage lookup={lookup} />
      )}
    </SimulatorFrame>
  )
}

// =============================================================================================
// Part A

function EnvStage({ steps, index, onSeek }: { steps: EnvStep[]; index: number; onSeek(i: number): void }) {
  const step = steps[index]!
  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
      <div>
        <p className="eyebrow mb-2">Terminal (simulated)</p>
        <ol
          className="min-h-[19rem] rounded-md bg-term-bg p-3 font-mono text-sm leading-relaxed text-term-ink"
          aria-label="Commands so far"
        >
          {steps.map((s, i) => (
            <li key={i} className={cn(i > index && 'invisible')}>
              <button
                type="button"
                onClick={() => onSeek(i)}
                aria-current={i === index ? 'step' : undefined}
                aria-label={`Go to command ${i + 1}: ${s.command}`}
                className={cn(
                  'w-full rounded px-1 text-left',
                  i === index && 'bg-white/10 ring-1 ring-accent/60',
                )}
              >
                <span className="text-term-ink/60">$</span> {s.command}
              </button>
              {i <= index &&
                s.output.map((o, j) => (
                  <div key={j} className="px-1">
                    {o === '' ? <span className="text-term-ink/60 italic">(empty line)</span> : o}
                  </div>
                ))}
            </li>
          ))}
        </ol>
      </div>
      <div className="grid content-start gap-2">
        <ParentBox shell={step.after} changed={step.changed} />
        <FlowArrows hasChild={!!step.child} />
        <ChildBox step={step} />
      </div>
    </div>
  )
}

function ParentBox({ shell, changed }: { shell: Shell; changed: string[] }) {
  const calm = useCalmMotion()
  const rows = Object.entries(shell.vars)
  return (
    <div className="rounded-lg border border-line-strong bg-surface-2 p-3">
      <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
        <p className="font-display text-base font-semibold">Parent: your interactive bash</p>
        <p className={cn('font-mono text-xs', changed.includes('cwd') ? 'text-accent' : 'text-ink-muted')}>
          cwd {shell.cwd}
        </p>
      </div>
      <table className="w-full table-fixed text-sm">
        <caption className="sr-only">Variables in the parent shell</caption>
        <thead>
          <tr className="text-left text-xs text-ink-muted">
            <th scope="col" className="w-[30%] pb-1 font-normal">
              Name
            </th>
            <th scope="col" className="pb-1 font-normal">
              Value
            </th>
            <th scope="col" className="w-[6.5rem] pb-1 text-right font-normal">
              Exported?
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map(([name, v]) => {
            const isChanged = changed.includes(name)
            return (
              <motion.tr
                key={name}
                initial={calm ? false : { opacity: 0 }}
                animate={{ opacity: 1 }}
                className={cn('border-t border-line', isChanged && 'bg-accent-soft')}
              >
                <td className="truncate py-1 pr-2 font-mono text-ink">{name}</td>
                <td className="truncate py-1 pr-2 font-mono text-ink-muted" title={v.value}>
                  {v.unsetButExported ? <span className="italic">(no value)</span> : v.value}
                </td>
                <td className="py-1 text-right">
                  {v.exported ? (
                    <span className="inline-flex items-center gap-1 rounded-full border border-success/30 bg-success-soft px-1.5 text-[0.7rem] text-success">
                      <ArrowDown className="size-3" aria-hidden /> exported
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 rounded-full border border-line px-1.5 text-[0.7rem] text-ink-muted">
                      <Minus className="size-3" aria-hidden /> shell only
                    </span>
                  )}
                </td>
              </motion.tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}

function FlowArrows({ hasChild }: { hasChild: boolean }) {
  return (
    <div className="flex flex-wrap items-center justify-center gap-x-8 gap-y-1 py-1 text-xs" aria-hidden>
      <span className={cn('inline-flex items-center gap-1', hasChild ? 'text-success' : 'text-ink-muted')}>
        <ArrowDown className="size-4" /> copy of exported variables at exec
      </span>
      <span className={cn('inline-flex items-center gap-1', hasChild ? 'text-danger' : 'text-ink-muted')}>
        <span className="relative inline-flex">
          <ArrowUp className="size-4" />
          <X className="absolute -right-1 -top-1 size-3" />
        </span>
        never flows back
      </span>
    </div>
  )
}

function ChildBox({ step }: { step: EnvStep }) {
  const calm = useCalmMotion()
  const c = step.child
  return (
    <div className="min-h-[13rem] rounded-lg border border-dashed border-line-strong p-3">
      <AnimatePresence mode="wait" initial={false}>
        {c ? (
          <motion.div
            key={step.command}
            initial={calm ? false : { opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={calm ? { opacity: 0, transition: { duration: 0 } } : { opacity: 0, y: 8 }}
            transition={{ duration: 0.22 }}
          >
            <p className="font-display text-base font-semibold">
              Child: <span className="font-mono text-sm font-normal">{c.label}</span>
            </p>
            <p className="mt-0.5 text-xs text-ink-muted">
              {c.kind === 'script'
                ? 'A script runs in a new bash process.'
                : c.kind === 'bash -c'
                  ? 'A new bash process.'
                  : 'A separate program.'}{' '}
              Its environment at exec time:
            </p>
            <ul className="mt-2 flex flex-wrap gap-1.5" aria-label="Environment the child received">
              {Object.keys(c.received).length === 0 && (
                <li className="text-xs italic text-ink-muted">empty</li>
              )}
              {Object.entries(c.received).map(([k, v], i) => (
                <motion.li
                  key={k}
                  initial={calm ? false : { opacity: 0, y: -14 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ type: 'spring', stiffness: 320, damping: 26, delay: calm ? 0 : 0.04 * i }}
                  className={cn(
                    'max-w-full truncate rounded border px-1.5 py-0.5 font-mono text-[0.72rem]',
                    k in c.prefix
                      ? 'border-accent/40 bg-accent-soft text-accent'
                      : 'border-line bg-surface-2 text-ink',
                  )}
                  title={`${k}=${v}`}
                >
                  {k}={v.length > 22 ? `${v.slice(0, 20)}…` : v}
                  {k in c.prefix && <span className="ml-1 font-sans">(this command only)</span>}
                </motion.li>
              ))}
            </ul>
            <div className="mt-3 grid gap-1 text-xs">
              {c.changed.length > 0 ? (
                <p>
                  <span className="text-ink-muted">Changes its own copy: </span>
                  {c.changed.map((k) => (
                    <span key={k} className="mr-2 font-mono text-info">
                      {k}={c.vars[k]?.value}
                    </span>
                  ))}
                </p>
              ) : (
                <p className="text-ink-muted">Changes nothing.</p>
              )}
              {c.cwdEnd !== c.cwdStart && (
                <p>
                  <span className="text-ink-muted">Changes its own directory to </span>
                  <span className="font-mono text-info">{c.cwdEnd}</span>
                </p>
              )}
              <p className="text-ink-muted">Then it exits, and its copy disappears with it.</p>
            </div>
          </motion.div>
        ) : (
          <motion.p
            key="none"
            initial={calm ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0, transition: { duration: calm ? 0 : 0.15 } }}
            className="text-sm text-ink-muted"
          >
            No child process: this command runs inside the parent shell.
          </motion.p>
        )}
      </AnimatePresence>
    </div>
  )
}

function EnvAside({ step }: { step: EnvStep }) {
  return (
    <div className="grid gap-5">
      <div>
        <p className="eyebrow mb-2">This command</p>
        <p className="font-mono text-sm text-ink">$ {step.command}</p>
        <p className="mt-2 min-h-[6rem] text-ink-muted">{step.note}</p>
      </div>
      <div>
        <p className="eyebrow mb-2">Three scopes</p>
        <table className="w-full text-xs">
          <tbody>
            <tr className="border-t border-line">
              <td className="py-1.5 pr-2 font-mono">LANG=C ls</td>
              <td className="text-ink-muted">That one command only</td>
            </tr>
            <tr className="border-t border-line">
              <td className="py-1.5 pr-2 font-mono">export EDITOR=vim</td>
              <td className="text-ink-muted">This shell and its children, until it exits</td>
            </tr>
            <tr className="border-t border-line">
              <td className="py-1.5 pr-2 font-mono">~/.profile, ~/.bashrc</td>
              <td className="text-ink-muted">Every future shell</td>
            </tr>
          </tbody>
        </table>
      </div>
      <p className="text-xs text-ink-muted">
        The kernel hands the environment to a new program as the <span className="font-mono">envp</span>{' '}
        argument of <span className="font-mono">execve</span>. See a process’s initial copy in{' '}
        <span className="font-mono">/proc/&lt;pid&gt;/environ</span>.
      </p>
    </div>
  )
}

function ContextExplorer({ value, onChange }: { value: string; onChange(id: string): void }) {
  const ctx = CONTEXTS.find((c) => c.id === value)!
  const verdict = {
    yes: { text: 'Yes', cls: 'text-success', Icon: Check },
    no: { text: 'No', cls: 'text-danger', Icon: X },
    depends: { text: 'It depends', cls: 'text-info', Icon: CircleSlash },
  }[ctx.seesBashrcExport]
  return (
    <section aria-labelledby="ctx-h" className="border-t border-line pt-6">
      <h2 id="ctx-h" className="font-display text-lg font-semibold">
        Where else does a process get its environment?
      </h2>
      <p className="mt-1 text-sm text-ink-muted">
        Suppose <span className="font-mono">export API_URL=…</span> is in your{' '}
        <span className="font-mono">~/.bashrc</span>. Pick where a program runs.
      </p>
      <div className="mt-3 flex flex-wrap gap-1.5" role="group" aria-label="Where the program runs">
        {CONTEXTS.map((c) => (
          <button
            key={c.id}
            type="button"
            aria-pressed={c.id === value}
            onClick={() => onChange(c.id)}
            className={cn(
              'rounded-full border px-3 py-1 text-xs transition-colors',
              c.id === value
                ? 'border-accent bg-accent-soft text-accent'
                : 'border-line text-ink-muted hover:text-ink',
            )}
          >
            {c.label}
          </button>
        ))}
      </div>
      <div className="mt-4 grid min-h-[10rem] gap-4 rounded-lg border border-line bg-surface-2 p-4 md:grid-cols-[minmax(0,1fr)_14rem]">
        <dl className="grid content-start gap-2 text-sm">
          <div>
            <dt className="eyebrow">Reads</dt>
            <dd className="mt-0.5">{ctx.reads}</dd>
          </div>
          <div>
            <dt className="eyebrow">Gets</dt>
            <dd className="mt-0.5">{ctx.gets}</dd>
          </div>
          <div>
            <dt className="eyebrow">How to set a variable there</dt>
            <dd className="mt-0.5 font-mono text-[0.8rem]">{ctx.howToSet}</dd>
          </div>
        </dl>
        <div className="rounded-md border border-line p-3">
          <p className="text-xs text-ink-muted">Sees API_URL from ~/.bashrc?</p>
          <p className={cn('mt-1 inline-flex items-center gap-1.5 font-display text-xl', verdict.cls)}>
            <verdict.Icon className="size-5" aria-hidden />
            {verdict.text}
          </p>
          <p className="mt-1 text-xs text-ink-muted">{ctx.why}</p>
        </div>
      </div>
    </section>
  )
}

// =============================================================================================
// Part B

interface LookupState {
  shell: LookupShell
  setShell(s: LookupShell): void
  input: string
  setInput(s: string): void
  pathPreset: PathPreset
  last: { result: Resolution; shellBefore: LookupShell } | null
  transcript: string[]
  presetId: string | null
  run(input?: string, shell?: LookupShell): void
  choosePreset(id: string): void
  choosePath(p: PathPreset): void
  t: Timeline
  shown: number
  announce: string
  reset(): void
}

function useLookup(): LookupState {
  const calm = useCalmMotion()
  const [shell, setShell] = useState<LookupShell>(initialLookupShell)
  const [input, setInput] = useState('ls')
  const [pathPreset, setPathPreset] = useState<PathPreset>('default')
  const [last, setLast] = useState<{ result: Resolution; shellBefore: LookupShell } | null>(null)
  const [transcript, setTranscript] = useState<string[]>([])
  const [presetId, setPresetId] = useState<string | null>(null)
  const [runId, setRunId] = useState(0)
  const [announce, setAnnounce] = useState('')
  const count = last ? last.result.checks.length + 1 : 1
  const t = useTimeline(count, { intervalMs: 650 })
  const tRef = useRef(t)
  useEffect(() => {
    tRef.current = t
  })
  useEffect(() => {
    if (runId === 0) return
    if (calm) tRef.current.seek(Number.MAX_SAFE_INTEGER)
    else {
      tRef.current.reset()
      tRef.current.play()
    }
  }, [runId, calm])

  const run = (word = input, sh = shell) => {
    const w = word.trim()
    if (!w) return
    const { shell: next, result } = execute(sh, w)
    setLast({ result, shellBefore: sh })
    setShell(next)
    setTranscript((tr) => [...tr, `$ ${w}`, ...(result.error ? [result.error] : [])].slice(-12))
    setRunId((n) => n + 1)
    setAnnounce(
      `${w}: ${result.error ?? `runs ${result.kind === 'file' ? result.path : `the ${result.kind} ${result.word}`}`}. ${result.summary}`,
    )
  }
  const choosePath = (p: PathPreset) => {
    setPathPreset(p)
    const next = setPath(shell, p)
    setShell(next)
    setAnnounce(`PATH is now ${next.path}. Assigning PATH also empties the hash table.`)
  }
  const choosePreset = (id: string) => {
    const p = LOOKUP_PRESETS.find((x) => x.id === id)
    if (!p) return
    setPresetId(id)
    setInput(p.input)
    setPathPreset(p.path)
    const fresh = setPath(initialLookupShell(), p.path)
    run(p.input, fresh)
  }
  const reset = () => {
    setShell(initialLookupShell())
    setPathPreset('default')
    setLast(null)
    setTranscript([])
    setPresetId(null)
    setAnnounce('The shell is reset.')
  }
  const shown = last ? Math.min(t.index, last.result.checks.length) : 0
  return {
    shell,
    setShell,
    input,
    setInput,
    pathPreset,
    last,
    transcript,
    presetId,
    run,
    choosePreset,
    choosePath,
    t,
    shown,
    announce,
    reset,
  }
}

function LookupControls({ lookup }: { lookup: LookupState }) {
  const { shell } = lookup
  const moved = shell.dirs['/usr/local/bin']?.mytool == null
  const submit = (e: FormEvent) => {
    e.preventDefault()
    lookup.run()
  }
  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-sm text-ink-muted">Try</span>
        {LOOKUP_PRESETS.map((p) => (
          <button
            key={p.id}
            type="button"
            aria-pressed={lookup.presetId === p.id}
            onClick={() => lookup.choosePreset(p.id)}
            className={cn(
              'rounded-full border px-3 py-1 font-mono text-xs transition-colors',
              lookup.presetId === p.id
                ? 'border-accent bg-accent-soft text-accent'
                : 'border-line text-ink-muted hover:text-ink',
            )}
          >
            {p.label}
          </button>
        ))}
      </div>
      <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_auto]">
        <form onSubmit={submit} className="flex items-end gap-2">
          <label className="grid flex-1 gap-1.5 text-sm">
            <span className="text-ink-muted">Command name (press Enter to run it)</span>
            <span className="flex h-10 items-center rounded-[var(--radius-control)] border border-line bg-surface-2 focus-within:border-accent">
              <span className="pl-3 font-mono text-accent" aria-hidden>
                $
              </span>
              <input
                value={lookup.input}
                onChange={(e) => lookup.setInput(e.target.value.replace(/\s+/g, ''))}
                spellCheck={false}
                autoCapitalize="off"
                autoComplete="off"
                maxLength={40}
                className="h-full min-w-0 flex-1 bg-transparent px-2 font-mono text-sm text-ink outline-none"
              />
            </span>
          </label>
          <Button type="submit" variant="primary">
            Run
          </Button>
        </form>
        <div className="grid gap-1.5">
          <span className="text-sm text-ink-muted">PATH</span>
          <Segmented
            size="sm"
            label="PATH setting"
            value={lookup.pathPreset}
            onChange={(v) => lookup.choosePath(v)}
            options={(Object.keys(PATH_PRESETS) as PathPreset[]).map((k) => ({
              value: k,
              label: PATH_PRESETS[k].label,
            }))}
          />
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <Transport
          t={lookup.t}
          showSpeed={false}
          labels={
            lookup.last ? [...lookup.last.result.checks.map((c) => c.text), 'Result'] : ['Nothing run yet']
          }
          className="min-w-[260px] flex-1"
        />
        <Button size="sm" variant="outline" onClick={() => lookup.setShell(clearHash(shell))}>
          <span className="font-mono">hash -r</span>
        </Button>
        <Button
          size="sm"
          variant="outline"
          disabled={moved}
          onClick={() => lookup.setShell(moveFile(shell, '/usr/local/bin/mytool', '/usr/bin'))}
        >
          Reinstall mytool into /usr/bin
        </Button>
        <Button size="sm" variant="ghost" onClick={lookup.reset}>
          Reset
        </Button>
      </div>
    </div>
  )
}

const STAGE_LABEL: Record<Exclude<CheckStage, 'slash'>, string> = {
  alias: 'Alias',
  function: 'Function',
  builtin: 'Builtin',
  hash: 'Hash table',
  path: 'PATH, left to right',
}

function Outcome({ check }: { check: LookupCheck | undefined }) {
  if (!check)
    return (
      <span
        role="img"
        className="inline-flex size-5 shrink-0 items-center justify-center rounded-full border border-dashed border-line"
        aria-label="not yet checked"
      />
    )
  const map = {
    match: { Icon: Check, cls: 'border-success/50 bg-success-soft text-success', label: 'match' },
    miss: { Icon: Minus, cls: 'border-line text-ink-muted', label: 'no match' },
    skipped: { Icon: CircleSlash, cls: 'border-line text-ink-muted', label: 'skipped' },
    'no-exec': { Icon: X, cls: 'border-danger/40 bg-danger-soft text-danger', label: 'not executable' },
  }[check.outcome]
  return (
    <span
      className={cn('inline-flex size-5 shrink-0 items-center justify-center rounded-full border', map.cls)}
      aria-label={map.label}
      role="img"
    >
      <map.Icon className="size-3" aria-hidden />
    </span>
  )
}

function LookupStage({ lookup }: { lookup: LookupState }) {
  const calm = useCalmMotion()
  const { last, shown } = lookup
  const shell = last?.shellBefore ?? lookup.shell
  const r = last?.result
  const visible = r ? r.checks.slice(0, shown + 1) : []
  const done = r ? shown >= r.checks.length : false
  const slash = visible.find((c) => c.stage === 'slash')
  const dirs = pathDirs(shell)
  return (
    <div className="grid gap-6">
      {!r && (
        <p className="text-sm text-ink-muted">
          Pick one of the examples above, or type a name and press Enter.
        </p>
      )}
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)]">
        <div className="grid content-start gap-2">
          <p className="eyebrow">
            How bash resolves{' '}
            {r ? <span className="font-mono normal-case tracking-normal text-ink">{r.input}</span> : 'a name'}
          </p>
          {slash && (
            <p className="rounded-md border border-accent/40 bg-accent-soft p-2 text-sm text-ink">
              <span className="font-semibold">Slash in the name.</span> {slash.text}
            </p>
          )}
          <ol className="grid gap-2" aria-label="Lookup order">
            {(Object.keys(STAGE_LABEL) as (keyof typeof STAGE_LABEL)[]).map((stage, i) => {
              const c = visible.find((v) => v.stage === stage)
              const pathChecks = visible.filter((v) => v.stage === 'path')
              const isPath = stage === 'path'
              const current = r && !done && visible.at(-1)?.stage === stage
              return (
                <li
                  key={stage}
                  className={cn(
                    'rounded-lg border p-2.5 transition-colors duration-200',
                    current
                      ? 'border-accent bg-accent-soft'
                      : c?.outcome === 'match'
                        ? 'border-success/40'
                        : 'border-line',
                  )}
                >
                  <div className="flex items-start gap-2">
                    <span className="mt-0.5 font-mono text-xs text-ink-muted">{i + 1}</span>
                    <Outcome
                      check={
                        isPath ? (pathChecks.find((p) => p.outcome === 'match') ?? pathChecks.at(-1) ?? c) : c
                      }
                    />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium">{STAGE_LABEL[stage]}</p>
                      {!isPath && <p className="min-h-5 text-xs text-ink-muted">{c?.text ?? ''}</p>}
                    </div>
                  </div>
                  {isPath && (
                    <ul
                      className="mt-2 grid grid-cols-2 gap-1.5 sm:grid-cols-3 lg:grid-cols-4"
                      aria-label="PATH directories"
                    >
                      {dirs.map((d, k) => {
                        const pc = pathChecks.find((p) => p.dir === d)
                        const skipped = c?.outcome === 'skipped'
                        const f = shell.dirs[realDir(d === '.' ? shell.cwd : d)]?.[r?.word ?? '']
                        return (
                          <motion.li
                            key={`${d}-${k}`}
                            initial={false}
                            animate={{ scale: pc && !calm && pc === pathChecks.at(-1) && !done ? 1.03 : 1 }}
                            transition={{ type: 'spring', stiffness: 300, damping: 24 }}
                            className={cn(
                              'rounded-md border px-2 py-1.5',
                              (skipped || (!pc && r)) && 'border-dashed',
                              pc?.outcome === 'match'
                                ? 'border-success/50 bg-success-soft'
                                : pc?.outcome === 'no-exec'
                                  ? 'border-danger/40 bg-danger-soft'
                                  : 'border-line bg-surface-2',
                            )}
                          >
                            <p className="truncate font-mono text-[0.72rem] text-ink" title={d}>
                              <span className="text-ink-muted">{k + 1}.</span> {d}
                            </p>
                            <p className="mt-0.5 flex items-center gap-1 text-[0.7rem] text-ink-muted">
                              {skipped ? (
                                'not searched'
                              ) : !pc ? (
                                done || !r ? (
                                  r ? (
                                    'not needed'
                                  ) : (
                                    ''
                                  )
                                ) : (
                                  'waiting'
                                )
                              ) : pc.outcome === 'match' ? (
                                <span className="text-success">file, executable: runs</span>
                              ) : pc.outcome === 'no-exec' ? (
                                <span className="text-danger">file, no execute bit</span>
                              ) : (
                                'no such file'
                              )}
                              {f && !pc && !skipped && done && (
                                <span className="sr-only">(a file exists here but was not reached)</span>
                              )}
                            </p>
                          </motion.li>
                        )
                      })}
                    </ul>
                  )}
                </li>
              )
            })}
          </ol>
        </div>
        <div className="grid content-start gap-4">
          <div>
            <p className="eyebrow mb-2">Result</p>
            <div className="min-h-[6.5rem] rounded-md border border-line p-3">
              {r && done ? (
                <motion.div
                  initial={calm ? false : { opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.2 }}
                >
                  {r.error ? (
                    <>
                      <p className="font-mono text-sm text-danger">{r.error}</p>
                      <p className="mt-1 text-xs text-ink-muted">Exit status {r.exitStatus}.</p>
                    </>
                  ) : (
                    <p className="text-sm text-success">
                      Runs{' '}
                      {r.kind === 'file' ? (
                        <span className="font-mono">{r.path}</span>
                      ) : (
                        `the ${r.kind} ${r.word}`
                      )}
                      {r.aliasChain.length > 0 && (
                        <>
                          {' '}
                          as <span className="font-mono">{r.expanded}</span>
                        </>
                      )}
                    </p>
                  )}
                  <p className="mt-2 text-sm text-ink-muted">{r.summary}</p>
                </motion.div>
              ) : (
                <p className="text-sm text-ink-muted">{r ? 'Searching…' : 'Nothing run yet.'}</p>
              )}
            </div>
          </div>
          <Readouts shell={lookup.shell} word={r?.input ?? lookup.input} />
        </div>
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <HashTable shell={lookup.shell} />
        <CurrentDir shell={lookup.shell} />
      </div>
    </div>
  )
}

function Readouts({ shell, word }: { shell: LookupShell; word: string }) {
  const w = word.trim()
  if (!w) return null
  if (w.includes('/'))
    return (
      <p className="rounded-md border border-line p-3 text-sm text-ink-muted">
        <span className="font-mono">type</span>, <span className="font-mono">command -v</span> and{' '}
        <span className="font-mono">which</span> describe names that bash looks up.{' '}
        <span className="font-mono">{w}</span> is a path, used as given.
      </p>
    )
  const blocks: [string, string[], string?][] = [
    [`type ${w}`, typeOutput(shell, w)],
    [`type -a ${w}`, typeAllOutput(shell, w)],
    [`command -v ${w}`, commandVOutput(shell, w), 'prints nothing, exit status 1'],
    [`which ${w}`, whichOutput(shell, w), 'prints nothing, exit status 1'],
  ]
  return (
    <div>
      <p className="eyebrow mb-2">Ask the shell (simulated output)</p>
      <pre
        tabIndex={0}
        className="max-h-[20rem] min-h-[12rem] overflow-auto rounded-md bg-term-bg p-3 font-mono text-[0.78rem] leading-relaxed text-term-ink"
      >
        {blocks.map(([cmd, out, empty]) => (
          <span key={cmd} className="block">
            <span className="text-term-ink/60">$</span> {cmd}
            {'\n'}
            {out.length ? out.join('\n') : <span className="text-term-ink/60"># {empty}</span>}
            {'\n'}
          </span>
        ))}
      </pre>
      <p className="mt-1.5 text-xs text-ink-muted">
        <span className="font-mono">which</span> only searches PATH for files, so it misses aliases, functions
        and builtins.
      </p>
    </div>
  )
}

function HashTable({ shell }: { shell: LookupShell }) {
  const rows = Object.entries(shell.hash)
  return (
    <div>
      <p className="eyebrow mb-2">Hash table (what bash remembers)</p>
      <div className="min-h-[6rem] rounded-md border border-line p-3">
        {rows.length ? (
          <table className="w-full text-sm">
            <caption className="sr-only">Remembered command locations</caption>
            <thead>
              <tr className="text-left text-xs text-ink-muted">
                <th scope="col" className="font-normal">
                  Name
                </th>
                <th scope="col" className="font-normal">
                  Remembered path
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map(([n, p]) => (
                <tr key={n} className="border-t border-line">
                  <td className="py-1 font-mono">{n}</td>
                  <td className="py-1 font-mono text-ink-muted">{p}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p className="text-sm text-ink-muted">
            Empty. A PATH search fills it; hash -r or assigning PATH empties it.
          </p>
        )}
      </div>
    </div>
  )
}

function CurrentDir({ shell }: { shell: LookupShell }) {
  const files = Object.entries(shell.dirs[PROJECT] ?? {})
  return (
    <div>
      <p className="eyebrow mb-2">Current directory (not in PATH)</p>
      <div className="min-h-[6rem] rounded-md border border-line p-3 text-sm">
        <p className="font-mono text-xs text-ink-muted">{PROJECT}</p>
        <ul className="mt-1.5 grid gap-1">
          {files.map(([n, f]) => (
            <li key={n} className="flex flex-wrap items-baseline gap-2">
              <span className="font-mono">{n}</span>
              <span className={cn('font-mono text-xs', f.exec ? 'text-success' : 'text-danger')}>
                {f.exec ? 'executable' : 'no execute bit'}
              </span>
              {f.note && <span className="text-xs text-ink-muted">{f.note}</span>}
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}

function LookupAside({ lookup }: { lookup: LookupState }) {
  const preset = LOOKUP_PRESETS.find((p) => p.id === lookup.presetId)
  const r = lookup.last?.result
  const step = r && lookup.shown < r.checks.length ? r.checks[lookup.shown] : undefined
  return (
    <div className="grid gap-5">
      {preset && (
        <p className="rounded-md border border-accent/30 bg-accent-soft p-3 text-xs text-ink">
          {preset.note}
        </p>
      )}
      <div>
        <p className="eyebrow mb-2">This check</p>
        <p className="min-h-[4.5rem] text-ink-muted">
          {step ? step.text : r ? r.summary : 'Run a command to follow the search.'}
        </p>
      </div>
      <div>
        <p className="eyebrow mb-2">PATH now</p>
        <p className="break-all font-mono text-xs text-ink">{lookup.shell.path}</p>
        <p className="mt-1.5 text-xs text-ink-muted">{PATH_PRESETS[lookup.pathPreset].command}</p>
        <p className="mt-1.5 text-xs text-ink-muted">
          On Ubuntu, <span className="font-mono">/bin</span> and <span className="font-mono">/sbin</span> are
          links to <span className="font-mono">/usr/bin</span> and{' '}
          <span className="font-mono">/usr/sbin</span>, so a program can match twice.
        </p>
      </div>
      <div className="text-xs text-ink-muted">
        <p className="eyebrow mb-1.5">PATH is not LD_LIBRARY_PATH</p>
        <p>
          The shell searches <span className="font-mono">PATH</span> for programs. The dynamic loader searches{' '}
          <span className="font-mono">LD_LIBRARY_PATH</span> for shared libraries when a program starts.
        </p>
      </div>
    </div>
  )
}
