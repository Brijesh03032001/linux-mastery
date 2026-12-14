// bash builtins. Messages follow bash 5.1 wording ("bash: cd: x: No such file or directory").
import type { Ctx } from '../commands/ctx'
import { ExitSignal, SIGNALS, signalNumber } from '../machine'
import { FsError, simNote } from '../util'
import { exportedEnv, getVar, setVar } from './interp'
import { Parser } from './parser'

type Builtin = (c: Ctx) => number

const KEYWORDS = new Set([
  'if',
  'then',
  'else',
  'elif',
  'fi',
  'case',
  'esac',
  'for',
  'select',
  'while',
  'until',
  'do',
  'done',
  'in',
  'function',
  'time',
  '{',
  '}',
  '!',
  '[[',
  ']]',
  'coproc',
])

const VALID_NAME = /^[A-Za-z_][A-Za-z0-9_]*$/

function err(c: Ctx, msg: string) {
  c.err(`${c.prefix}: ${msg}\n`)
}

function quoteValue(v: string): string {
  if (/^[A-Za-z0-9_./:,@%+=-]*$/.test(v) && v !== '') return v
  return `'${v.replace(/'/g, "'\\''")}'`
}

function cd(c: Ctx): number {
  const sh = c.sh
  const args = c.argv.slice(1).filter((a, i) => !(i === 0 && (a === '-L' || a === '-P')))
  const physical = c.argv[1] === '-P'
  if (args.length > 1) {
    err(c, 'cd: too many arguments')
    return 1
  }
  let target = args[0]
  let print = false
  if (target === undefined || target === '') {
    const home = getVar(sh, 'HOME')
    if (home === undefined) {
      err(c, 'cd: HOME not set')
      return 1
    }
    target = home
  } else if (target === '-') {
    const old = getVar(sh, 'OLDPWD')
    if (old === undefined) {
      err(c, 'cd: OLDPWD not set')
      return 1
    }
    target = old
    print = true
  }
  const logical = c.m.interp.logicalPath(sh, target)
  let id: number
  try {
    id = c.m.vfs.resolve(physical ? target : logical, sh.cwdId, c.m.credOf(sh), true)
    if (c.m.vfs.get(id).type !== 'dir') throw new FsError('ENOTDIR')
    if (!c.m.vfs.can(c.m.credOf(sh), c.m.vfs.get(id), 1)) throw new FsError('EACCES')
  } catch (e) {
    // bash retries the path physically when the logical one fails
    try {
      id = c.m.vfs.resolve(target, sh.cwdId, c.m.credOf(sh), true)
      if (c.m.vfs.get(id).type !== 'dir') throw new FsError('ENOTDIR')
      if (!c.m.vfs.can(c.m.credOf(sh), c.m.vfs.get(id), 1)) throw new FsError('EACCES')
    } catch (e2) {
      const ee = e2 instanceof FsError ? e2 : (e as FsError)
      err(c, `cd: ${args[0] ?? target}: ${ee.message}`)
      return 1
    }
  }
  setVar(sh, 'OLDPWD', sh.cwd, true)
  sh.cwd = physical ? c.m.vfs.pathOf(id) : logical
  sh.cwdId = id
  setVar(sh, 'PWD', sh.cwd)
  if (print) c.out(`${sh.cwd}\n`)
  return 0
}

function pwd(c: Ctx): number {
  c.out(`${c.argv.includes('-P') ? c.m.vfs.pathOf(c.sh.cwdId) : c.sh.cwd}\n`)
  return 0
}

