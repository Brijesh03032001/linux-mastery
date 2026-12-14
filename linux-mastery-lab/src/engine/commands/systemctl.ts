// systemctl, journalctl and dmesg with systemd 249 wording.
import { register, type Ctx } from './ctx'
import type { Unit } from '../types'
import { ROOT } from '../vfs'
import { C, journalDate, sdDate, sdRelative, simNote } from '../util'
import { normalizeUnit } from '../systemd'

const SYSV_INSTALL = '/lib/systemd/systemd-sysv-install'

function canManage(c: Ctx, verb: string, units: string[]): boolean {
  if (c.cred.uid === 0) return true
  const what = ['enable', 'disable', 'mask', 'unmask', 'daemon-reload'].includes(verb)
  if (verb === 'daemon-reload') c.err('Failed to reload daemon: Interactive authentication required.\n')
  else if (what) c.err(`Failed to ${verb} unit: Interactive authentication required.\n`)
  else
    for (const u of units)
      c.err(
        `Failed to ${verb} ${normalizeUnit(u)}: Interactive authentication required.\nSee system logs and 'systemctl status ${normalizeUnit(u)}' for details.\n`,
      )
  return false
}

function ensureDir(c: Ctx, path: string) {
  c.m.vfs.ensureDir(path)
}

function symlink(c: Ctx, path: string, target: string) {
  const vfs = c.m.vfs
  const { dir, name } = vfs.resolveParent(path, vfs.rootId(), ROOT)
  const d = vfs.get(dir)
  if (d.entries?.has(name)) vfs.unlinkEntry(dir, name)
  const n = vfs.createIn(dir, name, 'symlink', 0o777, ROOT)
  n.target = target
  n.size = target.length
}

function unlinkPath(c: Ctx, path: string) {
  const vfs = c.m.vfs
  const { dir, name } = vfs.resolveParent(path, vfs.rootId(), ROOT)
  vfs.unlinkEntry(dir, name)
}

function warnChanged(c: Ctx, u: Unit) {
  if (c.m.systemd.needsReload(u))
    c.err(
      `Warning: The unit file, source configuration file or drop-ins of ${u.name} changed on disk. Run 'systemctl daemon-reload' to reload units.\n`,
    )
}

function startUnits(c: Ctx, names: string[], verb: 'start' | 'restart'): number {
  const sd = c.m.systemd
  let status = 0
  for (const raw of names) {
    const name = normalizeUnit(raw)
    const u = sd.get(name)
    if (u) warnChanged(c, u)
    if (verb === 'restart' && u && u.active === 'active') sd.stop(name)
    const r = sd.start(name)
    if (r.ok) continue
    status = r.kind === 'notfound' ? 5 : 1
    if (r.kind === 'failed')
      c.err(
        `Job for ${name} failed because the control process exited with error code.\nSee "systemctl status ${name}" and "journalctl -xeu ${name}" for details.\n`,
      )
    else c.err(`Failed to ${verb} ${name}: ${r.error}\n`)
  }
  return status
}

function stopUnits(c: Ctx, names: string[]): number {
  const sd = c.m.systemd
  let status = 0
  for (const raw of names) {
    const name = normalizeUnit(raw)
    const u = sd.get(name)
    if (!u) {
      c.err(`Failed to stop ${name}: Unit ${name} not loaded.\n`)
      status = 5
      continue
    }
    warnChanged(c, u)
    sd.stop(name)
    const trig = sd.triggersOf(name)
    if (trig.length)
      c.err(
        `Warning: Stopping ${name}, but it can still be activated by:\n${trig.map((t) => `  ${t}\n`).join('')}`,
      )
  }
  return status
}

