// Demand paging, swap, overcommit and the OOM killer as a pure, deterministic model.
// Facts and figures come from Lesson 2.1 (virtual memory and swap) and case study 1 (the 300 GB job):
// 4 KiB pages, a 256 GB machine and a 300 GB job, vm.overcommit_memory modes 0/1/2, minor and
// major faults, swap-out of not-recently-used anonymous pages, the OOM killer, and the rounded
// costs RAM ~100 ns, NVMe fault ~100 µs, spinning-disk fault ~10 ms.
//
// The machine is scaled: one block stands for 4 GB of pages that behave alike (1,048,576 real
// 4 KiB pages). Fault counters are reported in real pages (blocks x 1,048,576).

import { rng, shuffle } from '@/lib/utils'

export type OvercommitMode = 0 | 1 | 2
export type Storage = 'nvme' | 'hdd'

export const RAM_GB = 256
export const PROGRAM_GB = 300
export const BLOCK_GB = 4
export const PAGE_KIB = 4
/** GB here is binary (GiB), as in the lesson: 300 GB / 4 KiB = 78,643,200, "about 79 million pages". */
export const pagesFor = (gb: number) => (gb * 1024 * 1024) / PAGE_KIB
export const PAGES_PER_BLOCK = pagesFor(BLOCK_GB)
export const RAM_BLOCKS = RAM_GB / BLOCK_GB
export const PROGRAM_BLOCKS = PROGRAM_GB / BLOCK_GB
/** RAM held by the kernel and other processes. Illustrative: chosen so the job's RSS tops out at
 * about 240 GB, the figure in case study 1. Never reclaimed in this model. */
export const RESERVED_GB = 16
export const RESERVED_BLOCKS = RESERVED_GB / BLOCK_GB
export const JOB_RAM_BLOCKS = RAM_BLOCKS - RESERVED_BLOCKS
export const MAX_SWAP_GB = 512
/** vm.overcommit_ratio default */
export const OVERCOMMIT_RATIO = 50
/** The second job (Thursday) runs as this many worker processes (illustrative). */
export const WORKERS = 4
export const JOB = { pid: 4127, name: 'analytics' } as const
/** The kernel log line quoted in case study 1 (the real line continues with memory figures). */
export const OOM_LOG_LINE = `Out of memory: Killed process ${JOB.pid} (${JOB.name})`

/** Rounded figures from Lesson 2.1, section 7. */
export const RAM_NS = 100
export const FAULT_NS: Record<Storage, number> = { nvme: 100_000, hdd: 10_000_000 }
export const STORAGE_LABEL: Record<Storage, string> = { nvme: 'NVMe SSD', hdd: 'Spinning disk' }
export const MODE_LABEL: Record<OvercommitMode, string> = { 0: 'Heuristic', 1: 'Always', 2: 'Never' }

// ---------------------------------------------------------------------------------------------
// Cost of faults

/** average access time = (1 − p) × RAM time + p × fault time (Lesson 2.1, section 7) */
export function averageAccessNs(p: number, faultNs: number, ramNs = RAM_NS): number {
  return (1 - p) * ramNs + p * faultNs
}

/** How many times slower than all-in-RAM. */
export function slowdown(p: number, faultNs: number, ramNs = RAM_NS): number {
  return averageAccessNs(p, faultNs, ramNs) / ramNs
}

/** The lesson's table, rounded as printed there. */
export const LESSON_SLOWDOWN_TABLE = [
  { p: 0.001, nvme: 2, hdd: 101 },
  { p: 0.01, nvme: 11, hdd: 1001 },
] as const

// ---------------------------------------------------------------------------------------------
// Overcommit

export interface CommitDecision {
  who: string
  mode: OvercommitMode
  requestGB: number
  /** Already committed before this request (only mode 2 counts it) */
  committedGB: number
  /** Mode 0: RAM + swap for one request. Mode 2: CommitLimit. Mode 1: none. */
  limitGB: number | null
  allowed: boolean
  rule: string
}

