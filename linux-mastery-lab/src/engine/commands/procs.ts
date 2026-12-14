// Process tools: ps (procps-ng 3.3.17 formats), kill, pgrep, pkill, killall, pidof, chrt, renice, nice.
import { register, type Ctx } from './ctx'
import type { Proc } from '../types'
import { hm, simNote, hms } from '../util'
import { signalNumber, SIGNALS } from '../machine'
import { userByName } from '../users'

const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

function startCol(p: Proc, now: number): string {
  if (now - p.start < 24 * 3600 * 1000) return hm(p.start)
  const d = new Date(p.start)
  return `${MON[d.getUTCMonth()]}${String(d.getUTCDate()).padStart(2, '0')}`
}

function bsdTime(sec: number): string {
  const m = Math.floor(sec / 60)
  return `${m}:${String(Math.floor(sec % 60)).padStart(2, '0')}`
}

function longTime(sec: number): string {
  const s = Math.floor(sec)
  const h = Math.floor(s / 3600)
  return `${String(h).padStart(2, '0')}:${String(Math.floor((s % 3600) / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`
}

function etime(ms: number): string {
  const s = Math.floor(ms / 1000)
  const d = Math.floor(s / 86400)
  const h = Math.floor((s % 86400) / 3600)
  const m = Math.floor((s % 3600) / 60)
  const sec = s % 60
  const mmss = `${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`
  if (d) return `${d}-${String(h).padStart(2, '0')}:${mmss}`
  if (h) return `${String(h).padStart(2, '0')}:${mmss}`
  return mmss
}

function userCol(c: Ctx, uid: number): string {
  const n = c.m.uname(uid)
  return n.length > 8 ? `${n.slice(0, 7)}+` : n
}

const CLS: Record<string, string> = {
  SCHED_OTHER: 'TS',
  SCHED_FIFO: 'FF',
  SCHED_RR: 'RR',
  SCHED_BATCH: 'B',
  SCHED_IDLE: 'IDL',
  SCHED_DEADLINE: 'DLN',
}

function statCol(p: Proc): string {
  let s = p.state + p.flags.replace(/keep/g, '')
  if (p.nice < 0 && !s.includes('<')) s += '<'
  if (p.nice > 0 && !s.includes('N')) s += 'N'
  return s
}

function cpuTime(c: Ctx, p: Proc): number {
  // a running process accumulates CPU time with the simulated clock
  if (p.state === 'R' && p.cpuPct > 50) return p.cpuSec + ((c.m.s.clock - p.start) / 1000) * (p.cpuPct / 100)
  return p.cpuSec
}

interface Col {
  head: string
  width: number
  left?: boolean
  get: (p: Proc) => string
}

