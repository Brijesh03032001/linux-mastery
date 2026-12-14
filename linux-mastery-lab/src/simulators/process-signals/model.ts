// Processes, fork / exec / wait and signals, following Lesson 3.1 (and Lesson 1.1 for fork and exec).
// Pure and deterministic: every action takes a World and returns a new World plus log events.
//
// Rules modelled (Lesson 3.1 unless noted):
// * KILL and STOP cannot be caught; HUP, INT and TERM can have handlers; the default action of HUP,
//   INT, TERM and KILL is to terminate.
// * A process in D (uninterruptible sleep) is not interrupted, even by SIGKILL, until the I/O returns:
//   signals stay pending and act when it does.
// * A stopped process (T) keeps signals pending until SIGCONT, except SIGKILL, which ends it.
// * An exited process is a zombie (Z) until its parent calls wait(). A zombie cannot be killed.
// * When a parent exits, its children are orphans and the kernel re-parents them to PID 1, which reaps them.
// * Closing the terminal: the shell gets SIGHUP and resends it to its jobs; nohup makes a job ignore it.
// Two further kernel rules are modelled because the scenarios reach them (bash(1), POSIX, kill(2)):
// * An interactive bash with no trap ignores SIGTERM and catches SIGINT.
// * When a process group becomes orphaned and one of its members is stopped, every member gets
//   SIGHUP then SIGCONT.

export type ProcState = 'R' | 'S' | 'D' | 'T' | 'Z'
export const STATES: ProcState[] = ['R', 'S', 'D', 'T', 'Z']

export const STATE_INFO: Record<ProcState, { name: string; note: string }> = {
  R: { name: 'Running or runnable', note: 'On a CPU or waiting in the run queue.' },
  S: { name: 'Sleeping (interruptible)', note: 'Waiting for an event. Most processes, most of the time.' },
  D: {
    name: 'Uninterruptible sleep',
    note: 'Waiting on I/O (disk, NFS). Cannot be interrupted, even by SIGKILL, until the I/O returns. Counts toward the load average.',
  },
  T: { name: 'Stopped', note: 'By SIGSTOP or Ctrl+Z, or being traced.' },
  Z: { name: 'Zombie', note: 'Has exited, but the parent has not collected its status with wait().' },
}

export type Sig = 'HUP' | 'INT' | 'KILL' | 'TERM' | 'CONT' | 'STOP'
/** The six signals the simulator lets you send, in the order of the buttons. */
export const SIGNALS: Sig[] = ['TERM', 'KILL', 'INT', 'HUP', 'STOP', 'CONT']

/** Numbers follow signal(7) for x86 and ARM, as in the Lesson 3.1 table. */
export const SIGNAL_INFO: Record<
  Sig,
  { number: number; catchable: boolean; meaning: string; defaultAction: 'terminate' | 'stop' | 'continue' }
> = {
  HUP: {
    number: 1,
    catchable: true,
    meaning: 'Terminal closed. Many daemons reload config',
    defaultAction: 'terminate',
  },
  INT: { number: 2, catchable: true, meaning: 'Interrupt (Ctrl+C)', defaultAction: 'terminate' },
  KILL: { number: 9, catchable: false, meaning: 'Kill immediately', defaultAction: 'terminate' },
  TERM: {
    number: 15,
    catchable: true,
    meaning: 'Polite request to terminate (the default of kill)',
    defaultAction: 'terminate',
  },
  CONT: { number: 18, catchable: true, meaning: 'Continue a stopped process', defaultAction: 'continue' },
  STOP: { number: 19, catchable: false, meaning: 'Stop the process', defaultAction: 'stop' },
}

/** Other signal numbers mentioned in the narration (signal(7), x86 and ARM). */
export const SIGNAL_NUMBER = {
  HUP: 1,
  INT: 2,
  QUIT: 3,
  KILL: 9,
  TERM: 15,
  CHLD: 17,
  CONT: 18,
  STOP: 19,
  TSTP: 20,
} as const

type Catchable = 'HUP' | 'INT' | 'TERM'
/**
 * What a process does with a catchable signal in this simulation.
 * cleanup-exit: a handler cleans up, then exits. reload: re-read config, keep running.
 * ignore: the disposition is "ignore" (nohup, or interactive bash and SIGTERM).
 * new-prompt: interactive bash and SIGINT. hangup-jobs: interactive bash and SIGHUP.
 * Missing: the default action (terminate).
 */
