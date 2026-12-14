// systemd unit states as Lessons 6.1 and 6.2 describe them: two independent questions.
//
//  * Active (the runtime state): is the unit running now? Changed by start, stop, restart,
//    a crash, a reboot, or something that activates it (a dependency, a socket, a path, a timer).
//  * The unit file state (is-enabled): enabled, disabled, static or masked. Changed by enable,
//    disable, mask and unmask, which are symlink operations under /etc/systemd/system.
//
// Exact output is quoted only where the lessons quote it (the masked start error, the words
// printed by is-active and is-enabled, the Loaded:/Active: forms of status). Everything else is
// a `note`: a description in words, because systemctl's wording differs between versions.

export type ActiveState = 'inactive' | 'activating' | 'active' | 'deactivating' | 'failed'
export const ACTIVE_STATES: ActiveState[] = ['inactive', 'activating', 'active', 'deactivating', 'failed']

export type FileState = 'enabled' | 'disabled' | 'static' | 'masked'
export const FILE_STATES: FileState[] = ['enabled', 'disabled', 'static', 'masked']

export type UnitKind = 'service' | 'socket' | 'path' | 'timer'

export interface UnitDef {
  /** Full unit name, for example nginx.service */
  name: string
  kind: UnitKind
  /** The unit file: packages install under /usr/lib/systemd/system, admins write /etc/systemd/system */
  path: string
  /** [Install] WantedBy= target. null means no [Install] section: the unit is static */
  wantedBy: string | null
  /** Socket, path and timer units: the service they activate */
  activates?: string
  /** Type=oneshot: runs its job and exits */
  oneshot?: boolean
  /** Environment= value in each saved version of the unit file (Incident 4) */
  env?: string[]
  /** Shown when the unit has a fault: why its start fails */
  faultText?: string
}

export interface UnitState {
  active: ActiveState
  /** /etc/systemd/system/<target>.wants/<name> exists */
  wantsLink: boolean
  /** /etc/systemd/system/<name> is a symlink to /dev/null */
  masked: boolean
  /** When set, the next start fails for this reason */
  fault: string | null
  /** Unit file versions: saved on disk, loaded by systemd, used by the running process */
  disk: number
  loaded: number
  running: number | null
}

export interface World {
  units: UnitDef[]
  state: Record<string, UnitState>
}

// ---------------------------------------------------------------------------------------------
// The two state machines. Every transition the model makes is one of these edges.

export const RUNTIME_EDGES = [
  { id: 'start', from: 'inactive', to: 'activating', label: 'start' },
  { id: 'start-failed-unit', from: 'failed', to: 'activating', label: 'start' },
  { id: 'started', from: 'activating', to: 'active', label: 'started' },
  { id: 'start-failed', from: 'activating', to: 'failed', label: 'start fails' },
  { id: 'oneshot-done', from: 'activating', to: 'inactive', label: 'job done, exits' },
  { id: 'stop', from: 'active', to: 'deactivating', label: 'stop' },
  { id: 'stopped', from: 'deactivating', to: 'inactive', label: 'stopped' },
  { id: 'crash', from: 'active', to: 'failed', label: 'crashes' },
  { id: 'new-boot', from: 'failed', to: 'inactive', label: 'reboot' },
] as const satisfies readonly { id: string; from: ActiveState; to: ActiveState; label: string }[]
export type RuntimeEdgeId = (typeof RUNTIME_EDGES)[number]['id']

export const FILE_EDGES = [
  { id: 'enable', from: 'disabled', to: 'enabled', label: 'enable' },
  { id: 'disable', from: 'enabled', to: 'disabled', label: 'disable' },
  { id: 'mask-enabled', from: 'enabled', to: 'masked', label: 'mask' },
  { id: 'mask-disabled', from: 'disabled', to: 'masked', label: 'mask' },
  { id: 'mask-static', from: 'static', to: 'masked', label: 'mask' },
  { id: 'unmask-enabled', from: 'masked', to: 'enabled', label: 'unmask' },
  { id: 'unmask-disabled', from: 'masked', to: 'disabled', label: 'unmask' },
  { id: 'unmask-static', from: 'masked', to: 'static', label: 'unmask' },
] as const satisfies readonly { id: string; from: FileState; to: FileState; label: string }[]
export type FileEdgeId = (typeof FILE_EDGES)[number]['id']

const runtimeEdge = (from: ActiveState, to: ActiveState): RuntimeEdgeId => {
  const e = RUNTIME_EDGES.find((x) => x.from === from && x.to === to)
  if (!e) throw new Error(`No runtime edge ${from} -> ${to}`)
  return e.id
}
const fileEdge = (from: FileState, to: FileState): FileEdgeId => {
  const e = FILE_EDGES.find((x) => x.from === from && x.to === to)
  if (!e) throw new Error(`No file edge ${from} -> ${to}`)
  return e.id
}

// ---------------------------------------------------------------------------------------------
// Commands and what one step produces

