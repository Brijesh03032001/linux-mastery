// Executes parsed command lists: expansion, redirection, pipelines, builtins, PATH lookup and
// execve (permission, noexec, shebang, CRLF), scripts and command substitution.
import type { Machine } from '../machine'
import { ExitSignal } from '../machine'
import type { IO, Shell, Sink } from '../types'
import type { Cred } from '../vfs'
import { FsError, basename, hasGlob, join, normalize, simNote } from '../util'
import {
  Parser,
  ParseError,
  UnsupportedSyntax,
  plainWord,
  type Command,
  type List,
  type Redirect,
  type SimpleCommand,
  type Word,
  type WordPart,
} from './parser'
import { BUILTINS, SPECIAL_BUILTINS } from './builtins'
import { PROGRAMS, type Ctx } from '../commands/ctx'
import { userByName } from '../users'

interface Chunk {
  s: string
  q: boolean
}
type Field = Chunk[]

export interface RunOpts {
  top?: boolean
  bg?: boolean
  /** niceness for the program started (set by `nice`) */
  nice?: number
}

export class ExpansionError extends Error {}

const SHELL_INTERPRETERS = new Set(['bash', 'sh', 'dash', 'rbash'])

export function cloneShell(sh: Shell, kind: Shell['kind'] = 'subst'): Shell {
  return {
    ...sh,
    vars: new Map([...sh.vars].map(([k, v]) => [k, { ...v }])),
    aliases: new Map(sh.aliases),
    hash: new Map(sh.hash),
    positional: [...sh.positional],
    groups: [...sh.groups],
    interactive: false,
    kind,
  }
}

export function exportedEnv(sh: Shell): Record<string, string> {
  const env: Record<string, string> = {}
  for (const [k, v] of sh.vars) if (v.exported && !v.unset) env[k] = v.value
  return env
}

export function getVar(sh: Shell, name: string): string | undefined {
  return sh.vars.get(name)?.value
}

export function setVar(sh: Shell, name: string, value: string, exported?: boolean) {
  const cur = sh.vars.get(name)
  sh.vars.set(name, { value, exported: exported ?? cur?.exported ?? false })
  if (name === 'PATH') sh.hash.clear()
}

export class Interp {
  /** pid of the most recent background job ($!) */
  lastBg = 0

  constructor(private m: Machine) {}

  errPrefix(sh: Shell): string {
    if (sh.kind === 'script' && sh.scriptName) return `${sh.scriptName}: line ${sh.line ?? 1}`
    return 'bash'
  }

  // ---------------- lists ----------------

  runList(sh: Shell, list: List, io: IO, opts: RunOpts = {}): number {
    let status = sh.status
    for (const item of list) {
      if (item.background) {
        const n = (this.m.s.jobs.reduce((a, j) => Math.max(a, j.n), 0) || 0) + 1
        const pid = this.m.s.nextPid
        this.m.write(io.err, `[${n}] ${pid}\n`)
        this.m.s.jobs.push({ n, pid, text: item.text, notified: false })
        this.lastBg = pid
        this.runAndOr(sh, item.andOr, { ...io, stdin: io.stdin ?? '' }, { ...opts, top: false, bg: true })
        // a job whose process already finished is reported as Done
        const p = this.m.s.procs.get(pid)
        if (!p || !p.alive) this.m.noteJob(pid, 'Done')
        status = 0
      } else {
        status = this.runAndOr(sh, item.andOr, io, opts)
      }
      sh.status = status
    }
    return status
  }

  private runAndOr(sh: Shell, ao: List[number]['andOr'], io: IO, opts: RunOpts): number {
    let status = this.runPipeline(sh, ao.first, io, opts)
    sh.status = status
    for (const { op, p } of ao.rest) {
      if ((op === '&&' && status === 0) || (op === '||' && status !== 0)) {
        status = this.runPipeline(sh, p, io, { ...opts, top: opts.top })
        sh.status = status
      }
    }
    return status
  }

  private runPipeline(sh: Shell, p: List[number]['andOr']['first'], io: IO, opts: RunOpts): number {
    let status = 0
    if (p.cmds.length === 1) {
      status = this.runCommand(sh, p.cmds[0] as Command, io, opts)
    } else {
      let input: string | null = io.stdin
      p.cmds.forEach((cmd, i) => {
        const last = i === p.cmds.length - 1
        const buf: string[] = []
        const out: Sink = last ? io.out : { k: 'buf', data: buf }
        // every element of a pipeline runs in a subshell
        const sub = cloneShell(sh, 'subst')
        sub.interactive = sh.interactive
        status = this.runCommand(sub, cmd, { stdin: input, out, err: io.err }, { ...opts, top: false })
        input = buf.join('')
      })
    }
    return p.negate ? (status === 0 ? 1 : 0) : status
  }

