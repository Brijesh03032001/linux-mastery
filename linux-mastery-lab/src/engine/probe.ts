// Probe: read-only questions lab checks ask about the final engine state.
import type { ProcProbe, Probe, ShellProbe, StatInfo, UnitProbe } from './lab-api'
import type { Machine } from './machine'
import type { Shell } from './types'
import { ROOT, type Cred, type Inode } from './vfs'
import { gname, loginGroups, uname, userByName } from './users'
import { normalizeUnit } from './systemd'
import { exportedEnv } from './shell/interp'

export function createProbe(m: Machine): Probe {
  const vfs = m.vfs
  const tryId = (path: string, follow: boolean) => vfs.tryResolve(path, vfs.rootId(), ROOT, follow)
  const statOf = (n: Inode): StatInfo => {
    const s: StatInfo = {
      type: n.type,
      mode: n.mode & 0o7777,
      uid: n.uid,
      gid: n.gid,
      owner: uname(vfs, n.uid),
      group: gname(vfs, n.gid),
      size: n.size,
      nlink: n.nlink,
      ino: n.ino,
      id: n.id,
      dev: n.dev,
    }
    if (n.target !== undefined) s.target = n.target
    return s
  }
  const shellProbe = (sh: Shell): ShellProbe => {
    const vars: Record<string, string> = {}
    for (const [k, v] of sh.vars) if (!v.unset) vars[k] = v.value
    return {
      user: sh.user,
      uid: sh.uid,
      cwd: sh.cwd,
      env: exportedEnv(sh),
      vars,
      groups: sh.groups.map((g) => gname(vfs, g)),
    }
  }
  const lookupIn = (mm: Machine, sh: Shell, cmd: string) => {
    const copy: Shell = { ...sh, hash: new Map() }
    const r = mm.interp.lookupPath(copy, cmd, sh.vars.get('PATH')?.value, mm.credOf(sh))
    return r && r.executable ? r.path : null
  }
  const freshLogin = (user: string): { mm: Machine; sh: Shell } | null => {
    if (!userByName(vfs, user)) return null
    const mm = m.clone()
    const sh = mm.makeLoginShell(user)
    return { mm, sh }
  }

  return {
    lstat(path) {
      const id = tryId(path, false)
      return id === null ? null : statOf(vfs.get(id))
    },
    stat(path) {
      const id = tryId(path, true)
      return id === null ? null : statOf(vfs.get(id))
    },
    exists(path) {
      return tryId(path, true) !== null
    },
    read(path) {
      const id = tryId(path, true)
      if (id === null) return null
      const n = vfs.get(id)
      return n.type === 'file' ? vfs.readContent(n) : null
    },
    readlink(path) {
      const id = tryId(path, false)
      if (id === null) return null
      const n = vfs.get(id)
      return n.type === 'symlink' ? (n.target ?? '') : null
    },
    realpath(path) {
      const id = tryId(path, true)
      return id === null ? null : vfs.pathOf(id)
    },
    list(path) {
      const id = tryId(path, true)
      if (id === null) return null
      const n = vfs.get(id)
      return n.type === 'dir' ? vfs.names(n).sort() : null
    },
    user(name) {
      const pw = userByName(vfs, name)
      if (!pw) return null
      return {
        uid: pw.uid,
        gid: pw.gid,
        home: pw.home,
        shell: pw.shell,
        groups: loginGroups(vfs, pw).map((g) => gname(vfs, g)),
      }
    },
    groupMembers(name) {
      const line = vfs
        .readContent(vfs.get(vfs.resolve('/etc/group', vfs.rootId(), ROOT)))
        .split('\n')
        .find((l) => l.split(':')[0] === name)
      if (!line) return null
      return (line.split(':')[3] ?? '').split(',').filter(Boolean)
    },
    unit(nameRaw) {
      const name = normalizeUnit(nameRaw)
      const u = m.systemd.get(name)
      if (!u) return null
      const p: UnitProbe = {
        name,
        load: !u.loaded ? 'not-found' : u.loaded.masked ? 'masked' : 'loaded',
        active: u.active,
        sub: u.sub,
        enabled: m.systemd.enabledState(name),
        needsReload: m.systemd.needsReload(u),
        mainPid: u.mainPid,
        loadedEnv: { ...(u.loaded?.env ?? {}) },
      }
      return p
    },
    processes(opts) {
      const out: ProcProbe[] = []
      for (const p of m.s.procs.values()) {
        if (!p.alive && !opts?.includeDead) continue
        const pr: ProcProbe = {
          pid: p.pid,
          ppid: p.ppid,
          user: uname(vfs, p.uid),
          command: p.comm,
          args: [...p.args],
          state: p.state,
          policy: p.policy,
          rtPriority: p.rtprio,
          nice: p.nice,
          env: { ...p.env },
          signals: [...p.signals],
          alive: p.alive,
        }
        if (p.killedBy !== undefined) pr.killedBy = p.killedBy
        out.push(pr)
      }
      return out.sort((a, b) => a.pid - b.pid)
    },
    loginShell() {
      return shellProbe(m.s.sessions[0] ?? m.top())
    },
    shell() {
      return shellProbe(m.top())
    },
    lookup(cmd, which = 'current') {
      const sh = which === 'login' ? (m.s.sessions[0] ?? m.top()) : m.top()
      return lookupIn(m, sh, cmd)
    },
    freshLoginEnv(user) {
      const r = freshLogin(user)
      return r ? exportedEnv(r.sh) : {}
    },
    freshLoginLookup(user, cmd) {
      const r = freshLogin(user)
      return r ? lookupIn(r.mm, r.sh, cmd) : null
    },
    canExecute(user, path) {
      const pw = userByName(vfs, user)
      if (!pw) return { ok: false, error: 'no such user' }
      const cred: Cred = { uid: pw.uid, gid: pw.gid, groups: loginGroups(vfs, pw) }
      let id: number
      try {
        id = vfs.resolve(path, vfs.rootId(), cred, true)
      } catch (e) {
        return { ok: false, error: (e as Error).message }
      }
      const n = vfs.get(id)
      if (n.type !== 'file') return { ok: false, error: 'not a regular file' }
      if (!vfs.can(cred, n, 1)) return { ok: false, error: 'Permission denied' }
      if (vfs.fs(n.dev).options.includes('noexec'))
        return { ok: false, error: 'Permission denied (noexec mount)' }
      const text = vfs.readContent(n)
      if (text.startsWith('#!')) {
        const interp =
          (text.split('\n')[0] as string)
            .slice(2)
            .replace(/^[ \t]+/, '')
            .split(/[ \t]/)[0] ?? ''
        const iid = vfs.tryResolve(interp, vfs.rootId(), cred, true)
        if (iid === null) return { ok: false, error: `bad interpreter ${JSON.stringify(interp)}` }
        if (!vfs.can(cred, n, 4)) return { ok: false, error: 'script not readable' }
      }
      return { ok: true }
    },
    mount(path) {
      const id = tryId(path, true)
      if (id === null) return null
      const f = vfs.fs(vfs.get(id).dev)
      return { target: vfs.mountTarget(f.dev), source: f.source, fstype: f.fstype, options: [...f.options] }
    },
    swaps() {
      return m.s.swaps.map((s) => ({ path: s.path, sizeBytes: s.sizeBytes }))
    },
    usage(path) {
      const id = tryId(path, true)
      if (id === null) return null
      const u = vfs.usage(vfs.get(id).dev)
      const percent = u.used + u.avail ? Math.ceil((u.used * 100) / (u.used + u.avail)) : 0
      return { sizeBytes: u.size, usedBytes: u.used, availBytes: u.avail, percent }
    },
    sysctl(key) {
      return m.s.sysctl.get(key) ?? null
    },
    deletedOpenFiles() {
      const out: string[] = []
      for (const n of m.s.vfs.inodes.values())
        if (n.type === 'file' && n.nlink <= 0 && m.isOpen(n.id)) out.push(n.lastPath ?? `inode ${n.ino}`)
      return out
    },
    remembered<T>(key: string) {
      return m.s.remembered.get(key) as T | undefined
    },
  }
}