/** Units named on the command line plus everything listed in their Also= (systemctl follows it). */
function withAlso(c: Ctx, names: string[]): string[] {
  const out: string[] = []
  const add = (n: string) => {
    const name = normalizeUnit(n)
    if (out.includes(name)) return
    out.push(name)
    const info = c.m.systemd.locate(name)
    if (info.path && !info.masked) for (const a of c.m.systemd.parse(info, name).also) add(a)
  }
  names.forEach(add)
  return out
}

function enable(c: Ctx, names: string[], now: boolean): number {
  const sd = c.m.systemd
  let status = 0
  for (const raw of withAlso(c, names)) {
    const name = normalizeUnit(raw)
    const info = sd.locate(name)
    if (info.masked) {
      c.err(`Failed to enable unit: Unit file ${info.maskPath} is masked.\n`)
      status = 1
      continue
    }
    if (!info.path) {
      c.err(`Failed to enable unit: Unit file ${name} does not exist.\n`)
      status = 1
      continue
    }
    const parsed = sd.parse(info, name)
    const u = sd.get(name)
    if (u?.sysv)
      c.err(
        `Synchronizing state of ${name} with SysV service script with ${SYSV_INSTALL}.\nExecuting: ${SYSV_INSTALL} enable ${name.replace(/\.service$/, '')}\n`,
      )
    if (!parsed.hasInstall) {
      c.err(
        simNote(
          `${name} has no [Install] section, so systemctl would print its "not meant to be enabled" explanation`,
        ),
      )
      continue
    }
    for (const target of parsed.wantedBy) {
      const dir = `/etc/systemd/system/${target}.wants`
      const link = `${dir}/${name}`
      const existing = c.m.vfs.tryResolve(link, c.m.vfs.rootId(), ROOT, false)
      if (existing !== null) continue
      ensureDir(c, dir)
      symlink(c, link, info.path)
      c.err(`Created symlink ${link} → ${info.path}.\n`)
    }
  }
  sd.reloadAll()
  if (now && status === 0) return startUnits(c, names, 'start')
  return status
}

function disable(c: Ctx, names: string[], now: boolean): number {
  const sd = c.m.systemd
  for (const raw of withAlso(c, names)) {
    const name = normalizeUnit(raw)
    const info = sd.locate(name)
    if (!info.path && !sd.wantsLinks(name).length) {
      c.err(`Failed to disable unit: Unit file ${name} does not exist.\n`)
      return 1
    }
    const u = sd.get(name)
    if (u?.sysv)
      c.err(
        `Synchronizing state of ${name} with SysV service script with ${SYSV_INSTALL}.\nExecuting: ${SYSV_INSTALL} disable ${name.replace(/\.service$/, '')}\n`,
      )
    for (const link of sd.wantsLinks(name)) {
      unlinkPath(c, link)
      c.err(`Removed ${link}.\n`)
    }
  }
  sd.reloadAll()
  if (now) return stopUnits(c, names)
  return 0
}

function mask(c: Ctx, names: string[], now: boolean): number {
  const sd = c.m.systemd
  let status = 0
  for (const raw of names) {
    const name = normalizeUnit(raw)
    const path = `/etc/systemd/system/${name}`
    const lid = c.m.vfs.tryResolve(path, c.m.vfs.rootId(), ROOT, false)
    if (lid !== null) {
      const n = c.m.vfs.get(lid)
      if (n.type === 'symlink' && n.target === '/dev/null') continue
      if (n.type === 'file') {
        c.err(`Failed to mask unit: File ${path} already exists.\n`)
        status = 1
        continue
      }
    }
    if (!sd.locate(name).path) {
      c.err(`Failed to mask unit: Unit file ${name} does not exist.\n`)
      status = 1
      continue
    }
    symlink(c, path, '/dev/null')
    c.err(`Created symlink ${path} → /dev/null.\n`)
  }
  sd.reloadAll()
  if (now) stopUnits(c, names)
  return status
}