  runCommand(sh: Shell, cmd: Command, io: IO, opts: RunOpts): number {
    switch (cmd.t) {
      case 'simple':
        return this.runSimple(sh, cmd, io, opts)
      case 'if': {
        const rio = this.applyRedirs(sh, cmd.redirs, io)
        if (!rio) return 1
        for (const c of cmd.clauses) {
          const st = this.runList(sh, c.cond, rio, { ...opts, top: false })
          if (st === 0) return this.runList(sh, c.body, rio, { ...opts, top: false })
        }
        return cmd.elseBody ? this.runList(sh, cmd.elseBody, rio, { ...opts, top: false }) : 0
      }
      case 'for': {
        const rio = this.applyRedirs(sh, cmd.redirs, io)
        if (!rio) return 1
        const items = cmd.items ? cmd.items.flatMap((w) => this.expandWord(sh, w)) : [...sh.positional]
        let st = 0
        for (const it of items.slice(0, 1000)) {
          setVar(sh, cmd.name, it)
          st = this.runList(sh, cmd.body, rio, { ...opts, top: false })
        }
        return st
      }
      case 'unsupported':
        this.m.write(io.err, simNote(`not modelled in this shell: ${cmd.what}`))
        return 2
    }
  }

  // ---------------- simple commands ----------------

  private expandAliases(sh: Shell, cmd: SimpleCommand): SimpleCommand {
    if (!sh.interactive || !cmd.words.length) return cmd
    const first = plainWord(cmd.words[0] as Word)
    if (first === null) return cmd
    const val = sh.aliases.get(first)
    if (val === undefined) return cmd
    try {
      const list = Parser.parse(val)
      const c = list[0]?.andOr.first.cmds[0]
      if (!c || c.t !== 'simple' || list.length !== 1) return cmd
      return { ...cmd, words: [...c.words, ...cmd.words.slice(1)], redirs: [...c.redirs, ...cmd.redirs] }
    } catch {
      return cmd
    }
  }

  private runSimple(sh: Shell, raw: SimpleCommand, io: IO, opts: RunOpts): number {
    const cmd = this.expandAliases(sh, raw)
    let argv: string[]
    let assigns: { name: string; value: string; append: boolean }[]
    this.substStatus = null
    try {
      argv = cmd.words.flatMap((w) => this.expandWord(sh, w))
      assigns = cmd.assigns.map((a) => ({
        name: a.name,
        value: this.expandAssign(sh, a.value),
        append: a.append,
      }))
    } catch (e) {
      if (e instanceof ExpansionError) {
        this.m.write(io.err, `${this.errPrefix(sh)}: ${e.message}\n`)
        if (sh.kind === 'script') throw new ExitSignal(1)
        return 1
      }
      throw e
    }
    const rio = this.applyRedirs(sh, cmd.redirs, io)
    if (!rio) return 1
    if (argv.length === 0) {
      for (const a of assigns) {
        if (a.name === 'UID' || a.name === 'EUID') {
          this.m.write(rio.err, `${this.errPrefix(sh)}: ${a.name}: readonly variable\n`)
          return 1
        }
        setVar(sh, a.name, a.append ? (getVar(sh, a.name) ?? '') + a.value : a.value)
      }
      return this.substStatus ?? 0
    }
    const name = argv[0] as string
    const builtin = BUILTINS[name]
    if (builtin) {
      if (SPECIAL_BUILTINS.has(name)) for (const a of assigns) setVar(sh, a.name, a.value)
      const ctx = this.makeCtx(sh, argv, exportedEnv(sh), rio, this.m.credOf(sh), opts, 0)
      return builtin(ctx)
    }
    const env = exportedEnv(sh)
    for (const a of assigns)
      env[a.name] = a.append ? (env[a.name] ?? getVar(sh, a.name) ?? '') + a.value : a.value
    return this.execExternal(sh, argv, env, rio, this.m.credOf(sh), opts)
  }

  /** status of the last command substitution in this command ($? after `x=$(false)`) */
  private substStatus: number | null = null

  makeCtx(
    sh: Shell,
    argv: string[],
    env: Record<string, string>,
    io: IO,
    cred: Cred,
    opts: RunOpts,
    pid: number,
  ): Ctx {
    const m = this.m
    return {
      m,
      sh,
      cred,
      ruid: sh.uid,
      argv,
      env,
      io,
      tty: io.out.k === 'term',
      top: !!opts.top && io.out.k === 'term' && io.stdin === null,
      bg: !!opts.bg,
      pid,
      prefix: this.errPrefix(sh),
      out: (s: string) => m.write(io.out, s),
      err: (s: string) => m.write(io.err, s),
    }
  }

  // ---------------- PATH lookup and exec ----------------

