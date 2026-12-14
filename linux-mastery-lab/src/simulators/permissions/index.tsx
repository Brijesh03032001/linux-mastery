import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { motion } from 'motion/react'
import { Ban, Check, CircleDashed, Info, X as XIcon } from 'lucide-react'
import { meta } from './meta'
import {
  ACTIONS,
  applyUmask,
  evaluate,
  filePath,
  GROUPS,
  parseOctal,
  pathOf,
  pickClass,
  PRESETS,
  R,
  SETGID,
  SETUID,
  sessionGroups,
  STICKY,
  toOctal,
  toSymbolic,
  triad,
  triadString,
  USERS,
  W,
  WHO,
  X,
  type Action,
  type Check as CheckT,
  type DevsMembership,
  type FileType,
  type FsNode,
  type Scenario,
  type Verdict,
  type Who,
} from './model'
import { LiveRegion, SimulatorFrame, Transport, useCalmMotion, useTimeline, type Timeline } from '../kit'
import { Badge } from '@/components/ui/badge'
import { Segmented } from '@/components/ui/segmented'
import { Switch } from '@/components/ui/switch'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { cn } from '@/lib/utils'

type Tab = 'bits' | 'why'
const WHO_LABEL: Record<Who, string> = { u: 'Owner', g: 'Group', o: 'Others' }
const SPRING = { type: 'spring', stiffness: 380, damping: 32 } as const

export default function PermissionsSimulator() {
  const [tab, setTab] = useState<Tab>('bits')
  // Part A
  const [mode, setMode] = useState(0o750)
  const [type, setType] = useState<FileType>('file')
  const [umask, setUmask] = useState(0o022)
  // Part B
  const [scenario, setScenario] = useState<Scenario>(PRESETS[0]!.scenario)
  const [presetId, setPresetId] = useState<string | null>(PRESETS[0]!.id)
  const verdict = useMemo(() => evaluate(scenario), [scenario])
  const walk = useMemo(() => verdict.checks.filter((c) => c.status !== 'skip'), [verdict])
  const t = useTimeline(walk.length + 1, { intervalMs: 1100 })
  const atVerdict = t.index >= walk.length
  const current = atVerdict ? null : walk[t.index]!

  // Manual edits jump straight to the verdict; presets start the walk from the top.
  const [jump, setJump] = useState(0)
  const tRef = useRef<Timeline>(t)
  useLayoutEffect(() => {
    tRef.current = t
  })
  useEffect(() => {
    if (jump > 0) tRef.current.seek(Number.MAX_SAFE_INTEGER)
  }, [jump])

  const edit = (patch: Partial<Scenario>) => {
    setScenario((s) => ({ ...s, ...patch }))
    setPresetId(null)
    setJump((j) => j + 1)
  }
  const applyPreset = (id: string) => {
    const p = PRESETS.find((x) => x.id === id)
    if (!p) return
    setScenario(p.scenario)
    setPresetId(id)
    t.reset()
  }
  const preset = PRESETS.find((p) => p.id === presetId)

  const live =
    tab === 'bits'
      ? `${toSymbolic(mode, type)}, octal ${toOctal(mode)}`
      : atVerdict
        ? `Verdict: ${verdict.ok ? 'allowed' : 'denied'}. ${verdict.output.join(' ')}`
        : `Check ${t.index + 1} of ${walk.length}: ${current!.label}. ${current!.status === 'fail' ? 'Fails.' : current!.status === 'pass' ? 'Passes.' : ''} ${current!.detail}`

  return (
    <Tabs value={tab} onValueChange={(v) => setTab(v as Tab)}>
      <SimulatorFrame
        meta={meta}
        timeline={tab === 'why' ? t : undefined}
        simplifications={[
          'File commands are shown as typed from the file’s own directory, as in case study 2, and every directory from / is checked as if the full path were used. (A shell that is already inside a directory needs x only on that directory for a relative name; it needed x on every directory above to get there.)',
          'Only the shared group devs can be added to a user. Users, UIDs, the host name in the prompt and file sizes are illustrative.',
          'An ACL here has one named-user entry and the owning-group entry; named-group entries and default ACLs are not modelled. The mask is the group bits of the mode, as ls -l shows it.',
          'Security modules are reduced to a single switch: AppArmor (or SELinux) either denies the operation or does not. Read-only mounts, immutable attributes, capabilities other than root’s, and fs.protected_* settings are left out.',
          'Where the exact text of a message is not certain, the outcome is described in words and marked as such.',
        ]}
        controls={
          <div className="grid w-full gap-4">
            <TabsList aria-label="Part" className="w-fit">
              <TabsTrigger value="bits">A. Bits explorer</TabsTrigger>
              <TabsTrigger value="why">B. Why “Permission denied”?</TabsTrigger>
            </TabsList>
            {tab === 'why' && (
              <WhyControls
                scenario={scenario}
                presetId={presetId}
                applyPreset={applyPreset}
                edit={edit}
                t={t}
                walk={walk}
              />
            )}
          </div>
        }
        aside={
          tab === 'bits' ? (
            <BitsAside mode={mode} type={type} />
          ) : (
            <WhyAside verdict={verdict} current={current} story={preset?.story} scenario={scenario} />
          )
        }
      >
        <LiveRegion message={live} />
        <TabsContent value="bits">
          <BitsExplorer
            mode={mode}
            setMode={setMode}
            type={type}
            setType={setType}
            umask={umask}
            setUmask={setUmask}
          />
        </TabsContent>
        <TabsContent value="why">
          <WhyStage scenario={scenario} edit={edit} verdict={verdict} walk={walk} index={t.index} />
        </TabsContent>
      </SimulatorFrame>
    </Tabs>
  )
}

// =============================================================================================
// Part A: bits explorer