export type Verb =
  | 'start'
  | 'stop'
  | 'restart'
  | 'enable'
  | 'disable'
  | 'enable --now'
  | 'disable --now'
  | 'mask'
  | 'mask --now'
  | 'unmask'
  | 'daemon-reload'
  | 'is-active'
  | 'is-enabled'
  | 'status'
  | 'show-env'
  | 'journal'

export type EventKind = 'reboot' | 'crash' | 'trigger' | 'wanted-by' | 'required-by' | 'edit' | 'fix'

export type Command =
  { type: 'systemctl'; verb: Verb; units: string[] } | { type: 'event'; event: EventKind; unit?: string }

export interface Out {
  /** stdout / stderr are literal output; note is a description in words */
  kind: 'stdout' | 'stderr' | 'note'
  text: string
}

export interface FsChange {
  op: 'create' | 'remove'
  path: string
  target: string
}

export interface Step {
  command: Command
  /** The command line as typed, or a description of the event */
  label: string
  world: World
  out: Out[]
  runtime: { unit: string; edge: RuntimeEdgeId }[]
  file: { unit: string; edge: FileEdgeId }[]
  fs: FsChange[]
  summary: string
}

// ---------------------------------------------------------------------------------------------
// Derived values

export function unitDef(w: World, name: string): UnitDef {
  const d = w.units.find((u) => u.name === name)
  if (!d) throw new Error(`Unknown unit ${name}`)
  return d
}
export function unitState(w: World, name: string): UnitState {
  const s = w.state[name]
  if (!s) throw new Error(`Unknown unit ${name}`)
  return s
}

export function fileState(d: UnitDef, s: UnitState): FileState {
  if (s.masked) return 'masked'
  if (d.wantedBy === null) return 'static'
  return s.wantsLink ? 'enabled' : 'disabled'
}

export const wantsLinkPath = (d: UnitDef) => `/etc/systemd/system/${d.wantedBy ?? 'none'}.wants/${d.name}`
export const maskLinkPath = (d: UnitDef) => `/etc/systemd/system/${d.name}`
/** Units written by the admin live in /etc/systemd/system, where mask would need to put its link */
export const isAdminUnit = (d: UnitDef) => d.path.startsWith('/etc/systemd/system/')

/** How the unit is named on the command line: systemctl adds .service when no suffix is given */
export const unitArg = (name: string) =>
  name.endsWith('.service') ? name.slice(0, -'.service'.length) : name

/** The word `systemctl is-active` prints */
export const isActiveWord = (s: UnitState): string => s.active

/** The word `systemctl is-enabled` prints */
export const isEnabledWord = (d: UnitDef, s: UnitState): string => fileState(d, s)

export function activeLine(d: UnitDef, s: UnitState): string {
  switch (s.active) {
    case 'active':
      return d.kind === 'socket'
        ? 'active (listening)'
        : d.kind === 'service'
          ? 'active (running)'
          : 'active (waiting)'
    case 'inactive':
      return 'inactive (dead)'
    case 'failed':
      return 'failed (Result: exit-code)'
    case 'activating':
      return 'activating (start)'
    case 'deactivating':
      return 'deactivating (stop-sigterm)'
  }
}

/** A simplified `systemctl status`: only the Loaded: and Active: lines the lessons discuss. */
export function statusLines(d: UnitDef, s: UnitState): string[] {
  const fs = fileState(d, s)
  const loaded =
    fs === 'masked'
      ? 'masked (…)'
      : fs === 'static'
        ? `loaded (${d.path}; static)`
        : `loaded (${d.path}; ${fs}; …)`
  return [`● ${d.name}`, `     Loaded: ${loaded}`, `     Active: ${activeLine(d, s)}`]
}

export const changedOnDisk = (s: UnitState) => s.disk > s.loaded

/** The lesson's three questions for one unit (Lesson 6.2, section 1). */
export function threeQuestions(
  w: World,
  name: string,
): { now: string; boot: string; atAll: string; canStart: boolean } {
  const d = unitDef(w, name)
  const s = unitState(w, name)
  const fs = fileState(d, s)
  const now = s.active === 'active' ? 'Yes' : s.active === 'failed' ? 'No (failed)' : 'No'
  const boot =
    fs === 'masked'
      ? 'No: masked'
      : fs === 'enabled'
        ? `Yes, ${d.wantedBy} wants it`
        : fs === 'static'
          ? 'Only if another unit pulls it in'
          : 'No: no .wants link'
  const triggers = w.units.filter((u) => u.activates === name).map((u) => u.name)
  const routes = ['by hand', d.kind === 'service' ? 'a dependency' : null, ...triggers].filter(Boolean)
  const atAll = s.masked ? 'No: linked to /dev/null' : `Yes: ${routes.join(', ')}`
  return { now, boot, atAll, canStart: !s.masked }
}

/** Every unit file and symlink present in this world, for the filesystem panel. */
export interface FsEntry {
  path: string
  /** Symlink target, or null for a regular file */
  target: string | null
  kind: 'unit' | 'wants' | 'mask'
  unit: string
}
export function fsEntries(w: World): FsEntry[] {
  const out: FsEntry[] = []
  for (const d of w.units) {
    const s = unitState(w, d.name)
    out.push({ path: d.path, target: null, kind: 'unit', unit: d.name })
    if (d.wantedBy && s.wantsLink)
      out.push({ path: wantsLinkPath(d), target: d.path, kind: 'wants', unit: d.name })
    if (s.masked) out.push({ path: maskLinkPath(d), target: '/dev/null', kind: 'mask', unit: d.name })
  }
  return out
}