export type Disposition = 'cleanup-exit' | 'reload' | 'ignore' | 'new-prompt' | 'hangup-jobs'

export interface Proc {
  pid: number
  ppid: number
  /** process group (a job) and session */
  pgid: number
  sid: number
  name: string
  /** what was typed or what it is */
  cmd: string
  role: string
  state: ProcState
  /** state to return to after SIGCONT or when the I/O returns */
  resume: 'R' | 'S'
  handlers: Partial<Record<Catchable, Disposition>>
  /** Does this process call wait() for its children? */
  reaps: boolean
  /** Signals that arrived while in D or T */
  pending: Sig[]
  job?: number
  lockFile?: string
  /** PID 1: the simulation does not let you signal it */
  init?: boolean
  /** this process owns the terminal of the shell with this PID (the SSH connection) */
  ptyFor?: number
  isShell?: boolean
  /** does I/O that can hang (an NFS copy) */
  canBlock?: boolean
  /** how a zombie ended */
  exit?: string
  /** re-parented to PID 1 after its parent exited */
  adopted?: boolean
}

export type EventKind =
  'signal' | 'handler' | 'state' | 'exit' | 'reap' | 'reparent' | 'info' | 'warn' | 'fork' | 'exec'
export interface LogEvent {
  kind: EventKind
  text: string
  pid?: number
}

export interface World {
  procs: Proc[]
  nextPid: number
  nextJob: number
  /** files left behind because no cleanup ran */
  leftovers: string[]
  /** lines printed in the terminal by the shell (job numbers) */
  terminal: string[]
}

export interface Outcome {
  world: World
  events: LogEvent[]
}

// ---------------------------------------------------------------------------------------------
// The starting tree. PIDs are illustrative.

const base = (p: Omit<Proc, 'pending' | 'resume' | 'handlers' | 'reaps'> & Partial<Proc>): Proc => ({
  pending: [],
  resume: p.state === 'R' ? 'R' : 'S',
  handlers: {},
  reaps: true,
  ...p,
})

export const SHELL_PID = 2107
export const SESSION_PID = 2101

export function initialWorld(): World {
  return {
    nextPid: 2190,
    nextJob: 5,
    leftovers: [],
    terminal: ['[1] 2150', '[2] 2160', '[3] 2170', '[4] 2180'],
    procs: [
      base({
        pid: 1,
        ppid: 0,
        pgid: 1,
        sid: 1,
        name: 'systemd',
        cmd: '/sbin/init',
        role: 'PID 1, the ancestor of every process. It reaps orphans.',
        state: 'S',
        init: true,
      }),
      base({
        pid: 812,
        ppid: 1,
        pgid: 812,
        sid: 812,
        name: 'sshd',
        cmd: 'sshd (listener)',
        role: 'The SSH server, listening for new connections.',
        state: 'S',
        handlers: { HUP: 'reload', TERM: 'cleanup-exit' },
      }),
      base({
        pid: SESSION_PID,
        ppid: 812,
        pgid: SESSION_PID,
        sid: SESSION_PID,
        name: 'sshd',
        cmd: 'sshd (your connection)',
        role: 'Serves your SSH connection and owns your terminal.',
        state: 'S',
        ptyFor: SHELL_PID,
      }),
      base({
        pid: SHELL_PID,
        ppid: SESSION_PID,
        pgid: SHELL_PID,
        sid: SHELL_PID,
        name: 'bash',
        cmd: '-bash',
        role: 'Your interactive shell. With no trap set it ignores SIGTERM and catches SIGINT.',
        state: 'S',
        isShell: true,
        handlers: { TERM: 'ignore', INT: 'new-prompt', HUP: 'hangup-jobs' },
      }),
      ...jobProcs('sleep', 2150, 1),
      ...jobProcs('app', 2160, 2),
      ...jobProcs('cp', 2170, 3),
      ...jobProcs('nohup', 2180, 4),
    ],
  }
}

export type JobTemplate = 'sleep' | 'app' | 'cp' | 'nohup'
export const JOB_TEMPLATES: { id: JobTemplate; command: string; label: string }[] = [
  { id: 'sleep', command: 'sleep 300 &', label: 'A plain background job' },
  { id: 'app', command: './app &', label: 'A program that forks a gzip child and never calls wait()' },
  { id: 'cp', command: 'cp big.iso /mnt/nfs/ &', label: 'A copy to an NFS share that can hang in D' },
  { id: 'nohup', command: 'nohup sleep 600 &', label: 'A job started with nohup (ignores SIGHUP)' },
]