const MEANING: Record<FileType, Record<'r' | 'w' | 'x', string>> = {
  file: { r: 'read the contents', w: 'modify the contents', x: 'execute it as a program' },
  dir: {
    r: 'list the names inside',
    w: 'create, delete and rename entries (needs x too)',
    x: 'traverse: enter it and reach things inside by name',
  },
}
const SPECIAL = [
  {
    bit: SETUID,
    name: 'setuid',
    who: 'u' as Who,
    value: '4000',
    file: 'Runs with the file owner’s privileges (for example passwd). Ignored on scripts.',
    dir: 'Ignored on Linux.',
  },
  {
    bit: SETGID,
    name: 'setgid',
    who: 'g' as Who,
    value: '2000',
    file: 'Runs with the file’s group.',
    dir: 'New files inherit the directory’s group: ideal for shared team folders.',
  },
  {
    bit: STICKY,
    name: 'sticky',
    who: 'o' as Who,
    value: '1000',
    file: 'Ignored.',
    dir: 'Only the file’s owner, the directory’s owner or root may delete or rename entries (/tmp).',
  },
]
const QUICK: { mode: number; type: FileType }[] = [
  { mode: 0o755, type: 'file' },
  { mode: 0o644, type: 'file' },
  { mode: 0o640, type: 'file' },
  { mode: 0o600, type: 'file' },
  { mode: 0o700, type: 'file' },
  { mode: 0o4755, type: 'file' },
  { mode: 0o2775, type: 'dir' },
  { mode: 0o1777, type: 'dir' },
]