// ---------------------------------------------------------------------------------------------
// Applying commands

type Route = 'manual' | 'restart' | 'boot' | 'wants' | 'requires' | 'socket' | 'path' | 'timer'

interface Ctx {
  w: World
  out: Out[]
  runtime: { unit: string; edge: RuntimeEdgeId }[]
  file: { unit: string; edge: FileEdgeId }[]
  fs: FsChange[]
  summary: string[]
}

function clone(w: World): World {
  return { units: w.units, state: Object.fromEntries(Object.entries(w.state).map(([k, v]) => [k, { ...v }])) }
}

const note = (c: Ctx, text: string) => c.out.push({ kind: 'note', text })

function setActive(c: Ctx, name: string, to: ActiveState) {
  const s = unitState(c.w, name)
  c.runtime.push({ unit: name, edge: runtimeEdge(s.active, to) })
  s.active = to
}

function setFile(c: Ctx, d: UnitDef, mutate: (s: UnitState) => void) {
  const s = unitState(c.w, d.name)
  const before = fileState(d, s)
  mutate(s)
  const after = fileState(d, s)
  if (before !== after) c.file.push({ unit: d.name, edge: fileEdge(before, after) })
}

/** systemctl enable, disable, mask and unmask reload systemd's configuration afterwards (unless --no-reload). */
function implicitReload(c: Ctx) {
  const stale = Object.entries(c.w.state).filter(([, s]) => s.disk > s.loaded)
  for (const s of Object.values(c.w.state)) s.loaded = s.disk
  if (stale.length)
    note(
      c,
      `systemctl also reloads systemd's unit files after this command, so the edited ${stale.map(([n]) => n).join(', ')} is now the version systemd has loaded.`,
    )
}

const ROUTE_TEXT: Record<Route, string> = {
  manual: 'by hand',
  restart: 'by restart',
  boot: 'at boot',
  wants: 'as a dependency (Wants=)',
  requires: 'as a dependency (Requires=)',
  socket: 'by socket activation',
  path: 'by its path unit',
  timer: 'by its timer',
}

type StartResult = 'started' | 'ran' | 'failed' | 'refused' | 'already'

function startUnit(c: Ctx, name: string, route: Route, by?: string): StartResult {
  const d = unitDef(c.w, name)
  const s = unitState(c.w, name)
  if (s.masked) {
    if (route === 'manual')
      c.out.push({ kind: 'stderr', text: `Failed to start ${name}: Unit ${name} is masked.` })
    else if (route === 'restart')
      note(c, `systemctl refuses to restart ${name}: the unit is masked, so no start job is allowed.`)
    else if (route === 'boot')
      note(
        c,
        `At boot ${d.wantedBy} still has the .wants link to ${name}, but the start job fails: unit is masked. The target only Wants= it, so boot carries on.`,
      )
    else if (route === 'wants')
      note(
        c,
        `The start job for ${name} fails: unit is masked. The other unit only Wants= it, so it carries on without it.`,
      )
    else if (route === 'requires')
      note(
        c,
        `The start job for ${name} fails: unit is masked. The other unit Requires= it, so that unit fails to start too.`,
      )
    else note(c, `${by} tries to start ${name}, but the start job fails: unit is masked.`)
    c.summary.push(`${name} is masked, so it cannot start ${ROUTE_TEXT[route]}.`)
    return 'refused'
  }
  if (s.active === 'active') {
    if (route === 'manual' || route === 'wants' || route === 'requires')
      note(c, `${name} is already active, so nothing changes.`)
    return 'already'
  }
  if ((route === 'manual' || route === 'restart') && changedOnDisk(s))
    note(
      c,
      `systemctl warns that the unit file of ${name} changed on disk and suggests running systemctl daemon-reload (exact wording varies by version). It goes ahead with the version systemd has loaded.`,
    )
  setActive(c, name, 'activating')
  if (s.fault) {
    setActive(c, name, 'failed')
    s.running = null
    note(
      c,
      `${name} fails to start (${s.fault}). Active: failed (Result: exit-code).${route === 'requires' ? ' The unit that Requires= it fails to start too.' : ''}`,
    )
    c.summary.push(`${name} was started ${ROUTE_TEXT[route]} but failed.`)
    return 'failed'
  }
  if (d.oneshot) {
    setActive(c, name, 'inactive')
    s.running = null
    note(
      c,
      `${name} is Type=oneshot: it runs its job (version ${s.loaded + 1} of the unit file) and exits, so it ends inactive.`,
    )
    c.summary.push(`${name} ran ${ROUTE_TEXT[route]} and exited.`)
    return 'ran'
  }
  setActive(c, name, 'active')
  s.running = s.loaded
  c.summary.push(`${name} started ${ROUTE_TEXT[route]}${by ? ` (${by})` : ''}.`)
  return 'started'
}