  /** bash's search: first executable regular file wins; remember a non-executable match to report EACCES. */
  lookupPath(
    sh: Shell,
    name: string,
    pathVar: string | undefined,
    cred: Cred,
  ): { path: string; executable: boolean } | null {
    const cached = sh.hash.get(name)
    if (cached) {
      const id = this.m.vfs.tryResolve(cached.path, sh.cwdId, cred)
      if (id !== null) {
        cached.hits++
        return { path: cached.path, executable: true }
      }
    }
    let fallback: string | null = null
    for (const dirRaw of (pathVar ?? '').split(':')) {
      const dir = dirRaw === '' ? '.' : dirRaw
      const p = dir.endsWith('/') ? dir + name : `${dir}/${name}`
      const id = this.m.vfs.tryResolve(p, sh.cwdId, cred)
      if (id === null) continue
      const n = this.m.vfs.get(id)
      if (n.type !== 'file') continue
      if (this.m.vfs.can(cred, n, 1)) {
        sh.hash.set(name, { path: p, hits: 1 })
        return { path: p, executable: true }
      }
      fallback ??= p
    }
    return fallback ? { path: fallback, executable: false } : null
  }

  execExternal(
    sh: Shell,
    argv: string[],
    env: Record<string, string>,
    io: IO,
    cred: Cred,
    opts: RunOpts,
  ): number {
    const name = argv[0] as string
    let path = name
    if (!name.includes('/')) {
      const found = this.lookupPath(sh, name, env.PATH ?? getVar(sh, 'PATH'), cred)
      if (!found) {
        this.m.write(io.err, `${this.errPrefix(sh)}: ${shellQuoteControl(name)}: command not found\n`)
        return 127
      }
      path = found.path
    }
    return this.execve(sh, path, argv, env, io, cred, opts, path === name ? name : path)
  }

  /** execve(2) plus bash's reporting. `shown` is the name bash prints in errors. */
  execve(
    sh: Shell,
    path: string,
    argv: string[],
    env: Record<string, string>,
    io: IO,
    cred: Cred,
    opts: RunOpts,
    shown = argv[0] as string,
  ): number {
    const vfs = this.m.vfs
    const pre = this.errPrefix(sh)
    const fail = (msg: string, code: number) => {
      this.m.write(io.err, `${pre}: ${shown}: ${msg}\n`)
      return code
    }
    let id: number
    try {
      id = vfs.resolve(path, sh.cwdId, cred, true)
    } catch (e) {
      if (e instanceof FsError) return fail(e.message, e.code === 'ENOENT' ? 127 : 126)
      throw e
    }
    const node = vfs.get(id)
    if (node.type === 'dir') return fail('Is a directory', 126)
    if (!vfs.can(cred, node, 1)) return fail('Permission denied', 126)
    if (vfs.fs(node.dev).options.includes('noexec')) return fail('Permission denied', 126)
    const content = vfs.readContent(node)
    if (content.startsWith('\x7fELF')) {
      const key = content.slice(4).split('\n')[0]?.replace(/^:/, '') ?? ''
      const prog = PROGRAMS[key]
      // setuid binaries run with the owner's uid
      const eff: Cred = node.mode & 0o4000 ? { uid: node.uid, gid: cred.gid, groups: cred.groups } : cred
      const pid = this.m.spawn({
        comm: basename(argv[0] as string).slice(0, 15),
        args: argv,
        uid: eff.uid,
        ppid: sh.pid,
        tty: 'pts/0',
        state: 'R',
        flags: '+',
        env,
        ...(opts.nice !== undefined ? { nice: opts.nice } : {}),
      })
      if (!prog) {
        this.m.reap(pid)
        this.m.write(io.err, simNote(`${shown} is a compiled program this simulator does not run`))
        return 126
      }
      const ctx = this.makeCtx(sh, argv, env, io, eff, opts, pid)
      ctx.ruid = cred.uid
      let code: number
      try {
        code = prog(ctx)
      } finally {
        const p = this.m.s.procs.get(pid)
        if (p && !p.persist) this.m.reap(pid)
      }
      return code
    }
    if (content.startsWith('#!')) {
      const first = content.split('\n')[0] as string
      const rest = first.slice(2).replace(/^[ \t]+/, '')
      const sp = rest.search(/[ \t]/)
      const interp = sp < 0 ? rest : rest.slice(0, sp)
      const iarg =
        sp < 0
          ? ''
          : rest
              .slice(sp)
              .replace(/^[ \t]+/, '')
              .replace(/[ \t]+$/, '')
      const visible = (s: string) => s.replace(/\r/g, '^M')
      let iid: number
      try {
        iid = vfs.resolve(interp, sh.cwdId, cred, true)
      } catch (e) {
        if (e instanceof FsError) return fail(`${visible(interp)}: bad interpreter: ${e.message}`, 126)
        throw e
      }
      const inode = vfs.get(iid)
      if (inode.type !== 'file' || !vfs.can(cred, inode, 1))
        return fail(`${visible(interp)}: bad interpreter: Permission denied`, 126)
      const ikey = vfs.readContent(inode).slice(4).split('\n')[0]?.replace(/^:/, '') ?? ''
      let kind = ikey
      if (ikey === 'env') {
        const want = iarg.split(/\s+/)[0] ?? ''
        const found = want.includes('/') ? want : this.lookupPath(sh, want, env.PATH, cred)?.path
        if (!want || !found) {
          this.m.write(io.err, `${interp}: ‘${want}’: No such file or directory\n`)
          return 127
        }
        const wid = vfs.tryResolve(found, sh.cwdId, cred)
        kind =
          wid === null ? '' : (vfs.readContent(vfs.get(wid)).slice(4).split('\n')[0]?.replace(/^:/, '') ?? '')
      }
      if (!SHELL_INTERPRETERS.has(kind)) {
        this.m.write(
          io.err,
          simNote(
            `${shown} is a ${basename(kind || interp)} script; only bash and sh scripts are interpreted here`,
          ),
        )
        return 126
      }
      if (!vfs.can(cred, node, 4)) {
        this.m.write(
          io.err,
          simNote(
            `${interp} could not read ${shown}: Permission denied (scripts need read as well as execute)`,
          ),
        )
        return 126
      }
      return this.runScript(sh, shown, argv.slice(1), env, io, cred, content)
    }
    if (node.blob || /\0/.test(content.slice(0, 80)))
      return fail('cannot execute binary file: Exec format error', 126)
    if (!vfs.can(cred, node, 4)) return fail('Permission denied', 126)
    // no shebang: bash runs the text as a shell script itself
    return this.runScript(sh, shown, argv.slice(1), env, io, cred, content)
  }