export function decideOvercommit(o: {
  mode: OvercommitMode
  requestGB: number
  swapGB: number
  ramGB?: number
  committedGB?: number
  ratio?: number
  who?: string
}): CommitDecision {
  const ram = o.ramGB ?? RAM_GB
  const committed = o.committedGB ?? 0
  const ratio = o.ratio ?? OVERCOMMIT_RATIO
  const who = o.who ?? JOB.name
  const base = { who, mode: o.mode, requestGB: o.requestGB, committedGB: committed }
  if (o.mode === 1) {
    return {
      ...base,
      limitGB: null,
      allowed: true,
      rule: `Mode 1 (always) never refuses: ${o.requestGB} GB accepted.`,
    }
  }
  if (o.mode === 0) {
    const limit = ram + o.swapGB
    const allowed = o.requestGB <= limit
    return {
      ...base,
      limitGB: limit,
      allowed,
      rule: `${o.requestGB} GB ${allowed ? '≤' : '>'} ${ram} GB RAM + ${o.swapGB} GB swap = ${limit} GB: ${allowed ? 'accepted' : 'refused'}.`,
    }
  }
  const limit = o.swapGB + (ram * ratio) / 100
  const allowed = committed + o.requestGB <= limit
  return {
    ...base,
    limitGB: limit,
    allowed,
    rule: `${committed} GB committed + ${o.requestGB} GB = ${committed + o.requestGB} GB ${allowed ? '≤' : '>'} limit ${limit} GB (${o.swapGB} GB swap + ${ratio}% of ${ram} GB RAM): ${allowed ? 'accepted' : 'refused'}.`,
  }
}

/** Smallest swap (GB) that lets one request of `requestGB` pass the check on its own. */
export function minSwapToPass(
  mode: OvercommitMode,
  requestGB: number,
  ramGB = RAM_GB,
  ratio = OVERCOMMIT_RATIO,
): number {
  if (mode === 1) return 0
  if (mode === 0) return Math.max(0, requestGB - ramGB)
  return Math.max(0, requestGB - (ramGB * ratio) / 100)
}

// ---------------------------------------------------------------------------------------------
// The step-through simulation

export type Owner = 'job' | 'job2' | 'other'
export interface Cell {
  owner: Owner
  /** Block number inside its owner's address space */
  block: number
}
export const cellKey = (c: Cell) => `${c.owner}-${c.block}`

/** Page-table view of one virtual block: not allocated, allocated but never touched, in RAM, in swap. */
export type PageState = 'none' | 'untouched' | 'ram' | 'swap'

export interface Counters {
  /** analytics: virtual size (GB) */
  vszGB: number
  /** analytics: resident set size (GB) */
  rssGB: number
  /** analytics: GB currently in swap */
  jobSwapGB: number
  /** analytics: page faults, counted in real 4 KiB pages */
  minorFaults: number
  majorFaults: number
  /** whole machine */
  swapUsedGB: number
  pagesSwappedOut: number
  pagesSwappedIn: number
  job2VszGB: number
  job2RssGB: number
  /** analytics' major faults × the lesson's per-fault cost for the chosen storage (illustrative) */
  stallSeconds: number
}

export type StepKind =
  | 'start'
  | 'commit'
  | 'refused'
  | 'first-touch'
  | 'retouch'
  | 'fill'
  | 'reclaim'
  | 'overflow'
  | 'lookup'
  | 'round'
  | 'steady'
  | 'thrashing'
  | 'job2'
  | 'job2-fill'
  | 'oom'

export interface LogLine {
  kind: 'kernel' | 'errno'
  text: string
}

export interface Step {
  kind: StepKind
  title: string
  note: string
  ram: (Cell | null)[]
  swap: (Cell | null)[]
  /** analytics' 75 virtual blocks */
  pages: PageState[]
  /** the second job's virtual blocks (empty when there is none) */
  pages2: PageState[]
  counters: Counters
  decisions: CommitDecision[]
  log: LogLine[]
  /** keys of cells that appeared or moved in this step */
  changed: string[]
  fault: 'minor' | 'major' | 'none' | null
  jobAlive: boolean
}

export interface Config {
  swapGB: number
  mode: OvercommitMode
  workingSetGB: number
  storage: Storage
  /** 0 = no second job */
  secondJobGB: number
}