function stopUnit(c: Ctx, name: string, quiet = false) {
  const s = unitState(c.w, name)
  if (s.active !== 'active') {
    if (!quiet)
      note(
        c,
        s.active === 'failed'
          ? `${name} is not running (it failed), so there is nothing to stop.`
          : `${name} is not running, so there is nothing to stop.`,
      )
    return
  }
  setActive(c, name, 'deactivating')
  setActive(c, name, 'inactive')
  s.running = null
  if (!quiet)
    note(
      c,
      `systemd sends ${name} SIGTERM (then SIGKILL if it does not exit within the timeout) and cleans up its cgroup. No files change.`,
    )
  c.summary.push(`${name} stopped.`)
}

function enableUnit(c: Ctx, d: UnitDef): boolean {
  const s = unitState(c.w, d.name)
  if (s.masked) {
    note(c, `systemctl refuses to enable ${d.name}: the unit is masked. Run systemctl unmask first.`)
    c.summary.push(`enable failed: ${d.name} is masked.`)
    return false
  }
  if (d.wantedBy === null) {
    note(
      c,
      `${d.name} has no [Install] section, so there is nothing to enable: no link is created (is-enabled says static). systemctl prints a note saying so.`,
    )
    c.summary.push(`${d.name} is static: enable changes nothing.`)
    return true
  }
  if (s.wantsLink) {
    note(c, `${d.name} is already enabled: the link already exists.`)
  } else {
    setFile(c, d, (x) => (x.wantsLink = true))
    c.fs.push({ op: 'create', path: wantsLinkPath(d), target: d.path })
    note(c, `systemctl creates the .wants symlink and reports it. The running state does not change.`)
    c.summary.push(`${d.name} enabled: ${d.wantedBy} will pull it in at boot.`)
  }
  implicitReload(c)
  return true
}

function disableUnit(c: Ctx, d: UnitDef) {
  const s = unitState(c.w, d.name)
  if (s.masked) {
    note(
      c,
      `${d.name} is masked: systemctl reports that and ignores it. disable never removes a mask; only unmask removes the /dev/null link.`,
    )
    c.summary.push(`disable leaves the mask on ${d.name} in place.`)
    return
  }
  if (d.wantedBy === null) {
    note(c, `${d.name} has no [Install] section, so there is no link to remove (it stays static).`)
    return
  }
  if (!s.wantsLink) {
    note(c, `${d.name} is already disabled: there is no link to remove.`)
  } else {
    setFile(c, d, (x) => (x.wantsLink = false))
    c.fs.push({ op: 'remove', path: wantsLinkPath(d), target: d.path })
    note(
      c,
      `systemctl removes the .wants symlink and reports it. It does not stop the unit${s.active === 'active' ? `: ${d.name} keeps running` : ''}.`,
    )
    c.summary.push(`${d.name} disabled: it will not start at boot.`)
  }
  implicitReload(c)
}

function maskUnit(c: Ctx, d: UnitDef): boolean {
  const s = unitState(c.w, d.name)
  if (isAdminUnit(d)) {
    note(
      c,
      `systemctl refuses to mask ${d.name}: a unit file already exists at ${d.path}, which is exactly where the /dev/null link would go. Masking is meant for vendor units; disable or remove your own unit instead.`,
    )
    c.summary.push(`mask failed: ${d.name} lives in /etc/systemd/system.`)
    return false
  }
  if (s.masked) {
    note(c, `${d.name} is already masked.`)
  } else {
    setFile(c, d, (x) => (x.masked = true))
    c.fs.push({ op: 'create', path: maskLinkPath(d), target: '/dev/null' })
    note(
      c,
      `systemctl creates a symlink to /dev/null that shadows the real unit file, which is untouched. It does not stop the unit${s.active === 'active' ? `: ${d.name} keeps running` : ''}.`,
    )
    c.summary.push(`${d.name} masked: nothing can start it.`)
  }
  implicitReload(c)
  return true
}

function unmaskUnit(c: Ctx, d: UnitDef) {
  const s = unitState(c.w, d.name)
  if (!s.masked) {
    note(c, `${d.name} is not masked, so there is nothing to remove.`)
    return
  }
  setFile(c, d, (x) => (x.masked = false))
  c.fs.push({ op: 'remove', path: maskLinkPath(d), target: '/dev/null' })
  const now = fileState(d, s)
  note(
    c,
    now === 'enabled'
      ? `systemctl removes the /dev/null link. The .wants link from before is still there, so the unit is enabled again.`
      : `systemctl removes the /dev/null link. The unit can be started again.`,
  )
  c.summary.push(`${d.name} unmasked: is-enabled now says ${now}.`)
  implicitReload(c)
}