  /** Run script text in a child shell that receives a copy of the exported environment. */
  runScript(
    parent: Shell,
    name: string,
    args: string[],
    env: Record<string, string>,
    io: IO,
    cred: Cred,
    text: string,
  ): number {
    const pid = this.m.spawn({
      comm: basename(name).slice(0, 15),
      args: ['/bin/bash', name, ...args],
      uid: cred.uid,
      ppid: parent.pid,
      tty: 'pts/0',
      state: 'S',
      flags: '+',
      env,
    })
    const child: Shell = {
      ...cloneShell(parent, 'script'),
      pid,
      uid: cred.uid,
      gid: cred.gid,
      groups: cred.groups,
      vars: new Map(Object.entries(env).map(([k, v]) => [k, { value: v, exported: true }])),
      aliases: new Map(),
      hash: new Map(),
      positional: args,
      argv0: name,
      scriptName: name,
      line: 1,
      status: 0,
      login: false,
    }
    const lvl = Number(env.SHLVL ?? '1')
    setVar(child, 'SHLVL', String(Number.isFinite(lvl) ? lvl + 1 : 1), true)
    this.m.setShellVars(child)
    let status: number
    try {
      status = this.runText(child, text, io)
    } catch (e) {
      if (e instanceof ExitSignal) status = e.code
      else throw e
    } finally {
      this.m.exitProc(pid, 0)
      this.m.reap(pid)
    }
    return status
  }

  /** Parse and run text in `sh` line by line (so a syntax error later does not stop earlier lines). */
  runText(sh: Shell, text: string, io: IO): number {
    const src = text
    let status = 0
    // Parse whole text; on error, fall back to reporting with a line number
    let list: List
    try {
      list = Parser.parse(src)
    } catch (e) {
      if (e instanceof UnsupportedSyntax) {
        this.m.write(io.err, simNote(`not modelled in this shell: ${e.message}`))
        return 2
      }
      if (e instanceof ParseError) {
        const lines = src.split('\n').length
        this.m.write(io.err, `${sh.scriptName ?? 'bash'}: line ${lines}: ${e.message}\n`)
        return 2
      }
      throw e
    }
    // track line numbers per top-level item for error messages
    let offset = 0
    for (const item of list) {
      const idx = src.indexOf(item.text, offset)
      if (idx >= 0) {
        sh.line = src.slice(0, idx).split('\n').length
        offset = idx + item.text.length
      }
      status = this.runList(sh, [item], io, {})
    }
    return status
  }

  /** `source file`: run in the current shell. */
  sourceText(sh: Shell, text: string, name: string, io?: IO): number {
    const savedName = sh.scriptName
    const savedKind = sh.kind
    const savedLine = sh.line
    const savedInteractive = sh.interactive
    sh.scriptName = name
    sh.interactive = false
    try {
      return this.runText(sh, text, io ?? this.m.standardIO())
    } catch (e) {
      if (e instanceof ExitSignal) throw e
      throw e
    } finally {
      sh.scriptName = savedName
      sh.kind = savedKind
      sh.line = savedLine
      sh.interactive = savedInteractive
    }
  }

  // ---------------- redirections ----------------