function echoEscapes(s: string): { text: string; stop: boolean } {
  let out = ''
  for (let i = 0; i < s.length; i++) {
    const ch = s[i]
    if (ch !== '\\' || i + 1 >= s.length) {
      out += ch
      continue
    }
    const n = s[++i]
    switch (n) {
      case 'n':
        out += '\n'
        break
      case 't':
        out += '\t'
        break
      case 'r':
        out += '\r'
        break
      case 'a':
        out += '\x07'
        break
      case 'b':
        out += '\b'
        break
      case 'e':
      case 'E':
        out += '\x1b'
        break
      case 'f':
        out += '\f'
        break
      case 'v':
        out += '\v'
        break
      case '\\':
        out += '\\'
        break
      case 'c':
        return { text: out, stop: true }
      case '0': {
        const m = /^[0-7]{0,3}/.exec(s.slice(i + 1))?.[0] ?? ''
        out += String.fromCharCode(parseInt(m || '0', 8))
        i += m.length
        break
      }
      case 'x': {
        const m = /^[0-9a-fA-F]{1,2}/.exec(s.slice(i + 1))?.[0]
        if (m) {
          out += String.fromCharCode(parseInt(m, 16))
          i += m.length
        } else out += '\\x'
        break
      }
      default:
        out += '\\' + n
    }
  }
  return { text: out, stop: false }
}

function echo(c: Ctx): number {
  const args = c.argv.slice(1)
  let newline = true
  let escapes = false
  while (args.length && /^-[neE]+$/.test(args[0] as string)) {
    const f = args.shift() as string
    if (f.includes('n')) newline = false
    if (f.includes('e')) escapes = true
    if (f.includes('E')) escapes = false
  }
  let text = args.join(' ')
  if (escapes) {
    const r = echoEscapes(text)
    text = r.text
    if (r.stop) newline = false
  }
  c.out(text + (newline ? '\n' : ''))
  return 0
}

function printf(c: Ctx): number {
  const args = c.argv.slice(1)
  if (!args.length) {
    c.err('printf: usage: printf [-v var] format [arguments]\n')
    return 2
  }
  const fmt = args.shift() as string
  let out = ''
  let first = true
  while (first || args.length) {
    first = false
    let consumed = false
    out += fmt.replace(/%(-?\d*)([sdbcxo%])|\\(.)/g, (_m, w: string, conv: string, esc: string) => {
      if (esc !== undefined) return echoEscapes('\\' + esc).text
      if (conv === '%') return '%'
      consumed = true
      const a = args.shift() ?? ''
      let v: string
      if (conv === 'd') v = String(parseInt(a, 10) || 0)
      else if (conv === 'b') v = echoEscapes(a).text
      else if (conv === 'c') v = a.slice(0, 1)
      else if (conv === 'x') v = (parseInt(a, 10) || 0).toString(16)
      else if (conv === 'o') v = (parseInt(a, 10) || 0).toString(8)
      else v = a
      const width = parseInt(w, 10)
      if (!Number.isNaN(width)) v = width < 0 ? v.padEnd(-width) : v.padStart(width)
      return v
    })
    if (!consumed) break
  }
  c.out(out)
  return 0
}

function exportB(c: Ctx): number {
  const sh = c.sh
  const args = c.argv.slice(1)
  let unexport = false
  while (args[0]?.startsWith('-')) {
    const f = args.shift() as string
    if (f === '-n') unexport = true
    else if (f === '-p' || f === '-f') continue
    else {
      err(c, `export: ${f}: invalid option`)
      c.err('export: usage: export [-fn] [name[=value] ...] or export -p\n')
      return 2
    }
  }
  if (!args.length) {
    for (const [k, v] of [...sh.vars].sort(([a], [b]) => (a < b ? -1 : 1))) {
      if (!v.exported) continue
      c.out(`declare -x ${k}="${v.value.replace(/(["\\$`])/g, '\\$1')}"\n`)
    }
    return 0
  }
  let status = 0
  for (const a of args) {
    const eq = a.indexOf('=')
    const name = eq < 0 ? a : a.slice(0, eq)
    if (!VALID_NAME.test(name)) {
      err(c, `export: \`${a}': not a valid identifier`)
      status = 1
      continue
    }
    if (unexport) {
      const v = sh.vars.get(name)
      if (v) v.exported = false
      continue
    }
    if (eq >= 0) setVar(sh, name, a.slice(eq + 1), true)
    else {
      const v = sh.vars.get(name)
      if (v) v.exported = true
      else sh.vars.set(name, { value: '', exported: true, unset: true })
    }
  }
  return status
}