function BitsExplorer({
  mode,
  setMode,
  type,
  setType,
  umask,
  setUmask,
}: {
  mode: number
  setMode(m: number): void
  type: FileType
  setType(t: FileType): void
  umask: number
  setUmask(u: number): void
}) {
  const toggle = (bit: number) => setMode(mode ^ bit)
  return (
    <div className="grid gap-10">
      <div className="grid gap-8 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <div className="grid content-start gap-5">
          <div className="flex flex-wrap items-center gap-3">
            <Segmented
              label="File type"
              value={type}
              onChange={(v) => setType(v)}
              options={[
                { value: 'file', label: 'Regular file' },
                { value: 'dir', label: 'Directory' },
              ]}
            />
            <OctalField value={mode} onChange={setMode} label="Set the mode in octal" />
          </div>
          <table className="w-full max-w-md border-separate border-spacing-1 text-sm sm:border-spacing-1.5">
            <caption className="sr-only">Permission bits. Each button toggles one bit.</caption>
            <thead>
              <tr className="text-left text-[0.7rem] uppercase tracking-[0.14em] text-ink-faint">
                <th scope="col" className="font-normal">
                  Class
                </th>
                <th scope="col" className="font-normal">
                  r 4
                </th>
                <th scope="col" className="font-normal">
                  w 2
                </th>
                <th scope="col" className="font-normal">
                  x 1
                </th>
                <th scope="col" className="font-normal">
                  special
                </th>
              </tr>
            </thead>
            <tbody>
              {WHO.map((who) => {
                const sp = SPECIAL.find((s) => s.who === who)!
                return (
                  <tr key={who}>
                    <th scope="row" className="pr-2 text-left font-medium">
                      {WHO_LABEL[who]}{' '}
                      <span className="hidden font-mono text-xs text-ink-faint sm:inline">({who})</span>
                    </th>
                    {([R, W, X] as const).map((b) => {
                      const bit = b << (who === 'u' ? 6 : who === 'g' ? 3 : 0)
                      const on = (mode & bit) !== 0
                      const letter = b === R ? 'r' : b === W ? 'w' : 'x'
                      return (
                        <td key={b}>
                          <BitButton
                            on={on}
                            onClick={() => toggle(bit)}
                            label={`${WHO_LABEL[who]} ${letter === 'r' ? 'read' : letter === 'w' ? 'write' : 'execute'}`}
                          >
                            {letter}
                          </BitButton>
                        </td>
                      )
                    })}
                    <td>
                      <BitButton
                        on={(mode & sp.bit) !== 0}
                        onClick={() => toggle(sp.bit)}
                        label={`${sp.name} (${sp.value})`}
                        wide
                      >
                        {sp.name}
                      </BitButton>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
          <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Common modes">
            <span className="mr-1 text-xs text-ink-muted">Common:</span>
            {QUICK.map((q) => (
              <button
                key={`${q.type}${q.mode}`}
                type="button"
                onClick={() => {
                  setMode(q.mode)
                  setType(q.type)
                }}
                aria-pressed={mode === q.mode && type === q.type}
                className={cn(
                  'rounded border px-2 py-0.5 font-mono text-[0.72rem] transition-colors',
                  mode === q.mode && type === q.type
                    ? 'border-accent text-accent'
                    : 'border-line text-ink-muted hover:text-ink',
                )}
              >
                {toOctal(q.mode)}
                {q.type === 'dir' ? ' dir' : ''}
              </button>
            ))}
          </div>
        </div>
        <ModeReadout mode={mode} type={type} />
      </div>
      <Meanings mode={mode} type={type} />
      <UmaskCalculator umask={umask} setUmask={setUmask} />
    </div>
  )
}

function BitButton({
  on,
  onClick,
  label,
  children,
  wide,
}: {
  on: boolean
  onClick(): void
  label: string
  children: string
  wide?: boolean
}) {
  return (
    <button
      type="button"
      aria-pressed={on}
      aria-label={label}
      onClick={onClick}
      className={cn(
        'grid h-9 place-items-center rounded-md border font-mono text-sm transition-colors duration-150 sm:h-10',
        wide ? 'w-full min-w-[3.75rem] px-1.5 text-xs' : 'w-9 sm:w-10',
        on
          ? 'border-accent bg-accent text-accent-ink'
          : 'border-line bg-surface-2 text-ink-faint hover:border-line-strong hover:text-ink',
      )}
    >
      {on ? children : wide ? children : '-'}
    </button>
  )
}

function OctalField({ value, onChange, label }: { value: number; onChange(m: number): void; label: string }) {
  const [draft, setDraft] = useState<string | null>(null)
  const shown = draft ?? toOctal(value)
  const invalid = draft !== null && parseOctal(draft) === null
  return (
    <label className="inline-flex items-center gap-2 text-sm">
      <span className="text-ink-muted">chmod</span>
      <input
        value={shown}
        onFocus={() => setDraft(toOctal(value))}
        onBlur={() => setDraft(null)}
        onChange={(e) => {
          setDraft(e.target.value)
          const m = parseOctal(e.target.value)
          if (m !== null) onChange(m)
        }}
        aria-label={label}
        aria-invalid={invalid}
        inputMode="numeric"
        maxLength={4}
        spellCheck={false}
        className={cn(
          'h-9 w-20 rounded-[var(--radius-control)] border bg-surface-2 px-2 font-mono text-sm text-ink outline-none focus:border-accent',
          invalid ? 'border-danger' : 'border-line',
        )}
      />
    </label>
  )
}

const CLASS_TONE: Record<Who, string> = { u: 'text-accent', g: 'text-info', o: 'text-success' }

function ModeReadout({ mode, type }: { mode: number; type: FileType }) {
  const calm = useCalmMotion()
  const sym = toSymbolic(mode, type)
  const oct = toOctal(mode)
  const digits = oct.split('')
  const parts = oct.length === 4 ? ['special', 'owner', 'group', 'others'] : ['owner', 'group', 'others']
  const explainDigit = (d: string, part: string) => {
    const n = Number(d)
    if (part === 'special') {
      const names = [n & 4 && 'setuid', n & 2 && 'setgid', n & 1 && 'sticky'].filter(Boolean)
      return names.join(' + ') || 'none'
    }
    const names = [n & 4 && 'r', n & 2 && 'w', n & 1 && 'x'].filter(Boolean)
    return names.length
      ? `${names.join('+')} (${[n & 4 && 4, n & 2 && 2, n & 1 && 1].filter(Boolean).join('+')})`
      : 'none'
  }
  return (
    <div className="grid content-start gap-6 rounded-xl border border-line bg-surface-2 p-5">
      <div>
        <p className="eyebrow mb-2">As ls -l shows it</p>
        <div className="flex items-end gap-2 font-mono" role="img" aria-label={`Symbolic mode ${sym}`}>
          {[
            { chars: sym.slice(0, 1), label: 'type', who: null },
            { chars: sym.slice(1, 4), label: 'owner', who: 'u' as Who },
            { chars: sym.slice(4, 7), label: 'group', who: 'g' as Who },
            { chars: sym.slice(7, 10), label: 'others', who: 'o' as Who },
          ].map((grp) => (
            <span key={grp.label} className="grid justify-items-center gap-1" aria-hidden>
              <span className="flex text-3xl tracking-[0.04em] sm:text-4xl">
                {grp.chars.split('').map((ch, i) => (
                  <span key={i} className="relative inline-block w-[1ch] overflow-hidden">
                    <motion.span
                      key={ch}
                      initial={calm ? false : { y: '-60%', opacity: 0 }}
                      animate={{ y: 0, opacity: 1 }}
                      transition={calm ? { duration: 0 } : SPRING}
                      className={cn(
                        'inline-block',
                        ch === '-' ? 'text-ink-faint' : grp.who ? CLASS_TONE[grp.who] : 'text-ink',
                        /[sStT]/.test(ch) && 'underline decoration-2 underline-offset-4',
                      )}
                    >
                      {ch}
                    </motion.span>
                  </span>
                ))}
              </span>
              <span
                className={cn(
                  'text-[0.62rem] uppercase tracking-[0.12em]',
                  grp.who ? CLASS_TONE[grp.who] : 'text-ink-faint',
                )}
              >
                {grp.label}
              </span>
            </span>
          ))}
        </div>
      </div>
      <div>
        <p className="eyebrow mb-2">Octal</p>
        <p
          className="font-mono text-3xl tabular-nums tracking-[0.12em] sm:text-4xl"
          aria-label={`Octal ${oct}`}
        >
          {oct}
        </p>
        <dl className="mt-2 grid gap-0.5 text-xs text-ink-muted">
          {digits.map((d, i) => (
            <div key={i} className="flex gap-2">
              <dt className="w-14 shrink-0 font-mono text-ink">{d}</dt>
              <dd>
                {parts[i]}: {explainDigit(d, parts[i]!)}
              </dd>
            </div>
          ))}
        </dl>
      </div>
      <p className="font-mono text-sm text-ink-muted">
        $ chmod {oct} {type === 'dir' ? 'shared' : 'fo.sh'}
      </p>
    </div>
  )
}

function Meanings({ mode, type }: { mode: number; type: FileType }) {
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <div>
        <h3 className="mb-3 font-display text-lg font-semibold">
          What each class may do with this {type === 'dir' ? 'directory' : 'file'}
        </h3>
        <ul className="grid gap-3">
          {WHO.map((who) => {
            const bits = triad(mode, who)
            const allowed = (['r', 'w', 'x'] as const).filter(
              (l) => bits & (l === 'r' ? R : l === 'w' ? W : X),
            )
            return (
              <li key={who} className="grid grid-cols-[4.5rem_minmax(0,1fr)] gap-3 text-sm">
                <span className={cn('font-medium', CLASS_TONE[who])}>
                  {WHO_LABEL[who]} <span className="font-mono text-xs">{triadString(bits)}</span>
                </span>
                <span className="text-ink-muted">
                  {allowed.length ? allowed.map((l) => MEANING[type][l]).join('; ') : 'nothing'}
                  {type === 'dir' && bits & W && !(bits & X)
                    ? '. w without x is useless: you cannot reach the entries.'
                    : ''}
                  {type === 'dir' && bits & R && !(bits & X)
                    ? '. r without x lists names, but the files cannot be opened.'
                    : ''}
                  {type === 'dir' && bits & X && !(bits & R)
                    ? '. x without r: open a file if you know its name, but no listing.'
                    : ''}
                </span>
              </li>
            )
          })}
        </ul>
        <p className="mt-3 text-xs text-ink-muted">
          The kernel uses only <em>one</em> of these rows: owner if you own it, else group if you are in it,
          else others.
        </p>
      </div>
      <div>
        <h3 className="mb-3 font-display text-lg font-semibold">Special bits</h3>
        <ul className="grid gap-3">
          {SPECIAL.map((sp) => {
            const on = (mode & sp.bit) !== 0
            return (
              <li
                key={sp.name}
                className={cn('grid grid-cols-[4.5rem_minmax(0,1fr)] gap-3 text-sm', !on && 'dimmed')}
              >
                <span className="font-medium">
                  {sp.name} <span className="font-mono text-xs text-ink-faint">{sp.value}</span>
                </span>
                <span className="text-ink-muted">
                  {on ? '' : 'Not set. '}
                  {type === 'dir' ? sp.dir : sp.file}
                </span>
              </li>
            )
          })}
        </ul>
        <p className="mt-3 text-xs text-ink-muted">
          ls shows <span className="font-mono">s</span> (or <span className="font-mono">t</span>) in the
          execute position when both the special bit and x are set, and a capital{' '}
          <span className="font-mono">S</span> (or <span className="font-mono">T</span>) when the special bit
          is set without x.
        </p>
      </div>
    </div>
  )
}

function BitStrip({ bits, tone, label }: { bits: number; tone: 'base' | 'mask' | 'result'; label: string }) {
  const s = triadString((bits >> 6) & 7) + triadString((bits >> 3) & 7) + triadString(bits & 7)
  return (
    <span className="inline-flex gap-[3px]" role="img" aria-label={`${label}: ${s}`}>
      {s.split('').map((ch, i) => (
        <span
          key={i}
          className={cn(
            'grid size-6 place-items-center rounded-[4px] border font-mono text-xs',
            ch === '-' && 'border-dashed border-line text-ink-faint',
            ch !== '-' && tone === 'base' && 'border-line-strong bg-surface-3 text-ink',
            ch !== '-' && tone === 'mask' && 'border-danger/40 bg-danger-soft text-danger line-through',
            ch !== '-' && tone === 'result' && 'border-accent/60 bg-accent-soft text-accent',
            (i === 2 || i === 5) && 'mr-1.5',
          )}
        >
          {ch}
        </span>
      ))}
    </span>
  )
}

function UmaskCalculator({ umask, setUmask }: { umask: number; setUmask(u: number): void }) {
  const [draft, setDraft] = useState<string | null>(null)
  const shown = draft ?? umask.toString(8).padStart(3, '0')
  const invalid = draft !== null && (parseOctal(draft) === null || parseOctal(draft)! > 0o777)
  return (
    <section aria-labelledby="umask-h" className="grid gap-4 border-t border-line pt-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h3 id="umask-h" className="font-display text-lg font-semibold">
            umask: the defaults for new files
          </h3>
          <p className="max-w-2xl text-sm text-ink-muted">
            New files start from 666, directories from 777, and the umask removes bits. With 022: files 644,
            directories 755. With 002: 664 and 775. That is why a new script is never executable.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <label className="inline-flex items-center gap-2 text-sm">
            <span className="text-ink-muted">umask</span>
            <input
              value={shown}
              onFocus={() => setDraft(umask.toString(8).padStart(3, '0'))}
              onBlur={() => setDraft(null)}
              onChange={(e) => {
                setDraft(e.target.value)
                const m = parseOctal(e.target.value)
                if (m !== null && m <= 0o777) setUmask(m)
              }}
              aria-label="umask in octal"
              aria-invalid={invalid}
              inputMode="numeric"
              maxLength={4}
              spellCheck={false}
              className={cn(
                'h-9 w-20 rounded-[var(--radius-control)] border bg-surface-2 px-2 font-mono text-sm text-ink outline-none focus:border-accent',
                invalid ? 'border-danger' : 'border-line',
              )}
            />
          </label>
          <div className="flex gap-1.5" role="group" aria-label="Common umask values">
            {[0o022, 0o002, 0o027, 0o077].map((u) => (
              <button
                key={u}
                type="button"
                onClick={() => setUmask(u)}
                aria-pressed={umask === u}
                className={cn(
                  'rounded border px-2 py-0.5 font-mono text-[0.72rem] transition-colors',
                  umask === u ? 'border-accent text-accent' : 'border-line text-ink-muted hover:text-ink',
                )}
              >
                {u.toString(8).padStart(3, '0')}
              </button>
            ))}
          </div>
        </div>
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        {(['file', 'dir'] as const).map((ty) => {
          const baseBits = ty === 'dir' ? 0o777 : 0o666
          const result = applyUmask(umask, ty)
          return (
            <div key={ty} className="grid gap-2 rounded-lg border border-line bg-surface-2 p-4">
              <p className="eyebrow">{ty === 'dir' ? 'New directory' : 'New file'}</p>
              <div className="grid grid-cols-[5.5rem_minmax(0,1fr)] items-center gap-y-2 text-xs">
                <span className="text-ink-muted">start {baseBits.toString(8)}</span>
                <BitStrip bits={baseBits} tone="base" label="Starting mode" />
                <span className="text-ink-muted">remove {umask.toString(8).padStart(3, '0')}</span>
                <BitStrip bits={baseBits & umask} tone="mask" label="Bits the umask removes" />
                <span className="font-medium text-ink">result {toOctal(result)}</span>
                <BitStrip bits={result} tone="result" label="Resulting mode" />
              </div>
              <p className="font-mono text-sm text-ink">{toSymbolic(result, ty)}</p>
            </div>
          )
        })}
      </div>
    </section>
  )
}

function BitsAside({ mode, type }: { mode: number; type: FileType }) {
  return (
    <div className="grid gap-5">
      <div>
        <p className="eyebrow mb-2">Reading the string</p>
        <p className="text-ink-muted">
          The first character is the type (<span className="font-mono">-</span> file,{' '}
          <span className="font-mono">d</span> directory, <span className="font-mono">l</span> symlink). Then
          three triads: owner, group, others. In octal, r = 4, w = 2, x = 1, added per class, so 7 = rwx and 5
          = r-x.
        </p>
      </div>
      <div>
        <p className="eyebrow mb-2">One class, no fall-through</p>
        <p className="text-ink-muted">
          The kernel picks the owner class if you own the file, else the group class if you are in its group,
          else others, and uses only that one. An owner with <span className="font-mono">---</span> is denied
          even if others have <span className="font-mono">rwx</span>.
        </p>
      </div>
      <div>
        <p className="eyebrow mb-2">This mode</p>
        <p className="font-mono text-ink">
          {toSymbolic(mode, type)} · {toOctal(mode)}
        </p>
        {type === 'file' && mode & SETUID ? (
          <p className="mt-1 text-xs text-ink-muted">
            Setuid is ignored on scripts: chmod u+s fo.sh will not make it run as another user.
          </p>
        ) : null}
      </div>
      <p className="text-xs text-ink-muted">
        Part B walks these rules for a real command, with the path, the mount and the user.
      </p>
    </div>
  )
}

// =============================================================================================
// Part B: why "Permission denied"?

function WhyControls({
  scenario,
  presetId,
  applyPreset,
  edit,
  t,
  walk,
}: {
  scenario: Scenario
  presetId: string | null
  applyPreset(id: string): void
  edit(p: Partial<Scenario>): void
  t: Timeline
  walk: CheckT[]
}) {
  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-sm text-ink-muted">Case study 2</span>
        {PRESETS.filter((p) => p.group === 'case').map((p) => (
          <PresetPill key={p.id} on={presetId === p.id} onClick={() => applyPreset(p.id)} label={p.label} />
        ))}
        <span className="ml-2 text-sm text-ink-muted">Lesson 4.3</span>
        {PRESETS.filter((p) => p.group === 'lesson').map((p) => (
          <PresetPill key={p.id} on={presetId === p.id} onClick={() => applyPreset(p.id)} label={p.label} />
        ))}
      </div>
      <div className="grid gap-4 lg:grid-cols-[auto_minmax(0,1fr)]">
        <div className="flex flex-wrap items-center gap-3">
          <label className="inline-flex items-center gap-2 text-sm">
            <span className="text-ink-muted">You are</span>
            <Select
              value={scenario.user}
              onChange={(v) => edit({ user: v })}
              options={USERS.map((u) => u.name)}
              label="User"
            />
          </label>
          <Segmented
            size="sm"
            label="Membership of group devs"
            value={scenario.devs}
            onChange={(v) => edit({ devs: v as DevsMembership })}
            options={[
              { value: 'no', label: 'not in devs' },
              { value: 'yes', label: 'in devs' },
              { value: 'pending', label: 'added, no new login' },
            ]}
          />
        </div>
        <Segmented
          size="sm"
          label="Action"
          value={scenario.action}
          onChange={(v) => edit({ action: v as Action })}
          options={ACTIONS.map((a) => ({ value: a.id, label: a.label }))}
        />
      </div>
      <div className="grid gap-x-6 gap-y-3 sm:grid-cols-2 xl:grid-cols-4">
        <Switch
          label="Mounted noexec"
          description="as /tmp often is"
          checked={scenario.noexec}
          onChange={(v) => edit({ noexec: v })}
        />
        <Switch
          label="AppArmor denies it"
          description="security module"
          checked={scenario.lsmDeny}
          onChange={(v) => edit({ lsmDeny: v })}
        />
        <Switch
          label="CRLF line endings"
          description="edited on Windows"
          checked={scenario.crlf}
          onChange={(v) => edit({ crlf: v })}
        />
        <Switch
          label="ACL on the file"
          description="named user + mask"
          checked={!!scenario.acl}
          onChange={(v) =>
            edit({
              acl: v
                ? {
                    user:
                      scenario.user !== 'root' && scenario.user !== scenario.file.owner
                        ? scenario.user
                        : 'asha',
                    userPerms: R | W,
                    groupPerms: triad(scenario.file.mode, 'g'),
                  }
                : null,
            })
          }
        />
      </div>
      <Transport t={t} labels={[...walk.map((c) => c.label), 'Verdict']} className="w-full" />
    </div>
  )
}

function PresetPill({ on, onClick, label }: { on: boolean; onClick(): void; label: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={on}
      className={cn(
        'rounded-full border px-3 py-1 text-xs transition-colors',
        on ? 'border-accent bg-accent-soft text-accent' : 'border-line text-ink-muted hover:text-ink',
      )}
    >
      {label}
    </button>
  )
}

function Select({
  value,
  onChange,
  options,
  label,
}: {
  value: string
  onChange(v: string): void
  options: string[]
  label: string
}) {
  return (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value)}
      aria-label={label}
      className="h-8 rounded-[var(--radius-control)] border border-line bg-surface-2 px-2 font-mono text-[0.8rem] text-ink outline-none focus:border-accent"
    >
      {options.map((o) => (
        <option key={o} value={o}>
          {o}
        </option>
      ))}
    </select>
  )
}