function jobProcs(t: JobTemplate, pid: number, job: number): Proc[] {
  const common = { ppid: SHELL_PID, pgid: pid, sid: SHELL_PID, job }
  switch (t) {
    case 'sleep':
      return [
        base({
          ...common,
          pid,
          name: 'sleep',
          cmd: 'sleep 300 &',
          role: `Job [${job}]. No signal handlers.`,
          state: 'S',
        }),
      ]
    case 'nohup':
      return [
        base({
          ...common,
          pid,
          name: 'sleep',
          cmd: 'nohup sleep 600 &',
          role: `Job [${job}], started with nohup, so SIGHUP is ignored.`,
          state: 'S',
          handlers: { HUP: 'ignore' },
        }),
      ]
    case 'cp':
      return [
        base({
          ...common,
          pid,
          name: 'cp',
          cmd: 'cp big.iso /mnt/nfs/ &',
          role: `Job [${job}]. Copies a file to an NFS share, so it can get stuck in D.`,
          state: 'S',
          canBlock: true,
        }),
      ]
    case 'app':
      return [
        base({
          ...common,
          pid,
          name: 'app',
          cmd: './app &',
          role: `Job [${job}]. Its SIGTERM handler removes /tmp/app.lock. It never calls wait() for its child.`,
          state: 'S',
          reaps: false,
          lockFile: '/tmp/app.lock',
          handlers: { TERM: 'cleanup-exit' },
        }),
        base({
          pid: pid + 1,
          ppid: pid,
          pgid: pid,
          sid: SHELL_PID,
          name: 'gzip',
          cmd: 'gzip (started by app)',
          role: 'Child of app, compressing data on the CPU.',
          state: 'R',
        }),
      ]
  }
}

// ---------------------------------------------------------------------------------------------
// Helpers

class Ctx {
  w: World
  ev: LogEvent[] = []
  constructor(w: World) {
    this.w = {
      ...w,
      procs: w.procs.map((p) => ({ ...p, handlers: { ...p.handlers }, pending: [...p.pending] })),
      leftovers: [...w.leftovers],
      terminal: [...w.terminal],
    }
  }
  get(pid: number) {
    return this.w.procs.find((p) => p.pid === pid)
  }
  push(kind: EventKind, text: string, pid?: number) {
    this.ev.push(pid == null ? { kind, text } : { kind, text, pid })
  }
  done(): Outcome {
    return { world: this.w, events: this.ev }
  }
}

export const isAlive = (p: Proc) => p.state !== 'Z'
export const label = (p: Pick<Proc, 'name' | 'pid'>) => `${p.name} (${p.pid})`
export const sigName = (s: Sig) => `SIG${s} (${SIGNAL_INFO[s].number})`
export const childrenOf = (w: World, pid: number) => w.procs.filter((p) => p.ppid === pid)

function isOrphanedGroup(c: Ctx, pgid: number): boolean {
  const members = c.w.procs.filter((p) => p.pgid === pgid && isAlive(p))
  if (members.length === 0) return false
  return !members.some((m) => {
    const parent = c.get(m.ppid)
    return parent != null && isAlive(parent) && parent.pgid !== pgid && parent.sid === m.sid
  })
}

// ---------------------------------------------------------------------------------------------
// Signal delivery

