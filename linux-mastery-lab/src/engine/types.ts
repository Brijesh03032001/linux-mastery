// Engine state types. Everything here is plain data so a whole machine can be structured-cloned
// (used to simulate a fresh login without touching the learner's session).
import type { Cred, VfsState } from './vfs'

export interface Var {
  value: string
  exported: boolean
  /** `export NAME` on a variable that has no value yet */
  unset?: boolean
}

export interface Shell {
  pid: number
  user: string
  uid: number
  gid: number
  /** Groups fixed when this session started (login, su, newgrp) */
  groups: number[]
  home: string
  /** Logical working directory ($PWD) */
  cwd: string
  cwdId: number
  vars: Map<string, Var>
  aliases: Map<string, string>
  umask: number
  login: boolean
  interactive: boolean
  status: number
  positional: string[]
  argv0: string
  kind: 'login' | 'su' | 'sub' | 'sudo' | 'newgrp' | 'script' | 'subst'
  /** bash's command hash table (hash, type) */
  hash: Map<string, { path: string; hits: number }>
  /** Name used in error messages from a script: "./fo.sh: line 3" */
  scriptName?: string
  line?: number
}

export type SchedPolicy =
  'SCHED_OTHER' | 'SCHED_FIFO' | 'SCHED_RR' | 'SCHED_BATCH' | 'SCHED_IDLE' | 'SCHED_DEADLINE'

export interface Proc {
  pid: number
  ppid: number
  uid: number
  /** comm: the short command name */
  comm: string
  /** full argv as ps shows it */
  args: string[]
  state: 'R' | 'S' | 'D' | 'T' | 'Z' | 'I'
  /** extra STAT flags such as s, l, +, < */
  flags: string
  tty: string
  start: number
  cpuSec: number
  cpuPct: number
  memPct: number
  vszKiB: number
  rssKiB: number
  env: Record<string, string>
  catches: number[]
  signals: number[]
  alive: boolean
  killedBy?: number
  policy: SchedPolicy
  rtprio: number
  nice: number
  unit?: string
  openFiles: number[]
  /** background job that finishes at this clock time */
  endsAt?: number
  /** keep the process after the program returns (daemons, background jobs) */
  persist?: boolean
  /** the state to return to after SIGCONT */
  runState?: 'R' | 'S'
}

export interface LoadedUnit {
  path: string | null
  content: string
  masked: boolean
  description: string
  env: Record<string, string>
  execStart: string
  execStartPre: string[]
  execReload: string | null
  user: string
  wantedBy: string[]
  /** [Install] Also=: units enabled and disabled together with this one */
  also: string[]
  hasInstall: boolean
  docs: string[]
  triggers: string[]
  listen: string[]
  pathWatch: string[]
}

export interface Unit {
  name: string
  loaded: LoadedUnit | null
  active: 'active' | 'inactive' | 'failed' | 'activating'
  sub: string
  result: string
  since: number
  mainPid: number | null
  pids: number[]
  sysv: boolean
  lastProcess?: { pid: number; line: string; status: string }
}

export interface JournalEntry {
  time: number
  ident: string
  pid?: number
  message: string
  unit?: string
  priority: number
  kernel?: boolean
}

export interface Pkg {
  name: string
  version: string
  arch: string
  section: string
  description: string
  source?: string
  installedSizeKiB: number
  depends?: string
  homepage?: string
  files: string[]
  suite: string
  component: string
  priority: string
}

export interface Job {
  n: number
  pid: number
  text: string
  notified: boolean
}

export interface SwapEntry {
  path: string
  id: number
  sizeBytes: number
  usedBytes: number
  prio: number
  type: 'file' | 'partition'
}

export interface MachineState {
  vfs: VfsState
  clock: number
  bootTime: number
  hostname: string
  nextPid: number
  procs: Map<number, Proc>
  units: Map<string, Unit>
  journal: JournalEntry[]
  packages: Pkg[]
  swaps: SwapEntry[]
  memory: { totalKiB: number; usedKiB: number; sharedKiB: number; buffCacheKiB: number }
  sysctl: Map<string, string>
  sessions: Shell[]
  history: string[]
  remembered: Map<string, unknown>
  cols: number
  jobs: Job[]
  labUser: string
  /** /proc/<pid> directories created on demand */
  procDirs: Map<number, number>
  seq: number
  kernel: { release: string; version: string; preemptRt: boolean }
  /** Files a unit's main process opens (O_CREAT|O_APPEND) every time it starts */
  unitOpen: Map<string, string[]>
}

export interface Sink {
  k: 'term' | 'buf' | 'file' | 'null'
  data?: string[]
  id?: number
  /** credentials used for ENOSPC accounting when writing to a file */
  cred?: Cred
}

export interface IO {
  /** null: the terminal (no piped data) */
  stdin: string | null
  out: Sink
  err: Sink
}
