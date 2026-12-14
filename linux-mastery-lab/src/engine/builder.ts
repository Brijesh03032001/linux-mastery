// LabBuilder: how lab data files describe their starting state.
import type { FileOpts, LabBuilder, PackageSpec, ProcessSpec, UnitSpec, UserSpec } from './lab-api'
import type { Machine } from './machine'
import { signalNumber } from './machine'
import { ImageBuilder, installPreset } from './image'
import { ROOT } from './vfs'
import {
  addGroupLine,
  addPasswdLine,
  groupByName,
  groups as allGroups,
  nextId,
  passwd,
  setGroupMembers,
  userByName,
} from './users'
import { createHome } from './commands/users'
import { normalizeUnit } from './systemd'
import { FsError } from './util'

export class LabBuilderImpl implements LabBuilder {
  b: ImageBuilder
  private pendingEnv: [string, string, boolean][] = []
  private devSeq = 0x1b

  constructor(public m: Machine) {
    this.b = new ImageBuilder(m)
  }

  private ids(opts?: FileOpts, defUser = 'root') {
    const vfs = this.m.vfs
    const user = opts?.owner ?? defUser
    const pw = userByName(vfs, user)
    if (!pw) throw new Error(`builder: unknown user ${user}`)
    const gid = opts?.group ? groupByName(vfs, opts.group)?.gid : pw.gid
    if (gid === undefined) throw new Error(`builder: unknown group ${opts?.group}`)
    return { uid: pw.uid, gid }
  }

  hostname(name: string) {
    const old = this.m.s.hostname
    this.m.s.hostname = name
    // The base image wrote log lines under the old name.
    try {
      const logId = this.m.vfs.resolve('/var/log/syslog', this.m.vfs.rootId(), ROOT)
      const log = this.m.vfs.get(logId)
      if (old && typeof log.content === 'string')
        log.content = log.content.split(` ${old} `).join(` ${name} `)
    } catch {
      /* no syslog in this image */
    }
    this.m.s.sysctl.set('kernel.hostname', name)
    this.b.file('/etc/hostname', `${name}\n`)
    const hostsId = this.m.vfs.resolve('/etc/hosts', this.m.vfs.rootId(), ROOT)
    const hosts = this.m.vfs.get(hostsId)
    hosts.content = hosts.content.replace(/127\.0\.1\.1 .*/, `127.0.1.1 ${name}`)
    hosts.size = hosts.content.length
  }

  group(name: string, opts: { gid?: number; members?: string[] } = {}) {
    const vfs = this.m.vfs
    const g = groupByName(vfs, name)
    if (g) {
      if (opts.members) setGroupMembers(vfs, name, [...new Set([...g.members, ...opts.members])])
      return
    }
    addGroupLine(vfs, {
      name,
      gid:
        opts.gid ??
        nextId(
          allGroups(vfs).map((x) => x.gid),
          1000,
        ),
      members: opts.members ?? [],
    })
  }

  user(name: string, opts: UserSpec = {}) {
    const vfs = this.m.vfs
    if (userByName(vfs, name)) return
    const uid =
      opts.uid ??
      nextId(
        passwd(vfs).map((u) => u.uid),
        1000,
      )
    const usedG = allGroups(vfs).map((g) => g.gid)
    const gid = usedG.includes(uid) ? nextId(usedG, 1000) : uid
    if (!groupByName(vfs, name)) addGroupLine(vfs, { name, gid, members: [] })
    const home = opts.home ?? `/home/${name}`
    addPasswdLine(vfs, {
      name,
      uid,
      gid: groupByName(vfs, name)?.gid ?? gid,
      comment: opts.comment ?? `${name},,,`,
      home,
      shell: opts.shell ?? '/bin/bash',
    })
    for (const g of opts.groups ?? []) {
      const gr = groupByName(vfs, g)
      if (!gr) throw new Error(`builder: unknown group ${g}`)
      setGroupMembers(vfs, g, [...gr.members, name])
    }
    if (opts.createHome !== false) createHome({ m: this.m }, home, uid, groupByName(vfs, name)?.gid ?? gid)
  }

  dir(path: string, opts?: FileOpts) {
    const { uid, gid } = this.ids(opts)
    this.b.dir(path, opts?.mode ?? 0o755, uid, gid)
    if (opts?.minutesAgo !== undefined) this.touch(path, opts.minutesAgo)
  }

