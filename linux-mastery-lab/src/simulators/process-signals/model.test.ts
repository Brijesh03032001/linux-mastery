import { describe, expect, it } from 'vitest'
import {
  availableActions,
  blockOnIo,
  closeTerminal,
  exitNormally,
  flattenTree,
  forkExecSteps,
  initialWorld,
  ioReturns,
  parentCallsWait,
  sendSignal,
  SHELL_PID,
  SIGNAL_INFO,
  SIGNAL_NUMBER,
  startJob,
  type Outcome,
  type World,
} from './model'

const APP = 2160
const GZIP = 2161
const SLEEP = 2150
const CP = 2170
const NOHUP = 2180
const LISTENER = 812
const SESSION = 2101

const proc = (w: World, pid: number) => w.procs.find((p) => p.pid === pid)
const chain = (w: World, ...steps: ((w: World) => Outcome)[]) =>
  steps.reduce<{ world: World; texts: string[] }>(
    (acc, f) => {
      const o = f(acc.world)
      return { world: o.world, texts: [...acc.texts, ...o.events.map((e) => e.text)] }
    },
    { world: w, texts: [] },
  )

describe('signal table (Lesson 3.1, signal(7) on x86 and ARM)', () => {
  it('uses the Linux numbers', () => {
    expect(SIGNAL_INFO.HUP.number).toBe(1)
    expect(SIGNAL_INFO.INT.number).toBe(2)
    expect(SIGNAL_INFO.KILL.number).toBe(9)
    expect(SIGNAL_INFO.TERM.number).toBe(15)
    expect(SIGNAL_INFO.CONT.number).toBe(18)
    expect(SIGNAL_INFO.STOP.number).toBe(19)
    expect(SIGNAL_NUMBER).toMatchObject({ QUIT: 3, CHLD: 17, TSTP: 20 })
  })

  it('marks only KILL and STOP as uncatchable', () => {
    const uncatchable = Object.entries(SIGNAL_INFO)
      .filter(([, v]) => !v.catchable)
      .map(([k]) => k)
    expect(uncatchable.sort()).toEqual(['KILL', 'STOP'])
  })
})

describe('the process tree', () => {
  it('starts at PID 1 and runs systemd → sshd → sshd → bash → jobs', () => {
    const w = initialWorld()
    const flat = flattenTree(w)
    expect(flat[0]!.proc).toMatchObject({ pid: 1, name: 'systemd' })
    expect(proc(w, LISTENER)!.ppid).toBe(1)
    expect(proc(w, SESSION)!.ppid).toBe(LISTENER)
    expect(proc(w, SHELL_PID)!.ppid).toBe(SESSION)
    expect(proc(w, SLEEP)!.ppid).toBe(SHELL_PID)
    expect(proc(w, GZIP)!.ppid).toBe(APP)
    // every process has a parent, up to PID 1
    for (const p of w.procs) if (p.pid !== 1) expect(proc(w, p.ppid)).toBeDefined()
  })

  it('does not let you signal PID 1', () => {
    const o = sendSignal(initialWorld(), 1, 'KILL')
    expect(proc(o.world, 1)!.state).toBe('S')
    expect(availableActions(o.world, 1).signals).toBe(false)
  })
})

describe('TERM versus KILL', () => {
  it('lets a handler clean up on SIGTERM', () => {
    const { world, texts } = chain(initialWorld(), (w) => sendSignal(w, APP, 'TERM'))
    expect(proc(world, APP)).toBeUndefined() // exited, and bash reaped it
    expect(world.leftovers).toEqual([])
    expect(texts.some((t) => t.includes('removes /tmp/app.lock'))).toBe(true)
  })

  it('gives SIGKILL no chance to clean up: the lock file is left behind', () => {
    const { world } = chain(initialWorld(), (w) => sendSignal(w, APP, 'KILL'))
    expect(proc(world, APP)).toBeUndefined()
    expect(world.leftovers).toEqual(['/tmp/app.lock'])
  })

  it('terminates a process with no handler on SIGTERM (default action) and its parent reaps it', () => {
    const { world, texts } = chain(initialWorld(), (w) => sendSignal(w, SLEEP, 'TERM'))
    expect(proc(world, SLEEP)).toBeUndefined()
    expect(texts.some((t) => t.includes('SIGCHLD (17)'))).toBe(true)
    expect(texts.some((t) => t.startsWith('bash (2107) calls wait()'))).toBe(true)
  })

  it('keeps a stopped or running process alive under HUP when it ignores HUP (nohup)', () => {
    const { world } = chain(initialWorld(), (w) => sendSignal(w, NOHUP, 'HUP'))
    expect(proc(world, NOHUP)!.state).toBe('S')
  })

  it('makes a daemon reload on SIGHUP instead of exiting', () => {
    const { world, texts } = chain(initialWorld(), (w) => sendSignal(w, LISTENER, 'HUP'))
    expect(proc(world, LISTENER)!.state).toBe('S')
    expect(texts.some((t) => t.includes('re-reads its configuration'))).toBe(true)
  })
})

