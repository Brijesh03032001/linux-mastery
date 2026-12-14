// The simulated machine: filesystem, users, processes, systemd, journal and the learner's shell
// sessions. `run(line)` executes one line typed at the prompt and returns its output.
import { Vfs, ROOT, type Cred, type Inode } from './vfs'
import type { IO, MachineState, Proc, Shell, Sink } from './types'
import { FsError, normalize, join, utf8Len, type Errno } from './util'
import { userByName, loginGroups, uname } from './users'
import { procfsHooks, refreshProcSelf } from './procfs'
import { Interp } from './shell/interp'
import { complete } from './shell/complete'
import { Parser, ParseError, UnsupportedSyntax } from './shell/parser'
import type { Completion, DirEntry, PromptInfo, RunAction } from './protocol'
import { simNote } from './util'
import { Systemd } from './systemd'
import './commands'

export const SIGNALS: Record<number, string> = {
  1: 'HUP',
  2: 'INT',
  3: 'QUIT',
  4: 'ILL',
  5: 'TRAP',
  6: 'ABRT',
  7: 'BUS',
  8: 'FPE',
  9: 'KILL',
  10: 'USR1',
  11: 'SEGV',
  12: 'USR2',
  13: 'PIPE',
  14: 'ALRM',
  15: 'TERM',
  16: 'STKFLT',
  17: 'CHLD',
  18: 'CONT',
  19: 'STOP',
  20: 'TSTP',
  21: 'TTIN',
  22: 'TTOU',
  23: 'URG',
  24: 'XCPU',
  25: 'XFSZ',
  26: 'VTALRM',
  27: 'PROF',
  28: 'WINCH',
  29: 'IO',
  30: 'PWR',
  31: 'SYS',
}
export const signalNumber = (name: string): number | null => {
  const n = name.toUpperCase().replace(/^SIG/, '')
  if (/^\d+$/.test(n)) {
    const v = Number(n)
    return v >= 0 && v <= 64 ? v : null
  }
  if (n === 'IOT') return 6
  if (n === 'POLL') return 29
  for (const [k, v] of Object.entries(SIGNALS)) if (v === n) return Number(k)
  if (n === 'RTMIN') return 34
  if (n === 'RTMAX') return 64
  return null
}

export const ENV_DEFAULT_PATH =
  '/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin:/usr/games:/usr/local/games:/snap/bin'
export const SECURE_PATH = '/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin:/snap/bin'

export interface RunOutput {
  output: string
  exitCode: number
  prompt: PromptInfo
  actions: RunAction[]
}

export class Machine {
  vfs: Vfs
  interp: Interp
  systemd: Systemd
  /** Output of the current run, in order */
  private outBuf: string[] = []
  actions: RunAction[] = []

  constructor(public s: MachineState) {
    this.vfs = new Vfs(s.vfs)
    this.vfs.now = () => this.s.clock
    this.vfs.isOpen = (id) => this.isOpen(id)
    this.vfs.hooks = procfsHooks(this)
    this.interp = new Interp(this)
    this.systemd = new Systemd(this)
    this.onUnitProcessExit = (unit, pid, sig) => this.systemd.processExited(unit, pid, sig)
  }

  clone(): Machine {
    return new Machine(structuredClone(this.s))
  }

  // ---------- output ----------

  write(sink: Sink, text: string) {
    if (!text) return
    switch (sink.k) {
      case 'term':
        this.outBuf.push(text)
        break
      case 'buf':
        sink.data?.push(text)
        break
      case 'file': {
        const n = this.s.vfs.inodes.get(sink.id ?? -1)
        if (!n) return
        try {
          this.vfs.appendContent(n, text, sink.cred ?? ROOT)
        } catch {
          /* ENOSPC: the data is dropped */
        }
        break
      }
      case 'null':
        break
    }
  }

  term(text: string) {
    this.outBuf.push(text)
  }

  // ---------- clock ----------

  tick(seconds: number) {
    this.s.clock += seconds * 1000
    this.finishExpiredJobs()
  }

  // ---------- sessions ----------

  top(): Shell {
    const sh = this.s.sessions[this.s.sessions.length - 1]
    if (!sh) throw new Error('no session')
    return sh
  }

  credOf(sh: Shell): Cred {
    return { uid: sh.uid, gid: sh.gid, groups: sh.groups }
  }