function WhyStage({
  scenario,
  edit,
  verdict,
  walk,
  index,
}: {
  scenario: Scenario
  edit(p: Partial<Scenario>): void
  verdict: Verdict
  walk: CheckT[]
  index: number
}) {
  const current = walk[index]
  return (
    <div className="grid gap-8">
      <PathEditor scenario={scenario} edit={edit} focusNode={current?.node} />
      <div className="grid gap-8 2xl:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
        <DecisionTree verdict={verdict} walk={walk} index={index} />
        <Terminal scenario={scenario} verdict={verdict} shown={index >= walk.length} />
      </div>
    </div>
  )
}

function PathEditor({
  scenario,
  edit,
  focusNode,
}: {
  scenario: Scenario
  edit(p: Partial<Scenario>): void
  focusNode?: number
}) {
  const groups = sessionGroups(scenario)
  const nodes = [...scenario.dirs, scenario.file]
  const setNode = (i: number, patch: Partial<FsNode>) => {
    if (i < scenario.dirs.length)
      edit({ dirs: scenario.dirs.map((d, j) => (j === i ? { ...d, ...patch } : d)) })
    else edit({ file: { ...scenario.file, ...patch } })
  }
  return (
    <section aria-labelledby="path-h" className="grid gap-3">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 id="path-h" className="font-display text-lg font-semibold">
          The path, as <span className="font-mono text-base">namei -l</span> shows it
        </h3>
        <span className="text-xs text-ink-muted">
          Edit any mode, owner or group. The boxed triad is the one class that applies to you.
        </span>
      </div>
      <div className="overflow-x-auto rounded-lg border border-line bg-surface-2 p-3">
        <p className="mb-2 font-mono text-[0.8rem] text-ink-muted">f: {filePath(scenario)}</p>
        <ul className="grid min-w-[30rem] gap-1.5">
          {nodes.map((n, i) => {
            const isFile = i === scenario.dirs.length
            const pick = pickClass(scenario.user, groups, n, isFile ? scenario.acl : null)
            const usedWho: Who | null =
              pick.cls === 'owner' ? 'u' : pick.cls === 'group' ? 'g' : pick.cls === 'other' ? 'o' : null
            const sym = toSymbolic(n.mode, isFile ? 'file' : 'dir')
            return (
              <li
                key={i}
                className={cn(
                  'grid grid-cols-[auto_4.5rem_6rem_6rem_minmax(0,1fr)] items-center gap-2 rounded-md px-2 py-1 transition-colors',
                  focusNode === i ? 'bg-accent-soft ring-1 ring-accent/50' : '',
                )}
              >
                <span className="font-mono text-sm" aria-label={`mode ${sym}`}>
                  <span className="text-ink-faint">{sym[0]}</span>
                  {WHO.map((w, k) => (
                    <span
                      key={w}
                      className={cn(
                        'rounded-[3px] px-[1px]',
                        usedWho === w ? 'outline outline-1 outline-accent text-ink' : 'text-ink-muted',
                      )}
                    >
                      {sym.slice(1 + k * 3, 4 + k * 3)}
                    </span>
                  ))}
                  {isFile && scenario.acl ? <span className="text-accent">+</span> : null}
                </span>
                <OctalField
                  value={n.mode}
                  onChange={(m) => setNode(i, { mode: m })}
                  label={`Mode of ${n.name} in octal`}
                />
                <Select
                  value={n.owner}
                  onChange={(v) => setNode(i, { owner: v })}
                  options={USERS.map((u) => u.name)}
                  label={`Owner of ${n.name}`}
                />
                <Select
                  value={n.group}
                  onChange={(v) => setNode(i, { group: v })}
                  options={GROUPS}
                  label={`Group of ${n.name}`}
                />
                <span className="truncate font-mono text-sm">{n.name}</span>
              </li>
            )
          })}
        </ul>
      </div>
      <div className="font-mono text-xs text-ink-muted">
        <p>$ ls -l {scenario.file.name}</p>
        <p className="text-ink">
          {toSymbolic(scenario.file.mode)}
          {scenario.acl ? '+' : ''} 1 {scenario.file.owner} {scenario.file.group}{' '}
          {scenario.file.name === 'fo.sh' ? (scenario.crlf ? 25 : 23) : '…'} Dec 11 10:02 {scenario.file.name}
        </p>
      </div>
      {scenario.acl && <AclEditor scenario={scenario} edit={edit} />}
    </section>
  )
}