function deliver(c: Ctx, pid: number, sig: Sig, from: string) {
  const p = c.get(pid)
  if (!p) return
  c.push('signal', `${from} sends ${sigName(sig)} to ${label(p)}.`, p.pid)
  if (p.init) {
    c.push(
      'info',
      'PID 1 is special: the kernel delivers to it only the signals it has installed handlers for. This simulation does not signal systemd.',
      p.pid,
    )
    return
  }
  if (p.state === 'Z') {
    c.push(
      'info',
      `${label(p)} is a zombie: it has already exited, so there is nothing to kill. Its parent must call wait(), or the parent must end so PID 1 adopts and reaps it.`,
      p.pid,
    )
    return
  }
  if (p.state === 'D') {
    if (!p.pending.includes(sig)) p.pending.push(sig)
    c.push(
      'warn',
      sig === 'KILL'
        ? `${label(p)} is in uninterruptible sleep (D). Even SIGKILL cannot interrupt it: the signal stays pending until the I/O returns.`
        : `${label(p)} is in uninterruptible sleep (D), so ${sigName(sig)} stays pending until the I/O returns.`,
      p.pid,
    )
    return
  }
  if (p.state === 'T') {
    if (sig === 'KILL') return terminate(c, p, 'killed by SIGKILL', { cleanup: false })
    if (sig === 'CONT') return continueProc(c, p)
    if (sig === 'STOP') {
      c.push('info', `${label(p)} is already stopped.`, p.pid)
      return
    }
    if (!p.pending.includes(sig)) p.pending.push(sig)
    c.push(
      'info',
      `${label(p)} is stopped (T), so ${sigName(sig)} stays pending until SIGCONT resumes it.`,
      p.pid,
    )
    return
  }
  act(c, p, sig)
}

/** The process is running or sleeping (R or S): the signal acts now. */
function act(c: Ctx, p: Proc, sig: Sig) {
  if (sig === 'KILL') {
    c.push(
      'info',
      'SIGKILL cannot be caught: the kernel removes the process at once, with no cleanup.',
      p.pid,
    )
    return terminate(c, p, 'killed by SIGKILL', { cleanup: false })
  }
  if (sig === 'STOP') {
    p.resume = p.state === 'R' ? 'R' : 'S'
    p.state = 'T'
    c.push('state', `${label(p)} is stopped (T). SIGSTOP cannot be caught or ignored.`, p.pid)
    return
  }
  if (sig === 'CONT') {
    c.push('info', `${label(p)} is not stopped, so SIGCONT changes nothing.`, p.pid)
    return
  }
  const d = p.handlers[sig]
  switch (d) {
    case 'ignore':
      c.push(
        'handler',
        p.isShell
          ? `${label(p)} is an interactive shell with no trap set, so it ignores SIGTERM. Nothing happens.`
          : `${label(p)} ignores ${sigName(sig)} (nohup set it to be ignored before starting the program). It keeps running.`,
        p.pid,
      )
      return
    case 'reload':
      c.push(
        'handler',
        `${label(p)} catches ${sigName(sig)} and re-reads its configuration. It keeps running.`,
        p.pid,
      )
      return
    case 'new-prompt':
      c.push(
        'handler',
        `${label(p)} catches SIGINT: it discards the current line and prints a new prompt. It keeps running.`,
        p.pid,
      )
      return
    case 'cleanup-exit': {
      const lock = p.lockFile
      c.push(
        'handler',
        `${label(p)} catches ${sigName(sig)}, cleans up${lock ? ` (removes ${lock})` : ''}, then exits.`,
        p.pid,
      )
      p.lockFile = undefined
      return terminate(c, p, `exited after handling SIG${sig}`, { cleanup: true })
    }
    case 'hangup-jobs':
      return shellHangup(c, p)
    default:
      c.push(
        'info',
        `${label(p)} has no handler for ${sigName(sig)} in this simulation, so the default action applies: terminate.`,
        p.pid,
      )
      return terminate(c, p, `killed by SIG${sig}`, { cleanup: false })
  }
}

function continueProc(c: Ctx, p: Proc) {
  p.state = p.resume
  c.push('state', `${label(p)} continues (${p.state}).`, p.pid)
  reapZombieChildren(c, p)
  flushPending(c, p)
}

/** Deliver signals that waited while the process was in D or T. A pending SIGKILL wins. */
function flushPending(c: Ctx, p: Proc) {
  const pending = p.pending
  p.pending = []
  if (pending.length === 0) return
  if (pending.includes('KILL')) {
    c.push('info', `The pending SIGKILL for ${label(p)} takes effect now.`, p.pid)
    return terminate(c, p, 'killed by SIGKILL', { cleanup: false })
  }
  for (const s of pending) {
    if (!isAlive(p)) return
    c.push('info', `The pending ${sigName(s)} for ${label(p)} is delivered now.`, p.pid)
    if (p.state === 'T') {
      if (s === 'CONT') continueProc(c, p)
      else if (!p.pending.includes(s)) p.pending.push(s)
    } else act(c, p, s)
  }
}

