// Lesson 2.4 and Case Study 5 as two small, deterministic models.
//
// Part A: a synthetic generator of wake-up latencies for a periodic task (a 1 ms control loop
// with a 200 µs budget, Case Study 5, Team A). Every number it produces is ILLUSTRATIVE, like the
// lesson's own latency-strip figure. Only the shapes follow the lesson:
//   * the standard kernel has the better average but rare multi-millisecond stalls
//     (non-preemptible sections, interrupt handlers that run first, batched deferred work);
//   * PREEMPT_RT has a slightly higher average and a bounded worst case;
//   * a task in the normal scheduling class gets no such bound, even on PREEMPT_RT;
//   * PREEMPT_RT costs some throughput.
//
// Part B: a one-CPU, tick-by-tick priority scheduler with one lock, to show priority inversion
// (Lesson 2.4, section 6) and how priority inheritance removes it.

import { rng } from '@/lib/utils'

// ---------------------------------------------------------------------------------------------
// Part A: latency lab

export type Kernel = 'standard' | 'rt'
export const KERNELS: Kernel[] = ['standard', 'rt']
export const KERNEL_LABEL: Record<Kernel, string> = { standard: 'Standard kernel', rt: 'PREEMPT_RT kernel' }

/** Case Study 5, Team A: a 1 ms cycle that must not be more than 200 µs late. */
export const CYCLE_US = 1000
export const DEADLINE_US = 200
/** 100,000 wake-ups: 100 seconds of a 1 ms loop. */
export const SAMPLES = 100_000

export interface LatencyParams {
  kernel: Kernel
  /** Background load, 0 to 1 */
  load: number
  /** 0 = the normal (default) scheduling class; 1 to 99 = SCHED_FIFO priority */
  priority: number
  samples: number
  seed: number
}

// Illustrative shape parameters (not measurements). Medians and spreads echo the lesson's figure:
// the standard kernel is quicker and wider, PREEMPT_RT a little slower and tighter.
const MEDIAN_US: Record<Kernel, number> = { standard: 17, rt: 23 }
const SPREAD: Record<Kernel, number> = { standard: 0.35, rt: 0.18 }

/** Standard normal from two uniforms (Box–Muller). */
export function gaussian(u1: number, u2: number): number {
  return Math.sqrt(-2 * Math.log(Math.max(u1, 1e-12))) * Math.cos(2 * Math.PI * u2)
}

/**
 * Wake-up latencies in microseconds. Deterministic: the same params give the same array.
 * Every sample draws the same eight random numbers whatever the settings, so moving a slider
 * changes the effects, not the dice (both kernels see the same random sequence too).
 */
export function generateLatencies(p: LatencyParams): Float64Array {
  const r = rng(p.seed)
  const n = Math.max(0, Math.floor(p.samples))
  const load = Math.min(1, Math.max(0, p.load))
  const prio = Math.min(99, Math.max(0, Math.round(p.priority)))
  const out = new Float64Array(n)
  const median = MEDIAN_US[p.kernel] * (1 + 0.25 * load)
  const spread = SPREAD[p.kernel]
  // On PREEMPT_RT, interrupt handlers are threads with priorities: the higher the task's priority,
  // the less competing real-time work can delay it. 1 = outranked by everything, 99 = by nothing.
  const outranked = prio === 0 ? 1 : (99 - prio) / 98
  const rtBound = 45 + 40 * load + 130 * outranked
  for (let i = 0; i < n; i++) {
    const z = gaussian(r(), r())
    const uWait = r()
    const uWaitLen = r()
    const uIrq = r()
    const uIrqLen = r()
    const uStall = r()
    const uStallLen = r()
    let x = median * Math.exp(spread * z)
    if (prio === 0 && uWait < 0.08 * load) {
      // Normal class: the task waits for its fair share behind the background work.
      x += (0.15 + 0.85 * uWaitLen) * (400 + 3600 * load)
    }
    if (p.kernel === 'standard') {
      // Interrupt bursts and batched deferred work run ahead of the task.
      if (uIrq < 0.004 * (0.25 + load)) x += 30 + 120 * uIrqLen
      // A long non-preemptible stretch: a stall of 1.5 to 6 milliseconds.
      if (uStall < 0.00003 * (0.2 + 2 * load)) x += 1500 * Math.exp(Math.log(4) * uStallLen)
    } else {
      if (uIrq < 0.003 * (0.25 + load)) x += 5 + uIrqLen * (20 + 120 * outranked)
      // A real-time task on PREEMPT_RT has a bounded worst case.
      if (prio > 0) x = Math.min(x, rtBound)
    }
    out[i] = x
  }
  return out
}

/** Nearest-rank percentile of an ascending array (p in 0..100). */
export function percentile(sorted: ArrayLike<number>, p: number): number {
  const n = sorted.length
  if (n === 0) return NaN
  const rank = Math.min(n, Math.max(1, Math.ceil((p / 100) * n)))
  return sorted[rank - 1]!
}

export interface LatencyStats {
  count: number
  mean: number
  p99: number
  max: number
  /** Wake-ups later than the deadline */
  misses: number
}