function PermToggles({ bits, onChange, label }: { bits: number; onChange(b: number): void; label: string }) {
  return (
    <span className="inline-flex gap-1" role="group" aria-label={label}>
      {([R, W, X] as const).map((b) => {
        const letter = b === R ? 'r' : b === W ? 'w' : 'x'
        const on = (bits & b) !== 0
        return (
          <button
            key={b}
            type="button"
            aria-pressed={on}
            aria-label={`${label}: ${letter === 'r' ? 'read' : letter === 'w' ? 'write' : 'execute'}`}
            onClick={() => onChange(bits ^ b)}
            className={cn(
              'grid size-6 place-items-center rounded border font-mono text-xs',
              on ? 'border-accent bg-accent text-accent-ink' : 'border-line text-ink-faint hover:text-ink',
            )}
          >
            {on ? letter : '-'}
          </button>
        )
      })}
    </span>
  )
}

function AclEditor({ scenario, edit }: { scenario: Scenario; edit(p: Partial<Scenario>): void }) {
  const acl = scenario.acl!
  const f = scenario.file
  const mask = triad(f.mode, 'g')
  const eff = (bits: number) => ((bits & mask) !== bits ? `\t#effective:${triadString(bits & mask)}` : '')
  return (
    <div className="grid gap-2 rounded-lg border border-line bg-term-bg p-3 font-mono text-[0.8rem] text-term-ink">
      <p className="text-[0.65rem] uppercase tracking-[0.14em] text-ink-faint">
        getfacl {f.name} (simulated)
      </p>
      <pre className="whitespace-pre-wrap">{`# file: ${f.name}\n# owner: ${f.owner}\n# group: ${f.group}\nuser::${triadString(triad(f.mode, 'u'))}`}</pre>
      <div className="flex flex-wrap items-center gap-2">
        <span>user:</span>
        <Select
          value={acl.user}
          onChange={(v) => edit({ acl: { ...acl, user: v } })}
          options={USERS.filter((u) => u.name !== 'root').map((u) => u.name)}
          label="ACL named user"
        />
        <span>:{triadString(acl.userPerms)}</span>
        <PermToggles
          bits={acl.userPerms}
          onChange={(b) => edit({ acl: { ...acl, userPerms: b } })}
          label="Named user entry"
        />
        <span className="text-accent">{eff(acl.userPerms).trim()}</span>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <span>group::{triadString(acl.groupPerms)}</span>
        <PermToggles
          bits={acl.groupPerms}
          onChange={(b) => edit({ acl: { ...acl, groupPerms: b } })}
          label="Owning group entry"
        />
        <span className="text-accent">{eff(acl.groupPerms).trim()}</span>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <span>mask::{triadString(mask)}</span>
        <PermToggles
          bits={mask}
          onChange={(b) => edit({ file: { ...f, mode: (f.mode & ~0o070) | (b << 3) } })}
          label="Mask (the group bits in ls -l)"
        />
      </div>
      <pre>{`other::${triadString(triad(f.mode, 'o'))}`}</pre>
      <p className="font-sans text-xs text-ink-faint">
        Effective permission = entry AND mask. With an ACL, the group bits of ls -l are the mask, so chmod g-w
        changes the mask.
      </p>
    </div>
  )
}