export type Outcome = 'refused' | 'killed' | 'thrashing' | 'steady'

export interface Run {
  steps: Step[]
  outcome: Outcome
  /** Major faults in the last pass over the working set (0 means it fits) */
  lastRoundMajor: number
  workersRefused: number
  oomKills: number
}

const fmt = (n: number) => n.toLocaleString('en-US')
const RUN_ROUNDS = 3
const SEED = 2026

interface BatchStats {
  touches: number
  hits: number
  minor: number
  major: number
  outs: number
  evicted: string[]
  swappedIn: string[]
}
const freshStats = (): BatchStats => ({
  touches: 0,
  hits: 0,
  minor: 0,
  major: 0,
  outs: 0,
  evicted: [],
  swappedIn: [],
})

type TouchResult = 'hit' | 'minor' | 'major' | 'needs-oom'

export function simulate(cfg: Config): Run {
  const swapBlocks = Math.max(0, Math.floor(cfg.swapGB / BLOCK_GB))
  const wsBlocks = Math.max(1, Math.min(PROGRAM_BLOCKS, Math.round(cfg.workingSetGB / BLOCK_GB)))
  const perWorkerBlocks = Math.max(0, Math.floor(cfg.secondJobGB / BLOCK_GB / WORKERS))
  const job2Blocks = perWorkerBlocks * WORKERS
  const faultNs = FAULT_NS[cfg.storage]

  const ram: (Cell | null)[] = Array.from({ length: RAM_BLOCKS }, (_, i) =>
    i < RESERVED_BLOCKS ? { owner: 'other' as const, block: i } : null,
  )
  const swap: (Cell | null)[] = Array.from({ length: swapBlocks }, () => null)
  const pages: PageState[] = Array.from({ length: PROGRAM_BLOCKS }, () => 'none' as const)
  const pages2: PageState[] = Array.from({ length: job2Blocks }, () => 'none' as const)
  /** Least recently used first. Only anonymous memory of the jobs is reclaimable. */
  let lru: string[] = []
  const loc = new Map<string, { where: 'ram' | 'swap'; i: number }>()
  const alive = { job: false, workers: Array.from({ length: WORKERS }, () => false) }
  let committedGB = 0
  let jobMinor = 0
  let jobMajor = 0
  let pagesOut = 0
  let pagesIn = 0
  let oomKills = 0
  let lastRoundMajor = 0
  let changed = new Set<string>()
  const steps: Step[] = []

  const tableOf = (owner: Owner) => (owner === 'job' ? pages : pages2)
  const procOf = (c: Cell): string => (c.owner === 'job' ? 'job' : `w${c.block % WORKERS}`)
  const isAlive = (owner: Owner, block: number) =>
    owner === 'job' ? alive.job : !!alive.workers[block % WORKERS]
  const count = (arr: (Cell | null)[], pred: (c: Cell) => boolean) =>
    arr.reduce((n, c) => n + (c && pred(c) ? 1 : 0), 0)

  const counters = (): Counters => ({
    vszGB: alive.job ? PROGRAM_GB : 0,
    rssGB: count(ram, (c) => c.owner === 'job') * BLOCK_GB,
    jobSwapGB: count(swap, (c) => c.owner === 'job') * BLOCK_GB,
    minorFaults: jobMinor,
    majorFaults: jobMajor,
    swapUsedGB: count(swap, () => true) * BLOCK_GB,
    pagesSwappedOut: pagesOut,
    pagesSwappedIn: pagesIn,
    job2VszGB: alive.workers.filter(Boolean).length * perWorkerBlocks * BLOCK_GB,
    job2RssGB: count(ram, (c) => c.owner === 'job2') * BLOCK_GB,
    stallSeconds: (jobMajor * faultNs) / 1e9,
  })

  const push = (
    s: Pick<Step, 'kind' | 'title' | 'note'> & Partial<Pick<Step, 'decisions' | 'log' | 'fault'>>,
  ) => {
    steps.push({
      kind: s.kind,
      title: s.title,
      note: s.note,
      ram: [...ram],
      swap: [...swap],
      pages: [...pages],
      pages2: [...pages2],
      counters: counters(),
      decisions: s.decisions ?? [],
      log: s.log ?? [],
      changed: [...changed],
      fault: s.fault ?? null,
      jobAlive: alive.job,
    })
    changed = new Set()
  }

  const lruTouch = (key: string) => {
    lru = lru.filter((k) => k !== key)
    lru.push(key)
  }

  /** A free frame, reclaiming the least recently used anonymous block to swap if needed. */
  const getFrame = (stats: BatchStats): number | null => {
    const free = ram.indexOf(null)
    if (free !== -1) return free
    const victimKey = lru[0]
    const slot = swap.indexOf(null)
    if (!victimKey || slot === -1) return null // reclaim cannot make progress
    const at = loc.get(victimKey)!
    const victim = ram[at.i]!
    ram[at.i] = null
    swap[slot] = victim
    loc.set(victimKey, { where: 'swap', i: slot })
    tableOf(victim.owner)[victim.block] = 'swap'
    lru.shift()
    pagesOut += PAGES_PER_BLOCK
    stats.outs++
    stats.evicted.push(victimKey)
    changed.add(victimKey)
    return at.i
  }

  const touch = (owner: Owner, block: number, stats: BatchStats): TouchResult => {
    const key = `${owner}-${block}`
    const l = loc.get(key)
    if (l?.where === 'ram') {
      lruTouch(key)
      stats.touches++
      stats.hits++
      return 'hit'
    }
    const frame = getFrame(stats)
    if (frame === null) return 'needs-oom'
    let result: TouchResult
    if (l?.where === 'swap') {
      swap[l.i] = null
      pagesIn += PAGES_PER_BLOCK
      if (owner === 'job') jobMajor += PAGES_PER_BLOCK
      stats.major++
      stats.swappedIn.push(key)
      result = 'major'
    } else {
      if (owner === 'job') jobMinor += PAGES_PER_BLOCK
      stats.minor++
      result = 'minor'
    }
    ram[frame] = { owner, block }
    loc.set(key, { where: 'ram', i: frame })
    tableOf(owner)[block] = 'ram'
    lru.push(key)
    changed.add(key)
    stats.touches++
    return result
  }

  const usage = () => {
    const u = new Map<string, number>()
    for (const c of [...ram, ...swap])
      if (c && c.owner !== 'other') u.set(procOf(c), (u.get(procOf(c)) ?? 0) + 1)
    return u
  }

  /** The OOM killer: kill the process with the most memory (RSS + swap), free everything it holds. */
  const oomKill = () => {
    const u = usage()
    const candidates: string[] = []
    if (alive.job) candidates.push('job')
    alive.workers.forEach((a, w) => a && candidates.push(`w${w}`))
    let victim = candidates[0]!
    for (const c of candidates) if ((u.get(c) ?? 0) > (u.get(victim) ?? 0)) victim = c
    const victimGB = (u.get(victim) ?? 0) * BLOCK_GB
    const others = candidates.filter((c) => c !== victim).map((c) => (u.get(c) ?? 0) * BLOCK_GB)
    const largestOther = others.length ? Math.max(...others) : 0
    for (const arr of [ram, swap]) {
      arr.forEach((c, i) => {
        if (c && c.owner !== 'other' && procOf(c) === victim) {
          arr[i] = null
          loc.delete(cellKey(c))
          tableOf(c.owner)[c.block] = 'none'
        }
      })
    }
    lru = lru.filter((k) => {
      const [owner, b] = k.split('-') as [Owner, string]
      return procOf({ owner, block: Number(b) }) !== victim
    })
    oomKills++
    if (victim === 'job') {
      alive.job = false
      pages.fill('none')
      committedGB -= PROGRAM_GB
      push({
        kind: 'oom',
        title: 'OOM killer: analytics is killed',
        note: `RAM and swap are both full, so reclaim cannot free a frame: anonymous pages have nowhere to go. The kernel invokes the OOM killer, which picks the process with the highest badness score, based mostly on memory use: analytics, with ${victimGB} GB in RAM and swap${largestOther ? ` (no other process holds more than ${largestOther} GB)` : ''}. It is killed and its RAM and swap are freed.`,
        log: [{ kind: 'kernel', text: OOM_LOG_LINE }],
        fault: null,
      })
    } else {
      const w = Number(victim.slice(1))
      alive.workers[w] = false
      for (let b = w; b < job2Blocks; b += WORKERS) pages2[b] = 'none'
      committedGB -= perWorkerBlocks * BLOCK_GB
      push({
        kind: 'oom',
        title: `OOM killer: worker ${w + 1} of the second job is killed`,
        note: `RAM and swap are both full and reclaim cannot free a frame. The OOM killer picks the process with the highest badness score (mostly memory use): worker ${w + 1} of the second job, with ${victimGB} GB. The kernel log records an "Out of memory: Killed process" line for it.`,
        fault: null,
      })
    }
  }

  /** Touch a sequence of blocks, cutting the batch into its own step whenever the OOM killer runs. */
  const runBatch = (
    seq: [Owner, number][],
    describe: (
      s: BatchStats,
      cut: boolean,
    ) => Pick<Step, 'kind' | 'title' | 'note'> & Partial<Pick<Step, 'fault'>>,
  ): BatchStats => {
    let s = freshStats()
    const total = freshStats()
    const add = (a: BatchStats) => {
      total.touches += a.touches
      total.hits += a.hits
      total.minor += a.minor
      total.major += a.major
      total.outs += a.outs
    }
    for (const [owner, block] of seq) {
      if (!isAlive(owner, block)) continue
      let r = touch(owner, block, s)
      while (r === 'needs-oom') {
        if (s.touches > 0) {
          push(describe(s, true))
          add(s)
          s = freshStats()
        }
        oomKill()
        if (!isAlive(owner, block)) break
        r = touch(owner, block, s)
      }
    }
    if (s.touches > 0) {
      push(describe(s, false))
      add(s)
    }
    return total
  }

  const blockName = (key: string) => {
    const [owner, b] = key.split('-')
    return owner === 'job' ? `block ${b}` : `second-job block ${b}`
  }
  const listBlocks = (keys: string[]) => (keys.length ? keys.map(blockName).join(', ') : 'none')
  const costNote =
    cfg.storage === 'nvme'
      ? 'On an NVMe SSD each major fault costs about 100 µs, about 1,000 times a RAM access.'
      : 'On a spinning disk each major fault costs about 10 ms, about 100,000 times a RAM access.'

  // 0. The machine ----------------------------------------------------------------------------
  push({
    kind: 'start',
    title: 'The machine before the job starts',
    note: `256 GB of RAM (64 blocks) and ${cfg.swapGB ? `${cfg.swapGB} GB of swap (${swapBlocks} blocks)` : 'no swap'}. The kernel and other processes hold 16 GB (illustrative), which this model never reclaims. analytics is about to ask for 300 GB, more than the machine's RAM.`,
  })

  // 1. malloc(300 GB) -------------------------------------------------------------------------
  const d0 = decideOvercommit({ mode: cfg.mode, requestGB: PROGRAM_GB, swapGB: cfg.swapGB, committedGB })
  if (!d0.allowed) {
    push({
      kind: 'refused',
      title: 'malloc(300 GB) is refused',
      note:
        cfg.mode === 0
          ? `In mode 0 the kernel refuses a single request larger than RAM plus swap. ${d0.rule} Address space is not the limit: the overcommit check is. malloc returns NULL and the job fails at startup (Tuesday in the case study). About ${minSwapToPass(0, PROGRAM_GB)} GB of swap or more would let this one request pass.`
          : `In mode 2 the total committed memory may not exceed swap plus ${OVERCOMMIT_RATIO}% of RAM. ${d0.rule} The program gets the error at allocation time instead of being killed later. It would need ${minSwapToPass(2, PROGRAM_GB)} GB of swap or more.`,
      decisions: [d0],
      log: [{ kind: 'errno', text: 'malloc returns NULL, errno ENOMEM: "Cannot allocate memory"' }],
    })
  } else {
    alive.job = true
    committedGB += PROGRAM_GB
    pages.fill('untouched')
    push({
      kind: 'commit',
      title: 'malloc(300 GB) succeeds, and uses no RAM',
      note: `${d0.rule} The kernel only records that the 300 GB range is valid. The page table has no entries yet. VSZ is 300 GB; RSS is 0.`,
      decisions: [d0],
    })

    // 2. First touches ------------------------------------------------------------------------
    runBatch([['job', 0]], () => ({
      kind: 'first-touch',
      title: 'First touch of block 0: a minor fault',
      note: `There is no page-table entry, so the CPU raises a page fault and the kernel takes over. It takes a free frame, fills it with zeros (so no other program's data leaks), and maps it. No disk read is needed: a minor fault, once per page, so ${fmt(PAGES_PER_BLOCK)} minor faults for this 4 GB block.`,
      fault: 'minor',
    }))
    runBatch([['job', 0]], () => ({
      kind: 'retouch',
      title: 'Touching block 0 again: no fault',
      note: 'The page-table entries now exist, so the CPU translates the addresses itself. No fault, full speed.',
      fault: 'none',
    }))
    const freeFrames = ram.filter((c) => c === null).length
    const fillTo = Math.min(PROGRAM_BLOCKS - 1, freeFrames)
    if (fillTo >= 1) {
      runBatch(
        range(1, fillTo + 1).map((b) => ['job', b] as [Owner, number]),
        (s) => ({
          kind: 'fill',
          title: `First touch of blocks 1–${fillTo}: RAM fills up`,
          note: `${fmt(s.minor * PAGES_PER_BLOCK)} more minor faults, each handing out a zero-filled frame. ${fillTo + 1 >= PROGRAM_BLOCKS ? 'Every block is now in RAM.' : 'There is no free frame left: RAM is full.'}`,
          fault: 'minor',
        }),
      )
    }
    if (alive.job && fillTo + 1 < PROGRAM_BLOCKS) {
      const first = fillTo + 1
      runBatch([['job', first]], (s) => ({
        kind: 'reclaim',
        title: `Block ${first}: reclaim, then a minor fault`,
        note: `Block ${first} is touched for the first time but no frame is free. The kernel reclaims one: it picks a block that has not been used recently (${listBlocks(s.evicted)}), writes it to swap (swap-out, because anonymous memory has no file to go back to) and reuses the frame. Block ${first} itself still needs no disk read, so this is a minor fault.`,
        fault: 'minor',
      }))
      if (alive.job && first + 1 < PROGRAM_BLOCKS) {
        runBatch(
          range(first + 1, PROGRAM_BLOCKS).map((b) => ['job', b] as [Owner, number]),
          (s, cut) => ({
            kind: 'overflow',
            title: cut
              ? 'More first touches, until swap is full too'
              : `First touch of blocks ${first + 1}–${PROGRAM_BLOCKS - 1}`,
            note: cut
              ? `${s.minor} more blocks touched, each after writing an older block to swap. Now RAM and swap are both full.`
              : `Each first touch needs a reclaim first: ${s.outs} more blocks written to swap. All 300 GB has now been touched: about ${count(ram, (c) => c.owner === 'job') * BLOCK_GB} GB is in RAM (RSS) and the rest is in swap.`,
            fault: 'minor',
          }),
        )
      }
    }

    // 3. Working through the working set -------------------------------------------------------
    if (alive.job) {
      const random = rng(SEED)
      for (let round = 1; round <= RUN_ROUNDS && alive.job; round++) {
        const order = shuffle(range(0, wsBlocks), random).map((b) => ['job', b] as [Owner, number])
        if (round === 1) {
          // Show one access that hits RAM and one that is a major fault on their own.
          const j = order.findIndex(([, b]) => loc.get(`job-${b}`)?.where === 'swap')
          if (j > 1) order.splice(1, 0, ...order.splice(j, 1))
        }
        const solo = round === 1 ? order.slice(0, 2) : []
        for (const item of solo) {
          runBatch([item], (s) => {
            const b = item[1]
            if (s.hits)
              return {
                kind: 'lookup',
                title: `The job uses block ${b}: already in RAM`,
                note: `Block ${b} is resident, so no fault. This is the cheap case.`,
                fault: 'none',
              }
            if (s.major)
              return {
                kind: 'lookup',
                title: `The job uses block ${b}: it is in swap, a major fault`,
                note: `The page-table entry says "not present, in swap". The kernel frees a frame by writing out ${listBlocks(s.evicted)} (not used recently), reads block ${b} back from swap (swap-in) and maps it. The program sleeps while the disk works. ${costNote}`,
                fault: 'major',
              }
            return {
              kind: 'lookup',
              title: `The job uses block ${b}`,
              note: 'A minor fault.',
              fault: 'minor',
            }
          })
        }
        const rest = order.slice(solo.length)
        const total = runBatch(rest, (s) => ({
          kind: 'round',
          title:
            round === 1 ? `Pass 1 over the working set, continued` : `Pass ${round} over the working set`,
          note: `The job works through its ${wsBlocks * BLOCK_GB} GB working set in random order (an index lookup jumps around). ${s.hits} block${s.hits === 1 ? ' was' : 's were'} in RAM; ${s.major} had to be swapped in (${fmt(s.major * PAGES_PER_BLOCK)} major faults) and ${s.outs} written out to make room.`,
          fault: s.major ? 'major' : 'none',
        }))
        if (round === RUN_ROUNDS) lastRoundMajor = total.major
      }
      if (alive.job) {
        const fits = lastRoundMajor === 0
        push(
          fits
            ? {
                kind: 'steady',
                title: 'The working set fits: nearly full speed',
                note: `The ${wsBlocks * BLOCK_GB} GB working set fits in the ${JOB_RAM_BLOCKS * BLOCK_GB} GB of RAM the job can use. After the first pass brought it back, the last pass caused no faults at all. Swap holds only cold blocks, which is harmless. The program runs, and runs well.`,
                fault: 'none',
              }
            : {
                kind: 'thrashing',
                title: 'Thrashing: the working set does not fit',
                note: `The ${wsBlocks * BLOCK_GB} GB working set is larger than the ${JOB_RAM_BLOCKS * BLOCK_GB} GB of RAM the job can use, so every pass pushes out blocks it needs again soon: ${lastRoundMajor} swap-ins even in the last pass. The CPU sits idle waiting for the disk, and vmstat would show high si and so. Swap let the job run; it cannot make it run well (Wednesday in the case study).`,
                fault: 'major',
              },
        )
      }
    }
  }

  // 4. A second job (Thursday) ------------------------------------------------------------------
  let workersRefused = 0
  if (job2Blocks > 0) {
    const decisions: CommitDecision[] = []
    for (let w = 0; w < WORKERS; w++) {
      const d = decideOvercommit({
        mode: cfg.mode,
        requestGB: perWorkerBlocks * BLOCK_GB,
        swapGB: cfg.swapGB,
        committedGB,
        who: `worker ${w + 1}`,
      })
      decisions.push(d)
      if (d.allowed) {
        alive.workers[w] = true
        committedGB += perWorkerBlocks * BLOCK_GB
        for (let b = w; b < job2Blocks; b += WORKERS) pages2[b] = 'untouched'
      } else workersRefused++
    }
    const accepted = WORKERS - workersRefused
    push({
      kind: 'job2',
      title: 'A second job starts on the same server',
      note: `It runs as ${WORKERS} worker processes of ${perWorkerBlocks * BLOCK_GB} GB each (sizes illustrative: the case study does not give them). Each allocation is checked on its own. ${
        cfg.mode === 2
          ? workersRefused
            ? `In mode 2 the kernel counts everything already promised, so ${workersRefused} worker${workersRefused > 1 ? 's get' : ' gets'} ENOMEM at allocation time instead of anyone being killed later.`
            : 'In mode 2 the total still fits under the commit limit.'
          : `In mode ${cfg.mode} ${cfg.mode === 0 ? 'each request is compared with RAM plus swap separately, not with what is already promised' : 'nothing is refused'}, so ${accepted === WORKERS ? 'all are' : `${accepted} are`} accepted. Nothing is used yet.`
      }`,
      decisions,
    })
    const seq: [Owner, number][] = []
    for (let i = 0; i < perWorkerBlocks; i++)
      for (let w = 0; w < WORKERS; w++) if (alive.workers[w]) seq.push(['job2', i * WORKERS + w])
    const jobWasAlive = alive.job
    let part = 0
    runBatch(seq, (s, cut) => {
      part++
      return {
        kind: 'job2-fill',
        title: cut
          ? 'The second job touches its memory, until nothing is left'
          : part > 1
            ? 'The second job carries on'
            : 'The second job touches its memory',
        note: cut
          ? `${s.minor} of its blocks touched (${s.minor * BLOCK_GB} GB). To find frames, the kernel wrote ${s.outs} of the least recently used blocks${jobWasAlive ? ', mostly analytics’,' : ''} to swap. Now RAM and swap are both full.`
          : part > 1
            ? `With memory freed, the second job touches its remaining ${s.minor} blocks (${s.minor * BLOCK_GB} GB) without trouble.`
            : `${s.minor} blocks touched (${s.minor * BLOCK_GB} GB), ${s.outs} older blocks written to swap. Total demand stayed within RAM plus swap, so no process had to die.`,
        fault: 'minor',
      }
    })
  }

  const outcome: Outcome = !d0.allowed
    ? 'refused'
    : !alive.job
      ? 'killed'
      : lastRoundMajor > 0
        ? 'thrashing'
        : 'steady'
  return { steps, outcome, lastRoundMajor, workersRefused, oomKills }
}