export function latencyStats(values: ArrayLike<number>, deadline = DEADLINE_US): LatencyStats {
  const n = values.length
  if (n === 0) return { count: 0, mean: NaN, p99: NaN, max: NaN, misses: 0 }
  const sorted = Float64Array.from(values).sort()
  let sum = 0
  let misses = 0
  for (let i = 0; i < n; i++) {
    const v = values[i]!
    sum += v
    if (v > deadline) misses++
  }
  return { count: n, mean: sum / n, p99: percentile(sorted, 99), max: sorted[n - 1]!, misses }
}

/** Log-spaced bins from 10^lo to 10^hi µs, `perDecade` bins per factor of ten. Out-of-range values go to the end bins. */
export function histogram(
  values: ArrayLike<number>,
  lo = 0,
  hi = 4,
  perDecade = 10,
): { edges: number[]; counts: number[] } {
  const nb = (hi - lo) * perDecade
  const edges = Array.from({ length: nb + 1 }, (_, i) => 10 ** (lo + i / perDecade))
  const counts = Array<number>(nb).fill(0)
  for (let i = 0; i < values.length; i++) {
    const v = values[i]!
    const k = Math.floor((Math.log10(Math.max(v, 1e-9)) - lo) * perDecade)
    const b = Math.min(nb - 1, Math.max(0, k))
    counts[b]!++
  }
  return { edges, counts }
}

/**
 * Work done per second by an ordinary workload, standard kernel = 100. ILLUSTRATIVE: the lesson
 * says "somewhat less" on PREEMPT_RT and that the size depends heavily on the workload.
 */
export function throughputIndex(kernel: Kernel, load: number): number {
  if (kernel === 'standard') return 100
  return Math.round(100 - (4 + 6 * Math.min(1, Math.max(0, load))))
}

export const priorityLabel = (p: number) => (p === 0 ? 'normal (default class)' : `SCHED_FIFO ${p}`)

// ---------------------------------------------------------------------------------------------
// Part B: priority inversion

export type TaskId = 'H' | 'M' | 'L'
export const TASKS: TaskId[] = ['H', 'M', 'L']
export const TASK_NAME: Record<TaskId, string> = { H: 'High', M: 'Medium', L: 'Low' }

export type Seg = { kind: 'run'; ticks: number; critical?: boolean } | { kind: 'lock' } | { kind: 'unlock' }

export interface TaskSpec {
  id: TaskId
  priority: number
  arrival: number
  program: Seg[]
}

export type TaskTick = 'idle' | 'running' | 'ready' | 'blocked' | 'done'

export interface Tick {
  t: number
  running: TaskId | null
  /** The running task is above its own priority because it inherited it */
  boosted: boolean
  /** The running task holds the lock */
  holdsLock: boolean
  state: Record<TaskId, TaskTick>
  /** Effective priority of each task during this tick */
  prio: Record<TaskId, number>
  owner: TaskId | null
  events: string[]
}

export interface Schedule {
  ticks: Tick[]
  /** Last tick each task ran in */
  finish: Record<TaskId, number>
  /** Ticks each task spent blocked on the lock */
  blocked: Record<TaskId, number>
  /** Ticks where H was blocked on the lock while M ran: the inversion */
  inversion: number[]
}

/**
 * The lesson's story: L takes the lock, H wakes and needs it, M wakes and outranks L.
 * `mWork` is how long M computes: without inheritance, H's wait grows with it.
 */
export function inversionTasks(mWork = 6): TaskSpec[] {
  return [
    {
      id: 'L',
      priority: 1,
      arrival: 0,
      program: [
        { kind: 'run', ticks: 1 },
        { kind: 'lock' },
        { kind: 'run', ticks: 3, critical: true },
        { kind: 'unlock' },
        { kind: 'run', ticks: 1 },
      ],
    },
    {
      id: 'H',
      priority: 3,
      arrival: 2,
      program: [
        { kind: 'run', ticks: 1 },
        { kind: 'lock' },
        { kind: 'run', ticks: 2, critical: true },
        { kind: 'unlock' },
        { kind: 'run', ticks: 1 },
      ],
    },
    { id: 'M', priority: 2, arrival: 4, program: [{ kind: 'run', ticks: Math.max(1, Math.round(mWork)) }] },
  ]
}

interface Live {
  spec: TaskSpec
  pc: number
  left: number
  arrived: boolean
  blocked: boolean
  done: boolean
}