function columnsFor(c: Ctx, spec: string): Col[] | string {
  const now = c.m.s.clock
  const out: Col[] = []
  for (const raw of spec.split(/[,\s]+/).filter(Boolean)) {
    const [key, label] = raw.split('=') as [string, string | undefined]
    let col: Col
    switch (key) {
      case 'pid':
        col = { head: 'PID', width: 7, get: (p) => String(p.pid) }
        break
      case 'ppid':
        col = { head: 'PPID', width: 7, get: (p) => String(p.ppid) }
        break
      case 'user':
      case 'euser':
      case 'uname':
        col = { head: 'USER', width: 8, left: true, get: (p) => userCol(c, p.uid) }
        break
      case 'uid':
      case 'euid':
        col = { head: 'UID', width: 5, get: (p) => String(p.uid) }
        break
      case 'comm':
      case 'ucomm':
        col = { head: 'COMMAND', width: 15, left: true, get: (p) => p.comm }
        break
      case 'cmd':
        col = { head: 'CMD', width: 0, left: true, get: (p) => p.args.join(' ') }
        break
      case 'args':
      case 'command':
        col = { head: 'COMMAND', width: 0, left: true, get: (p) => p.args.join(' ') }
        break
      case 'stat':
        col = { head: 'STAT', width: 4, left: true, get: statCol }
        break
      case 's':
      case 'state':
        col = { head: 'S', width: 1, left: true, get: (p) => p.state }
        break
      case '%cpu':
      case 'pcpu':
        col = { head: '%CPU', width: 4, get: (p) => p.cpuPct.toFixed(1) }
        break
      case '%mem':
      case 'pmem':
        col = { head: '%MEM', width: 4, get: (p) => p.memPct.toFixed(1) }
        break
      case 'vsz':
        col = { head: 'VSZ', width: 6, get: (p) => String(p.vszKiB) }
        break
      case 'rss':
        col = { head: 'RSS', width: 5, get: (p) => String(p.rssKiB) }
        break
      case 'etime':
        col = { head: 'ELAPSED', width: 11, get: (p) => etime(now - p.start) }
        break
      case 'time':
        col = { head: 'TIME', width: 8, get: (p) => longTime(cpuTime(c, p)) }
        break
      case 'ni':
      case 'nice':
        col = {
          head: 'NI',
          width: 3,
          get: (p) => (p.policy === 'SCHED_OTHER' || p.policy === 'SCHED_BATCH' ? String(p.nice) : '-'),
        }
        break
      case 'cls':
      case 'class':
      case 'policy':
        col = { head: 'CLS', width: 3, left: true, get: (p) => CLS[p.policy] ?? 'TS' }
        break
      case 'rtprio':
        col = {
          head: 'RTPRIO',
          width: 6,
          get: (p) => (p.policy === 'SCHED_FIFO' || p.policy === 'SCHED_RR' ? String(p.rtprio) : '-'),
        }
        break
      case 'tty':
      case 'tt':
        col = { head: 'TT', width: 8, left: true, get: (p) => p.tty }
        break
      case 'start':
      case 'stime':
        col = { head: key === 'start' ? 'STARTED' : 'STIME', width: 8, get: (p) => hms(p.start) }
        break
      default:
        return key
    }
    if (label !== undefined) col.head = label
    out.push(col)
  }
  return out
}

function render(c: Ctx, cols: Col[], procs: Proc[], headers: boolean): string {
  let out = ''
  const fmtRow = (vals: string[]) =>
    cols
      .map((col, i) => {
        const v = vals[i] as string
        const last = i === cols.length - 1
        if (col.left) return last ? v : v.padEnd(col.width)
        return v.padStart(col.width)
      })
      .join(' ')
  const cut = (s: string) => (c.tty ? s.slice(0, Math.max(80, c.m.s.cols)) : s)
  if (headers) out += cut(fmtRow(cols.map((col) => col.head))).replace(/\s+$/, '') + '\n'
  for (const p of procs) out += cut(fmtRow(cols.map((col) => col.get(p)))) + '\n'
  return out
}