/** Interactive bash and SIGHUP (bash(1)): resend SIGHUP to every job, SIGCONT to stopped ones, then exit. */
function shellHangup(c: Ctx, sh: Proc) {
  c.push(
    'handler',
    `${label(sh)} catches SIGHUP. Before exiting it resends SIGHUP to every job, and SIGCONT to stopped jobs so they receive it.`,
    sh.pid,
  )
  const groups = [
    ...new Set(
      childrenOf(c.w, sh.pid)
        .filter((k) => k.job != null && isAlive(k))
        .map((k) => k.pgid),
    ),
  ].sort((a, b) => a - b)
  for (const g of groups) {
    const members = () => c.w.procs.filter((m) => m.pgid === g && isAlive(m)).sort((a, b) => a.pid - b.pid)
    for (const m of members()) if (isAlive(m)) deliver(c, m.pid, 'HUP', label(sh))
    for (const m of members()) if (isAlive(m) && m.state === 'T') deliver(c, m.pid, 'CONT', label(sh))
  }
  terminate(c, sh, 'exited after handling SIGHUP', { cleanup: true })
}

function terminate(c: Ctx, p: Proc, how: string, { cleanup }: { cleanup: boolean }) {
  if (!isAlive(p)) return
  const kids = childrenOf(c.w, p.pid)
  const groups = [...new Set([p.pgid, ...kids.map((k) => k.pgid)])]
  const before = new Map(groups.map((g) => [g, isOrphanedGroup(c, g)]))

  if (p.lockFile && !cleanup) {
    c.w.leftovers.push(p.lockFile)
    c.push(
      'warn',
      `No cleanup ran, so ${p.lockFile} is left behind. A later start of the program may refuse to run.`,
      p.pid,
    )
    p.lockFile = undefined
  }
  c.push('exit', `${label(p)} ${how}.`, p.pid)

  const init = c.get(1)
  for (const k of kids) {
    k.ppid = 1
    k.adopted = true
    c.push('reparent', `${label(k)} is now an orphan: the kernel re-parents it to PID 1 (systemd).`, k.pid)
    if (k.state === 'Z' && init) reap(c, k, init)
  }

  p.state = 'Z'
  p.exit = how
  p.pending = []

  for (const g of groups) {
    if (!before.get(g) && isOrphanedGroup(c, g)) {
      const members = c.w.procs.filter((m) => m.pgid === g && isAlive(m)).sort((a, b) => a.pid - b.pid)
      if (members.some((m) => m.state === 'T')) {
        c.push(
          'info',
          `Process group ${g} is now orphaned and has a stopped member, so the kernel sends SIGHUP, then SIGCONT, to every member.`,
        )
        for (const m of members) if (isAlive(m)) deliver(c, m.pid, 'HUP', 'The kernel')
        for (const m of members) if (isAlive(m) && m.state === 'T') deliver(c, m.pid, 'CONT', 'The kernel')
      }
    }
  }

  notifyParent(c, p)
  if (p.ptyFor != null) hangup(c, p.ptyFor)
}

function notifyParent(c: Ctx, p: Proc) {
  const parent = c.get(p.ppid)
  if (!parent) return
  c.push(
    'signal',
    `${label(p)} is a zombie (Z) for now. The kernel sends SIGCHLD (17) to its parent, ${label(parent)}.`,
    p.pid,
  )
  if (!parent.reaps) {
    c.push(
      'warn',
      `${label(parent)} never calls wait(), so ${label(p)} stays a zombie: no CPU or memory, but its PID and process-table entry stay in use.`,
      p.pid,
    )
    return
  }
  if (parent.state === 'T' || parent.state === 'D') {
    c.push(
      'info',
      `${label(parent)} is ${STATE_INFO[parent.state].name.toLowerCase()}, so it cannot call wait() yet. ${label(p)} stays a zombie until it can.`,
      p.pid,
    )
    return
  }
  reap(c, p, parent)
}

function reap(c: Ctx, child: Proc, parent: Proc) {
  c.w.procs = c.w.procs.filter((x) => x.pid !== child.pid)
  c.push(
    'reap',
    `${label(parent)} calls wait() and collects the exit status of ${label(child)}. The zombie disappears.`,
    parent.pid,
  )
  // An SSH connection ends when its shell exits.
  if (parent.ptyFor === child.pid && isAlive(parent)) {
    terminate(c, parent, 'closes the connection because the shell exited', { cleanup: true })
  }
}