function unmask(c: Ctx, names: string[]): number {
  const sd = c.m.systemd
  for (const raw of names) {
    const name = normalizeUnit(raw)
    for (const dir of ['/etc/systemd/system', '/run/systemd/system']) {
      const path = `${dir}/${name}`
      const lid = c.m.vfs.tryResolve(path, c.m.vfs.rootId(), ROOT, false)
      if (lid === null) continue
      const n = c.m.vfs.get(lid)
      if (n.type === 'symlink' && n.target === '/dev/null') {
        unlinkPath(c, path)
        c.err(`Removed ${path}.\n`)
      }
    }
  }
  sd.reloadAll()
  return 0
}

function dot(u: Unit, color: boolean): string {
  if (u.active === 'failed') return color ? `${C.boldRed}×${C.reset}` : '×'
  if (u.active === 'active') return color ? `${C.boldGreen}●${C.reset}` : '●'
  return '○'
}

function status(c: Ctx, names: string[]): number {
  const sd = c.m.systemd
  const now = c.m.s.clock
  const color = c.tty
  let rc = 0
  let first = true
  const list = names.length ? names : ['__system__']
  for (const raw of list) {
    if (raw === '__system__') {
      const failed = [...c.m.s.units.values()].filter((u) => u.active === 'failed').length
      c.out(
        `${dot({ active: failed ? 'failed' : 'active' } as Unit, color)} ${c.m.s.hostname}\n    State: ${failed ? `${color ? C.boldRed : ''}degraded${color ? C.reset : ''}` : 'running'}\n     Jobs: 0 queued\n   Failed: ${failed} units\n    Since: ${sdDate(c.m.s.bootTime)}; ${sdRelative(now - c.m.s.bootTime)}\n   CGroup: /\n`,
      )
      continue
    }
    const name = normalizeUnit(raw)
    const u = sd.get(name)
    if (!first) c.out('\n')
    first = false
    if (!u) {
      c.err(`Unit ${name} could not be found.\n`)
      rc = 4
      continue
    }
    const L = u.loaded
    if (!L || L.masked) {
      c.out(
        `${dot(u, color)} ${name}\n     Loaded: masked (Reason: Unit ${name} is masked.)\n     Active: ${u.active === 'active' ? `${color ? C.boldGreen : ''}active (${u.sub})${color ? C.reset : ''} since ${sdDate(u.since)}; ${sdRelative(now - u.since)}` : 'inactive (dead)'}\n`,
      )
      rc = u.active === 'active' ? 0 : 3
      continue
    }
    const enabled = sd.enabledState(name)
    const preset =
      name.endsWith('.service') || name.endsWith('.socket') || name.endsWith('.path')
        ? '; vendor preset: enabled'
        : ''
    let active: string
    if (u.active === 'active')
      active = `${color ? C.boldGreen : ''}active (${u.sub})${color ? C.reset : ''} since ${sdDate(u.since)}; ${sdRelative(now - u.since)}`
    else if (u.active === 'failed')
      active = `${color ? C.boldRed : ''}failed${color ? C.reset : ''} (Result: ${u.result}) since ${sdDate(u.since)}; ${sdRelative(now - u.since)}`
    else
      active = u.since
        ? `inactive (dead) since ${sdDate(u.since)}; ${sdRelative(now - u.since)}`
        : 'inactive (dead)'
    let out = `${dot(u, color)} ${name} - ${L.description}\n     Loaded: loaded (${L.path}; ${enabled}${preset})\n`
    const trig = sd.triggersOf(name)
    if (trig.length)
      out += `TriggeredBy: ${trig.map((t, i) => `${i ? '             ' : ''}${dot(sd.get(t) as Unit, color)} ${t}`).join('\n')}\n`
    out += `     Active: ${active}\n`
    if (L.triggers.length)
      out += `   Triggers: ${L.triggers.map((t) => `${dot(sd.get(t) ?? ({ active: 'inactive' } as Unit), color)} ${t}`).join('\n             ')}\n`
    if (L.docs.length) out += `       Docs: ${L.docs.join('\n             ')}\n`
    if (L.listen.length)
      out += `     Listen: ${L.listen.map((l) => `${l} (Stream)`).join('\n             ')}\n`
    if (u.lastProcess) {
      const st = u.lastProcess.status
      out += `    Process: ${u.lastProcess.pid} ${u.lastProcess.line} (${color && st.includes('FAILURE') ? `${C.boldRed}${st}${C.reset}` : st})\n`
    }
    if (u.mainPid) {
      const p = c.m.proc(u.mainPid)
      out += `   Main PID: ${u.mainPid} (${p?.comm ?? 'unknown'})\n`
    }
    c.out(out)
    const entries = c.m.s.journal.filter(
      (e) => e.unit === name || (e.pid !== undefined && u.pids.includes(e.pid)),
    )
    const tail = entries.slice(-10)
    if (tail.length && (c.cred.uid === 0 || c.cred.groups.some((g) => g === 4 || g === 101))) {
      c.out('\n' + tail.map((e) => journalLine(c, e, color)).join(''))
    } else if (tail.length) {
      c.out(`\n${simNote('journal lines are only shown to root and members of adm or systemd-journal')}`)
    }
    if (sd.needsReload(u))
      c.err(
        `Warning: The unit file, source configuration file or drop-ins of ${name} changed on disk. Run 'systemctl daemon-reload' to reload units.\n`,
      )
    rc = u.active === 'active' ? 0 : 3
  }
  return rc
}