function unset(c: Ctx): number {
  let status = 0
  for (const a of c.argv.slice(1)) {
    if (a === '-v' || a === '-f') continue
    if (!VALID_NAME.test(a)) {
      err(c, `unset: \`${a}': not a valid identifier`)
      status = 1
      continue
    }
    if (a === 'UID' || a === 'EUID') {
      err(c, `unset: ${a}: cannot unset: readonly variable`)
      status = 1
      continue
    }
    c.sh.vars.delete(a)
    if (a === 'PATH') c.sh.hash.clear()
  }
  return status
}

function set(c: Ctx): number {
  const args = c.argv.slice(1)
  if (!args.length) {
    for (const [k, v] of [...c.sh.vars].sort(([a], [b]) => (a < b ? -1 : 1)))
      c.out(`${k}=${quoteValue(v.value)}\n`)
    return 0
  }
  if (args[0] === '--') {
    c.sh.positional = args.slice(1)
    return 0
  }
  // set -e/-u/-x/-o pipefail are accepted; their effects are not modelled
  if (args.every((a) => /^[-+][euxvo]+$/.test(a) || a === 'pipefail' || a === 'errexit' || a === 'nounset'))
    return 0
  c.sh.positional = args
  return 0
}

function describe(c: Ctx, name: string, all: boolean, mode: 'type' | 'v' | 't' | 'p' | 'P'): boolean {
  const sh = c.sh
  let found = false
  const alias = sh.aliases.get(name)
  if (alias !== undefined && mode !== 'P' && mode !== 'p') {
    found = true
    if (mode === 'type') c.out(`${name} is aliased to \`${alias}'\n`)
    else if (mode === 'v') c.out(`alias ${name}='${alias}'\n`)
    else if (mode === 't') c.out('alias\n')
    if (!all) return true
  }
  if (KEYWORDS.has(name) && mode !== 'P' && mode !== 'p') {
    found = true
    if (mode === 'type') c.out(`${name} is a shell keyword\n`)
    else if (mode === 'v') c.out(`${name}\n`)
    else if (mode === 't') c.out('keyword\n')
    if (!all) return true
  }
  if (BUILTINS[name] && mode !== 'P' && mode !== 'p') {
    found = true
    if (mode === 'type') c.out(`${name} is a shell builtin\n`)
    else if (mode === 'v') c.out(`${name}\n`)
    else if (mode === 't') c.out('builtin\n')
    if (!all) return true
  }
  const cred = c.m.credOf(sh)
  if (name.includes('/')) {
    const id = c.m.vfs.tryResolve(name, sh.cwdId, cred)
    if (id !== null && c.m.vfs.can(cred, c.m.vfs.get(id), 1) && c.m.vfs.get(id).type === 'file') {
      if (mode === 'type') c.out(`${name} is ${name}\n`)
      else if (mode === 't') c.out('file\n')
      else c.out(`${name}\n`)
      return true
    }
    return found
  }
  const hashed = sh.hash.get(name)
  if (hashed && !all && mode === 'type') {
    c.out(`${name} is hashed (${hashed.path})\n`)
    return true
  }
  for (const dir of (getVar(sh, 'PATH') ?? '').split(':')) {
    const p = `${dir || '.'}/${name}`
    const id = c.m.vfs.tryResolve(p, sh.cwdId, cred)
    if (id === null) continue
    const n = c.m.vfs.get(id)
    if (n.type !== 'file' || !c.m.vfs.can(cred, n, 1)) continue
    found = true
    if (mode === 'type') c.out(`${name} is ${p}\n`)
    else if (mode === 't') c.out('file\n')
    else c.out(`${p}\n`)
    if (!all) return true
  }
  return found
}