function daemonReload(c: Ctx) {
  const stale = Object.entries(c.w.state).filter(([, s]) => s.disk > s.loaded)
  for (const s of Object.values(c.w.state)) s.loaded = s.disk
  note(
    c,
    `systemd rereads every unit file${stale.length ? `, including the edited ${stale.map(([n]) => n).join(', ')}` : ''}. Nothing is restarted.`,
  )
  const old = Object.entries(c.w.state).filter(
    ([, s]) => s.active === 'active' && s.running !== null && s.running < s.loaded,
  )
  for (const [n] of old) note(c, `${n} keeps running with its old settings until it is restarted.`)
  c.summary.push(
    old.length
      ? `Unit files reloaded. ${old.map(([n]) => n).join(', ')} still runs the old settings.`
      : 'Unit files reloaded.',
  )
}

function reboot(c: Ctx) {
  // Shutdown: running units are stopped; a failed state is not kept across boots.
  for (const d of c.w.units) {
    const s = unitState(c.w, d.name)
    if (s.active === 'active') {
      setActive(c, d.name, 'deactivating')
      setActive(c, d.name, 'inactive')
    } else if (s.active === 'failed') setActive(c, d.name, 'inactive')
    s.running = null
    s.loaded = s.disk
  }
  note(
    c,
    'The machine reboots. systemd reads the unit files fresh, then follows the .wants links of the targets it is reaching.',
  )
  // Boot: units with a .wants link are pulled in. Sockets, paths and timers first, as their targets come early.
  const order: UnitKind[] = ['socket', 'path', 'timer', 'service']
  const started: string[] = []
  const skipped: string[] = []
  for (const kind of order) {
    for (const d of c.w.units.filter((u) => u.kind === kind)) {
      const s = unitState(c.w, d.name)
      if (d.wantedBy && s.wantsLink) {
        const r = startUnit(c, d.name, 'boot')
        if (r === 'started' || r === 'ran') started.push(d.name)
        if (r === 'failed') note(c, `${d.name} is enabled, so boot tried to start it, and it failed.`)
      } else skipped.push(d.name)
    }
  }
  if (skipped.length) note(c, `Not started at boot (no .wants link): ${skipped.join(', ')}.`)
  c.summary.unshift(`Rebooted. Started at boot: ${started.length ? started.join(', ') : 'nothing'}.`)
}

function trigger(c: Ctx, d: UnitDef) {
  const s = unitState(c.w, d.name)
  const target = d.activates
  if (!target) return
  if (s.active !== 'active') {
    const attempt =
      d.kind === 'socket'
        ? 'A print request is sent'
        : d.kind === 'path'
          ? 'The watched path changes'
          : 'The scheduled time arrives'
    note(
      c,
      `${attempt}, but ${d.name} is not active, so nothing is ${d.kind === 'socket' ? 'listening' : 'waiting'} and ${target} is not started.`,
    )
    c.summary.push(`${d.name} is not active, so ${target} stays as it is.`)
    return
  }
  const what =
    d.kind === 'socket'
      ? `A print request arrives on ${d.name}`
      : d.kind === 'path'
        ? `${d.name} sees a change in the path it watches`
        : `${d.name} elapses`
  note(c, `${what}. It asks systemd to start ${target}, whether or not ${target} is enabled.`)
  startUnit(c, target, d.kind as Route, d.name)
}

function crash(c: Ctx, d: UnitDef) {
  const s = unitState(c.w, d.name)
  if (s.active !== 'active') {
    note(c, `${d.name} is not running, so it cannot crash.`)
    return
  }
  setActive(c, d.name, 'failed')
  s.running = null
  note(
    c,
    `The main process of ${d.name} exits with an error. Active: failed (Result: exit-code). These units have no Restart= policy, so it stays failed.`,
  )
  c.summary.push(`${d.name} crashed and is now failed.`)
}

function edit(c: Ctx, d: UnitDef) {
  const s = unitState(c.w, d.name)
  if (!d.env || s.disk >= d.env.length - 1) {
    note(c, 'There is no further edit in this scenario.')
    return
  }
  s.disk += 1
  note(
    c,
    `You save ${d.path} with Environment=${d.env[s.disk]} (it was ${d.env[s.disk - 1]}). systemd still has the old version loaded.`,
  )
  c.summary.push(`${d.name} edited on disk; systemd has not reread it.`)
}

function fix(c: Ctx, d: UnitDef) {
  const s = unitState(c.w, d.name)
  if (!s.fault) {
    note(c, `${d.name} has no fault to fix.`)
    return
  }
  note(c, `You fix the cause: ${s.fault} no longer applies. Nothing restarts by itself.`)
  s.fault = null
  c.summary.push(`Cause fixed for ${d.name}.`)
}

export function commandLabel(cmd: Command): string {
  if (cmd.type === 'event') {
    const u = cmd.unit ?? ''
    switch (cmd.event) {
      case 'reboot':
        return 'Reboot the machine'
      case 'crash':
        return `${u} crashes`
      case 'trigger':
        return u.endsWith('.socket')
          ? `A print request arrives on ${u}`
          : u.endsWith('.timer')
            ? `${u} elapses`
            : `${u} sees a change`
      case 'wanted-by':
        return `A unit with Wants=${u} starts`
      case 'required-by':
        return `A unit with Requires=${u} starts`
      case 'edit':
        return `Edit the unit file of ${u}`
      case 'fix':
        return `Fix the cause of ${u}'s failure`
    }
  }
  const args = cmd.units.map(unitArg).join(' ')
  switch (cmd.verb) {
    case 'daemon-reload':
      return '$ sudo systemctl daemon-reload'
    case 'is-active':
    case 'is-enabled':
    case 'status':
      return `$ systemctl ${cmd.verb} ${args}`
    case 'show-env':
      return `$ systemctl show ${args} -p Environment`
    case 'journal':
      return `$ journalctl -u ${args} -b`
    default:
      return `$ sudo systemctl ${cmd.verb} ${args}`
  }
}