const STATUS_ICON = {
  pass: <Check className="size-3.5" aria-hidden />,
  fail: <XIcon className="size-3.5" aria-hidden />,
  info: <Info className="size-3.5" aria-hidden />,
  skip: <CircleDashed className="size-3.5" aria-hidden />,
}

function DecisionTree({ verdict, walk, index }: { verdict: Verdict; walk: CheckT[]; index: number }) {
  const calm = useCalmMotion()
  const currentId = walk[index]?.id
  return (
    <section aria-labelledby="tree-h" className="grid content-start gap-3">
      <h3 id="tree-h" className="font-display text-lg font-semibold">
        The checks, in the order the kernel makes them
      </h3>
      <ol className="relative grid gap-1">
        <span aria-hidden className="absolute bottom-3 left-[0.95rem] top-3 w-px bg-line-strong" />
        {verdict.checks.map((c, i) => {
          const walkIdx = walk.findIndex((w) => w.id === c.id)
          const revealed = walkIdx !== -1 && walkIdx <= index
          const isCurrent = c.id === currentId
          const deciding = verdict.deciding === i && revealed
          const status = revealed ? c.status : c.status === 'skip' ? 'skip' : null
          return (
            <li
              key={c.id}
              className="relative grid grid-cols-[2rem_minmax(0,1fr)] gap-3 py-1.5"
              aria-current={isCurrent ? 'step' : undefined}
            >
              <span className="relative z-10 grid place-items-start pt-0.5">
                {isCurrent && (
                  <motion.span
                    layoutId={calm ? undefined : 'perm-cursor'}
                    transition={calm ? { duration: 0 } : SPRING}
                    className="absolute left-[-0.25rem] top-[-0.125rem] size-[2.4rem] rounded-full border-2 border-accent"
                    aria-hidden
                  />
                )}
                <span
                  className={cn(
                    'grid size-[1.9rem] place-items-center rounded-full border',
                    status === 'pass' && 'border-success/40 bg-success-soft text-success',
                    status === 'fail' &&
                      (c.notPermission
                        ? 'border-info/40 bg-info-soft text-info'
                        : 'border-danger/50 bg-danger-soft text-danger'),
                    status === 'info' && 'border-line-strong bg-surface-2 text-ink-muted',
                    status === 'skip' && 'border-dashed border-line text-ink-faint',
                    status === null && 'border-line bg-surface text-ink-faint',
                  )}
                >
                  {status ? STATUS_ICON[status] : <span className="size-1.5 rounded-full bg-line-strong" />}
                </span>
              </span>
              <div
                className={cn(
                  'min-w-0 rounded-md px-2 py-1',
                  isCurrent && 'bg-surface-2',
                  c.status === 'skip' && 'opacity-60',
                )}
              >
                <div className="flex flex-wrap items-center gap-2">
                  <span className={cn('text-sm font-medium', !revealed && 'text-ink-muted')}>{c.label}</span>
                  {c.tool && (
                    <code className="rounded border border-line px-1.5 py-px font-mono text-[0.68rem] text-ink-muted">
                      {c.tool}
                    </code>
                  )}
                  {deciding && (
                    <Badge tone={c.notPermission ? 'info' : 'danger'}>
                      {c.notPermission ? 'deciding: not a permission problem' : 'deciding check'}
                    </Badge>
                  )}
                  {c.status === 'skip' && <span className="text-[0.7rem] text-ink-faint">not reached</span>}
                </div>
                {revealed && <p className="mt-1 text-[0.82rem] leading-relaxed text-ink-muted">{c.detail}</p>}
                {deciding && c.fix && (
                  <p className="mt-1.5 text-[0.82rem] leading-relaxed">
                    <span className="font-medium text-success">Fix: </span>
                    <span className="text-ink">{c.fix}</span>
                  </p>
                )}
              </div>
            </li>
          )
        })}
        <li
          className="relative grid grid-cols-[2rem_minmax(0,1fr)] gap-3 py-1.5"
          aria-current={index >= walk.length ? 'step' : undefined}
        >
          <span className="relative z-10 grid place-items-start pt-0.5">
            {index >= walk.length && (
              <motion.span
                layoutId={calm ? undefined : 'perm-cursor'}
                transition={calm ? { duration: 0 } : SPRING}
                className="absolute left-[-0.25rem] top-[-0.125rem] size-[2.4rem] rounded-full border-2 border-accent"
                aria-hidden
              />
            )}
            <span
              className={cn(
                'grid size-[1.9rem] place-items-center rounded-full border',
                index < walk.length
                  ? 'border-line bg-surface text-ink-faint'
                  : verdict.ok
                    ? 'border-success bg-success text-bg'
                    : 'border-danger bg-danger text-bg',
              )}
            >
              {index < walk.length ? (
                <span className="size-1.5 rounded-full bg-line-strong" />
              ) : verdict.ok ? (
                <Check className="size-4" aria-hidden />
              ) : (
                <Ban className="size-4" aria-hidden />
              )}
            </span>
          </span>
          <div className="px-2 py-1">
            <span className={cn('text-sm font-semibold', index < walk.length && 'text-ink-muted')}>
              {index < walk.length ? 'Verdict' : verdict.ok ? 'Allowed' : 'Denied'}
            </span>
          </div>
        </li>
      </ol>
    </section>
  )
}