function ps(c: Ctx): number {
  const args = c.argv.slice(1)
  let all = false
  let bsdA = false
  let bsdX = false
  let bsdU = false
  let full = false
  let custom: string | null = null
  let users: string[] | null = null
  let pids: number[] | null = null
  let names: string[] | null = null
  let sortKey: string | null = null
  let noHeaders = false
  for (let i = 0; i < args.length; i++) {
    const a = args[i] as string
    if (a.startsWith('--sort')) {
      sortKey = a.includes('=') ? (a.split('=')[1] ?? null) : (args[++i] ?? null)
      continue
    }
    if (a === '--no-headers' || a === '--no-heading') {
      noHeaders = true
      continue
    }
    if (a === '--pid') {
      pids = (args[++i] ?? '').split(',').map(Number)
      continue
    }
    if (a.startsWith('-')) {
      for (let j = 1; j < a.length; j++) {
        const ch = a[j]
        if (ch === 'e' || ch === 'A') all = true
        else if (ch === 'f' || ch === 'F') full = true
        else if (ch === 'o') {
          custom = a.slice(j + 1) || args[++i] || ''
          break
        } else if (ch === 'u' || ch === 'U') {
          users = (a.slice(j + 1) || args[++i] || '').split(',')
          break
        } else if (ch === 'p') {
          pids = (a.slice(j + 1) || args[++i] || '').split(',').map(Number)
          break
        } else if (ch === 'C') {
          names = (a.slice(j + 1) || args[++i] || '').split(',')
          break
        } else if (ch === 'l' || ch === 'w' || ch === 'H') continue
        else {
          c.err(
            `error: unsupported SysV option\n\nUsage:\n ps [options]\n\n Try 'ps --help <simple|list|output|threads|misc|all>'\n  or 'ps --help <s|l|o|t|m|a>'\n for additional help text.\n\nFor more details see ps(1).\n`,
          )
          return 1
        }
      }
      continue
    }
    for (const ch of a) {
      if (ch === 'a') bsdA = true
      else if (ch === 'x') bsdX = true
      else if (ch === 'u') bsdU = true
      else if (ch === 'w' || ch === 'f') continue
      else if (/\d/.test(a)) {
        pids = [Number(a)]
        break
      }
    }
  }
  let procs = c.m.liveProcs()
  if (pids) procs = procs.filter((p) => pids?.includes(p.pid))
  else if (names) procs = procs.filter((p) => names?.includes(p.comm))
  else if (users) {
    const uids = users.map((u) => userByName(c.m.vfs, u)?.uid ?? Number(u))
    procs = procs.filter((p) => uids.includes(p.uid))
  } else if (!all && !(bsdA && bsdX)) {
    if (bsdA) procs = procs.filter((p) => p.tty !== '?')
    else if (bsdX) procs = procs.filter((p) => p.uid === c.cred.uid)
    else procs = procs.filter((p) => p.tty === 'pts/0' && p.uid === c.cred.uid)
  }
  if (sortKey) {
    const desc = sortKey.startsWith('-')
    const k = sortKey.replace(/^[-+]/, '')
    const val = (p: Proc): number | string =>
      k === '%cpu' || k === 'pcpu'
        ? p.cpuPct
        : k === '%mem' || k === 'pmem'
          ? p.memPct
          : k === 'rss'
            ? p.rssKiB
            : k === 'vsz'
              ? p.vszKiB
              : k === 'comm'
                ? p.comm
                : k === 'start_time'
                  ? p.start
                  : p.pid
    procs = [...procs].sort((a, b) => {
      const x = val(a)
      const y = val(b)
      const r = x < y ? -1 : x > y ? 1 : 0
      return desc ? -r : r
    })
  }
  let cols: Col[]
  if (custom !== null) {
    const r = columnsFor(c, custom)
    if (typeof r === 'string') {
      c.err(`error: unknown user-defined format specifier "${r}"\n`)
      return 1
    }
    cols = r
  } else if (bsdU) {
    const now = c.m.s.clock
    cols = [
      { head: 'USER', width: 8, left: true, get: (p) => userCol(c, p.uid) },
      { head: 'PID', width: 7, get: (p) => String(p.pid) },
      { head: '%CPU', width: 4, get: (p) => p.cpuPct.toFixed(1) },
      { head: '%MEM', width: 4, get: (p) => p.memPct.toFixed(1) },
      { head: 'VSZ', width: 6, get: (p) => String(p.vszKiB) },
      { head: 'RSS', width: 5, get: (p) => String(p.rssKiB) },
      { head: 'TTY', width: 8, left: true, get: (p) => p.tty },
      { head: 'STAT', width: 4, left: true, get: statCol },
      { head: 'START', width: 5, get: (p) => startCol(p, now) },
      { head: 'TIME', width: 6, get: (p) => bsdTime(cpuTime(c, p)) },
      { head: 'COMMAND', width: 0, left: true, get: (p) => p.args.join(' ') },
    ]
  } else if (full) {
    const now = c.m.s.clock
    cols = [
      { head: 'UID', width: 8, left: true, get: (p) => userCol(c, p.uid) },
      { head: 'PID', width: 7, get: (p) => String(p.pid) },
      { head: 'PPID', width: 7, get: (p) => String(p.ppid) },
      { head: 'C', width: 2, get: (p) => String(Math.round(p.cpuPct)) },
      { head: 'STIME', width: 5, left: true, get: (p) => startCol(p, now) },
      { head: 'TTY', width: 8, left: true, get: (p) => p.tty },
      { head: 'TIME', width: 8, get: (p) => longTime(cpuTime(c, p)) },
      { head: 'CMD', width: 0, left: true, get: (p) => p.args.join(' ') },
    ]
  } else if (bsdA || bsdX) {
    cols = [
      { head: 'PID', width: 7, get: (p) => String(p.pid) },
      { head: 'TTY', width: 8, left: true, get: (p) => p.tty },
      { head: 'STAT', width: 6, left: true, get: statCol },
      { head: 'TIME', width: 4, get: (p) => bsdTime(cpuTime(c, p)) },
      { head: 'COMMAND', width: 0, left: true, get: (p) => p.args.join(' ') },
    ]
  } else {
    cols = [
      { head: 'PID', width: 7, get: (p) => String(p.pid) },
      { head: 'TTY', width: 8, left: true, get: (p) => p.tty },
      { head: 'TIME', width: 8, get: (p) => longTime(cpuTime(c, p)) },
      { head: 'CMD', width: 0, left: true, get: (p) => p.comm },
    ]
  }
  c.out(render(c, cols, procs, !noHeaders))
  return procs.length ? 0 : 1
}

