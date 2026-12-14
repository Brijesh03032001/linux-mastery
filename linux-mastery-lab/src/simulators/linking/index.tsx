import { useMemo, useState, type ReactNode } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { ArrowRight, Check, CircleSlash, Minus } from 'lucide-react'
import { meta } from './meta'
import {
  buildSteps,
  cacheEntry,
  DECISION,
  diskUseMB,
  lddLines,
  libraryRamMB,
  LOADER_PRESETS,
  loaderSearch,
  patchSteps,
  SONAME,
  SONAME_TABLE,
  type Artifact,
  type BuildStep,
  type LibLocation,
  type LinkMode,
  type LoaderConfig,
  type PatchStep,
} from './model'
import {
  LiveRegion,
  markerPath,
  series,
  SimulatorFrame,
  Transport,
  useCalmMotion,
  useTimeline,
  type Marker,
} from '../kit'
import { Segmented } from '@/components/ui/segmented'
import { Slider } from '@/components/ui/slider'
import { Switch } from '@/components/ui/switch'
import { cn } from '@/lib/utils'

type View = 'build' | 'load' | 'share'

const MODE_STYLE: Record<LinkMode, { color: string; marker: Marker; label: string }> = {
  static: { color: series(5), marker: 'square', label: 'Static' },
  dynamic: { color: series(2), marker: 'circle', label: 'Shared' },
}