function reapZombieChildren(c: Ctx, p: Proc) {
  if (!p.reaps) return
  for (const k of childrenOf(c.w, p.pid)) if (k.state === 'Z') reap(c, k, p)
}

/** The SSH connection is gone: the terminal hangs up and the kernel signals the session leader. */
function hangup(c: Ctx, shellPid: number) {
  const sh = c.get(shellPid)
  if (!sh || !isAlive(sh)) return
  c.push(
    'info',
    `The connection is gone, so the terminal hangs up: the kernel sends SIGHUP, then SIGCONT, to ${label(sh)}, the session leader.`,
  )
  const wasStopped = sh.state === 'T'
  deliver(c, sh.pid, 'HUP', 'The kernel')
  if (wasStopped && isAlive(sh)) deliver(c, sh.pid, 'CONT', 'The kernel')
}

// ---------------------------------------------------------------------------------------------
// Public actions

export function sendSignal(w: World, pid: number, sig: Sig): Outcome {
  const c = new Ctx(w)
  const p = c.get(pid)
  if (!p) return c.done()
  c.push('info', `$ kill -${sig} ${pid}`)
  deliver(c, pid, sig, 'kill')
  return c.done()
}

/** The NFS server stops answering: the copy is stuck in the kernel in state D. */
export function blockOnIo(w: World, pid: number): Outcome {
  const c = new Ctx(w)
  const p = c.get(pid)
  if (!p || !p.canBlock || (p.state !== 'R' && p.state !== 'S')) return c.done()
  p.resume = p.state
  p.state = 'D'
  c.push(
    'state',
    `The NFS server stops answering. ${label(p)} is waiting inside the kernel for the I/O: state D (uninterruptible sleep). It also counts toward the load average.`,
    p.pid,
  )
  return c.done()
}

export function ioReturns(w: World, pid: number): Outcome {
  const c = new Ctx(w)
  const p = c.get(pid)
  if (!p || p.state !== 'D') return c.done()
  p.state = p.resume
  c.push(
    'state',
    `The NFS server answers and the I/O returns. ${label(p)} leaves state D (${p.state}).`,
    p.pid,
  )
  flushPending(c, p)
  return c.done()
}

/** The process finishes its work and calls exit(0). */
export function exitNormally(w: World, pid: number): Outcome {
  const c = new Ctx(w)
  const p = c.get(pid)
  if (!p || p.init || p.ptyFor != null || p.isShell || (p.state !== 'R' && p.state !== 'S')) return c.done()
  terminate(c, p, 'finishes and calls exit(0)', { cleanup: true })
  return c.done()
}

/** Fix the parent: it now calls wait() for its children, which reaps any zombies. */
export function parentCallsWait(w: World, pid: number): Outcome {
  const c = new Ctx(w)
  const p = c.get(pid)
  if (!p || p.reaps || !isAlive(p)) return c.done()
  p.reaps = true
  c.push('handler', `${label(p)} is fixed so that it calls wait() for its children.`, p.pid)
  if (p.state === 'T' || p.state === 'D') {
    c.push(
      'info',
      `${label(p)} is ${STATE_INFO[p.state].name.toLowerCase()}, so it reaps once it runs again.`,
      p.pid,
    )
  } else reapZombieChildren(c, p)
  return c.done()
}

/** You close the terminal window: the SSH connection ends. */
export function closeTerminal(w: World): Outcome {
  const c = new Ctx(w)
  const session = c.w.procs.find((p) => p.ptyFor != null && isAlive(p))
  if (!session) return c.done()
  c.push('info', 'You close the terminal window, so the SSH connection ends.')
  terminate(c, session, 'ends because the connection closed', { cleanup: true })
  return c.done()
}