  applyRedirs(sh: Shell, redirs: Redirect[], io: IO): IO | null {
    if (!redirs.length) return io
    const fds: Record<number, Sink> = { 1: io.out, 2: io.err }
    let stdin = io.stdin
    const cred = this.m.credOf(sh)
    for (const r of redirs) {
      let target: string
      try {
        const fields = this.expandWord(sh, r.target)
        if (fields.length !== 1) {
          this.m.write(io.err, `${this.errPrefix(sh)}: ${wordText(r.target)}: ambiguous redirect\n`)
          return null
        }
        target = fields[0] as string
      } catch (e) {
        if (e instanceof ExpansionError) {
          this.m.write(io.err, `${this.errPrefix(sh)}: ${e.message}\n`)
          return null
        }
        throw e
      }
      const report = (e: unknown) => {
        this.m.write(
          fds[2] ?? io.err,
          `${this.errPrefix(sh)}: ${target}: ${e instanceof FsError ? e.message : String(e)}\n`,
        )
        return null
      }
      if (r.op === '>&' || r.op === '<&') {
        if (/^\d+$/.test(target)) {
          const src = fds[Number(target)]
          if (!src) {
            this.m.write(io.err, `${this.errPrefix(sh)}: ${target}: Bad file descriptor\n`)
            return null
          }
          fds[r.fd] = src
          continue
        }
        if (target === '-') {
          fds[r.fd] = { k: 'null' }
          continue
        }
        if (r.op === '<&') return report('ambiguous redirect')
      }
      if (r.op === '<') {
        try {
          stdin = this.m.readAs(sh.cwdId, target, cred)
        } catch (e) {
          return report(e)
        }
        continue
      }
      if (r.op === '<<<') {
        stdin = target + '\n'
        continue
      }
      const append = r.op === '>>' || r.op === '&>>'
      let sink: Sink
      if (target === '/dev/null') sink = { k: 'null' }
      else if (target === '/dev/stdout') sink = fds[1] ?? io.out
      else if (target === '/dev/stderr') sink = fds[2] ?? io.err
      else if (target === '/dev/tty') sink = { k: 'term' }
      else {
        try {
          const id = this.m.openWrite(sh.cwdId, target, cred, sh.umask, append)
          const n = this.m.vfs.get(id)
          sink = n.type === 'char' ? { k: 'null' } : { k: 'file', id, cred }
        } catch (e) {
          return report(e)
        }
      }
      if (r.op === '&>' || r.op === '&>>' || (r.op === '>&' && !/^\d+$/.test(target))) {
        fds[1] = sink
        fds[2] = sink
      } else fds[r.fd] = sink
    }
    return { stdin, out: fds[1] ?? io.out, err: fds[2] ?? io.err }
  }

  // ---------------- expansion ----------------

  commandSubst(sh: Shell, src: string): string {
    const sub = cloneShell(sh, 'subst')
    const buf: string[] = []
    let status: number
    try {
      const list = Parser.parse(src)
      status = this.runList(sub, list, { stdin: null, out: { k: 'buf', data: buf }, err: { k: 'term' } }, {})
    } catch (e) {
      if (e instanceof ExitSignal) status = e.code
      else if (e instanceof ParseError || e instanceof UnsupportedSyntax) {
        this.m.term(`bash: ${e.message}\n`)
        status = 2
      } else throw e
    }
    this.substStatus = status
    sh.status = status
    return buf.join('').replace(/\n+$/, '')
  }