export default function LinkingSimulator() {
  const [view, setView] = useState<View>('build')
  const [buildMode, setBuildMode] = useState<LinkMode>('dynamic')
  const bSteps = useMemo(() => buildSteps(buildMode), [buildMode])
  const tb = useTimeline(bSteps.length, { intervalMs: 1700 })
  const bStep = bSteps[tb.index]!

  const [cfg, setCfg] = useState<LoaderConfig>(LOADER_PRESETS[0]!.cfg)
  const [loaderPreset, setLoaderPreset] = useState<string | null>(LOADER_PRESETS[0]!.id)

  const [patchMode, setPatchMode] = useState<LinkMode>('dynamic')
  const pSteps = useMemo(() => patchSteps(patchMode), [patchMode])
  const tp = useTimeline(pSteps.length, { intervalMs: 1900 })
  const pStep = pSteps[tp.index]!
  const [programs, setPrograms] = useState(700)

  const choosePreset = (id: string) => {
    const p = LOADER_PRESETS.find((x) => x.id === id)
    if (!p) return
    setLoaderPreset(id)
    setCfg(p.cfg)
  }
  const changeCfg = (c: LoaderConfig) => {
    setCfg(c)
    setLoaderPreset(LOADER_PRESETS.find((p) => JSON.stringify(p.cfg) === JSON.stringify(c))?.id ?? null)
  }

  const load = loaderSearch(cfg)
  const timeline = view === 'build' ? tb : view === 'share' ? tp : undefined
  const live =
    view === 'build'
      ? `${MODE_STYLE[buildMode].label} build, step ${tb.index + 1} of ${bSteps.length}: ${bStep.title}. ${bStep.note}`
      : view === 'load'
        ? load.found
          ? `ld.so finds ${SONAME} at ${load.found}. ./app starts.`
          : `ld.so cannot find ${SONAME}. ${load.error}`
        : `${MODE_STYLE[patchMode].label} libraries, step ${tp.index + 1} of ${pSteps.length}: ${pStep.title}. ${pStep.note}`

  return (
    <SimulatorFrame
      meta={meta}
      timeline={timeline}
      simplifications={[
        'Sizes are illustrative, not measurements. A static link copies only the archive members the program uses, so a real per-program copy is usually smaller than the whole library.',
        'The program here has a RUNPATH (what modern linkers write). A legacy DT_RPATH would be searched before LD_LIBRARY_PATH, and is ignored when a RUNPATH exists.',
        'glibc may connect a function the first time it is called rather than at start-up. The simulation shows it as one step.',
        'Compilers may turn a simple printf("hello\\n") into puts. The simulation keeps printf, as the lesson does.',
        'ldd load addresses change on every run (address space layout randomisation), so they are shown as 0x….',
        'The patch scenario’s static case is hypothetical: curl, git, apt and Python are dynamically linked on Ubuntu.',
      ]}
      controls={
        <div className="grid w-full gap-4">
          <Segmented
            label="Part"
            value={view}
            onChange={(v) => setView(v)}
            options={[
              { value: 'build', label: '1. Build' },
              { value: 'load', label: '2. Load at run time' },
              { value: 'share', label: '3. Share and patch' },
            ]}
          />
          {view === 'build' && (
            <div className="flex flex-wrap items-center gap-3">
              <Segmented
                size="sm"
                label="Linking"
                value={buildMode}
                onChange={(v) => {
                  setBuildMode(v)
                  tb.reset()
                }}
                options={[
                  { value: 'dynamic', label: 'Shared (default)' },
                  { value: 'static', label: 'Static (-static)' },
                ]}
              />
              <Transport t={tb} labels={bSteps.map((s) => s.title)} className="min-w-[300px] flex-1" />
            </div>
          )}
          {view === 'load' && (
            <LoaderControls cfg={cfg} preset={loaderPreset} onPreset={choosePreset} onCfg={changeCfg} />
          )}
          {view === 'share' && (
            <div className="flex flex-wrap items-center gap-3">
              <Segmented
                size="sm"
                label="Libraries"
                value={patchMode}
                onChange={(v) => {
                  setPatchMode(v)
                  tp.reset()
                }}
                options={[
                  { value: 'dynamic', label: 'Shared' },
                  { value: 'static', label: 'Static' },
                ]}
              />
              <Transport t={tp} labels={pSteps.map((s) => s.title)} className="min-w-[300px] flex-1" />
            </div>
          )}
        </div>
      }
      aside={
        view === 'build' ? (
          <StepAside
            eyebrow={`${MODE_STYLE[buildMode].label}, step ${tb.index + 1} of ${bSteps.length}`}
            title={bStep.title}
            note={bStep.note}
          />
        ) : view === 'load' ? (
          <LoaderAside cfg={cfg} preset={loaderPreset} />
        ) : (
          <StepAside
            eyebrow={`${MODE_STYLE[patchMode].label}, step ${tp.index + 1} of ${pSteps.length}`}
            title={pStep.title}
            note={pStep.note}
          >
            <DecisionGuide />
          </StepAside>
        )
      }
    >
      <LiveRegion message={live} />
      {view === 'build' && <BuildStage step={bStep} mode={buildMode} />}
      {view === 'load' && <LoadStage cfg={cfg} />}
      {view === 'share' && (
        <div className="grid gap-8">
          <PatchStage step={pStep} mode={patchMode} />
          <SharingChart programs={programs} onPrograms={setPrograms} mode={patchMode} />
        </div>
      )}
    </SimulatorFrame>
  )
}

function StepAside({
  eyebrow,
  title,
  note,
  children,
}: {
  eyebrow: string
  title: string
  note: string
  children?: ReactNode
}) {
  return (
    <div className="grid gap-5">
      <div>
        <p className="eyebrow mb-2">{eyebrow}</p>
        <p className="font-display text-lg leading-snug">{title}</p>
        <p className="mt-2 min-h-[7rem] text-ink-muted">{note}</p>
      </div>
      {children}
    </div>
  )
}

// =============================================================================================
// 1. Build

const PIECE_STYLE: Record<
  Artifact['contains'][number]['kind'],
  { cls: string; mark: string; label: string }
> = {
  own: { cls: 'text-ink', mark: '●', label: 'your code' },
  copied: { cls: 'text-accent', mark: '■', label: 'copied from the library' },
  undefined: { cls: 'text-danger', mark: '?', label: 'undefined symbol' },
  needed: { cls: 'text-info', mark: '◆', label: 'run-time requirement' },
  lib: { cls: 'text-ink-muted', mark: '○', label: 'library code' },
}

const KIND_LABEL: Record<Artifact['kind'], string> = {
  source: 'C source',
  object: 'object file',
  archive: 'static library (archive)',
  shared: 'shared library',
  exe: 'executable',
}