export function apply(world: World, cmd: Command): Step {
  const c: Ctx = { w: clone(world), out: [], runtime: [], file: [], fs: [], summary: [] }
  if (cmd.type === 'event') {
    const d = cmd.unit ? unitDef(c.w, cmd.unit) : null
    switch (cmd.event) {
      case 'reboot':
        reboot(c)
        break
      case 'crash':
        if (d) crash(c, d)
        break
      case 'trigger':
        if (d) trigger(c, d)
        break
      case 'wanted-by':
        if (d) {
          note(
            c,
            `Another unit that Wants=${d.name} is started. systemd queues a start job for ${d.name} too, whether or not it is enabled.`,
          )
          const r = startUnit(c, d.name, 'wants')
          if (r === 'refused') c.summary.push('The other unit carries on without it.')
        }
        break
      case 'required-by':
        if (d) {
          note(
            c,
            `Another unit that Requires=${d.name} is started. systemd queues a start job for ${d.name} too, whether or not it is enabled.`,
          )
          const r = startUnit(c, d.name, 'requires')
          if (r === 'refused' || r === 'failed') c.summary.push('The unit that requires it fails to start.')
        }
        break
      case 'edit':
        if (d) edit(c, d)
        break
      case 'fix':
        if (d) fix(c, d)
        break
    }
  } else {
    if (cmd.verb === 'daemon-reload') daemonReload(c)
    const defs = cmd.units.map((n) => unitDef(c.w, n))
    switch (cmd.verb) {
      case 'start':
        defs.forEach((d) => startUnit(c, d.name, 'manual'))
        break
      case 'stop':
        defs.forEach((d) => stopUnit(c, d.name))
        break
      case 'restart':
        for (const d of defs) {
          if (unitState(c.w, d.name).masked) {
            startUnit(c, d.name, 'restart')
            continue
          }
          if (unitState(c.w, d.name).active === 'active') stopUnit(c, d.name, true)
          const r = startUnit(c, d.name, 'restart')
          const v = unitState(c.w, d.name).running
          if (r === 'started' && v !== null)
            c.summary.splice(
              0,
              c.summary.length,
              `${d.name} restarted using version ${v + 1} of its unit file.`,
            )
        }
        break
      case 'enable':
        defs.forEach((d) => enableUnit(c, d))
        break
      case 'disable':
        defs.forEach((d) => disableUnit(c, d))
        break
      case 'enable --now': {
        const ok = defs.filter((d) => enableUnit(c, d))
        ok.forEach((d) => startUnit(c, d.name, 'manual'))
        break
      }
      case 'disable --now':
        defs.forEach((d) => disableUnit(c, d))
        defs.forEach((d) => stopUnit(c, d.name))
        break
      case 'mask':
        defs.forEach((d) => maskUnit(c, d))
        break
      case 'mask --now': {
        const ok = defs.filter((d) => maskUnit(c, d))
        ok.forEach((d) => stopUnit(c, d.name))
        break
      }
      case 'unmask':
        defs.forEach((d) => unmaskUnit(c, d))
        break
      case 'is-active':
        defs.forEach((d) => c.out.push({ kind: 'stdout', text: isActiveWord(unitState(c.w, d.name)) }))
        c.summary.push(`is-active says ${defs.map((d) => isActiveWord(unitState(c.w, d.name))).join(', ')}.`)
        break
      case 'is-enabled':
        defs.forEach((d) => c.out.push({ kind: 'stdout', text: isEnabledWord(d, unitState(c.w, d.name)) }))
        c.summary.push(
          `is-enabled says ${defs.map((d) => isEnabledWord(d, unitState(c.w, d.name))).join(', ')}.`,
        )
        break
      case 'status':
        for (const d of defs) {
          const s = unitState(c.w, d.name)
          statusLines(d, s).forEach((text) => c.out.push({ kind: 'stdout', text }))
          if (changedOnDisk(s))
            note(
              c,
              'status also warns that the unit file changed on disk and suggests systemctl daemon-reload (exact wording varies by version).',
            )
          c.summary.push(`status: ${activeLine(d, s)}, ${fileState(d, s)}.`)
        }
        break
      case 'show-env':
        for (const d of defs) {
          const s = unitState(c.w, d.name)
          if (d.env) c.out.push({ kind: 'stdout', text: `Environment=${d.env[s.loaded]}` })
          note(c, 'show reports the unit as systemd has it loaded, not the file on disk.')
          c.summary.push(`systemd has Environment=${d.env?.[s.loaded] ?? ''} loaded.`)
        }
        break
      case 'journal':
        for (const d of defs) {
          const s = unitState(c.w, d.name)
          note(
            c,
            s.fault
              ? `The journal for this boot shows the real error: ${s.fault}. (The exact log lines depend on the program.)`
              : `The journal shows the recent log lines of ${d.name}.`,
          )
          c.summary.push(s.fault ? `The journal shows the cause: ${s.fault}.` : `Journal of ${d.name}.`)
        }
        break
      case 'daemon-reload':
        break
    }
  }
  return {
    command: cmd,
    label: commandLabel(cmd),
    world: c.w,
    out: c.out,
    runtime: c.runtime,
    file: c.file,
    fs: c.fs,
    summary: c.summary.join(' ') || 'Nothing changes.',
  }
}