  private param(sh: Shell, p: Extract<WordPart, { t: 'param' }>, quoted: boolean): string | string[] {
    const name = p.name
    let val: string | undefined
    let isSet = true
    if (name === '?') val = String(sh.status)
    else if (name === '$') val = String(sh.kind === 'subst' ? this.rootPid(sh) : sh.pid)
    else if (name === '#') val = String(sh.positional.length)
    else if (name === '0') val = sh.argv0
    else if (name === '!') val = this.lastBg ? String(this.lastBg) : ''
    else if (name === '-') val = sh.interactive ? 'himBHs' : 'hB'
    else if (name === '@' || name === '*') {
      if (quoted && name === '@' && !p.op) return [...sh.positional]
      val = sh.positional.join(' ')
    } else if (/^\d+$/.test(name)) {
      const v = sh.positional[Number(name) - 1]
      val = v
      isSet = v !== undefined
    } else {
      const v = sh.vars.get(name)
      isSet = v !== undefined && !v.unset
      val = isSet ? v?.value : undefined
    }
    if (p.length) return String((val ?? '').length)
    const empty = !isSet || val === undefined || (p.op?.startsWith(':') && val === '')
    const argText = () => (p.arg ? this.expandWordNoSplit(sh, p.arg) : '')
    const v = val ?? ''
    const rawArg = p.arg?.[0] && 'v' in p.arg[0] ? p.arg[0].v : ''
    switch (p.op) {
      case 'substr': {
        const [o, l] = rawArg.split(':')
        let off = Number(o)
        if (off < 0) off = Math.max(0, v.length + off)
        return l === '' || l === undefined ? v.slice(off) : v.slice(off, off + Number(l))
      }
      case '#':
      case '##': {
        const re = patternRegex(rawArg)
        const lens = [...Array(v.length + 1).keys()]
        for (const n of p.op === '#' ? lens : lens.reverse()) if (re.test(v.slice(0, n))) return v.slice(n)
        return v
      }
      case '%':
      case '%%': {
        const re = patternRegex(rawArg)
        const starts = [...Array(v.length + 1).keys()].reverse()
        for (const n of p.op === '%' ? starts : starts.reverse())
          if (re.test(v.slice(n))) return v.slice(0, n)
        return v
      }
      case '/':
      case '//': {
        const slash = rawArg.search(/(?<!\\)\//)
        const pat = slash < 0 ? rawArg : rawArg.slice(0, slash)
        const rep = slash < 0 ? '' : rawArg.slice(slash + 1)
        if (!pat) return v
        const re = new RegExp(patternRegex(pat).source.slice(1, -1), p.op === '//' ? 'g' : '')
        return v.replace(re, () => rep)
      }
      case ':-':
      case '-':
        return empty ? argText() : (val ?? '')
      case ':=':
      case '=':
        if (empty) {
          const v = argText()
          setVar(sh, name, v)
          return v
        }
        return val ?? ''
      case ':?':
      case '?': {
        if (empty) {
          const msg = p.arg && p.arg.length ? argText() : 'parameter null or not set'
          throw new ExpansionError(`${name}: ${msg}`)
        }
        return val ?? ''
      }
      case ':+':
      case '+':
        return empty ? '' : argText()
    }
    return val ?? ''
  }

  private rootPid(sh: Shell): number {
    // $$ in a subshell is the parent shell's pid
    for (let i = this.m.s.sessions.length - 1; i >= 0; i--) {
      const s = this.m.s.sessions[i]
      if (s && s.uid === sh.uid) return s.pid
    }
    return sh.pid
  }

  private tilde(sh: Shell, text: string): string | null {
    const m = /^~([^/]*)/.exec(text)
    if (!m) return null
    const who = m[1] as string
    let home: string | undefined
    if (who === '') home = getVar(sh, 'HOME') ?? sh.home
    else if (who === '+') home = getVar(sh, 'PWD')
    else if (who === '-') home = getVar(sh, 'OLDPWD')
    else home = userByName(this.m.vfs, who)?.home
    if (home === undefined) return null
    return home + text.slice(m[0].length)
  }

  /** Expand a word without field splitting or globbing (assignments, ${x:-word}). */
  expandWordNoSplit(sh: Shell, w: Word): string {
    let out = ''
    w.forEach((part, i) => {
      if (part.t === 'lit') {
        const t = i === 0 ? this.tilde(sh, part.v) : null
        out += t ?? part.v
      } else if (part.t === 'sq' || part.t === 'esc') out += part.v
      else if (part.t === 'dq') out += this.expandWordNoSplit(sh, part.parts)
      else if (part.t === 'param') {
        const v = this.param(sh, part, true)
        out += Array.isArray(v) ? v.join(' ') : v
      } else if (part.t === 'cmd') out += this.commandSubst(sh, part.src)
    })
    return out
  }

  /** Assignment values: tilde after = and after each unquoted colon. */
  expandAssign(sh: Shell, w: Word): string {
    let out = ''
    w.forEach((part, i) => {
      if (part.t === 'lit') {
        const segs = part.v.split(':')
        out += segs
          .map((seg, j) => {
            if ((i === 0 || j > 0) && seg.startsWith('~')) return this.tilde(sh, seg) ?? seg
            return seg
          })
          .join(':')
      } else out += this.expandWordNoSplit(sh, [part])
    })
    return out
  }

  /** Full expansion: brace, tilde, parameter, command substitution, splitting, globbing. */
  expandWord(sh: Shell, w: Word): string[] {
    const out: string[] = []
    for (const word of braceExpand(w)) out.push(...this.expandOne(sh, word))
    return out
  }

  private expandOne(sh: Shell, w: Word): string[] {
    const fields: Field[] = [[]]
    const last = () => fields[fields.length - 1] as Field
    const pushSplit = (v: string) => {
      if (v === '') return
      const ifs = getVar(sh, 'IFS') ?? ' \t\n'
      if (ifs === '') {
        last().push({ s: v, q: false })
        return
      }
      const re = new RegExp(
        `[${ifs
          .replace(/[\]\\^-]/g, '\\$&')
          .replace(/\t/g, '\\t')
          .replace(/\n/g, '\\n')}]+`,
      )
      const parts = v.split(re)
      parts.forEach((piece, i) => {
        if (i > 0) fields.push([])
        if (piece) last().push({ s: piece, q: false })
      })
    }
    w.forEach((part, i) => {
      switch (part.t) {
        case 'lit': {
          const t = i === 0 ? this.tilde(sh, part.v) : null
          if (t !== null) {
            // only the expanded home directory is protected from globbing; the rest stays live
            const slash = part.v.indexOf('/')
            const rest = slash < 0 ? '' : part.v.slice(slash)
            last().push({ s: t.slice(0, t.length - rest.length), q: true })
            if (rest) last().push({ s: rest, q: false })
          } else last().push({ s: part.v, q: false })
          break
        }
        case 'sq':
        case 'esc':
          last().push({ s: part.v, q: true })
          break
        case 'dq': {
          last().push({ s: '', q: true })
          for (const sp of part.parts) {
            if (sp.t === 'param') {
              const v = this.param(sh, sp, true)
              if (Array.isArray(v)) {
                v.forEach((x, k) => {
                  if (k > 0) fields.push([])
                  last().push({ s: x, q: true })
                })
                if (v.length === 0 && part.parts.length === 1) fields.pop()
              } else last().push({ s: v, q: true })
            } else if (sp.t === 'cmd') last().push({ s: this.commandSubst(sh, sp.src), q: true })
            else if (sp.t === 'dq') last().push({ s: this.expandWordNoSplit(sh, sp.parts), q: true })
            else last().push({ s: sp.v, q: true })
          }
          if (fields.length === 0) fields.push([])
          break
        }
        case 'param': {
          const v = this.param(sh, part, false)
          pushSplit(Array.isArray(v) ? v.join(' ') : v)
          break
        }
        case 'cmd':
          pushSplit(this.commandSubst(sh, part.src))
          break
      }
    })
    const result: string[] = []
    for (const f of fields) {
      if (!f.some((c) => c.q || c.s !== '')) continue
      const text = f.map((c) => c.s).join('')
      const unquotedGlob = f.some((c) => !c.q && hasGlob(c.s))
      if (unquotedGlob) {
        const pattern = f.map((c) => (c.q ? c.s.replace(/[*?[\\]/g, '\\$&') : c.s)).join('')
        const matches = this.glob(sh, pattern)
        if (matches.length) {
          result.push(...matches)
          continue
        }
      }
      result.push(text)
    }
    return result
  }

  /** Pathname expansion against the VFS. Backslash-escaped characters match literally. */
  glob(sh: Shell, pattern: string): string[] {
    const vfs = this.m.vfs
    if (pattern.length > 1 && pattern.endsWith('/')) {
      return this.glob(sh, pattern.replace(/\/+$/, ''))
        .filter((p) => {
          const id = vfs.tryResolve(p, sh.cwdId, this.m.credOf(sh), true)
          return id !== null && vfs.get(id).type === 'dir'
        })
        .map((p) => p + '/')
    }
    const cred = this.m.credOf(sh)
    const abs = pattern.startsWith('/')
    const segs = pattern.split('/').filter((s, i) => s !== '' || i === 0)
    let cands: { path: string; id: number }[] = [{ path: abs ? '' : '', id: abs ? vfs.rootId() : sh.cwdId }]
    const segList = abs ? segs.slice(1) : segs
    for (let i = 0; i < segList.length; i++) {
      const seg = segList[i] as string
      const isLast = i === segList.length - 1
      const next: { path: string; id: number }[] = []
      const literal = !/(^|[^\\])[*?[]/.test(seg)
      for (const c of cands) {
        const dir = vfs.get(c.id)
        if (dir.type !== 'dir' || !vfs.can(cred, dir, 1)) continue
        const prefix = c.path === '' ? (abs ? '/' : '') : c.path.endsWith('/') ? c.path : c.path + '/'
        if (literal) {
          const name = seg.replace(/\\(.)/g, '$1')
          if (name === '' && isLast) {
            next.push({ path: prefix, id: c.id })
            continue
          }
          const cid =
            name === '.' || name === '..'
              ? name === '.'
                ? c.id
                : vfs.parentOf(c.id)
              : vfs.childId(dir, name)
          if (cid === undefined) continue
          let target = vfs.cross(cid)
          const n = vfs.get(target)
          if (n.type === 'symlink' && !isLast) {
            const r = vfs.tryResolve(prefix + name, sh.cwdId, cred)
            if (r === null) continue
            target = r
          }
          next.push({ path: prefix + name, id: target })
          continue
        }
        if (!vfs.can(cred, dir, 4)) continue
        const re = globRegex(seg)
        for (const name of vfs.names(dir).sort(byteSort)) {
          if (name.startsWith('.') && !seg.startsWith('.') && !seg.startsWith('\\.')) continue
          if (!re.test(name)) continue
          const cid = vfs.childId(dir, name)
          if (cid === undefined) continue
          let target = vfs.cross(cid)
          if (!isLast) {
            const r = vfs.tryResolve(prefix + name, sh.cwdId, cred)
            if (r === null) continue
            target = r
          }
          next.push({ path: prefix + name, id: target })
        }
      }
      cands = next
      if (!cands.length) return []
    }
    return cands.map((c) => c.path).sort(byteSort)
  }

  /** Resolve the logical path for cd (bash -L semantics). */
  logicalPath(sh: Shell, target: string): string {
    return normalize(target.startsWith('/') ? target : join(sh.cwd, target))
  }
}

/** bash prints names with control characters as $'...' in errors (e.g. $'\\r'). */
export function shellQuoteControl(name: string): string {
  // eslint-disable-next-line no-control-regex -- control characters are exactly what we look for
  if (!/[\x00-\x1f\x7f]/.test(name)) return name
  // eslint-disable-next-line no-control-regex -- as above
  const esc = name.replace(/[\x00-\x1f\x7f\\']/g, (c) => {
    if (c === '\r') return '\\r'
    if (c === '\t') return '\\t'
    if (c === '\n') return '\\n'
    if (c === '\\') return '\\\\'
    if (c === "'") return "\\'"
    return '\\' + c.charCodeAt(0).toString(8).padStart(3, '0')
  })
  return `$'${esc}'`
}

/** A bash pattern (used by ${X#pat} and friends) as an anchored, greedy RegExp. */
function patternRegex(pat: string): RegExp {
  let re = '^'
  for (let i = 0; i < pat.length; i++) {
    const ch = pat[i] as string
    if (ch === '\\' && i + 1 < pat.length) re += (pat[++i] as string).replace(/[.*+?^${}()|[\]\\/]/g, '\\$&')
    else if (ch === '*') re += '[\\s\\S]*'
    else if (ch === '?') re += '[\\s\\S]'
    else if (ch === '[') {
      const end = pat.indexOf(']', i + 2)
      if (end < 0) re += '\\['
      else {
        let cls = pat.slice(i + 1, end)
        if (cls.startsWith('!')) cls = '^' + cls.slice(1)
        re += `[${cls}]`
        i = end
      }
    } else re += ch.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&')
  }
  return new RegExp(re + '$')
}

export const byteSort = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0)

function globRegex(seg: string): RegExp {
  let re = '^'
  for (let i = 0; i < seg.length; i++) {
    const ch = seg[i] as string
    if (ch === '\\' && i + 1 < seg.length) {
      re += (seg[++i] as string).replace(/[.*+?^${}()|[\]\\/]/g, '\\$&')
    } else if (ch === '*') re += '.*'
    else if (ch === '?') re += '.'
    else if (ch === '[') {
      const end = seg.indexOf(']', i + 2)
      if (end < 0) {
        re += '\\['
        continue
      }
      let cls = seg.slice(i + 1, end)
      if (cls.startsWith('!') || cls.startsWith('^')) cls = '^' + cls.slice(1)
      re += `[${cls}]`
      i = end
    } else re += ch.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&')
  }
  return new RegExp(re + '$')
}

export function wordText(w: Word): string {
  return w
    .map((p) => {
      if (p.t === 'lit' || p.t === 'esc') return p.v
      if (p.t === 'sq') return `'${p.v}'`
      if (p.t === 'dq') return `"${wordText(p.parts)}"`
      if (p.t === 'param') return `$${p.name}`
      return `$(${p.src})`
    })
    .join('')
}

/** Brace expansion on unquoted literal text: a{b,c}d and {1..3}. */
function braceExpand(w: Word): Word[] {
  const idx = w.findIndex((p) => p.t === 'lit' && /\{[^{}]*(,|\.\.)[^{}]*\}/.test(p.v))
  if (idx < 0) return [w]
  const part = w[idx] as { t: 'lit'; v: string }
  const m = /\{([^{}]*)\}/.exec(part.v)
  if (!m) return [w]
  const body = m[1] as string
  let items: string[] | null = null
  const range = /^(-?\d+)\.\.(-?\d+)$/.exec(body)
  if (range) {
    const a = Number(range[1])
    const b = Number(range[2])
    items = []
    const step = a <= b ? 1 : -1
    for (let i = a; step > 0 ? i <= b : i >= b; i += step) items.push(String(i))
  } else if (/^[a-zA-Z]\.\.[a-zA-Z]$/.test(body)) {
    const a = body.charCodeAt(0)
    const b = body.charCodeAt(3)
    items = []
    const step = a <= b ? 1 : -1
    for (let i = a; step > 0 ? i <= b : i >= b; i += step) items.push(String.fromCharCode(i))
  } else if (body.includes(',')) items = body.split(',')
  if (!items) return [w]
  const before = part.v.slice(0, m.index)
  const after = part.v.slice(m.index + m[0].length)
  const out: Word[] = []
  for (const it of items) {
    const np: WordPart[] = [...w.slice(0, idx), { t: 'lit', v: before + it + after }, ...w.slice(idx + 1)]
    out.push(...braceExpand(np.filter((p) => !(p.t === 'lit' && p.v === ''))))
  }
  return out
}