function type(c: Ctx): number {
  const args = c.argv.slice(1)
  let all = false
  let mode: 'type' | 't' | 'p' | 'P' = 'type'
  const names: string[] = []
  for (const a of args) {
    if (/^-[atpP]+$/.test(a)) {
      if (a.includes('a')) all = true
      if (a.includes('t')) mode = 't'
      if (a.includes('p')) mode = 'p'
      if (a.includes('P')) mode = 'P'
    } else names.push(a)
  }
  let status = 0
  for (const n of names) {
    if (!describe(c, n, all, mode)) {
      if (mode === 'type') err(c, `type: ${n}: not found`)
      status = 1
    }
  }
  return status
}

function command(c: Ctx): number {
  const args = c.argv.slice(1)
  if (args[0] === '-v' || args[0] === '-V') {
    const v = args[0] === '-v'
    let status = 0
    for (const n of args.slice(1)) {
      if (!describe(c, n, false, v ? 'v' : 'type')) {
        if (!v) err(c, `command: ${n}: not found`)
        status = 1
      }
    }
    return status
  }
  if (!args.length) return 0
  const name = args[0] as string
  const b = BUILTINS[name]
  if (b) return b({ ...c, argv: args })
  return c.m.interp.execExternal(c.sh, args, exportedEnv(c.sh), c.io, c.cred, { top: false })
}

function hash(c: Ctx): number {
  const args = c.argv.slice(1)
  if (args[0] === '-r') {
    c.sh.hash.clear()
    return 0
  }
  if (!args.length) {
    if (!c.sh.hash.size) {
      c.out('hash: hash table empty\n')
      return 0
    }
    c.out('hits\tcommand\n')
    for (const [, v] of c.sh.hash) c.out(`${String(v.hits).padStart(4)}\t${v.path}\n`)
    return 0
  }
  let status = 0
  for (const n of args) {
    const r = c.m.interp.lookupPath(c.sh, n, getVar(c.sh, 'PATH'), c.m.credOf(c.sh))
    if (!r) {
      err(c, `hash: ${n}: not found`)
      status = 1
    }
  }
  return status
}

function alias(c: Ctx): number {
  const args = c.argv.slice(1).filter((a) => a !== '-p')
  if (!args.length) {
    for (const [k, v] of [...c.sh.aliases].sort(([a], [b]) => (a < b ? -1 : 1))) c.out(`alias ${k}='${v}'\n`)
    return 0
  }
  let status = 0
  for (const a of args) {
    const eq = a.indexOf('=')
    if (eq < 0) {
      const v = c.sh.aliases.get(a)
      if (v === undefined) {
        err(c, `alias: ${a}: not found`)
        status = 1
      } else c.out(`alias ${a}='${v}'\n`)
      continue
    }
    c.sh.aliases.set(a.slice(0, eq), a.slice(eq + 1))
  }
  return status
}

function unalias(c: Ctx): number {
  let status = 0
  for (const a of c.argv.slice(1)) {
    if (a === '-a') {
      c.sh.aliases.clear()
      continue
    }
    if (!c.sh.aliases.delete(a)) {
      err(c, `unalias: ${a}: not found`)
      status = 1
    }
  }
  return status
}

function history(c: Ctx): number {
  const args = c.argv.slice(1)
  if (args[0] === '-c') {
    c.m.s.history = []
    return 0
  }
  const h = c.m.s.history
  const n = args[0] && /^\d+$/.test(args[0]) ? Number(args[0]) : h.length
  const start = Math.max(0, h.length - n)
  for (let i = start; i < h.length; i++) c.out(`${String(i + 1).padStart(5)}  ${h[i]}\n`)
  return 0
}