  private touch(path: string, minutesAgo: number) {
    const n = this.m.vfs.get(this.m.vfs.resolve(path, this.m.vfs.rootId(), ROOT, false))
    n.mtime = n.ctime = n.atime = n.btime = this.m.s.clock - minutesAgo * 60_000
  }

  /** Missing parent directories belong to the file's owner (a lab's ~/.ssh, ~/app...). */
  private parents(path: string, uid: number, gid: number) {
    const dir = path.slice(0, path.lastIndexOf('/')) || '/'
    this.m.vfs.ensureDir(dir, 0o755, uid, gid)
  }

  file(path: string, content: string, opts?: FileOpts) {
    const { uid, gid } = this.ids(opts)
    this.parents(path, uid, gid)
    this.b.file(path, content, opts?.mode ?? 0o644, uid, gid, opts?.minutesAgo ?? 60 * 24 * 3)
  }

  blob(path: string, sizeBytes: number, opts?: FileOpts & { text?: string }) {
    const { uid, gid } = this.ids(opts)
    this.parents(path, uid, gid)
    this.b.blob(
      path,
      sizeBytes,
      opts?.mode ?? 0o644,
      uid,
      gid,
      opts?.text ?? '',
      opts?.minutesAgo ?? 60 * 24 * 3,
    )
  }

  symlink(path: string, target: string, opts?: FileOpts) {
    const { uid, gid } = this.ids(opts)
    this.b.symlink(path, target, uid, gid)
    if (opts?.minutesAgo !== undefined) this.touch(path, opts.minutesAgo)
    // a mask or enable link made at setup time was in place before boot: systemd has loaded it
    if (path.startsWith('/etc/systemd/system/')) {
      this.m.systemd.reloadAll()
      this.m.s.journal = this.m.s.journal.filter((e) => e.message !== 'Reloading.')
    }
  }

  hardlink(path: string, existing: string) {
    const vfs = this.m.vfs
    const target = vfs.resolve(existing, vfs.rootId(), ROOT, false)
    const { dir, name } = vfs.resolveParent(path, vfs.rootId(), ROOT)
    vfs.link(dir, name, target)
  }

  remove(path: string) {
    const vfs = this.m.vfs
    const { dir, name } = vfs.resolveParent(path, vfs.rootId(), ROOT)
    try {
      vfs.unlinkEntry(dir, name)
    } catch (e) {
      if (!(e instanceof FsError)) throw e
    }
  }

  mount(
    target: string,
    opts: { source: string; fstype: string; options: string; sizeBytes: number; baseUsedBytes?: number },
  ) {
    this.b.mount(target, { ...opts, devNum: this.devSeq++, mode: target === '/tmp' ? 0o1777 : 0o755 })
  }

  rootFs(opts: { source?: string; sizeBytes: number; baseUsedBytes: number }) {
    const f = this.m.vfs.fs(this.m.s.vfs.rootDev)
    f.sizeBytes = opts.sizeBytes
    f.baseUsedBytes = opts.baseUsedBytes
    if (opts.source) f.source = opts.source
  }

  memory(opts: { totalKiB: number; usedKiB: number; sharedKiB?: number; buffCacheKiB?: number }) {
    this.m.s.memory = {
      totalKiB: opts.totalKiB,
      usedKiB: opts.usedKiB,
      sharedKiB: opts.sharedKiB ?? 2048,
      buffCacheKiB: opts.buffCacheKiB ?? Math.round(opts.totalKiB * 0.1),
    }
  }

  sysctl(key: string, value: string) {
    this.m.s.sysctl.set(key, value)
  }

  install(pkg: 'nginx' | 'apache2' | 'cups' | 'bluez' | 'dos2unix') {
    installPreset(this.b, pkg)
  }

  unit(nameRaw: string, spec: UnitSpec) {
    const name = normalizeUnit(nameRaw)
    const path = spec.path ?? `/usr/lib/systemd/system/${name}`
    this.b.file(path, spec.file)
    if (spec.binary) {
      const slash = spec.binary.lastIndexOf('/')
      this.b.bin(spec.binary.slice(slash + 1), spec.binary.slice(0, slash))
    }
    if (spec.openFiles) this.m.s.unitOpen.set(name, spec.openFiles)
    const u = this.m.systemd.get(name)
    if (u) u.sysv = !!spec.sysv
    this.m.systemd.reloadAll()
    this.m.s.journal = this.m.s.journal.filter((e) => e.message !== 'Reloading.')
    this.unitState(name, {
      enabled: spec.enabled ?? false,
      state: spec.state ?? 'inactive',
      ...(spec.sinceMinutesAgo !== undefined ? { sinceMinutesAgo: spec.sinceMinutesAgo } : {}),
    })
  }