describe('the interactive shell', () => {
  it('ignores SIGTERM and catches SIGINT', () => {
    let w = sendSignal(initialWorld(), SHELL_PID, 'TERM').world
    expect(proc(w, SHELL_PID)!.state).toBe('S')
    w = sendSignal(w, SHELL_PID, 'INT').world
    expect(proc(w, SHELL_PID)!.state).toBe('S')
  })

  it('cannot reap while stopped, and reaps when continued', () => {
    const { world } = chain(
      initialWorld(),
      (w) => sendSignal(w, SHELL_PID, 'STOP'),
      (w) => exitNormally(w, SLEEP),
    )
    expect(proc(world, SLEEP)!.state).toBe('Z')
    const after = sendSignal(world, SHELL_PID, 'CONT').world
    expect(proc(after, SLEEP)).toBeUndefined()
  })
})

describe('STOP and CONT', () => {
  it('stops with SIGSTOP even if the process has handlers, and keeps TERM pending until CONT', () => {
    let w = sendSignal(initialWorld(), APP, 'STOP').world
    expect(proc(w, APP)!.state).toBe('T')
    w = sendSignal(w, APP, 'TERM').world
    expect(proc(w, APP)!.state).toBe('T')
    expect(proc(w, APP)!.pending).toEqual(['TERM'])
    w = sendSignal(w, APP, 'CONT').world
    expect(proc(w, APP)).toBeUndefined() // resumed, handled TERM, exited, reaped
    expect(w.leftovers).toEqual([])
  })

  it('returns a continued process to its previous state', () => {
    let w = sendSignal(initialWorld(), GZIP, 'STOP').world
    expect(proc(w, GZIP)!.state).toBe('T')
    w = sendSignal(w, GZIP, 'CONT').world
    expect(proc(w, GZIP)!.state).toBe('R')
  })

  it('lets SIGKILL end a stopped process', () => {
    const { world } = chain(
      initialWorld(),
      (w) => sendSignal(w, SLEEP, 'STOP'),
      (w) => sendSignal(w, SLEEP, 'KILL'),
    )
    expect(proc(world, SLEEP)).toBeUndefined()
  })
})

describe('uninterruptible sleep (D)', () => {
  it('keeps even SIGKILL pending until the I/O returns', () => {
    let w = blockOnIo(initialWorld(), CP).world
    expect(proc(w, CP)!.state).toBe('D')
    w = sendSignal(w, CP, 'KILL').world
    expect(proc(w, CP)!.state).toBe('D')
    expect(proc(w, CP)!.pending).toContain('KILL')
    w = ioReturns(w, CP).world
    expect(proc(w, CP)).toBeUndefined()
  })

  it('delivers a pending TERM when the I/O returns', () => {
    const { world } = chain(
      initialWorld(),
      (w) => blockOnIo(w, CP),
      (w) => sendSignal(w, CP, 'TERM'),
      (w) => ioReturns(w, CP),
    )
    expect(proc(world, CP)).toBeUndefined()
  })

  it('returns to S when the I/O returns with nothing pending', () => {
    const { world } = chain(
      initialWorld(),
      (w) => blockOnIo(w, CP),
      (w) => ioReturns(w, CP),
    )
    expect(proc(world, CP)!.state).toBe('S')
  })
})

describe('zombies', () => {
  it('leaves a child as a zombie when its parent never calls wait()', () => {
    const w = exitNormally(initialWorld(), GZIP).world
    expect(proc(w, GZIP)!.state).toBe('Z')
  })

  it('cannot kill a zombie', () => {
    const z = exitNormally(initialWorld(), GZIP).world
    const w = sendSignal(z, GZIP, 'KILL').world
    expect(proc(w, GZIP)!.state).toBe('Z')
  })

  it('is removed when the parent is fixed to call wait()', () => {
    const z = exitNormally(initialWorld(), GZIP).world
    expect(availableActions(z, APP).fixParent).toBe(true)
    const w = parentCallsWait(z, APP).world
    expect(proc(w, GZIP)).toBeUndefined()
  })

  it('is adopted and reaped by PID 1 when the parent ends', () => {
    const z = exitNormally(initialWorld(), GZIP).world
    const { world, texts } = chain(z, (w) => sendSignal(w, APP, 'TERM'))
    expect(proc(world, GZIP)).toBeUndefined()
    expect(texts.some((t) => t.startsWith('systemd (1) calls wait()'))).toBe(true)
  })
})

describe('orphans', () => {
  it('re-parents a running child to PID 1 when its parent exits', () => {
    const w = sendSignal(initialWorld(), APP, 'KILL').world
    expect(proc(w, GZIP)).toMatchObject({ ppid: 1, state: 'R', adopted: true })
  })

  it('keeps your SSH session when the sshd listener stops: the session is adopted by PID 1', () => {
    const w = sendSignal(initialWorld(), LISTENER, 'TERM').world
    expect(proc(w, LISTENER)).toBeUndefined()
    expect(proc(w, SESSION)!.ppid).toBe(1)
    expect(proc(w, SHELL_PID)!.state).toBe('S')
  })

  it('sends SIGHUP then SIGCONT to an orphaned process group with a stopped member', () => {
    const { world, texts } = chain(
      initialWorld(),
      (w) => sendSignal(w, GZIP, 'STOP'),
      (w) => sendSignal(w, APP, 'KILL'),
    )
    expect(texts.some((t) => t.includes('Process group 2160 is now orphaned'))).toBe(true)
    expect(proc(world, GZIP)).toBeUndefined()
  })
})