function promptFor(s: Scenario): string {
  const user = s.user
  const dir = s.action === 'cd' ? (user === 'root' ? '/root' : `/home/${user}`) : pathOf(s.dirs)
  const home = user === 'root' ? '/root' : `/home/${user}`
  const shown = dir === home ? '~' : dir.startsWith(home + '/') ? '~' + dir.slice(home.length) : dir
  return `${user}@server:${shown}${user === 'root' ? '#' : '$'}`
}

function Terminal({ scenario, verdict, shown }: { scenario: Scenario; verdict: Verdict; shown: boolean }) {
  const calm = useCalmMotion()
  return (
    <section aria-labelledby="term-h" className="grid content-start gap-3">
      <h3 id="term-h" className="font-display text-lg font-semibold">
        What the terminal shows
      </h3>
      <div className="min-h-[9.5rem] rounded-lg border border-line bg-term-bg p-4 font-mono text-[0.82rem] leading-relaxed text-term-ink">
        <p className="mb-2 text-[0.62rem] uppercase tracking-[0.16em] text-ink-faint">Simulated shell</p>
        <p className="break-all">
          <span className="text-success">{promptFor(scenario)}</span> {verdict.command}
        </p>
        {shown ? (
          <motion.div
            initial={calm ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.2 }}
          >
            {verdict.output.map((l, i) => (
              <p
                key={i}
                className={cn(
                  'break-all',
                  !verdict.ok && verdict.outputExact && 'text-danger',
                  !verdict.outputExact && 'italic text-ink-muted',
                )}
              >
                {l}
              </p>
            ))}
            {!verdict.outputExact && (
              <p className="mt-1 font-sans text-xs text-ink-faint">
                (outcome described in words, not exact output)
              </p>
            )}
            <p>
              <span className="text-success">
                {promptFor(
                  verdict.ok && scenario.action === 'cd' ? { ...scenario, action: 'list' } : scenario,
                )}
              </span>{' '}
              <span
                className="inline-block h-[1em] w-[0.55em] translate-y-[2px] bg-term-ink/70"
                aria-hidden
              />
            </p>
          </motion.div>
        ) : (
          <p className="text-ink-faint">
            Step through the checks (or drag the step slider to the end) to see the result.
          </p>
        )}
      </div>
      {shown && verdict.remark && <p className="text-sm text-ink-muted">{verdict.remark}</p>}
    </section>
  )
}