function journalLine(
  c: Ctx,
  e: { time: number; ident: string; pid?: number; message: string; priority: number },
  color: boolean,
) {
  const line = `${journalDate(e.time)} ${c.m.s.hostname} ${e.ident}${e.pid !== undefined ? `[${e.pid}]` : ''}: ${e.message}`
  if (!color) return line + '\n'
  if (e.priority <= 3) return `${C.boldRed}${line}${C.reset}\n`
  if (e.priority === 4) return `${C.bold}${C.yellow}${line}${C.reset}\n`
  if (e.priority === 5) return `${C.bold}${line}${C.reset}\n`
  return line + '\n'
}

function listUnits(c: Ctx, failedOnly: boolean, all: boolean, type: string | null): number {
  const sd = c.m.systemd
  for (const n of c.m.s.units.keys()) sd.get(n)
  let units = [...c.m.s.units.values()].filter((u) =>
    u.loaded && !u.loaded.masked ? true : u.active !== 'inactive',
  )
  if (failedOnly) units = units.filter((u) => u.active === 'failed')
  else if (!all) units = units.filter((u) => u.active !== 'inactive')
  if (type) units = units.filter((u) => u.name.endsWith(`.${type}`))
  units.sort((a, b) => (a.name < b.name ? -1 : 1))
  const rows = units.map((u) => ({
    mark: u.active === 'failed' ? (c.tty ? `${C.boldRed}●${C.reset}` : '●') : ' ',
    unit: u.name,
    load: u.loaded?.masked ? 'masked' : 'loaded',
    active: u.active,
    sub: u.sub,
    desc: u.loaded?.description ?? u.name,
  }))
  const w = (k: 'unit' | 'load' | 'active' | 'sub', head: string) =>
    Math.max(head.length, ...rows.map((r) => r[k].length))
  const wu = w('unit', 'UNIT')
  const wl = w('load', 'LOAD')
  const wa = w('active', 'ACTIVE')
  const ws = w('sub', 'SUB')
  let out = `  ${'UNIT'.padEnd(wu)} ${'LOAD'.padEnd(wl)} ${'ACTIVE'.padEnd(wa)} ${'SUB'.padEnd(ws)} DESCRIPTION\n`
  for (const r of rows) {
    const act =
      c.tty && r.active === 'failed' ? `${C.boldRed}${r.active.padEnd(wa)}${C.reset}` : r.active.padEnd(wa)
    const sub = c.tty && r.sub === 'failed' ? `${C.boldRed}${r.sub.padEnd(ws)}${C.reset}` : r.sub.padEnd(ws)
    out += `${r.mark} ${r.unit.padEnd(wu)} ${r.load.padEnd(wl)} ${act} ${sub} ${r.desc}\n`
  }
  if (rows.length)
    out +=
      '\nLOAD   = Reflects whether the unit definition was properly loaded.\nACTIVE = The high-level unit activation state, i.e. generalization of SUB.\nSUB    = The low-level unit activation state, values depend on unit type.\n'
  if (failedOnly) out += `${rows.length} loaded units listed.\n`
  else if (all)
    out += `${rows.length} loaded units listed.\nTo show all installed unit files use 'systemctl list-unit-files'.\n`
  else
    out += `${rows.length} loaded units listed. Pass --all to see loaded but inactive units, too.\nTo show all installed unit files use 'systemctl list-unit-files'.\n`
  c.out(out)
  c.err(simNote('only the units this lab models are listed'))
  return 0
}