/** Run a script from an initial world. steps[0] is the initial state (no command). */
export function run(initial: World, commands: Command[]): { world: World; steps: Step[] } {
  let w = initial
  const steps: Step[] = []
  for (const cmd of commands) {
    const s = apply(w, cmd)
    steps.push(s)
    w = s.world
  }
  return { world: w, steps }
}

// ---------------------------------------------------------------------------------------------
// Scenarios: the comparison tour (Lesson 6.2) and the four incidents of Case Study 3.

const NGINX: UnitDef = {
  name: 'nginx.service',
  kind: 'service',
  path: '/usr/lib/systemd/system/nginx.service',
  wantedBy: 'multi-user.target',
}
const APACHE: UnitDef = {
  name: 'apache2.service',
  kind: 'service',
  path: '/usr/lib/systemd/system/apache2.service',
  wantedBy: 'multi-user.target',
}
const CUPS: UnitDef = {
  name: 'cups.service',
  kind: 'service',
  path: '/usr/lib/systemd/system/cups.service',
  wantedBy: 'multi-user.target',
}
const CUPS_SOCKET: UnitDef = {
  name: 'cups.socket',
  kind: 'socket',
  path: '/usr/lib/systemd/system/cups.socket',
  wantedBy: 'sockets.target',
  activates: 'cups.service',
}
const CUPS_PATH: UnitDef = {
  name: 'cups.path',
  kind: 'path',
  path: '/usr/lib/systemd/system/cups.path',
  wantedBy: 'paths.target',
  activates: 'cups.service',
}
const MYAPP: UnitDef = {
  name: 'myapp.service',
  kind: 'service',
  path: '/etc/systemd/system/myapp.service',
  wantedBy: 'multi-user.target',
  env: ['LOG_LEVEL=info', 'LOG_LEVEL=debug'],
}
const BACKUP_TIMER: UnitDef = {
  name: 'backup.timer',
  kind: 'timer',
  path: '/etc/systemd/system/backup.timer',
  wantedBy: 'timers.target',
  activates: 'backup.service',
}
const BACKUP: UnitDef = {
  name: 'backup.service',
  kind: 'service',
  path: '/etc/systemd/system/backup.service',
  wantedBy: null,
  oneshot: true,
}

export function makeWorld(units: UnitDef[], init: Record<string, Partial<UnitState>>): World {
  const state: Record<string, UnitState> = {}
  for (const u of units) {
    const i = init[u.name] ?? {}
    const active = i.active ?? 'inactive'
    state[u.name] = {
      active,
      wantsLink: i.wantsLink ?? false,
      masked: i.masked ?? false,
      fault: i.fault ?? null,
      disk: i.disk ?? 0,
      loaded: i.loaded ?? 0,
      running: i.running ?? (active === 'active' ? 0 : null),
    }
  }
  return { units, state }
}

const sc = (verb: Verb, ...units: string[]): Command => ({ type: 'systemctl', verb, units })
const ev = (event: EventKind, unit?: string): Command => ({ type: 'event', event, unit })

export interface Scenario {
  id: string
  label: string
  why: string
  focus: string
  world: World
  script: Command[]
}