function BuildStage({ step, mode }: { step: BuildStep; mode: LinkMode }) {
  const calm = useCalmMotion()
  return (
    <div className="grid gap-6">
      <div>
        <p className="eyebrow mb-3">Files</p>
        <ul className="flex min-h-[12rem] flex-wrap items-stretch gap-2" aria-label="Files at this step">
          <AnimatePresence initial={false} mode="popLayout">
            {step.artifacts.map((a, i) => (
              <motion.li
                key={`${a.name}-${a.kind}`}
                layout={!calm}
                initial={calm ? false : { opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={calm ? { opacity: 0, transition: { duration: 0 } } : { opacity: 0, y: -10 }}
                transition={{ type: 'spring', stiffness: 280, damping: 28 }}
                className="flex min-w-0 flex-[1_1_14rem] items-stretch gap-2"
              >
                {i > 0 && (
                  <ArrowRight className="mt-6 hidden size-4 shrink-0 text-ink-muted sm:block" aria-hidden />
                )}
                <ArtifactCard a={a} focus={step.focus.includes(a.name)} mode={mode} />
              </motion.li>
            ))}
          </AnimatePresence>
        </ul>
        <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-ink-muted">
          {Object.values(PIECE_STYLE).map((p) => (
            <span key={p.label}>
              <span className={cn('font-mono', p.cls)} aria-hidden>
                {p.mark}
              </span>{' '}
              {p.label}
            </span>
          ))}
        </p>
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <div>
          <p className="eyebrow mb-2">Terminal (simulated)</p>
          <pre
            tabIndex={0}
            className="min-h-[7.5rem] overflow-x-auto rounded-md bg-term-bg p-3 font-mono text-sm leading-relaxed text-term-ink"
          >
            {step.command ? (
              <>
                <span className="text-term-ink/60">$</span> {step.command}
                {'\n'}
              </>
            ) : null}
            {(step.output ?? []).map((o, i) => (
              <span key={i} className={cn('block', o.startsWith('#') && 'text-term-ink/60')}>
                {o}
              </span>
            ))}
          </pre>
        </div>
        <MemoryPanel step={step} />
      </div>
    </div>
  )
}

function ArtifactCard({ a, focus, mode }: { a: Artifact; focus: boolean; mode: LinkMode }) {
  const maxKB = 900
  return (
    <div
      className={cn(
        'flex min-w-0 flex-1 flex-col rounded-lg border p-3 transition-colors duration-200',
        focus ? 'border-accent bg-accent-soft' : 'border-line bg-surface-2',
      )}
    >
      <p className="font-mono text-sm text-ink">{a.name}</p>
      <p className="text-xs text-ink-muted">{KIND_LABEL[a.kind]}</p>
      <ul className="mt-2 grid gap-1 text-xs">
        {a.contains.map((c) => (
          <li key={c.label} className="flex gap-1.5">
            <span className={cn('font-mono', PIECE_STYLE[c.kind].cls)} aria-hidden>
              {PIECE_STYLE[c.kind].mark}
            </span>
            <span
              className={cn(
                'min-w-0 break-words',
                c.kind === 'own' ? 'font-mono text-ink' : PIECE_STYLE[c.kind].cls,
              )}
            >
              <span className="sr-only">{PIECE_STYLE[c.kind].label}: </span>
              {c.label}
            </span>
          </li>
        ))}
      </ul>
      {a.sizeKB != null && (
        <div className="mt-auto pt-3">
          <div className="h-1.5 rounded-full bg-surface-3">
            <div
              className="h-full rounded-full transition-[width] duration-300"
              style={{
                width: `${Math.max(3, (a.sizeKB / maxKB) * 100)}%`,
                background: MODE_STYLE[mode].color,
              }}
            />
          </div>
          <p className="mt-1 text-[0.7rem] text-ink-muted">About {a.sizeKB} KB (illustrative)</p>
        </div>
      )}
    </div>
  )
}

function MemoryPanel({ step }: { step: BuildStep }) {
  const calm = useCalmMotion()
  const mem = step.memory ?? []
  return (
    <div>
      <p className="eyebrow mb-2">Process memory</p>
      <div className="min-h-[7.5rem] rounded-md border border-dashed border-line-strong p-3">
        {mem.length === 0 ? (
          <p className="text-sm text-ink-muted">Nothing is running yet.</p>
        ) : (
          <ul className="grid gap-1.5" aria-label="Mapped into the process">
            <AnimatePresence initial={false}>
              {mem.map((m) => (
                <motion.li
                  key={m.name}
                  initial={calm ? false : { opacity: 0, x: -12 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={calm ? { opacity: 0, transition: { duration: 0 } } : { opacity: 0 }}
                  transition={{ type: 'spring', stiffness: 300, damping: 26 }}
                  className={cn(
                    'rounded border px-2 py-1 font-mono text-xs',
                    m.kind === 'exe' && 'border-line-strong bg-surface-2 text-ink',
                    m.kind === 'loader' && 'border-info/40 bg-info-soft text-info',
                    m.kind === 'shared' && 'border-success/40 bg-success-soft text-success',
                  )}
                >
                  {m.name}
                </motion.li>
              ))}
            </AnimatePresence>
          </ul>
        )}
      </div>
    </div>
  )
}

// =============================================================================================
// 2. Load

function LoaderControls({
  cfg,
  preset,
  onPreset,
  onCfg,
}: {
  cfg: LoaderConfig
  preset: string | null
  onPreset(id: string): void
  onCfg(c: LoaderConfig): void
}) {
  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-sm text-ink-muted">Situations</span>
        {LOADER_PRESETS.map((p) => (
          <button
            key={p.id}
            type="button"
            aria-pressed={preset === p.id}
            onClick={() => onPreset(p.id)}
            className={cn(
              'rounded-full border px-3 py-1 text-xs transition-colors',
              preset === p.id
                ? 'border-accent bg-accent-soft text-accent'
                : 'border-line text-ink-muted hover:text-ink',
            )}
          >
            {p.label}
          </button>
        ))}
      </div>
      <div className="grid gap-4 md:grid-cols-[auto_minmax(0,1fr)]">
        <div className="grid gap-1.5">
          <span className="text-sm text-ink-muted">Where {SONAME} is installed</span>
          <Segmented<LibLocation>
            size="sm"
            label={`Where ${SONAME} is installed`}
            value={cfg.location}
            onChange={(v) => onCfg({ ...cfg, location: v })}
            options={[
              { value: 'system', label: '/usr/lib/x86_64-linux-gnu' },
              { value: 'opt', label: '/opt/app/lib' },
              { value: 'missing', label: 'Nowhere' },
            ]}
          />
        </div>
        <div className="grid gap-2 sm:grid-cols-3">
          <Switch
            label="LD_LIBRARY_PATH"
            description="=/opt/app/lib"
            checked={cfg.ldLibraryPath}
            onChange={(v) => onCfg({ ...cfg, ldLibraryPath: v })}
          />
          <Switch
            label="RUNPATH"
            description="linked in: /opt/app/lib"
            checked={cfg.runpath}
            onChange={(v) => onCfg({ ...cfg, runpath: v })}
          />
          <Switch
            label="ldconfig"
            description="/opt/app/lib configured"
            checked={cfg.ldconfig}
            onChange={(v) => onCfg({ ...cfg, ldconfig: v })}
          />
        </div>
      </div>
    </div>
  )
}

function LoadStage({ cfg }: { cfg: LoaderConfig }) {
  const calm = useCalmMotion()
  const r = loaderSearch(cfg)
  const ldd = lddLines(cfg)
  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)]">
      <div>
        <p className="eyebrow mb-3">
          <span className="font-mono normal-case tracking-normal text-ink">./app</span> needs {SONAME} and
          libc.so.6. ld.so searches:
        </p>
        <ol className="grid gap-2" aria-label="Loader search order">
          {r.checks.map((c, i) => {
            const skipped = c.note === 'Not needed: already found.'
            const notApplicable = c.looked.length === 0 && !skipped
            return (
              <motion.li
                key={`${c.stage}-${JSON.stringify(cfg)}`}
                initial={calm ? false : { opacity: 0, x: -8 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.2, delay: calm ? 0 : i * 0.12 }}
                className={cn(
                  'flex items-start gap-2.5 rounded-lg border p-2.5',
                  c.found
                    ? 'border-success/50 bg-success-soft'
                    : skipped || notApplicable
                      ? 'border-dashed border-line'
                      : 'border-line',
                )}
              >
                <span className="mt-0.5 font-mono text-xs text-ink-muted">{i + 1}</span>
                <span
                  role="img"
                  aria-label={
                    c.found
                      ? 'found'
                      : skipped
                        ? 'not needed'
                        : notApplicable
                          ? 'does not apply'
                          : 'not found here'
                  }
                  className={cn(
                    'mt-0.5 inline-flex size-5 shrink-0 items-center justify-center rounded-full border',
                    c.found ? 'border-success/50 text-success' : 'border-line text-ink-muted',
                  )}
                >
                  {c.found ? (
                    <Check className="size-3" aria-hidden />
                  ) : skipped || notApplicable ? (
                    <CircleSlash className="size-3" aria-hidden />
                  ) : (
                    <Minus className="size-3" aria-hidden />
                  )}
                </span>
                <div className="min-w-0">
                  <p className="text-sm font-medium">{c.label}</p>
                  <p className="text-xs text-ink-muted">{c.note}</p>
                  {c.looked.length > 0 && (
                    <p className="mt-0.5 break-all font-mono text-[0.7rem] text-ink-muted">
                      looked in: {c.looked.join(', ')}
                    </p>
                  )}
                </div>
              </motion.li>
            )
          })}
        </ol>
        <div className="mt-4 min-h-[5rem] rounded-md border border-line p-3">
          {r.found ? (
            <p className="text-sm text-success">
              Found <span className="font-mono">{r.found}</span>. ld.so maps it with libc.so.6 and ./app
              starts.
            </p>
          ) : (
            <>
              <p className="text-sm text-ink-muted">./app does not start:</p>
              <p className="mt-1 break-words font-mono text-sm text-danger">{r.error}</p>
            </>
          )}
        </div>
      </div>
      <div className="grid content-start gap-4">
        <div>
          <p className="eyebrow mb-2">ldd ./app (simulated)</p>
          <pre
            tabIndex={0}
            className="overflow-x-auto rounded-md bg-term-bg p-3 font-mono text-[0.78rem] leading-relaxed text-term-ink"
          >
            <span className="text-term-ink/60">$</span> ldd ./app{'\n'}
            {ldd.map((l) => (
              <span
                key={l}
                className={cn(
                  'block pl-4',
                  l.includes('not found') && 'font-semibold underline decoration-dotted',
                )}
              >
                {l}
              </span>
            ))}
          </pre>
          <p className="mt-1.5 text-xs text-ink-muted">
            ldd can execute code from the program. On an untrusted file use{' '}
            <span className="font-mono">readelf -d</span>, which only reads it.
          </p>
        </div>
        <div>
          <p className="eyebrow mb-2">/etc/ld.so.cache entry</p>
          <p className="rounded-md border border-line p-2.5 font-mono text-xs">
            {SONAME} → {cacheEntry(cfg) ?? <span className="font-sans text-ink-muted">no entry</span>}
          </p>
        </div>
        <div>
          <p className="eyebrow mb-2">One library, three names</p>
          <table className="w-full text-xs">
            <caption className="sr-only">The real file, the soname and the linker name of zlib</caption>
            <tbody>
              {SONAME_TABLE.map((row) => (
                <tr key={row.name} className="border-t border-line align-top">
                  <th scope="row" className="py-1.5 pr-2 text-left font-mono font-normal text-ink">
                    {row.name}
                  </th>
                  <td className="py-1.5 text-ink-muted">
                    {row.what}. <span className="text-ink">{row.usedBy}.</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-1.5 text-xs text-ink-muted">
            A program built against libz.so.1 accepts any 1.x build, so fixes drop in, but not a future
            libz.so.2. (OpenSSL 3 is different: libssl.so.3 is itself the real file.)
          </p>
        </div>
      </div>
    </div>
  )
}

function LoaderAside({ cfg, preset }: { cfg: LoaderConfig; preset: string | null }) {
  const p = LOADER_PRESETS.find((x) => x.id === preset)
  const r = loaderSearch(cfg)
  return (
    <div className="grid gap-5">
      {p && <p className="rounded-md border border-accent/30 bg-accent-soft p-3 text-xs text-ink">{p.why}</p>}
      <div>
        <p className="eyebrow mb-2">Result</p>
        <p className={cn('font-display text-lg', r.found ? 'text-success' : 'text-danger')}>
          {r.found ? 'The program starts' : 'The program does not start'}
        </p>
        <p className="mt-1 text-ink-muted">
          {r.found
            ? `Found by ${r.checks.find((c) => c.stage === r.by)?.label}.`
            : 'Debug with ldd (or readelf -d for untrusted files), then install the package, configure the path for ldconfig, or use LD_LIBRARY_PATH temporarily.'}
        </p>
      </div>
      <div className="text-xs text-ink-muted">
        <p className="eyebrow mb-1.5">Plugins</p>
        <p>
          A program can also load a library while it runs, with <span className="font-mono">dlopen()</span>.
          Python’s <span className="font-mono">import _socket</span> loads a{' '}
          <span className="font-mono">.so</span> only when you import it.
        </p>
      </div>
    </div>
  )
}

// =============================================================================================
// 3. Share and patch

function PatchStage({ step, mode }: { step: PatchStep; mode: LinkMode }) {
  const calm = useCalmMotion()
  return (
    <div className="grid gap-5">
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_16rem]">
        <div>
          <p className="eyebrow mb-3">Programs and the libssl code they run</p>
          <ul className="grid gap-2 sm:grid-cols-2" aria-label="Programs">
            {step.programs.map((p) => (
              <li key={p.name} className="rounded-lg border border-line bg-surface-2 p-3">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="font-mono text-sm">{p.name}</span>
                  <span className="text-[0.7rem] text-ink-muted">
                    {p.longRunning ? 'runs all the time' : 'starts on demand'}
                  </span>
                </div>
                <div className="mt-2 flex items-center gap-2 text-xs">
                  <span className="text-ink-muted">
                    {mode === 'dynamic' ? 'maps the shared file:' : 'embedded copy:'}
                  </span>
                  <AnimatePresence mode="wait" initial={false}>
                    <motion.span
                      key={p.uses}
                      initial={calm ? false : { opacity: 0, scale: 0.9 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={calm ? { opacity: 0, transition: { duration: 0 } } : { opacity: 0, scale: 0.9 }}
                      transition={{ type: 'spring', stiffness: 380, damping: 26 }}
                      className={cn(
                        'rounded-full border px-2 py-0.5 font-medium',
                        p.uses === 'fixed'
                          ? 'border-success/40 bg-success-soft text-success'
                          : 'border-danger/40 bg-danger-soft text-danger',
                      )}
                    >
                      {p.uses === 'fixed' ? 'fixed' : 'vulnerable'}
                    </motion.span>
                  </AnimatePresence>
                  {p.rebuilt && (
                    <span className="rounded-full border border-info/40 bg-info-soft px-2 py-0.5 text-info">
                      rebuilt
                    </span>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </div>
        <div className="grid content-start gap-3">
          <div>
            <p className="eyebrow mb-2">On disk</p>
            <p className="rounded-lg border border-line p-3 text-sm">
              <span className="font-mono">libssl.so.3</span>
              <span
                className={cn(
                  'ml-2 rounded-full border px-2 py-0.5 text-xs',
                  step.file === 'fixed' ? 'border-success/40 text-success' : 'border-danger/40 text-danger',
                )}
              >
                {step.file}
              </span>
            </p>
          </div>
          {step.command && (
            <pre
              tabIndex={0}
              className="overflow-x-auto rounded-md bg-term-bg p-2.5 font-mono text-xs text-term-ink"
            >
              <span className="text-term-ink/60">$</span> {step.command}
            </pre>
          )}
          <dl className="grid grid-cols-2 gap-2 text-center">
            {(
              [
                ['Packages updated', step.tally.packagesUpdated],
                ['Rebuilds', step.tally.rebuilds],
                ['Redeploys', step.tally.redeploys],
                ['Restarts', step.tally.restarts],
              ] as const
            ).map(([k, v]) => (
              <div
                key={k}
                className="flex flex-col-reverse rounded-lg border border-line bg-surface-2 px-2 py-2"
              >
                <dt className="text-[0.68rem] leading-tight text-ink-muted">{k}</dt>
                <dd className="font-mono text-xl tabular-nums">{v}</dd>
              </div>
            ))}
          </dl>
        </div>
      </div>
      <RamDiagram mode={mode} />
    </div>
  )
}

function RamDiagram({ mode }: { mode: LinkMode }) {
  const calm = useCalmMotion()
  const procs = ['curl', 'git', 'apt', 'python3']
  const W = 560
  const H = 190
  const px = (i: number) => 30 + i * ((W - 60) / procs.length) + (W - 60) / procs.length / 2
  const lib = 1.5
  const ram = libraryRamMB(procs.length, lib, mode)
  return (
    <figure>
      <figcaption className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
        <span className="font-display text-lg font-semibold">libssl code pages in RAM</span>
        <span className="text-xs text-ink-muted">
          {mode === 'dynamic' ? 'One copy, mapped read-only into every process' : 'One copy per process'}:
          about {ram} MB for 4 processes (illustrative)
        </span>
      </figcaption>
      <div
        tabIndex={0}
        className="overflow-x-auto"
        aria-label="RAM diagram, scrolls sideways on small screens"
        role="region"
      >
        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="w-full min-w-[440px]"
          role="img"
          aria-label={`${procs.length} processes. ${mode === 'dynamic' ? 'All map one shared copy of the libssl code pages.' : 'Each has its own copy of the libssl code.'}`}
        >
          {procs.map((p, i) => (
            <g key={p}>
              <rect
                x={px(i) - 52}
                y={10}
                width={104}
                height={34}
                rx={6}
                fill="var(--surface-2)"
                stroke="var(--line-strong)"
              />
              <text x={px(i)} y={31} textAnchor="middle" className="fill-[var(--ink)] font-mono text-[12px]">
                {p}
              </text>
            </g>
          ))}
          <rect
            x={10}
            y={110}
            width={W - 20}
            height={70}
            rx={8}
            fill="none"
            stroke="var(--line)"
            strokeDasharray="4 4"
          />
          <text x={18} y={174} className="fill-[var(--ink-muted)] text-[10px]">
            physical RAM
          </text>
          {mode === 'dynamic' ? (
            <g>
              <motion.rect
                x={W / 2 - 80}
                y={122}
                width={160}
                height={34}
                rx={6}
                fill="var(--success-soft)"
                stroke={MODE_STYLE.dynamic.color}
                initial={calm ? false : { opacity: 0 }}
                animate={{ opacity: 1 }}
              />
              <text x={W / 2} y={143} textAnchor="middle" className="fill-[var(--ink)] font-mono text-[11px]">
                libssl.so.3 code
              </text>
              {procs.map((p, i) => (
                <motion.line
                  key={p}
                  x1={px(i)}
                  y1={44}
                  x2={W / 2}
                  y2={122}
                  stroke={MODE_STYLE.dynamic.color}
                  strokeWidth={1.5}
                  initial={calm ? false : { pathLength: 0 }}
                  animate={{ pathLength: 1 }}
                  transition={{ duration: 0.3, delay: calm ? 0 : i * 0.05 }}
                />
              ))}
            </g>
          ) : (
            procs.map((p, i) => (
              <g key={p}>
                <line
                  x1={px(i)}
                  y1={44}
                  x2={px(i)}
                  y2={122}
                  stroke={MODE_STYLE.static.color}
                  strokeWidth={1.5}
                />
                <motion.rect
                  x={px(i) - 46}
                  y={122}
                  width={92}
                  height={34}
                  rx={6}
                  fill="var(--danger-soft)"
                  stroke={MODE_STYLE.static.color}
                  initial={calm ? false : { opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.25, delay: calm ? 0 : i * 0.05 }}
                />
                <text
                  x={px(i)}
                  y={143}
                  textAnchor="middle"
                  className="fill-[var(--ink)] font-mono text-[10px]"
                >
                  own copy
                </text>
              </g>
            ))
          )}
        </svg>
      </div>
    </figure>
  )
}

function SharingChart({
  programs,
  onPrograms,
  mode,
}: {
  programs: number
  onPrograms(n: number): void
  mode: LinkMode
}) {
  const lib = 2
  const values: [LinkMode, number][] = [
    ['static', diskUseMB(programs, lib, 'static')],
    ['dynamic', diskUseMB(programs, lib, 'dynamic')],
  ]
  const max = Math.max(...values.map(([, v]) => v), 1)
  const fmt = (mb: number) => (mb >= 1000 ? `${(mb / 1000).toFixed(mb % 1000 === 0 ? 0 : 1)} GB` : `${mb} MB`)
  return (
    <figure className="border-t border-line pt-6">
      <figcaption className="mb-3">
        <span className="font-display text-lg font-semibold">Disk used by one 2 MB library</span>
        <span className="ml-2 text-xs text-ink-muted">(illustrative, as in the lesson)</span>
      </figcaption>
      <Slider
        label="Programs that use it"
        value={programs}
        min={1}
        max={1000}
        onChange={onPrograms}
        className="max-w-md"
      />
      <ul
        className="mt-4 grid gap-3"
        aria-label={`Static: ${fmt(values[0]![1])}. Shared: ${fmt(values[1]![1])}.`}
      >
        {values.map(([m, v]) => {
          const s = MODE_STYLE[m]
          return (
            <li key={m} className="grid grid-cols-[5.5rem_minmax(0,1fr)] items-center gap-2 text-sm">
              <span className={cn('inline-flex items-center gap-1.5', m === mode && 'font-semibold')}>
                <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden>
                  <path d={markerPath(s.marker, 6, 6, 4.5)} fill={s.color} />
                </svg>
                {s.label}
              </span>
              <span className="flex min-w-0 items-center gap-2">
                <span
                  className="h-5 rounded transition-[width] duration-300"
                  style={{ width: `max(4px, calc(${(v / max) * 100}% - 5rem))`, background: s.color }}
                />
                <span className="shrink-0 font-mono text-xs tabular-nums">{fmt(v)}</span>
              </span>
            </li>
          )
        })}
      </ul>
      <p className="mt-2 text-xs text-ink-muted">
        Static: {programs} {programs === 1 ? 'copy' : 'copies'}, one inside each program. Shared: one file on
        disk, however many programs use it.
      </p>
    </figure>
  )
}

function DecisionGuide() {
  return (
    <div className="grid gap-3 text-xs">
      <p className="eyebrow">When to choose which</p>
      <div>
        <p className="mb-1 inline-flex items-center gap-1.5 font-medium text-ink">
          <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden>
            <path d={markerPath(MODE_STYLE.dynamic.marker, 5, 5, 4)} fill={MODE_STYLE.dynamic.color} />
          </svg>
          Prefer shared when
        </p>
        <ul className="list-disc space-y-0.5 pl-4 text-ink-muted">
          {DECISION.shared.map((d) => (
            <li key={d}>{d}</li>
          ))}
        </ul>
      </div>
      <div>
        <p className="mb-1 inline-flex items-center gap-1.5 font-medium text-ink">
          <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden>
            <path d={markerPath(MODE_STYLE.static.marker, 5, 5, 4)} fill={MODE_STYLE.static.color} />
          </svg>
          Prefer static when
        </p>
        <ul className="list-disc space-y-0.5 pl-4 text-ink-muted">
          {DECISION.static.map((d) => (
            <li key={d}>{d}</li>
          ))}
        </ul>
      </div>
    </div>
  )
}