/** One CPU, strict priority, preemptive at every tick; lock and unlock take no time. */
export function schedule(tasks: TaskSpec[], inheritance: boolean, maxTicks = 200): Schedule {
  const live: Live[] = tasks.map((spec) => ({
    spec,
    pc: 0,
    left: firstRun(spec, 0),
    arrived: false,
    blocked: false,
    done: spec.program.length === 0,
  }))
  const byId = (id: TaskId) => live.find((x) => x.spec.id === id)!
  let owner: TaskId | null = null
  const waiters: TaskId[] = []
  const ticks: Tick[] = []
  const finish = { H: -1, M: -1, L: -1 } as Record<TaskId, number>
  const blocked = { H: 0, M: 0, L: 0 } as Record<TaskId, number>
  const inversion: number[] = []

  const effective = (x: Live): number => {
    if (!inheritance || owner !== x.spec.id || waiters.length === 0) return x.spec.priority
    return Math.max(x.spec.priority, ...waiters.map((w) => byId(w).spec.priority))
  }

  for (let t = 0; t < maxTicks && live.some((x) => !x.done); t++) {
    const events: string[] = []
    for (const x of live)
      if (!x.arrived && x.spec.arrival === t) {
        x.arrived = true
        if (t > 0) events.push(`${x.spec.id} wakes up.`)
      }

    let chosen: Live | null = null
    for (let guard = 0; guard < 20; guard++) {
      const ready = live.filter((x) => x.arrived && !x.done && !x.blocked)
      if (!ready.length) {
        chosen = null
        break
      }
      const pick = ready.reduce((a, b) => (effective(b) > effective(a) ? b : a))
      const seg = pick.spec.program[pick.pc]
      if (!seg) {
        pick.done = true
        continue
      }
      if (seg.kind === 'lock') {
        if (owner === null) {
          owner = pick.spec.id
          events.push(`${pick.spec.id} takes the lock.`)
          advance(pick)
        } else {
          pick.blocked = true
          waiters.push(pick.spec.id)
          events.push(`${pick.spec.id} needs the lock, which ${owner} holds: ${pick.spec.id} must wait.`)
          if (inheritance && pick.spec.priority > byId(owner).spec.priority)
            events.push(`Priority inheritance: ${owner} now runs at ${pick.spec.id}'s priority.`)
        }
        continue
      }
      if (seg.kind === 'unlock') {
        const wasBoosted = effective(pick) > pick.spec.priority
        owner = null
        events.push(`${pick.spec.id} releases the lock.`)
        const w = waiters.shift()
        if (w) {
          byId(w).blocked = false
          events.push(`${w} can take the lock now.`)
        }
        if (wasBoosted) events.push(`${pick.spec.id} drops back to its own priority.`)
        advance(pick)
        continue
      }
      chosen = pick
      break
    }

    const prio = { H: 0, M: 0, L: 0 } as Record<TaskId, number>
    for (const x of live) prio[x.spec.id] = effective(x)
    const running = chosen?.spec.id ?? null
    const boosted = chosen ? effective(chosen) > chosen.spec.priority : false
    const holdsLock = chosen ? owner === chosen.spec.id : false
    if (chosen) {
      // Explain why the others that could run do not.
      const waiting = live.filter((x) => x !== chosen && x.arrived && !x.done && !x.blocked)
      const prev = ticks.at(-1)
      for (const x of waiting) {
        if (prev?.running === x.spec.id) events.push(`${chosen.spec.id} outranks ${x.spec.id} and runs.`)
        else if (x.spec.arrival === t)
          events.push(
            `${chosen.spec.id}${boosted ? ', at the inherited priority,' : ''} outranks ${x.spec.id}, so ${x.spec.id} waits.`,
          )
      }
      chosen.left--
      if (chosen.left <= 0) advance(chosen)
    }
    const state = {} as Record<TaskId, TaskTick>
    for (const x of live) {
      const id = x.spec.id
      state[id] = !x.arrived
        ? 'idle'
        : x === chosen
          ? 'running'
          : x.done
            ? 'done'
            : x.blocked
              ? 'blocked'
              : 'ready'
      if (state[id] === 'blocked') blocked[id]++
    }
    if (state.H === 'blocked' && running === 'M') inversion.push(t)
    if (chosen) finish[chosen.spec.id] = t
    if (chosen && skipZeroTime(chosen)) events.push(`${chosen.spec.id} finishes.`)
    ticks.push({ t, running, boosted, holdsLock, state, prio, owner, events })
  }
  return { ticks, finish, blocked, inversion }
}

function firstRun(spec: TaskSpec, pc: number): number {
  const s = spec.program[pc]
  return s?.kind === 'run' ? s.ticks : 0
}
function advance(x: Live) {
  x.pc++
  x.left = firstRun(x.spec, x.pc)
}
/** True (and marks the task done) when nothing is left in its program. */
function skipZeroTime(x: Live): boolean {
  if (x.pc >= x.spec.program.length) {
    x.done = true
    return true
  }
  return false
}

/** Plain-language state of one task in one tick, for labels and announcements. */
export function describeCell(tick: Tick, id: TaskId): string {
  const s = tick.state[id]
  if (s === 'running') {
    if (tick.boosted) return `${TASK_NAME[id]} runs at an inherited priority, inside the locked section`
    return tick.holdsLock ? `${TASK_NAME[id]} runs, holding the lock` : `${TASK_NAME[id]} runs`
  }
  if (s === 'blocked') return `${TASK_NAME[id]} waits for the lock`
  if (s === 'ready') return `${TASK_NAME[id]} is ready but outranked`
  if (s === 'done') return `${TASK_NAME[id]} has finished`
  return `${TASK_NAME[id]} is asleep`
}