  /** Build a login shell for `user` (reads ~/.profile). Does not push it. */
  makeLoginShell(
    user: string,
    opts: { cwd?: string; kind?: Shell['kind']; ppid?: number; tty?: string } = {},
  ): Shell {
    const pw = userByName(this.vfs, user)
    if (!pw) throw new Error(`no user ${user}`)
    const groups = loginGroups(this.vfs, pw)
    const pid = this.spawn({
      comm: 'bash',
      args: ['-bash'],
      uid: pw.uid,
      ppid: opts.ppid ?? 1,
      tty: opts.tty ?? 'pts/0',
      state: 'S',
      flags: 's',
      vszKiB: 8960,
      rssKiB: 5392,
    })
    const cwdPath = opts.cwd ?? pw.home
    const cwdId =
      this.vfs.tryResolve(cwdPath, this.vfs.rootId(), { uid: pw.uid, gid: pw.gid, groups }) ??
      this.vfs.rootId()
    const sh: Shell = {
      pid,
      user: pw.name,
      uid: pw.uid,
      gid: pw.gid,
      groups,
      home: pw.home,
      cwd: cwdId === this.vfs.rootId() && cwdPath !== '/' ? '/' : normalize(cwdPath),
      cwdId,
      vars: new Map(),
      aliases: new Map(),
      umask: 0o022,
      login: true,
      interactive: true,
      status: 0,
      positional: [],
      argv0: '-bash',
      kind: opts.kind ?? 'login',
      hash: new Map(),
    }
    const env: Record<string, string> = {
      SHELL: pw.shell,
      PWD: sh.cwd,
      LOGNAME: pw.name,
      HOME: pw.home,
      LANG: 'C.UTF-8',
      TERM: 'xterm-256color',
      USER: pw.name,
      SHLVL: '1',
      PATH: ENV_DEFAULT_PATH,
      MAIL: `/var/mail/${pw.name}`,
    }
    for (const [k, v] of Object.entries(env)) sh.vars.set(k, { value: v, exported: true })
    this.setShellVars(sh)
    // bash reads the first of ~/.bash_profile, ~/.bash_login, ~/.profile
    for (const f of ['.bash_profile', '.bash_login', '.profile']) {
      const p = join(pw.home, f)
      const id = this.vfs.tryResolve(p, this.vfs.rootId(), this.credOf(sh))
      if (id === null) continue
      const node = this.vfs.get(id)
      if (node.type !== 'file' || !this.vfs.can(this.credOf(sh), node, 4)) break
      this.interp.sourceText(sh, this.vfs.readContent(node), p)
      break
    }
    return sh
  }

  setShellVars(sh: Shell) {
    const set = (k: string, v: string) => {
      if (!sh.vars.has(k)) sh.vars.set(k, { value: v, exported: false })
    }
    set('HOSTNAME', this.s.hostname)
    set('UID', String(sh.uid))
    set('EUID', String(sh.uid))
    set('BASH', '/usr/bin/bash')
    set('BASH_VERSION', '5.1.16(1)-release')
    set('HISTSIZE', '1000')
    set('HISTCONTROL', 'ignoreboth')
    set('IFS', ' \t\n')
    set('PS1', sh.uid === 0 ? '\\u@\\h:\\w\\# ' : '\\u@\\h:\\w\\$ ')
  }

  login(user: string, cwd?: string) {
    this.s.labUser = user
    this.s.sessions = [this.makeLoginShell(user, { cwd })]
    // the login itself should not leave output behind
    this.outBuf = []
  }

  pushShell(sh: Shell) {
    this.s.sessions.push(sh)
  }

  popShell(): boolean {
    if (this.s.sessions.length <= 1) return false
    const sh = this.s.sessions.pop() as Shell
    this.exitProc(sh.pid, 0)
    return true
  }

  // ---------- processes ----------

  spawn(p: Partial<Proc> & { comm: string; uid: number }): number {
    const pid = p.pid ?? this.s.nextPid++
    if (p.pid && p.pid >= this.s.nextPid) this.s.nextPid = p.pid + 1
    const proc: Proc = {
      pid,
      ppid: p.ppid ?? 1,
      uid: p.uid,
      comm: p.comm,
      args: p.args ?? [p.comm],
      state: p.state ?? 'S',
      flags: p.flags ?? '',
      tty: p.tty ?? '?',
      start: p.start ?? this.s.clock,
      cpuSec: p.cpuSec ?? 0,
      cpuPct: p.cpuPct ?? 0,
      memPct: p.memPct ?? 0,
      vszKiB: p.vszKiB ?? 7232,
      rssKiB: p.rssKiB ?? 1880,
      env: p.env ?? {},
      catches: p.catches ?? [],
      signals: [],
      alive: true,
      policy: p.policy ?? 'SCHED_OTHER',
      rtprio: p.rtprio ?? 0,
      nice: p.nice ?? 0,
      openFiles: p.openFiles ?? [],
    }
    if (p.unit) proc.unit = p.unit
    if (p.persist) proc.persist = true
    if (p.endsAt !== undefined) proc.endsAt = p.endsAt
    this.s.procs.set(pid, proc)
    return pid
  }