/** bash forks, the child execs the command, and bash returns to the prompt (no wait for a background job). */
export function startJob(w: World, t: JobTemplate): Outcome {
  const c = new Ctx(w)
  const sh = c.get(SHELL_PID)
  if (!sh || sh.state !== 'S') {
    c.push('info', 'There is no running shell to start a job from.')
    return c.done()
  }
  const pid = c.w.nextPid
  const job = c.w.nextJob
  const procs = jobProcs(t, pid, job)
  const main = procs[0]!
  c.w.procs.push(...procs)
  c.w.nextPid = pid + procs.length + 8
  c.w.nextJob = job + 1
  c.w.terminal.push(`$ ${main.cmd}`, `[${job}] ${pid}`)
  c.push(
    'fork',
    `bash calls fork: the kernel creates PID ${pid}, a copy of bash, in a new process group for job [${job}].`,
    pid,
  )
  c.push('exec', `PID ${pid} calls execve and becomes ${main.name}. Same PID, new program.`, pid)
  if (procs.length > 1) c.push('fork', `${label(main)} forks ${label(procs[1]!)}.`, procs[1]!.pid)
  c.push(
    'info',
    'bash does not wait for a background job. It prints the job number and PID and shows the prompt again.',
  )
  return c.done()
}

/** Which actions make sense for a process right now (drives the UI buttons). */
export function availableActions(w: World, pid: number) {
  const p = w.procs.find((x) => x.pid === pid)
  const none = { signals: false, block: false, unblock: false, exit: false, fixParent: false }
  if (!p) return none
  return {
    signals: !p.init,
    block: !!p.canBlock && (p.state === 'R' || p.state === 'S'),
    unblock: p.state === 'D',
    exit: !p.init && !p.isShell && p.ptyFor == null && (p.state === 'R' || p.state === 'S'),
    fixParent: !p.reaps && isAlive(p) && childrenOf(w, p.pid).length > 0,
  }
}

/** Depth-first order with depth, for drawing the tree like pstree. */
export function flattenTree(w: World): { proc: Proc; depth: number }[] {
  const out: { proc: Proc; depth: number }[] = []
  const walk = (pid: number, depth: number) => {
    for (const k of childrenOf(w, pid).sort((a, b) => a.pid - b.pid)) {
      out.push({ proc: k, depth })
      walk(k.pid, depth + 1)
    }
  }
  const root = w.procs.find((p) => p.pid === 1)
  if (root) {
    out.push({ proc: root, depth: 0 })
    walk(1, 1)
  }
  return out
}

// ---------------------------------------------------------------------------------------------
// fork, exec and wait as a step-through (Lesson 1.1, section 4: following `cat /etc/hostname`)

export interface MiniProc {
  pid: number
  ppid: number
  name: string
  state: ProcState
  note?: string
}

export interface ForkStep {
  title: string
  note: string
  /** the system call made in this step, if any */
  syscall?: string
  procs: MiniProc[]
  /** terminal lines so far */
  terminal: string[]
  /** PID highlighted in this step */
  active: number | null
}

export type ForkDemo = 'cat' | 'cd'
export const CHILD_PID = 2210