  unitState(
    nameRaw: string,
    st: { enabled?: boolean; state?: 'active' | 'inactive' | 'failed'; sinceMinutesAgo?: number },
  ) {
    const name = normalizeUnit(nameRaw)
    const sd = this.m.systemd
    const u = sd.get(name)
    if (!u || !u.loaded) throw new Error(`builder: unit ${name} is not installed`)
    if (st.enabled !== undefined) {
      for (const link of sd.wantsLinks(name)) this.remove(link)
      if (st.enabled) {
        for (const target of u.loaded.wantedBy) {
          this.b.dir(`/etc/systemd/system/${target}.wants`)
          this.b.symlink(
            `/etc/systemd/system/${target}.wants/${name}`,
            u.loaded.path ?? `/lib/systemd/system/${name}`,
          )
        }
      }
    }
    if (st.state) {
      // the state describes this boot: forget earlier history and reset silently
      for (const pid of u.pids) this.m.exitProc(pid, 0)
      u.pids = []
      u.mainPid = null
      u.active = 'inactive'
      u.sub = 'dead'
      u.since = 0
      delete u.lastProcess
      this.m.s.journal = this.m.s.journal.filter((e) => e.unit !== name)
      if (st.state !== 'inactive') {
        const saved = this.m.s.clock
        this.m.s.clock =
          st.sinceMinutesAgo !== undefined ? saved - st.sinceMinutesAgo * 60_000 : this.m.s.bootTime + 5_000
        sd.start(name)
        this.m.s.clock = saved
        this.m.s.journal.sort((a, b) => a.time - b.time)
      }
    }
  }

  process(spec: ProcessSpec): number {
    const vfs = this.m.vfs
    const pw = userByName(vfs, spec.user)
    if (!pw) throw new Error(`builder: unknown user ${spec.user}`)
    const open = (spec.openFiles ?? []).map((p) => vfs.resolve(p, vfs.rootId(), ROOT))
    return this.m.spawn({
      ...(spec.pid !== undefined ? { pid: spec.pid } : {}),
      comm: spec.command.split('/').pop()?.slice(0, 15) ?? spec.command,
      args: spec.args ?? [spec.command],
      uid: pw.uid,
      ppid: spec.ppid ?? 1,
      state: spec.state ?? 'S',
      flags: spec.stat ?? '',
      tty: spec.tty ?? '?',
      cpuPct: spec.cpu ?? 0,
      memPct: spec.mem ?? 0,
      vszKiB: spec.vszKiB ?? 7232,
      rssKiB: spec.rssKiB ?? 1880,
      env: spec.env ?? {},
      catches: (spec.catches ?? []).map((s) => signalNumber(s) ?? 0).filter(Boolean),
      start: this.m.s.clock - (spec.startedMinutesAgo ?? 30) * 60_000,
      cpuSec: spec.cpuSeconds ?? 0,
      openFiles: open,
      persist: true,
    })
  }

  journal(e: {
    unit?: string
    ident: string
    pid?: number
    message: string
    priority?: number
    minutesAgo?: number
  }) {
    this.b.journal(e.ident, e.message, e.minutesAgo ?? 10, {
      ...(e.unit ? { unit: e.unit } : {}),
      ...(e.pid !== undefined ? { pid: e.pid } : {}),
      priority: e.priority ?? 6,
    })
  }

  pkg(spec: PackageSpec) {
    this.b.pkg({ ...spec, installedSizeKiB: spec.installedSizeKiB ?? 256, files: spec.files ?? [] })
  }

  env(name: string, value: string) {
    this.pendingEnv.push([name, value, true])
  }

  shellVar(name: string, value: string) {
    this.pendingEnv.push([name, value, false])
  }

  login(user: string, opts: { cwd?: string } = {}) {
    this.m.login(user, opts.cwd)
    const sh = this.m.top()
    for (const [k, v, exported] of this.pendingEnv) sh.vars.set(k, { value: v, exported })
    this.m.s.history = []
  }

  remember(key: string, value: unknown) {
    this.m.s.remembered.set(key, value)
  }

  inodeOf(path: string): number {
    return this.m.vfs.resolve(path, this.m.vfs.rootId(), ROOT, true)
  }
}