function listUnitFiles(c: Ctx, state: string | null): number {
  const sd = c.m.systemd
  const names = new Set<string>()
  for (const dir of ['/etc/systemd/system', '/lib/systemd/system']) {
    const id = c.m.vfs.tryResolve(dir, c.m.vfs.rootId(), ROOT)
    if (id === null) continue
    for (const n of c.m.vfs.names(c.m.vfs.get(id)))
      if (/\.(service|socket|path|timer|target)$/.test(n)) names.add(n)
  }
  let rows = [...names]
    .sort()
    .map((n) => ({ unit: n, state: sd.enabledState(n), preset: n.endsWith('.target') ? '-' : 'enabled' }))
  if (state) rows = rows.filter((r) => state.split(',').includes(r.state))
  const wu = Math.max('UNIT FILE'.length, ...rows.map((r) => r.unit.length))
  const ws = Math.max('STATE'.length, ...rows.map((r) => r.state.length))
  let out = `${'UNIT FILE'.padEnd(wu)} ${'STATE'.padEnd(ws)} VENDOR PRESET\n`
  for (const r of rows) {
    const st = c.tty
      ? r.state === 'enabled'
        ? `${C.boldGreen}${r.state.padEnd(ws)}${C.reset}`
        : r.state === 'masked' || r.state === 'disabled'
          ? `${C.boldRed}${r.state.padEnd(ws)}${C.reset}`
          : r.state.padEnd(ws)
      : r.state.padEnd(ws)
    out += `${r.unit.padEnd(wu)} ${st} ${r.preset}\n`
  }
  out += `\n${rows.length} unit files listed.\n`
  c.out(out)
  return 0
}

function show(c: Ctx, names: string[], props: string[]): number {
  const sd = c.m.systemd
  for (const raw of names) {
    const u = sd.get(normalizeUnit(raw))
    const all: Record<string, string> = u
      ? {
          Id: u.name,
          Description: u.loaded?.description ?? '',
          LoadState: u.loaded?.masked ? 'masked' : 'loaded',
          ActiveState: u.active,
          SubState: u.sub,
          UnitFileState: sd.enabledState(u.name),
          FragmentPath: u.loaded?.masked ? '' : (u.loaded?.path ?? ''),
          MainPID: String(u.mainPid ?? 0),
          NeedDaemonReload: sd.needsReload(u) ? 'yes' : 'no',
          Environment: Object.entries(u.loaded?.env ?? {})
            .map(([k, v]) => `${k}=${v}`)
            .join(' '),
          User: u.loaded?.user === 'root' ? '' : (u.loaded?.user ?? ''),
          Result: u.result,
        }
      : {
          Id: normalizeUnit(raw),
          LoadState: 'not-found',
          ActiveState: 'inactive',
          SubState: 'dead',
          UnitFileState: '',
        }
    const keys = props.length ? props : Object.keys(all)
    for (const k of keys) if (all[k] !== undefined) c.out(`${k}=${all[k]}\n`)
  }
  return 0
}