function range(from: number, to: number): number[] {
  return Array.from({ length: Math.max(0, to - from) }, (_, i) => from + i)
}

/** Human-friendly duration for the stall estimate. */
export function formatSeconds(s: number): string {
  if (s < 1) return `${Math.round(s * 1000)} ms`
  if (s < 90) return `${Math.round(s)} s`
  if (s < 5400) return `${Math.round(s / 60)} min`
  if (s < 172800) return `${(s / 3600).toFixed(1)} h`
  return `${(s / 86400).toFixed(1)} days`
}

export const formatCount = fmt

// ---------------------------------------------------------------------------------------------
// Presets: the three days of case study 1, plus a working set that fits

export interface Preset {
  id: string
  label: string
  config: Config
  story: string
}

export const PRESETS: Preset[] = [
  {
    id: 'tuesday',
    label: 'Tuesday: refused',
    config: { swapGB: 0, mode: 0, workingSetGB: 300, storage: 'nvme', secondJobGB: 0 },
    story:
      'Case study 1, Tuesday: no swap. The job fails right at startup with "Cannot allocate memory". In mode 0 a single request larger than RAM plus swap is refused, and 300 GB > 256 GB.',
  },
  {
    id: 'wednesday',
    label: 'Wednesday: thrashing',
    config: { swapGB: 512, mode: 0, workingSetGB: 300, storage: 'nvme', secondJobGB: 0 },
    story:
      'Wednesday: someone adds a 512 GB swap file. The job starts but crawls: 40 minutes became about 9 hours, the disk light is solid and the CPU is mostly idle. Its working set is bigger than RAM, so it thrashes.',
  },
  {
    id: 'thursday',
    label: 'Thursday: OOM killer',
    config: { swapGB: 512, mode: 0, workingSetGB: 300, storage: 'nvme', secondJobGB: 480 },
    story:
      'Thursday: a second job starts on the same server. Each allocation passes the mode 0 check on its own, the shortage appears when pages are touched, and the log shows "Out of memory: Killed process 4127 (analytics)". The second job’s size is not given in the case study; 480 GB in four workers is illustrative. Try mode 2 to see allocations fail up front instead.',
  },
  {
    id: 'fits',
    label: 'Working set fits',
    config: { swapGB: 64, mode: 0, workingSetGB: 160, storage: 'nvme', secondJobGB: 0 },
    story:
      'The same 300 GB job with 64 GB of swap (300 ≤ 320, accepted), but it only uses 160 GB actively. After one pass brings that back into RAM, there are no more faults: swap just holds cold data.',
  },
]