  proc(pid: number): Proc | null {
    const p = this.s.procs.get(pid)
    return p && p.alive ? p : null
  }

  liveProcs(): Proc[] {
    return [...this.s.procs.values()].filter((p) => p.alive).sort((a, b) => a.pid - b.pid)
  }

  isOpen(id: number) {
    for (const p of this.s.procs.values()) if (p.alive && p.openFiles.includes(id)) return true
    return false
  }

  /** Remove a transient process (a command that finished). */
  reap(pid: number) {
    this.s.procs.delete(pid)
  }

  exitProc(pid: number, killedBy?: number) {
    const p = this.s.procs.get(pid)
    if (!p || !p.alive) return
    p.alive = false
    if (killedBy) p.killedBy = killedBy
    p.openFiles = []
    this.vfs.collect()
    // children of a dead shell are re-parented to PID 1
    for (const c of this.s.procs.values()) if (c.alive && c.ppid === pid) c.ppid = 1
  }

  /**
   * Deliver a signal as kill(2) does. Returns an errno or null.
   * Non-root senders may only signal their own processes.
   */
  signal(pid: number, sig: number, cred: Cred): 'ESRCH' | 'EPERM' | null {
    const p = this.proc(pid)
    if (!p) return 'ESRCH'
    if (cred.uid !== 0 && cred.uid !== p.uid) return 'EPERM'
    if (sig === 0) return null
    p.signals.push(sig)
    // init and kernel threads ignore signals they have no handler for, even SIGKILL from user space
    if (pid === 1 || p.args[0]?.startsWith('[')) return null
    const unitHook = (killed: number) => {
      if (p.unit) this.onUnitProcessExit(p.unit, pid, killed)
    }
    if (sig === 9) {
      this.exitProc(pid, 9)
      unitHook(9)
      this.noteJob(pid, 'Killed')
      return null
    }
    if (sig === 19 || sig === 20 || sig === 21 || sig === 22) {
      if (sig !== 19 && p.catches.includes(sig)) return null
      if (p.state !== 'T') p.runState = p.state === 'R' ? 'R' : 'S'
      p.state = 'T'
      return null
    }
    if (sig === 18) {
      if (p.state === 'T') p.state = p.runState ?? 'S'
      return null
    }
    if (sig === 17 || sig === 23 || sig === 28) return null // ignored by default
    if (p.catches.includes(sig)) return null
    if (p.state === 'D') return null // uninterruptible: delivered later
    // daemons reload on HUP when they catch it; otherwise HUP terminates
    this.exitProc(pid, sig)
    unitHook(sig)
    this.noteJob(
      pid,
      sig === 15 ? 'Terminated' : sig === 2 ? 'Interrupt' : sig === 1 ? 'Hangup' : 'Terminated',
    )
    return null
  }

  onUnitProcessExit: (unit: string, pid: number, sig: number) => void = () => {}

  // ---------- jobs ----------

  private jobNotices: string[] = []

  noteJob(pid: number, how: string) {
    const j = this.s.jobs.find((x) => x.pid === pid && !x.notified)
    if (!j) return
    j.notified = true
    const cur = this.s.jobs.filter((x) => !x.notified)
    const mark = cur.length === 0 ? '+' : '-'
    this.jobNotices.push(`[${j.n}]${mark}  ${how.padEnd(24)}${j.text.replace(/\s*&$/, '')}\n`)
    this.s.jobs = this.s.jobs.filter((x) => !x.notified)
  }

  finishExpiredJobs() {
    for (const p of this.s.procs.values()) {
      if (p.alive && p.endsAt !== undefined && p.endsAt <= this.s.clock) {
        this.exitProc(p.pid, 0)
        this.noteJob(p.pid, 'Done')
      }
    }
  }

  // ---------- running a line ----------