export function forkExecSteps(demo: ForkDemo): ForkStep[] {
  const fixed = (bash: ProcState): MiniProc[] => [
    { pid: 1, ppid: 0, name: 'systemd', state: 'S' },
    { pid: 812, ppid: 1, name: 'sshd', state: 'S' },
    { pid: SESSION_PID, ppid: 812, name: 'sshd', state: 'S' },
    { pid: SHELL_PID, ppid: SESSION_PID, name: 'bash', state: bash },
  ]
  if (demo === 'cd') {
    const typed = ['$ cd /tmp']
    return [
      {
        title: 'You type a command',
        note: 'bash is sleeping (S) while it waits for your input. You type cd /tmp and press Enter.',
        procs: fixed('S'),
        terminal: typed,
        active: SHELL_PID,
      },
      {
        title: 'cd is a builtin',
        note: 'bash parses the line. cd is a builtin, so no new process is needed. It has to be: a child process cannot change its parent’s working directory.',
        procs: fixed('R'),
        terminal: typed,
        active: SHELL_PID,
      },
      {
        title: 'bash changes its own directory',
        note: 'bash itself asks the kernel to change its working directory. No fork, no exec, no wait.',
        syscall: 'chdir("/tmp")',
        procs: fixed('R'),
        terminal: typed,
        active: SHELL_PID,
      },
      {
        title: 'Back to the prompt',
        note: 'The shell process is now in /tmp, and it prints the next prompt.',
        procs: fixed('S'),
        terminal: [...typed, '$'],
        active: SHELL_PID,
      },
    ]
  }
  const typed = ['$ cat /etc/hostname']
  const child = (name: string, state: ProcState, note: string): MiniProc => ({
    pid: CHILD_PID,
    ppid: SHELL_PID,
    name,
    state,
    note,
  })
  return [
    {
      title: 'You type a command',
      note: 'bash is sleeping (S) while it waits for your input. You type cat /etc/hostname and press Enter.',
      procs: fixed('S'),
      terminal: typed,
      active: SHELL_PID,
    },
    {
      title: 'bash finds the program',
      note: 'bash parses the line. cat is not a builtin, so bash searches the directories in PATH and finds /usr/bin/cat.',
      procs: fixed('R'),
      terminal: typed,
      active: SHELL_PID,
    },
    {
      title: 'fork: the shell copies itself',
      note: `bash calls fork, which the C library implements with clone. The kernel creates a child, PID ${CHILD_PID}, a near-copy of bash. Parent and child continue from the same point with different PIDs.`,
      syscall: 'clone()',
      procs: [...fixed('R'), child('bash', 'R', 'copy of bash')],
      terminal: typed,
      active: CHILD_PID,
    },
    {
      title: 'exec in the child, wait in the parent',
      note: `The child calls execve and the kernel loads cat into it: same PID ${CHILD_PID}, new program. Meanwhile the parent calls wait and sleeps (S) until the child ends.`,
      syscall: 'execve("/usr/bin/cat", ...)  and  wait()',
      procs: [...fixed('S'), child('cat', 'R', 'now running cat')],
      terminal: typed,
      active: CHILD_PID,
    },
    {
      title: 'cat asks the kernel for the file',
      note: 'cat calls openat and gets file descriptor 3, read fetches the bytes, and write to descriptor 1 puts them on your terminal. The shell never touches the file.',
      syscall: 'openat → 3, read(3, ...), write(1, ...)',
      procs: [...fixed('S'), child('cat', 'R', 'reading and writing')],
      terminal: [...typed, 'ubuntu-dev'],
      active: CHILD_PID,
    },
    {
      title: 'cat exits and becomes a zombie',
      note: 'cat calls exit_group(0). It is now a zombie (Z): it uses no CPU or memory, only a process-table entry holding its exit status. The kernel sends SIGCHLD (17) to bash.',
      syscall: 'exit_group(0)',
      procs: [...fixed('R'), child('cat', 'Z', 'exit status 0, waiting to be collected')],
      terminal: [...typed, 'ubuntu-dev'],
      active: CHILD_PID,
    },
    {
      title: 'wait returns: the zombie is reaped',
      note: 'bash’s wait returns with the exit status, stored in $? (0). The kernel removes the zombie. bash prints the next prompt and sleeps again.',
      procs: fixed('S'),
      terminal: [...typed, 'ubuntu-dev', '$'],
      active: SHELL_PID,
    },
  ]
}

// ---------------------------------------------------------------------------------------------
// Guided scenarios: a starting world plus the actions that tell one story from the lesson.

export interface Scenario {
  id: string
  label: string
  /** PID to select when the scenario is chosen */
  focus: number
  hint: string
}

export const SCENARIOS: Scenario[] = [
  {
    id: 'term-vs-kill',
    label: 'TERM vs KILL',
    focus: 2160,
    hint: 'Send TERM to app: its handler removes /tmp/app.lock before it exits. Reset, then send KILL: no cleanup runs and the lock file is left behind. Either way, gzip is orphaned and adopted by PID 1.',
  },
  {
    id: 'zombie',
    label: 'Zombie',
    focus: 2161,
    hint: 'Make gzip exit. app never calls wait(), so gzip stays a zombie (Z). Try KILL on it: nothing happens. Then fix the parent (it calls wait()), or end app so PID 1 adopts and reaps the zombie.',
  },
  {
    id: 'd-state',
    label: 'D state',
    focus: 2170,
    hint: 'Make the NFS server hang so cp enters D. Send KILL: it stays pending. Let the I/O return, and the pending SIGKILL takes effect.',
  },
  {
    id: 'stop-cont',
    label: 'STOP and CONT',
    focus: 2150,
    hint: 'Send STOP to sleep (T). Send TERM: it stays pending while stopped. Send CONT: the process resumes and the pending SIGTERM ends it.',
  },
  {
    id: 'logout',
    label: 'Logout and SIGHUP',
    focus: SHELL_PID,
    hint: 'Close the terminal. bash gets SIGHUP and resends it to its jobs: they die, except the nohup job, which is adopted by PID 1 and keeps running.',
  },
]