function exit(c: Ctx): number {
  const sh = c.sh
  const arg = c.argv[1]
  let code = arg === undefined ? sh.status : Number(arg) & 255
  if (arg !== undefined && !/^-?\d+$/.test(arg)) {
    err(c, `exit: ${arg}: numeric argument required`)
    code = 2
  }
  if (sh.kind === 'script' || sh.kind === 'subst' || !c.top) throw new ExitSignal(code)
  const m = c.m
  if (c.argv[0] === 'logout' && !sh.login) {
    err(c, "logout: not login shell: use `exit'")
    return 1
  }
  c.out(sh.login ? 'logout\n' : 'exit\n')
  if (!m.popShell()) {
    c.out(
      simNote('this is the lab’s own login session, so it stays open. Use the Reset button to start over.'),
    )
  }
  return code
}

function source(c: Ctx): number {
  const file = c.argv[1]
  if (file === undefined) {
    err(c, `${c.argv[0]}: filename argument required`)
    c.err(`${c.argv[0]}: usage: ${c.argv[0]} filename [arguments]\n`)
    return 2
  }
  const sh = c.sh
  const cred = c.m.credOf(sh)
  let path = file
  if (!file.includes('/')) {
    for (const dir of (getVar(sh, 'PATH') ?? '').split(':')) {
      const p = `${dir || '.'}/${file}`
      const id = c.m.vfs.tryResolve(p, sh.cwdId, cred)
      if (id !== null && c.m.vfs.get(id).type === 'file') {
        path = p
        break
      }
    }
  }
  let text: string
  try {
    text = c.m.readAs(sh.cwdId, path, cred)
  } catch (e) {
    err(c, `${file}: ${(e as FsError).message}`)
    return 1
  }
  const saved = sh.positional
  if (c.argv.length > 2) sh.positional = c.argv.slice(2)
  try {
    return c.m.interp.sourceText(sh, text, file, c.io)
  } catch (e) {
    if (e instanceof ExitSignal && sh.kind !== 'script' && c.top) {
      c.out(sh.login ? 'logout\n' : 'exit\n')
      if (!c.m.popShell()) c.out(simNote('this is the lab’s own login session, so it stays open.'))
      return e.code
    }
    throw e
  } finally {
    sh.positional = saved
  }
}

export function killList(): string {
  const names: [number, string][] = []
  for (let i = 1; i <= 31; i++) names.push([i, `SIG${SIGNALS[i]}`])
  for (let i = 34; i <= 64; i++) {
    let n: string
    if (i === 34) n = 'SIGRTMIN'
    else if (i === 64) n = 'SIGRTMAX'
    else if (i <= 49) n = `SIGRTMIN+${i - 34}`
    else n = `SIGRTMAX-${64 - i}`
    names.push([i, n])
  }
  let out = ''
  names.forEach(([n, name], i) => {
    out += `${String(n).padStart(2)}) ${name}`
    out += (i + 1) % 5 === 0 || i === names.length - 1 ? '\n' : '\t'
  })
  return out
}