function catUnit(c: Ctx, names: string[]): number {
  const sd = c.m.systemd
  let rc = 0
  names.forEach((raw, i) => {
    const name = normalizeUnit(raw)
    const info = sd.locate(name)
    if (info.masked) {
      c.err(`Unit ${name} is masked.\n`)
      rc = 1
      return
    }
    if (!info.path) {
      c.err(`No files found for ${name}.\n`)
      rc = 1
      return
    }
    c.out(
      `${i ? '\n' : ''}${c.tty ? C.bold + C.blue : ''}# ${info.path}${c.tty ? C.reset : ''}\n${info.content}${info.content.endsWith('\n') ? '' : '\n'}`,
    )
  })
  return rc
}

function systemctl(c: Ctx): number {
  const raw = c.argv.slice(1)
  const flags = new Set<string>()
  const words: string[] = []
  let state: string | null = null
  let type: string | null = null
  const props: string[] = []
  for (let i = 0; i < raw.length; i++) {
    const a = raw[i] as string
    if (a === '--now') flags.add('now')
    else if (a === '--failed') flags.add('failed')
    else if (a === '--all' || a === '-a') flags.add('all')
    else if (
      a === '--no-pager' ||
      a === '-l' ||
      a === '--full' ||
      a === '--no-legend' ||
      a === '-q' ||
      a === '--quiet' ||
      a === '--system'
    )
      continue
    else if (a.startsWith('--state=')) state = a.slice(8)
    else if (a.startsWith('--type=') || a === '-t')
      type = a.startsWith('-t') ? (raw[++i] ?? null) : a.slice(7)
    else if (a === '-p' || a === '--property') props.push(...(raw[++i] ?? '').split(','))
    else if (a.startsWith('--property=')) props.push(...a.slice(11).split(','))
    else if (a === '--runtime') flags.add('runtime')
    else if (a.startsWith('-')) {
      c.err(`systemctl: unrecognized option '${a}'\n`)
      return 1
    } else words.push(a)
  }
  const verb = words[0] ?? 'list-units'
  const units = words.slice(1)
  const sd = c.m.systemd
  const needUnits = [
    'start',
    'stop',
    'restart',
    'reload',
    'enable',
    'disable',
    'mask',
    'unmask',
    'is-active',
    'is-enabled',
    'is-failed',
    'cat',
    'try-restart',
    'reload-or-restart',
  ]
  if (needUnits.includes(verb) && !units.length) {
    c.err(`Too few arguments.\n`)
    return 1
  }
  switch (verb) {
    case 'start':
    case 'restart':
    case 'try-restart':
    case 'reload-or-restart':
      if (!canManage(c, verb === 'start' ? 'start' : 'restart', units)) return 1
      return startUnits(c, units, verb === 'start' ? 'start' : 'restart')
    case 'stop':
      if (!canManage(c, 'stop', units)) return 1
      return stopUnits(c, units)
    case 'reload': {
      if (!canManage(c, 'reload', units)) return 1
      let rc = 0
      for (const raw2 of units) {
        const name = normalizeUnit(raw2)
        const u = sd.get(name)
        if (!u) {
          c.err(`Failed to reload ${name}: Unit ${name} not found.\n`)
          rc = 5
          continue
        }
        if (!u.loaded?.execReload) {
          c.err(`Failed to reload ${name}: Job type reload is not applicable for unit ${name}.\n`)
          rc = 1
          continue
        }
        if (u.active !== 'active') {
          c.err(simNote(`${name} is not active, so there is nothing to reload`))
          rc = 1
          continue
        }
        sd.journal({ ident: 'systemd', pid: 1, unit: name, message: `Reloading ${u.loaded.description}...` })
        sd.journal({ ident: 'systemd', pid: 1, unit: name, message: `Reloaded ${u.loaded.description}.` })
      }
      return rc
    }
    case 'enable':
      if (!canManage(c, 'enable', units)) return 1
      return enable(c, units, flags.has('now'))
    case 'disable':
      if (!canManage(c, 'disable', units)) return 1
      return disable(c, units, flags.has('now'))
    case 'mask':
      if (!canManage(c, 'mask', units)) return 1
      return mask(c, units, flags.has('now'))
    case 'unmask':
      if (!canManage(c, 'unmask', units)) return 1
      return unmask(c, units)
    case 'daemon-reload':
      if (!canManage(c, 'daemon-reload', [])) return 1
      sd.reloadAll()
      return 0
    case 'status':
      return status(c, units)
    case 'is-active': {
      let rc = 3
      for (const raw2 of units) {
        const u = sd.get(normalizeUnit(raw2))
        const st = u ? u.active : 'inactive'
        c.out(`${st}\n`)
        if (st === 'active') rc = 0
      }
      return rc
    }
    case 'is-failed': {
      let rc = 1
      for (const raw2 of units) {
        const u = sd.get(normalizeUnit(raw2))
        c.out(`${u ? u.active : 'inactive'}\n`)
        if (u?.active === 'failed') rc = 0
      }
      return rc
    }
    case 'is-enabled': {
      let rc = 1
      for (const raw2 of units) {
        const st = sd.enabledState(raw2)
        if (st === 'not-found') {
          c.err(`Failed to get unit file state for ${normalizeUnit(raw2)}: No such file or directory\n`)
          continue
        }
        c.out(`${st}\n`)
        if (st === 'enabled' || st === 'static' || st === 'indirect') rc = 0
      }
      return rc
    }
    case 'list-units':
      return listUnits(c, flags.has('failed') || state === 'failed', flags.has('all'), type)
    case 'list-unit-files':
      return listUnitFiles(c, state)
    case 'show':
      return show(c, units, props)
    case 'cat':
      return catUnit(c, units)
    case 'reset-failed':
      for (const u of c.m.s.units.values())
        if (u.active === 'failed' && (!units.length || units.map(normalizeUnit).includes(u.name))) {
          u.active = 'inactive'
          u.sub = 'dead'
        }
      return 0
    case 'get-default':
      c.out('graphical.target\n')
      return 0
    case 'edit':
      c.err(
        simNote(
          'systemctl edit opens an editor for a drop-in; drop-ins are not modelled. Edit the unit in the Files panel, then daemon-reload',
        ),
      )
      return 1
    case 'list-dependencies':
    case 'list-sockets':
    case 'list-timers':
      c.err(simNote(`systemctl ${verb} is not modelled in this lab`))
      return 1
  }
  c.err(`Unknown command verb ${verb}.\n`)
  return 1
}