function WhyAside({
  verdict,
  current,
  story,
  scenario,
}: {
  verdict: Verdict
  current: CheckT | null
  story?: string
  scenario: Scenario
}) {
  const decidingCheck = verdict.deciding !== null ? verdict.checks[verdict.deciding] : null
  return (
    <div className="grid gap-5">
      <div>
        <p className="eyebrow mb-2">{current ? 'This check' : 'Verdict'}</p>
        {current ? (
          <>
            <p
              className={cn(
                'font-display text-lg leading-snug',
                current.status === 'fail' && (current.notPermission ? 'text-info' : 'text-danger'),
                current.status === 'pass' && 'text-success',
              )}
            >
              {current.label}:{' '}
              {current.status === 'pass' ? 'passes' : current.status === 'fail' ? 'fails' : 'context'}
            </p>
            <p className="mt-1 text-ink-muted">{current.detail}</p>
          </>
        ) : (
          <>
            <p
              className={cn(
                'font-display text-lg leading-snug',
                verdict.ok ? 'text-success' : decidingCheck?.notPermission ? 'text-info' : 'text-danger',
              )}
            >
              {verdict.ok
                ? 'Allowed'
                : decidingCheck?.notPermission
                  ? 'Fails, but not on permissions'
                  : 'Permission denied'}
            </p>
            {decidingCheck && (
              <p className="mt-1 text-ink-muted">
                Decided at: <span className="text-ink">{decidingCheck.label}</span>.
              </p>
            )}
            {decidingCheck?.fix && (
              <p className="mt-2">
                <span className="font-medium text-success">Fix: </span>
                {decidingCheck.fix}
              </p>
            )}
          </>
        )}
      </div>
      {story && (
        <p className="rounded-md border border-line bg-surface-2 p-3 text-xs leading-relaxed text-ink-muted">
          {story}
        </p>
      )}
      <div className="text-xs text-ink-muted">
        <p className="eyebrow mb-1.5">Read the error first</p>
        <p>
          <span className="font-mono text-ink">Permission denied</span>: the kernel refused (EACCES).{' '}
          <span className="font-mono text-ink">bad interpreter</span>: the shebang names a program that does
          not exist (CRLF adds ^M). <span className="font-mono text-ink">command not found</span>: not on
          PATH, so use <span className="font-mono">./{scenario.file.name}</span>.
        </p>
      </div>
    </div>
  )
}