function kill(c: Ctx): number {
  const args = c.argv.slice(1)
  if (!args.length) {
    c.err('kill: usage: kill [-s sigspec | -n signum | -sigspec] pid | jobspec ... or kill -l [sigspec]\n')
    return 2
  }
  if (args[0] === '-l' || args[0] === '-L') {
    if (args.length === 1) {
      c.out(killList())
      return 0
    }
    let status = 0
    for (const a of args.slice(1)) {
      if (/^\d+$/.test(a)) {
        const n = Number(a) > 128 ? Number(a) - 128 : Number(a)
        const name = SIGNALS[n]
        if (name) c.out(`${name}\n`)
        else {
          err(c, `kill: ${a}: invalid signal specification`)
          status = 1
        }
      } else {
        const n = signalNumber(a)
        if (n === null) {
          err(c, `kill: ${a}: invalid signal specification`)
          status = 1
        } else c.out(`${n}\n`)
      }
    }
    return status
  }
  let sig = 15
  let i = 0
  const first = args[0] as string
  if (first === '-s' || first === '-n') {
    const spec = args[1]
    const n = spec === undefined ? null : signalNumber(spec)
    if (n === null) {
      err(c, `kill: ${spec ?? ''}: invalid signal specification`)
      return 1
    }
    sig = n
    i = 2
  } else if (first.startsWith('-') && first.length > 1 && first !== '--') {
    const n = signalNumber(first.slice(1))
    if (n === null) {
      err(c, `kill: ${first.slice(1)}: invalid signal specification`)
      return 1
    }
    sig = n
    i = 1
  } else if (first === '--') i = 1
  const targets = args.slice(i)
  if (!targets.length) {
    c.err('kill: usage: kill [-s sigspec | -n signum | -sigspec] pid | jobspec ... or kill -l [sigspec]\n')
    return 2
  }
  let status = 0
  const cred = c.m.credOf(c.sh)
  for (const t of targets) {
    let pid: number
    if (t.startsWith('%')) {
      const spec = t.slice(1)
      const jobs = c.m.s.jobs
      const job =
        spec === '' || spec === '%' || spec === '+'
          ? jobs[jobs.length - 1]
          : spec === '-'
            ? jobs[jobs.length - 2]
            : jobs.find((j) => String(j.n) === spec)
      if (!job) {
        err(c, `kill: ${t}: no such job`)
        status = 1
        continue
      }
      pid = job.pid
    } else if (/^-?\d+$/.test(t)) pid = Number(t)
    else {
      err(c, `kill: ${t}: arguments must be process or job IDs`)
      status = 1
      continue
    }
    if (pid === -1) {
      // every process the caller may signal, except PID 1 and the caller's own shell
      for (const p of c.m.liveProcs())
        if (p.pid !== 1 && p.pid !== c.sh.pid && (cred.uid === 0 || p.uid === cred.uid))
          c.m.signal(p.pid, sig, cred)
      continue
    }
    const e = c.m.signal(pid, sig, cred)
    if (e === 'ESRCH') {
      err(c, `kill: (${pid}) - No such process`)
      status = 1
    } else if (e === 'EPERM') {
      err(c, `kill: (${pid}) - Operation not permitted`)
      status = 1
    }
  }
  return status
}

function umask(c: Ctx): number {
  const a = c.argv[1]
  const sh = c.sh
  if (a === undefined) {
    c.out(`${sh.umask.toString(8).padStart(4, '0')}\n`)
    return 0
  }
  if (a === '-S') {
    const allowed = ~sh.umask & 0o777
    const f = (s: number) => `${s & 4 ? 'r' : ''}${s & 2 ? 'w' : ''}${s & 1 ? 'x' : ''}`
    c.out(`u=${f((allowed >> 6) & 7)},g=${f((allowed >> 3) & 7)},o=${f(allowed & 7)}\n`)
    return 0
  }
  if (!/^[0-7]{1,4}$/.test(a)) {
    err(c, `umask: ${a}: octal number out of range`)
    return 1
  }
  sh.umask = parseInt(a, 8) & 0o777
  return 0
}