  run(line: string): RunOutput {
    this.outBuf = []
    this.actions = []
    this.tick(2)
    refreshProcSelf(this)
    const sh = this.top()
    const trimmed = line.replace(/\s+$/, '')
    if (trimmed && !/^\s/.test(line) && this.s.history[this.s.history.length - 1] !== trimmed)
      this.s.history.push(trimmed)
    let code = sh.status
    if (trimmed.trim()) {
      try {
        const list = Parser.parse(trimmed)
        code = this.interp.runList(
          sh,
          list,
          { stdin: null, out: { k: 'term' }, err: { k: 'term' } },
          { top: true },
        )
      } catch (e) {
        if (e instanceof UnsupportedSyntax) {
          this.term(simNote(`not modelled in this shell: ${e.message}`))
          code = 2
        } else if (e instanceof ParseError) {
          if (e.incomplete && !e.message.startsWith('syntax error')) {
            this.term(`bash: ${e.message}\n`)
            this.term('bash: syntax error: unexpected end of file\n')
          } else this.term(`bash: ${e.message}\n`)
          code = 2
        } else if (e instanceof ExitSignal) {
          code = e.code
        } else throw e
      }
      const cur = this.s.sessions[this.s.sessions.length - 1]
      if (cur) cur.status = code
    }
    if (this.jobNotices.length) {
      this.outBuf.push(...this.jobNotices)
      this.jobNotices = []
    }
    return { output: this.outBuf.join(''), exitCode: code, prompt: this.prompt(), actions: this.actions }
  }

  /** Run without touching history (used by tests and probes). */
  exec(line: string) {
    return this.run(line)
  }

  prompt(): PromptInfo {
    const sh = this.top()
    let cwd = sh.cwd
    const home = sh.vars.get('HOME')?.value ?? sh.home
    if (home && home !== '/' && (cwd === home || cwd.startsWith(home + '/')))
      cwd = '~' + cwd.slice(home.length)
    return { user: sh.user, host: this.s.hostname, cwd, root: sh.uid === 0 }
  }

  complete(line: string, cursor: number): Completion {
    return complete(this, line, cursor)
  }

  // ---------- path helpers for programs ----------

  /** Resolve a path for a shell (relative to its cwd). Throws FsError. */
  resolve(sh: Shell | { cwdId: number }, path: string, cred: Cred, follow = true): number {
    return this.vfs.resolve(path, sh.cwdId, cred, follow)
  }

  /**
   * open(path, O_WRONLY|O_CREAT|(O_TRUNC|O_APPEND)) as `cred`. Returns the inode id.
   * Creating needs w+x on the directory; an existing file needs w; a dangling symlink creates its target.
   */
  openWrite(cwdId: number, path: string, cred: Cred, umask: number, append: boolean): number {
    let id: number | null = null
    try {
      id = this.vfs.resolve(path, cwdId, cred, true)
    } catch (e) {
      if (!(e instanceof FsError) || e.code !== 'ENOENT') throw e
    }
    if (id !== null) {
      const n = this.vfs.get(id)
      if (n.type === 'dir') throw new FsError('EISDIR')
      if (!this.vfs.can(cred, n, 2)) throw new FsError('EACCES')
      if (!append && n.type === 'file' && !n.gen) this.vfs.truncate(n, 0)
      return id
    }
    // follow a dangling symlink to its target name
    let target = path
    for (let i = 0; i < 40; i++) {
      let lid: number | null
      try {
        lid = this.vfs.resolve(target, cwdId, cred, false)
      } catch {
        lid = null
      }
      if (lid === null) break
      const ln = this.vfs.get(lid)
      if (ln.type !== 'symlink') break
      const t = ln.target ?? ''
      const { dir } = this.vfs.resolveParent(target, cwdId, cred)
      target = t.startsWith('/') ? t : join(this.vfs.pathOf(dir), t)
    }
    const { dir, name } = this.vfs.resolveParent(target, cwdId, cred)
    const d = this.vfs.get(dir)
    if (!this.vfs.can(cred, d, 2 | 1)) throw new FsError('EACCES')
    this.checkWritableMount(d)
    const node = this.vfs.createIn(dir, name, 'file', 0o666 & ~umask, cred)
    return node.id
  }

  checkWritableMount(n: Inode) {
    const f = this.vfs.fs(n.dev)
    if (f.options.includes('ro')) throw new FsError('EROFS')
  }

  /** Read a file as `cred` (needs r). */
  readAs(cwdId: number, path: string, cred: Cred): string {
    const id = this.vfs.resolve(path, cwdId, cred, true)
    const n = this.vfs.get(id)
    if (n.type === 'dir') throw new FsError('EISDIR')
    if (!this.vfs.can(cred, n, 4)) throw new FsError('EACCES')
    return this.vfs.readContent(n)
  }