function matchProcs(
  c: Ctx,
  args: string[],
  name: string,
): { procs: Proc[]; sig: number; flags: Set<string>; error?: number } {
  const flags = new Set<string>()
  let pattern: string | null = null
  let users: number[] | null = null
  let sig = 15
  for (let i = 0; i < args.length; i++) {
    const a = args[i] as string
    if (a === '-u' || a === '-U') {
      users = (args[++i] ?? '').split(',').map((u) => userByName(c.m.vfs, u)?.uid ?? Number(u))
      continue
    }
    if (a === '--signal') {
      sig = signalNumber(args[++i] ?? '') ?? 15
      continue
    }
    if (a.startsWith('-') && a.length > 1) {
      const n = signalNumber(a.slice(1))
      if (name !== 'pgrep' && n !== null && !/^-[lafxnoc]+$/.test(a)) {
        sig = n
        continue
      }
      for (const ch of a.slice(1)) flags.add(ch)
      continue
    }
    pattern = a
  }
  if (pattern === null && !users) {
    c.err(`${name}: no matching criteria specified\nTry \`${name} --help' for more information.\n`)
    return { procs: [], sig, flags, error: 2 }
  }
  let re: RegExp
  try {
    re = new RegExp(flags.has('x') ? `^(?:${pattern ?? ''})$` : (pattern ?? ''))
  } catch {
    c.err(`${name}: invalid regular expression\n`)
    return { procs: [], sig, flags, error: 2 }
  }
  let procs = c.m
    .liveProcs()
    .filter((p) => p.pid !== c.pid && p.comm !== '' && !(p.args[0]?.startsWith('[') ?? false))
  procs = procs.filter((p) => (pattern === null ? true : re.test(flags.has('f') ? p.args.join(' ') : p.comm)))
  if (users) procs = procs.filter((p) => users?.includes(p.uid))
  if (flags.has('n')) procs = procs.slice(-1)
  if (flags.has('o')) procs = procs.slice(0, 1)
  return { procs, sig, flags }
}

function pgrep(c: Ctx): number {
  const { procs, flags, error } = matchProcs(c, c.argv.slice(1), 'pgrep')
  if (error) return error
  if (flags.has('c')) {
    c.out(`${procs.length}\n`)
    return procs.length ? 0 : 1
  }
  for (const p of procs)
    c.out(
      flags.has('a')
        ? `${p.pid} ${p.args.join(' ')}\n`
        : flags.has('l')
          ? `${p.pid} ${p.comm}\n`
          : `${p.pid}\n`,
    )
  return procs.length ? 0 : 1
}

function pkill(c: Ctx): number {
  const { procs, sig, error } = matchProcs(c, c.argv.slice(1), 'pkill')
  if (error) return error
  let any = false
  for (const p of procs) {
    const e = c.m.signal(p.pid, sig, c.cred)
    if (e === 'EPERM') c.err(`pkill: killing pid ${p.pid} failed: Operation not permitted\n`)
    else any = true
  }
  return any ? 0 : 1
}