export function testExpr(c: Ctx, args: string[]): number {
  const vfs = c.m.vfs
  const cred = c.m.credOf(c.sh)
  const unary = (op: string, a: string): boolean | null => {
    const st = (follow = true) => {
      const id = vfs.tryResolve(a, c.sh.cwdId, cred, follow)
      return id === null ? null : vfs.get(id)
    }
    switch (op) {
      case '-e':
      case '-a':
        return st() !== null
      case '-f':
        return st()?.type === 'file'
      case '-d':
        return st()?.type === 'dir'
      case '-L':
      case '-h':
        return st(false)?.type === 'symlink'
      case '-s':
        return (st()?.size ?? 0) > 0
      case '-r': {
        const n = st()
        return !!n && vfs.can(cred, n, 4)
      }
      case '-w': {
        const n = st()
        return !!n && vfs.can(cred, n, 2)
      }
      case '-x': {
        const n = st()
        return !!n && vfs.can(cred, n, 1)
      }
      case '-n':
        return a !== ''
      case '-z':
        return a === ''
    }
    return null
  }
  const binary = (a: string, op: string, b: string): boolean | null => {
    const num = (s: string) => {
      if (!/^\s*-?\d+\s*$/.test(s)) throw new Error(`${s}: integer expression expected`)
      return Number(s)
    }
    switch (op) {
      case '=':
      case '==':
        return a === b
      case '!=':
        return a !== b
      case '-eq':
        return num(a) === num(b)
      case '-ne':
        return num(a) !== num(b)
      case '-lt':
        return num(a) < num(b)
      case '-le':
        return num(a) <= num(b)
      case '-gt':
        return num(a) > num(b)
      case '-ge':
        return num(a) >= num(b)
    }
    return null
  }
  const evalArgs = (xs: string[]): boolean => {
    if (xs[0] === '!') return !evalArgs(xs.slice(1))
    const ai = xs.indexOf('-a', 1)
    if (ai > 0 && xs.length > 3) return evalArgs(xs.slice(0, ai)) && evalArgs(xs.slice(ai + 1))
    const oi = xs.indexOf('-o', 1)
    if (oi > 0 && xs.length > 3) return evalArgs(xs.slice(0, oi)) || evalArgs(xs.slice(oi + 1))
    if (xs.length === 0) return false
    if (xs.length === 1) return xs[0] !== ''
    if (xs.length === 2) {
      const r = unary(xs[0] as string, xs[1] as string)
      if (r === null) throw new Error(`${xs[0]}: unary operator expected`)
      return r
    }
    if (xs.length === 3) {
      const r = binary(xs[0] as string, xs[1] as string, xs[2] as string)
      if (r === null) throw new Error(`${xs[1]}: binary operator expected`)
      return r
    }
    throw new Error('too many arguments')
  }
  try {
    return evalArgs(args) ? 0 : 1
  } catch (e) {
    err(c, `${c.argv[0]}: ${(e as Error).message}`)
    return 2
  }
}

function test(c: Ctx): number {
  return testExpr(c, c.argv.slice(1))
}

function bracket(c: Ctx): number {
  const args = c.argv.slice(1)
  if (args[args.length - 1] !== ']') {
    err(c, "[: missing `]'")
    return 2
  }
  return testExpr(c, args.slice(0, -1))
}

function jobs(c: Ctx): number {
  const js = c.m.s.jobs
  js.forEach((j, i) => {
    const p = c.m.proc(j.pid)
    const mark = i === js.length - 1 ? '+' : i === js.length - 2 ? '-' : ' '
    const state = !p ? 'Done' : p.state === 'T' ? 'Stopped' : 'Running'
    c.out(`[${j.n}]${mark}  ${state.padEnd(24)}${j.text}${state === 'Running' ? ' &' : ''}\n`)
  })
  return 0
}

function fg(c: Ctx): number {
  if (!c.m.s.jobs.length) {
    err(c, `${c.argv[0]}: current: no such job`)
    return 1
  }
  c.err(
    simNote(
      `${c.argv[0]} is not modelled: a foreground job would take over the terminal. Use kill to signal the job instead.`,
    ),
  )
  return 1
}

function wait(c: Ctx): number {
  c.m.tick(1)
  return 0
}

function read(c: Ctx): number {
  const args = c.argv.slice(1).filter((a) => a !== '-r')
  const pIdx = args.indexOf('-p')
  if (pIdx >= 0) args.splice(pIdx, 2)
  if (c.io.stdin === null) {
    c.err(
      simNote(
        'read needs typed input, which this shell does not take mid-command. Pipe or redirect input instead.',
      ),
    )
    return 1
  }
  const line = c.io.stdin.split('\n')[0] ?? ''
  if (c.io.stdin === '') return 1
  const names = args.length ? args : ['REPLY']
  const parts = line.trim().split(/\s+/)
  names.forEach((n, i) => {
    const v = i === names.length - 1 ? parts.slice(i).join(' ') : (parts[i] ?? '')
    setVar(c.sh, n, v)
  })
  return 0
}