function journalctl(c: Ctx): number {
  const raw = c.argv.slice(1)
  const units: string[] = []
  let lines: number | null = null
  let prio: number | null = null
  let kernel = false
  let reverse = false
  let follow = false
  let quiet = false
  let sinceNote = false
  let previousBoot = false
  const PRIOS: Record<string, number> = {
    emerg: 0,
    alert: 1,
    crit: 2,
    err: 3,
    warning: 4,
    notice: 5,
    info: 6,
    debug: 7,
  }
  for (let i = 0; i < raw.length; i++) {
    const a = raw[i] as string
    if (a === '-u' || a === '--unit') units.push(normalizeUnit(raw[++i] ?? ''))
    else if (a.startsWith('--unit=')) units.push(normalizeUnit(a.slice(7)))
    else if (/^-u.+/.test(a)) units.push(normalizeUnit(a.slice(2)))
    else if (a === '-n' || a === '--lines') lines = Number(raw[++i] ?? 10)
    else if (/^-n\d+$/.test(a)) lines = Number(a.slice(2))
    else if (a.startsWith('--lines=')) lines = Number(a.slice(8))
    else if (a === '-p' || a === '--priority') {
      const v = raw[++i] ?? ''
      prio = PRIOS[v] ?? Number(v)
    } else if (a === '-k' || a === '--dmesg') kernel = true
    else if (a === '-r' || a === '--reverse') reverse = true
    else if (a === '-f' || a === '--follow') follow = true
    else if (a === '-e' || a === '--pager-end') lines ??= 1000
    else if (a === '-q' || a === '--quiet') quiet = true
    else if (a === '--since' || a === '--until' || a === '-S' || a === '-U') {
      i++
      sinceNote = true
    } else if (a.startsWith('--since=') || a.startsWith('--until=')) sinceNote = true
    else if (/^-[xeb]+$/.test(a) || a === '--boot' || a === '--no-pager' || a === '--catalog') {
      if (/^-[xb]*e[xb]*$/.test(a)) lines ??= 1000
      if ((a.includes('b') || a === '--boot') && /^-?\d+$/.test(raw[i + 1] ?? '')) {
        if (Number(raw[i + 1]) < 0) previousBoot = true
        i++
      }
    } else if (/^-[xeubq]+$/.test(a)) continue
    else {
      c.err(`journalctl: unrecognized option '${a}'\n`)
      return 1
    }
  }
  const privileged = c.cred.uid === 0 || c.cred.groups.some((g) => g === 4 || g === 101)
  let entries = c.m.s.journal
  if (!privileged) {
    if (!quiet)
      c.err(
        "Hint: You are currently not seeing messages from other users and the system.\n      Users in groups 'adm', 'systemd-journal' can see all messages.\n      Pass -q to turn off this notice.\n",
      )
    entries = []
  }
  if (units.length) entries = entries.filter((e) => e.unit !== undefined && units.includes(e.unit))
  if (kernel) entries = entries.filter((e) => e.kernel)
  if (prio !== null) entries = entries.filter((e) => e.priority <= (prio as number))
  if (lines !== null) entries = entries.slice(-lines)
  if (reverse) entries = [...entries].reverse()
  if (previousBoot) {
    c.err(simNote('this lab’s journal holds only the current boot'))
    return 1
  }
  if (sinceNote) c.err(simNote('--since and --until are not modelled; showing every entry'))
  const all = c.m.s.journal
  if (privileged && all.length && !quiet && lines !== 0) {
    c.out(
      `-- Journal begins at ${sdDate((all[0] as { time: number }).time)}, ends at ${sdDate((all[all.length - 1] as { time: number }).time)}. --\n`,
    )
  }
  if (!entries.length) {
    if (!quiet || privileged) c.out('-- No entries --\n')
  } else c.out(entries.map((e) => journalLine(c, e, c.tty)).join(''))
  if (follow) c.err(simNote('journalctl -f would keep following new entries; it stops here'))
  return 0
}

function dmesg(c: Ctx): number {
  if (c.cred.uid !== 0) {
    c.err('dmesg: read kernel buffer failed: Operation not permitted\n')
    return 1
  }
  const boot = c.m.s.bootTime
  for (const e of c.m.s.journal.filter((x) => x.kernel)) {
    const t = ((e.time - boot) / 1000).toFixed(6).padStart(12)
    c.out(`[${t}] ${e.message}\n`)
  }
  return 0
}

function service(c: Ctx): number {
  const [name, verb] = c.argv.slice(1)
  if (!name || !verb) {
    c.err('Usage: service < option > | --status-all | [ service_name [ command | --full-restart ] ]\n')
    return 1
  }
  return systemctl({ ...c, argv: ['systemctl', verb, name] })
}

register('systemctl', systemctl)
register('journalctl', journalctl)
register('dmesg', dmesg)
register('service', service, '/usr/sbin')