describe('closing the terminal (SIGHUP)', () => {
  it('kills the jobs except the nohup one, which PID 1 adopts', () => {
    const { world } = chain(initialWorld(), closeTerminal)
    expect(proc(world, SESSION)).toBeUndefined()
    expect(proc(world, SHELL_PID)).toBeUndefined()
    expect(proc(world, SLEEP)).toBeUndefined()
    expect(proc(world, APP)).toBeUndefined()
    expect(proc(world, GZIP)).toBeUndefined()
    expect(proc(world, CP)).toBeUndefined()
    expect(proc(world, NOHUP)).toMatchObject({ ppid: 1, state: 'S' })
    expect(proc(world, LISTENER)!.state).toBe('S')
  })

  it('resumes a stopped job so it receives the SIGHUP', () => {
    const { world } = chain(
      initialWorld(),
      (w) => sendSignal(w, SLEEP, 'STOP'),
      (w) => sendSignal(w, SHELL_PID, 'HUP'),
    )
    expect(proc(world, SLEEP)).toBeUndefined()
  })

  it('leaves a job in D alive until the I/O returns, then the pending SIGHUP ends it', () => {
    let w = blockOnIo(initialWorld(), CP).world
    w = closeTerminal(w).world
    expect(proc(w, CP)).toMatchObject({ state: 'D', ppid: 1 })
    w = ioReturns(w, CP).world
    expect(proc(w, CP)).toBeUndefined()
  })

  it('does not resend SIGHUP if bash is killed with SIGKILL: running jobs survive as orphans', () => {
    const { world } = chain(
      initialWorld(),
      (w) => sendSignal(w, CP, 'STOP'),
      (w) => sendSignal(w, SHELL_PID, 'KILL'),
    )
    expect(proc(world, SHELL_PID)).toBeUndefined()
    expect(proc(world, SLEEP)).toMatchObject({ ppid: 1, state: 'S' })
    expect(proc(world, APP)).toMatchObject({ ppid: 1 })
    // the stopped job's group became orphaned: SIGHUP then SIGCONT ends it
    expect(proc(world, CP)).toBeUndefined()
    // the connection closes because its shell exited
    expect(proc(world, SESSION)).toBeUndefined()
  })
})

describe('starting jobs', () => {
  it('forks and execs a background job without waiting for it', () => {
    const o = startJob(initialWorld(), 'sleep')
    const p = o.world.procs.find((x) => x.pid === 2190)!
    expect(p).toMatchObject({ name: 'sleep', ppid: SHELL_PID, job: 5, pgid: 2190 })
    expect(o.events.map((e) => e.kind)).toEqual(['fork', 'exec', 'info'])
    expect(o.world.terminal.at(-1)).toBe('[5] 2190')
  })

  it('cannot start a job once the shell is gone', () => {
    const gone = closeTerminal(initialWorld()).world
    const o = startJob(gone, 'sleep')
    expect(o.world.procs.length).toBe(gone.procs.length)
  })
})

describe('fork, exec and wait (Lesson 1.1, cat /etc/hostname)', () => {
  const steps = forkExecSteps('cat')

  it('keeps the same PID across exec but changes the program', () => {
    const forked = steps.find((s) => s.syscall === 'clone()')!
    const execd = steps.find((s) => s.syscall?.startsWith('execve'))!
    const a = forked.procs.find((p) => p.ppid === SHELL_PID)!
    const b = execd.procs.find((p) => p.ppid === SHELL_PID)!
    expect(a.pid).toBe(b.pid)
    expect(a.name).toBe('bash')
    expect(b.name).toBe('cat')
  })

  it('has the parent sleep in wait while the child runs, then reap a zombie', () => {
    const execd = steps.find((s) => s.syscall?.startsWith('execve'))!
    expect(execd.procs.find((p) => p.pid === SHELL_PID)!.state).toBe('S')
    const zombie = steps.find((s) => s.procs.some((p) => p.state === 'Z'))!
    expect(zombie.note).toContain('SIGCHLD (17)')
    const last = steps.at(-1)!
    expect(last.procs.some((p) => p.ppid === SHELL_PID)).toBe(false)
    expect(last.terminal).toContain('ubuntu-dev')
  })

  it('runs a builtin such as cd without any new process', () => {
    const cd = forkExecSteps('cd')
    for (const s of cd) expect(s.procs.length).toBe(4)
    expect(cd.some((s) => s.syscall === 'chdir("/tmp")')).toBe(true)
  })
})