function shift(c: Ctx): number {
  const n = c.argv[1] ? Number(c.argv[1]) : 1
  if (n > c.sh.positional.length) return 1
  c.sh.positional = c.sh.positional.slice(n)
  return 0
}

function evalB(c: Ctx): number {
  const text = c.argv.slice(1).join(' ')
  if (!text.trim()) return 0
  const list = Parser.parse(text)
  return c.m.interp.runList(c.sh, list, c.io, { top: c.top })
}

function help(c: Ctx): number {
  c.out(
    simNote('This lab shell models bash 5.1 on Ubuntu 22.04. Builtins:') +
      Object.keys(BUILTINS)
        .filter((k) => !['.', ':', '[', 'logout'].includes(k))
        .sort()
        .join(' ') +
      '\n' +
      simNote(
        'Programs: type `ls /usr/bin` to see what is installed. Use `type name` to see how a name resolves.',
      ),
  )
  return 0
}

/** `time CMD`: runs the command, then prints bash's timing summary (figures are illustrative). */
function time(c: Ctx): number {
  const args = c.argv.slice(1).filter((a, i) => !(i === 0 && a === '-p'))
  let status = 0
  if (args.length) {
    const name = args[0] as string
    const b = BUILTINS[name]
    status = b
      ? b({ ...c, argv: args })
      : c.m.interp.execExternal(c.sh, args, exportedEnv(c.sh), c.io, c.cred, { top: false })
  }
  c.err(
    c.argv[1] === '-p'
      ? '\nreal 0.00\nuser 0.00\nsys 0.00\n'
      : '\nreal\t0m0.003s\nuser\t0m0.001s\nsys\t0m0.002s\n',
  )
  return status
}

function noop(): number {
  return 0
}

function fail(): number {
  return 1
}

function exec(c: Ctx): number {
  if (c.argv.length === 1) return 0
  c.err(simNote('exec (replacing the shell) is not modelled; running the command normally'))
  return c.m.interp.execExternal(c.sh, c.argv.slice(1), exportedEnv(c.sh), c.io, c.cred, { top: false })
}

function local(c: Ctx): number {
  err(c, 'local: can only be used in a function')
  return 1
}

function declare(c: Ctx): number {
  const args = c.argv.slice(1)
  if (args[0] === '-x' || args[0] === '-p') {
    if (args.length === 1) return exportB({ ...c, argv: ['export'] })
    if (args[0] === '-x') return exportB({ ...c, argv: ['export', ...args.slice(1)] })
  }
  for (const a of args) {
    const eq = a.indexOf('=')
    if (eq > 0) setVar(c.sh, a.slice(0, eq), a.slice(eq + 1))
  }
  return 0
}

export const BUILTINS: Record<string, Builtin> = {
  cd,
  pwd,
  echo,
  printf,
  export: exportB,
  unset,
  set,
  type,
  command,
  hash,
  alias,
  unalias,
  history,
  exit,
  logout: exit,
  source,
  '.': source,
  true: noop,
  false: fail,
  ':': noop,
  kill,
  umask,
  test,
  '[': bracket,
  jobs,
  fg,
  bg: fg,
  wait,
  read,
  shift,
  eval: evalB,
  help,
  exec,
  local,
  declare,
  trap: noop,
  shopt: noop,
  time,
}

export const SPECIAL_BUILTINS = new Set([
  'export',
  'unset',
  'set',
  'source',
  '.',
  'exit',
  ':',
  'eval',
  'shift',
  'trap',
  'exec',
])