function killall(c: Ctx): number {
  const args = c.argv.slice(1)
  let sig = 15
  const names: string[] = []
  for (let i = 0; i < args.length; i++) {
    const a = args[i] as string
    if (a === '-s' || a === '--signal') sig = signalNumber(args[++i] ?? '') ?? 15
    else if (a.startsWith('-')) sig = signalNumber(a.slice(1)) ?? sig
    else names.push(a)
  }
  let status = 0
  for (const n of names) {
    const procs = c.m.liveProcs().filter((p) => p.comm === n)
    if (!procs.length) {
      c.err(`${n}: no process found\n`)
      status = 1
      continue
    }
    for (const p of procs) {
      const e = c.m.signal(p.pid, sig, c.cred)
      if (e) {
        c.err(
          simNote(
            `killall could not signal ${n} (${p.pid}): ${e === 'EPERM' ? 'Operation not permitted' : 'No such process'}`,
          ),
        )
        status = 1
      }
    }
  }
  return status
}

function pidof(c: Ctx): number {
  const pids = c.m
    .liveProcs()
    .filter((p) => c.argv.slice(1).includes(p.comm))
    .map((p) => p.pid)
    .sort((a, b) => b - a)
  if (!pids.length) return 1
  c.out(pids.join(' ') + '\n')
  return 0
}

function killProg(c: Ctx): number {
  const args = c.argv.slice(1)
  if (args[0] === '-l' || args[0] === '-L') {
    const names = Object.values(SIGNALS)
    c.out(names.slice(0, 16).join(' ') + '\n' + names.slice(16).join(' ').replace('IO', 'POLL') + '\n')
    return 0
  }
  let sig = 15
  const targets: string[] = []
  for (let i = 0; i < args.length; i++) {
    const a = args[i] as string
    if (a === '-s' || a === '--signal') sig = signalNumber(args[++i] ?? '') ?? 15
    else if (a.startsWith('-') && !/^-\d+$/.test(a)) {
      const n = signalNumber(a.slice(1))
      if (n === null) {
        c.err(simNote(`kill: unknown signal ${a.slice(1)}`))
        return 1
      }
      sig = n
    } else if (/^-\d+$/.test(a) && !targets.length && i === 0) sig = Number(a.slice(1))
    else targets.push(a)
  }
  let status = 0
  for (const t of targets) {
    const e = c.m.signal(Number(t), sig, c.cred)
    if (e) {
      c.err(simNote(`kill ${t}: ${e === 'ESRCH' ? 'No such process' : 'Operation not permitted'}`))
      status = 1
    }
  }
  return status
}

const POLICIES: Record<string, Proc['policy']> = {
  f: 'SCHED_FIFO',
  r: 'SCHED_RR',
  o: 'SCHED_OTHER',
  b: 'SCHED_BATCH',
  i: 'SCHED_IDLE',
  d: 'SCHED_DEADLINE',
}

function chrt(c: Ctx): number {
  const args = c.argv.slice(1)
  let policy: Proc['policy'] | null = null
  let pidMode = false
  const rest: string[] = []
  for (const a of args) {
    if (a === '-m' || a === '--max') {
      c.out(
        'SCHED_OTHER min/max priority\t: 0/0\nSCHED_FIFO min/max priority\t: 1/99\nSCHED_RR min/max priority\t: 1/99\nSCHED_BATCH min/max priority\t: 0/0\nSCHED_IDLE min/max priority\t: 0/0\nSCHED_DEADLINE min/max priority\t: 0/0\n',
      )
      return 0
    }
    if (/^-[froibdp]+$/.test(a)) {
      for (const ch of a.slice(1)) {
        if (ch === 'p') pidMode = true
        else policy = POLICIES[ch] ?? policy
      }
      continue
    }
    if (a === '--fifo') policy = 'SCHED_FIFO'
    else if (a === '--rr') policy = 'SCHED_RR'
    else if (a === '--other') policy = 'SCHED_OTHER'
    else if (a === '--pid') pidMode = true
    else rest.push(a)
  }
  if (pidMode) {
    if (rest.length === 1) {
      const pid = Number(rest[0])
      const p = c.m.proc(pid)
      if (!p) {
        c.err(`chrt: failed to get pid ${pid}'s policy: No such process\n`)
        return 1
      }
      c.out(
        `pid ${pid}'s current scheduling policy: ${p.policy}\npid ${pid}'s current scheduling priority: ${p.rtprio}\n`,
      )
      return 0
    }
    const prio = Number(rest[0])
    const pid = Number(rest[1])
    const pol = policy ?? 'SCHED_RR'
    const p = c.m.proc(pid)
    if (!p) {
      c.err(`chrt: failed to set pid ${pid}'s policy: No such process\n`)
      return 1
    }
    const rt = pol === 'SCHED_FIFO' || pol === 'SCHED_RR'
    if ((rt && (prio < 1 || prio > 99)) || (!rt && prio !== 0) || Number.isNaN(prio)) {
      c.err(`chrt: unsupported priority value for the policy: ${rest[0]} (see --max for valid range)\n`)
      return 1
    }
    if (c.cred.uid !== 0 && (rt || p.uid !== c.cred.uid)) {
      c.err(`chrt: failed to set pid ${pid}'s policy: Operation not permitted\n`)
      return 1
    }
    p.policy = pol
    p.rtprio = rt ? prio : 0
    return 0
  }
  c.err(
    simNote('chrt starting a new command is not modelled; use `chrt -f -p PRIO PID` on a running process'),
  )
  return 1
}