export const SCENARIOS: Scenario[] = [
  {
    id: 'tour',
    label: 'Tour: stop, disable, mask',
    why: 'Lesson 6.2 in one run. stop acts on now and comes back at boot; disable removes the boot link but a manual or dependency start still works; mask blocks every route until unmask.',
    focus: 'nginx.service',
    world: makeWorld([NGINX], { 'nginx.service': { active: 'active', wantsLink: true } }),
    script: [
      sc('stop', 'nginx.service'),
      ev('reboot'),
      sc('disable', 'nginx.service'),
      ev('reboot'),
      sc('start', 'nginx.service'),
      sc('stop', 'nginx.service'),
      ev('wanted-by', 'nginx.service'),
      sc('mask', 'nginx.service'),
      sc('stop', 'nginx.service'),
      sc('start', 'nginx.service'),
      ev('required-by', 'nginx.service'),
      sc('unmask', 'nginx.service'),
      sc('enable --now', 'nginx.service'),
    ],
  },
  {
    id: 'incident-1',
    label: 'Incident 1: enabled, not running',
    why: 'Case Study 3, incident 1. Enabled only means it starts at boot. Boot tried, and the start failed (here: port 80 is already in use, one of the typical causes). Look at status and the journal, fix the cause, start it.',
    focus: 'nginx.service',
    world: makeWorld([NGINX], {
      'nginx.service': { active: 'active', wantsLink: true, fault: 'port 80 is already in use' },
    }),
    script: [
      ev('reboot'),
      sc('is-enabled', 'nginx.service'),
      sc('is-active', 'nginx.service'),
      sc('status', 'nginx.service'),
      sc('journal', 'nginx.service'),
      ev('fix', 'nginx.service'),
      sc('start', 'nginx.service'),
      sc('status', 'nginx.service'),
    ],
  },
  {
    id: 'incident-2',
    label: 'Incident 2: cups came back',
    why: 'Case Study 3, incident 2. stop and disable on cups.service leave cups.socket and cups.path listening, so a print request starts the service again. The fix: disable --now the socket and path too, or mask the service.',
    focus: 'cups.service',
    world: makeWorld([CUPS, CUPS_SOCKET, CUPS_PATH], {
      'cups.service': { active: 'active', wantsLink: true },
      'cups.socket': { active: 'active', wantsLink: true },
      'cups.path': { active: 'active', wantsLink: true },
    }),
    script: [
      sc('stop', 'cups.service'),
      sc('disable', 'cups.service'),
      ev('trigger', 'cups.socket'),
      sc('is-active', 'cups.service'),
      sc('disable --now', 'cups.socket', 'cups.path', 'cups.service'),
      ev('trigger', 'cups.socket'),
      ev('reboot'),
    ],
  },
  {
    id: 'incident-3',
    label: 'Incident 3: masked apache2',
    why: 'Case Study 3, incident 3. mask links apache2.service to /dev/null, so a manual start, a dependency and the boot link all fail with "unit is masked". unmask reverses it.',
    focus: 'apache2.service',
    world: makeWorld([APACHE], { 'apache2.service': { active: 'inactive', wantsLink: true } }),
    script: [
      sc('mask', 'apache2.service'),
      sc('start', 'apache2.service'),
      ev('wanted-by', 'apache2.service'),
      ev('reboot'),
      sc('enable', 'apache2.service'),
      sc('is-enabled', 'apache2.service'),
      sc('unmask', 'apache2.service'),
      sc('is-enabled', 'apache2.service'),
    ],
  },
  {
    id: 'incident-4',
    label: 'Incident 4: edited, no change',
    why: 'Case Study 3, incident 4. systemd keeps unit files in memory: after an edit it needs daemon-reload, and the running service needs a restart, because daemon-reload restarts nothing.',
    focus: 'myapp.service',
    world: makeWorld([MYAPP], { 'myapp.service': { active: 'active', wantsLink: true } }),
    script: [
      ev('edit', 'myapp.service'),
      sc('status', 'myapp.service'),
      sc('restart', 'myapp.service'),
      sc('daemon-reload'),
      sc('show-env', 'myapp.service'),
      sc('restart', 'myapp.service'),
    ],
  },
  {
    id: 'timer',
    label: 'Static unit and a timer',
    why: 'From Lesson 6.3: backup.service has no [Install] section, so it is static and cannot be enabled. backup.timer is what is enabled, and it starts the one-shot service on schedule.',
    focus: 'backup.service',
    world: makeWorld([BACKUP_TIMER, BACKUP], { 'backup.timer': { active: 'active', wantsLink: true } }),
    script: [
      sc('is-enabled', 'backup.service'),
      ev('trigger', 'backup.timer'),
      sc('enable', 'backup.service'),
      sc('disable --now', 'backup.timer'),
      ev('trigger', 'backup.timer'),
    ],
  },
]

/** The systemctl verbs offered as buttons. */
export const VERBS: { verb: Verb; hint: string }[] = [
  { verb: 'start', hint: 'Start now' },
  { verb: 'stop', hint: 'Stop now. No files change' },
  { verb: 'restart', hint: 'Stop, then start' },
  { verb: 'enable', hint: 'Create the .wants link' },
  { verb: 'disable', hint: 'Remove the .wants link' },
  { verb: 'enable --now', hint: 'enable, then start' },
  { verb: 'disable --now', hint: 'disable, then stop' },
  { verb: 'mask', hint: 'Link to /dev/null' },
  { verb: 'mask --now', hint: 'mask, then stop' },
  { verb: 'unmask', hint: 'Remove the /dev/null link' },
  { verb: 'daemon-reload', hint: 'Reread unit files. Restarts nothing' },
]

export const QUERIES: Verb[] = ['is-active', 'is-enabled', 'status', 'journal', 'show-env']

/** Events that can happen to this unit in this world (buttons under "Things that happen"). */
export function eventsFor(w: World, name: string): EventKind[] {
  const d = unitDef(w, name)
  const s = unitState(w, name)
  const out: EventKind[] = ['reboot']
  if (d.kind === 'service' && s.active === 'active') out.push('crash')
  if (d.activates) out.push('trigger')
  if (d.kind === 'service') out.push('wanted-by', 'required-by')
  if (d.env && s.disk < d.env.length - 1) out.push('edit')
  if (s.fault) out.push('fix')
  return out
}