  uname(uid: number) {
    return uname(this.vfs, uid)
  }

  // ---------- Files panel ----------

  private panelCred(): { cred: Cred; sudo: boolean } {
    const sh = this.s.sessions[0] ?? this.top()
    const cred = this.credOf(sh)
    const pw = userByName(this.vfs, sh.user)
    const sudo = cred.uid === 0 || (!!pw && loginGroups(this.vfs, pw).some((g) => g === 27))
    return { cred, sudo }
  }

  uiRead(
    path: string,
  ): { ok: true; content: string; path: string; writable: boolean } | { ok: false; error: string } {
    const { cred, sudo } = this.panelCred()
    const abs = normalize(path)
    let id: number
    try {
      id = this.vfs.resolve(abs, this.vfs.rootId(), sudo ? ROOT : cred, true)
    } catch (e) {
      return { ok: false, error: `${abs}: ${(e as FsError).message}` }
    }
    const n = this.vfs.get(id)
    if (n.type === 'dir') return { ok: false, error: `${abs}: Is a directory` }
    if (n.blob)
      return { ok: false, error: `${abs}: this file is ${n.size} bytes and is modelled by size only` }
    if (!sudo && !this.vfs.can(cred, n, 4)) return { ok: false, error: `${abs}: Permission denied` }
    const writable = this.vfs.can(cred, n, 2) || sudo
    return { ok: true, content: this.vfs.readContent(n), path: abs, writable }
  }

  uiWrite(path: string, content: string): { ok: true; note?: string } | { ok: false; error: string } {
    const { cred, sudo } = this.panelCred()
    const abs = normalize(path)
    this.tick(2)
    try {
      let id: number
      try {
        id = this.openWrite(this.vfs.rootId(), abs, cred, 0o022, false)
      } catch (e) {
        if (!(e instanceof FsError) || e.code !== 'EACCES' || !sudo) throw e
        id = this.openWrite(this.vfs.rootId(), abs, ROOT, 0o022, false)
        this.vfs.setContent(this.vfs.get(id), content, ROOT)
        return { ok: true, note: 'Saved with sudo (like sudoedit): owner and mode were kept.' }
      }
      this.vfs.setContent(this.vfs.get(id), content, cred)
      return { ok: true }
    } catch (e) {
      if (e instanceof FsError) return { ok: false, error: `${abs}: ${e.message}` }
      throw e
    }
  }

  uiList(path: string): { ok: true; entries: DirEntry[] } | { ok: false; error: string } {
    const { cred, sudo } = this.panelCred()
    const abs = normalize(path)
    const c = sudo ? ROOT : cred
    try {
      const id = this.vfs.resolve(abs, this.vfs.rootId(), c, true)
      const d = this.vfs.get(id)
      if (d.type !== 'dir') return { ok: false, error: `${abs}: Not a directory` }
      if (!this.vfs.can(c, d, 4)) return { ok: false, error: `${abs}: Permission denied` }
      const entries: DirEntry[] = []
      for (const name of this.vfs.names(d).sort()) {
        const cid = this.vfs.childId(d, name)
        if (cid === undefined) continue
        const n = this.vfs.get(this.vfs.cross(cid))
        const e: DirEntry = {
          name,
          path: abs === '/' ? `/${name}` : `${abs}/${name}`,
          type:
            n.type === 'file'
              ? 'file'
              : n.type === 'dir'
                ? 'dir'
                : n.type === 'symlink'
                  ? 'symlink'
                  : 'other',
          size: n.size,
        }
        if (n.target !== undefined) e.target = n.target
        entries.push(e)
      }
      return { ok: true, entries }
    } catch (e) {
      if (e instanceof FsError) return { ok: false, error: `${abs}: ${e.message}` }
      throw e
    }
  }

  // ---------- misc ----------

  nextSeq() {
    return ++this.s.seq
  }

  /** Byte length helper exposed for programs */
  len(s: string) {
    return utf8Len(s)
  }

  errnoMessage(e: unknown): string {
    if (e instanceof FsError) return e.message
    return String(e)
  }

  isErrno(e: unknown, code: Errno) {
    return e instanceof FsError && e.code === code
  }

  standardIO(): IO {
    return { stdin: null, out: { k: 'term' }, err: { k: 'term' } }
  }
}

/** Thrown by `exit` inside scripts and subshells to unwind to the shell that owns them. */
export class ExitSignal extends Error {
  constructor(public code: number) {
    super('exit')
  }
}