function renice(c: Ctx): number {
  const args = c.argv.slice(1)
  let prio: number | null = null
  const pids: number[] = []
  for (let i = 0; i < args.length; i++) {
    const a = args[i] as string
    if (a === '-n' || a === '--priority') prio = Number(args[++i])
    else if (a === '-p' || a === '--pid') continue
    else if (/^-?\d+$/.test(a)) {
      if (prio === null) prio = Number(a)
      else pids.push(Number(a))
    }
  }
  if (prio === null || !pids.length) {
    c.err('renice: bad value\n')
    return 1
  }
  prio = Math.max(-20, Math.min(19, prio))
  let status = 0
  for (const pid of pids) {
    const p = c.m.proc(pid)
    if (!p) {
      c.err(`renice: failed to get priority for ${pid} (process ID): No such process\n`)
      status = 1
      continue
    }
    if (c.cred.uid !== 0 && (p.uid !== c.cred.uid || prio < p.nice)) {
      c.err(`renice: failed to set priority for ${pid} (process ID): Permission denied\n`)
      status = 1
      continue
    }
    c.out(`${pid} (process ID) old priority ${p.nice}, new priority ${prio}\n`)
    p.nice = prio
  }
  return status
}

// nice(1), GNU coreutils: run a program with an adjusted niceness (default +10). Lowering it needs
// root; otherwise nice prints a warning and still runs the program at the current niceness.
function nice(c: Ctx): number {
  const args = c.argv.slice(1)
  const base = c.m.s.procs.get(c.sh.pid)?.nice ?? 0
  let adj = 10
  let i = 0
  const a0 = args[0] ?? ''
  if (a0 === '-n' || a0 === '--adjustment') {
    adj = Number(args[1])
    i = 2
  } else if (/^-n-?\d+$/.test(a0)) {
    adj = Number(a0.slice(2))
    i = 1
  } else if (/^--adjustment=-?\d+$/.test(a0)) {
    adj = Number(a0.split('=')[1])
    i = 1
  } else if (/^-\d+$/.test(a0)) {
    adj = Number(a0.slice(1))
    i = 1
  }
  if (!Number.isFinite(adj)) {
    c.err(`nice: invalid adjustment '${args[i - 1] ?? ''}'\n`)
    return 125
  }
  const cmd = args.slice(i)
  if (!cmd.length) {
    c.out(`${base}\n`)
    return 0
  }
  let target = Math.max(-20, Math.min(19, base + adj))
  if (target < base && c.cred.uid !== 0) {
    c.err('nice: cannot set niceness: Permission denied\n')
    target = base
  }
  // Keep the job's background flag: `nice -n 5 sleep 300 &` must leave sleep running.
  return c.m.interp.execExternal(c.sh, cmd, c.env, c.io, c.cred, { top: false, bg: c.bg, nice: target })
}

register('ps', ps)
register('pgrep', pgrep)
register('pkill', pkill)
register('killall', killall)
register('pidof', pidof, '/usr/bin')
register('kill', killProg)
register('chrt', chrt)
register('renice', renice)
register('nice', nice)
