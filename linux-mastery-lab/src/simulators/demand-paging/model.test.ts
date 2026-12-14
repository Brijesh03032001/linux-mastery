import { describe, expect, it } from 'vitest'
import {
  averageAccessNs,
  decideOvercommit,
  FAULT_NS,
  JOB_RAM_BLOCKS,
  LESSON_SLOWDOWN_TABLE,
  minSwapToPass,
  OOM_LOG_LINE,
  PAGES_PER_BLOCK,
  pagesFor,
  PRESETS,
  PROGRAM_BLOCKS,
  RAM_BLOCKS,
  simulate,
  slowdown,
  type Config,
  type Step,
} from './model'

const preset = (id: string): Config => PRESETS.find((p) => p.id === id)!.config
const byKind = (steps: Step[], kind: Step['kind']) => steps.filter((s) => s.kind === kind)
const jobCells = (s: Step, where: 'ram' | 'swap') => s[where].filter((c) => c?.owner === 'job').length

describe('scale (Lesson 2.1, sections 3 and 6)', () => {
  it('uses 4 KiB pages: a 4 GB block is 1,048,576 pages and 300 GB is about 79 million', () => {
    expect(PAGES_PER_BLOCK).toBe(1_048_576)
    expect(pagesFor(300)).toBe(78_643_200)
    expect(Math.round(pagesFor(300) / 1e6)).toBe(79)
    expect(RAM_BLOCKS).toBe(64)
    expect(PROGRAM_BLOCKS).toBe(75)
  })
})

describe('overcommit (Lesson 2.1, section 8.1; case study 1)', () => {
  it('mode 0 refuses one 300 GB request on 256 GB with no swap', () => {
    const d = decideOvercommit({ mode: 0, requestGB: 300, swapGB: 0 })
    expect(d.allowed).toBe(false)
    expect(d.limitGB).toBe(256)
  })

  it('mode 0 accepts it with 64 GB of swap (300 < 320)', () => {
    const d = decideOvercommit({ mode: 0, requestGB: 300, swapGB: 64 })
    expect(d.allowed).toBe(true)
    expect(d.limitGB).toBe(320)
  })

  it('mode 0 needs about 44 GB of swap or more for the single request to pass', () => {
    expect(minSwapToPass(0, 300)).toBe(44)
    expect(decideOvercommit({ mode: 0, requestGB: 300, swapGB: 44 }).allowed).toBe(true)
    expect(decideOvercommit({ mode: 0, requestGB: 300, swapGB: 40 }).allowed).toBe(false)
    expect(decideOvercommit({ mode: 0, requestGB: 300, swapGB: 512 }).allowed).toBe(true)
  })

  it('mode 0 checks one request at a time: thirty 10 GB requests each pass', () => {
    for (let i = 0; i < 30; i++)
      expect(decideOvercommit({ mode: 0, requestGB: 10, swapGB: 0, committedGB: i * 10 }).allowed).toBe(true)
  })

  it('mode 1 always allows', () => {
    expect(decideOvercommit({ mode: 1, requestGB: 300, swapGB: 0 }).allowed).toBe(true)
    expect(decideOvercommit({ mode: 1, requestGB: 10_000, swapGB: 0 }).allowed).toBe(true)
  })

  it('mode 2 limits total commitments to swap + 50% of RAM', () => {
    expect(decideOvercommit({ mode: 2, requestGB: 300, swapGB: 0 }).limitGB).toBe(128)
    expect(decideOvercommit({ mode: 2, requestGB: 300, swapGB: 64 }).allowed).toBe(false)
    expect(decideOvercommit({ mode: 2, requestGB: 300, swapGB: 512 })).toMatchObject({
      allowed: true,
      limitGB: 640,
    })
    expect(minSwapToPass(2, 300)).toBe(172)
    // It counts what is already committed, unlike mode 0
    expect(decideOvercommit({ mode: 2, requestGB: 120, swapGB: 512, committedGB: 540 }).allowed).toBe(false)
  })
})

describe('cost of faults (Lesson 2.1, section 7)', () => {
  it('reproduces the lesson table', () => {
    for (const row of LESSON_SLOWDOWN_TABLE) {
      expect(Math.round(slowdown(row.p, FAULT_NS.nvme))).toBe(row.nvme)
      expect(Math.round(slowdown(row.p, FAULT_NS.hdd))).toBe(row.hdd)
    }
  })

  it('matches the case study arithmetic: 1% on NVMe gives 1,099 ns, about 11 times slower', () => {
    expect(averageAccessNs(0.01, FAULT_NS.nvme)).toBeCloseTo(1099, 6)
    expect(Math.round(slowdown(0.01, FAULT_NS.nvme))).toBe(11)
  })

  it('has no slowdown when nothing faults', () => {
    expect(slowdown(0, FAULT_NS.hdd)).toBe(1)
  })
})

describe('Tuesday: no swap, refused', () => {
  const run = simulate(preset('tuesday'))
  it('fails at allocation, before any RAM is used', () => {
    expect(run.outcome).toBe('refused')
    const last = run.steps.at(-1)!
    expect(last.kind).toBe('refused')
    expect(last.decisions[0]!.allowed).toBe(false)
    expect(last.counters).toMatchObject({ vszGB: 0, rssGB: 0, minorFaults: 0, majorFaults: 0 })
    expect(last.log[0]!.text).toContain('Cannot allocate memory')
  })
})

describe('Wednesday: 512 GB swap, working set larger than RAM', () => {
  const run = simulate(preset('wednesday'))
  const steps = run.steps

  it('malloc uses no RAM: VSZ 300 GB, RSS 0', () => {
    const commit = byKind(steps, 'commit')[0]!
    expect(commit.decisions[0]!.allowed).toBe(true)
    expect(commit.counters).toMatchObject({ vszGB: 300, rssGB: 0, minorFaults: 0 })
    expect(commit.pages.every((p) => p === 'untouched')).toBe(true)
  })

  it('first touch is a minor fault per page with a zero-filled frame; a second touch is free', () => {
    const first = byKind(steps, 'first-touch')[0]!
    expect(first.counters).toMatchObject({ rssGB: 4, minorFaults: PAGES_PER_BLOCK, majorFaults: 0 })
    expect(first.fault).toBe('minor')
    const again = byKind(steps, 'retouch')[0]!
    expect(again.counters.minorFaults).toBe(PAGES_PER_BLOCK)
    expect(again.fault).toBe('none')
  })

  it('fills RAM, then reclaims a not-recently-used block to swap', () => {
    const fill = byKind(steps, 'fill')[0]!
    expect(fill.ram.every((c) => c !== null)).toBe(true)
    expect(fill.counters.rssGB).toBe(JOB_RAM_BLOCKS * 4)
    expect(fill.counters.swapUsedGB).toBe(0)
    const reclaim = byKind(steps, 'reclaim')[0]!
    expect(reclaim.counters.swapUsedGB).toBe(4)
    expect(reclaim.pages[0]).toBe('swap') // block 0 was used least recently
    expect(reclaim.counters.majorFaults).toBe(0) // a first touch is still minor
  })

  it('after every block is touched, about 240 GB is resident and the rest is in swap', () => {
    const overflow = byKind(steps, 'overflow')[0]!
    expect(overflow.counters).toMatchObject({ vszGB: 300, rssGB: 240, jobSwapGB: 60, majorFaults: 0 })
    expect(overflow.counters.minorFaults).toBe(75 * PAGES_PER_BLOCK)
  })

  it('thrashes: major faults (swap-ins) continue in the last pass', () => {
    expect(run.outcome).toBe('thrashing')
    expect(run.lastRoundMajor).toBeGreaterThan(0)
    const last = steps.at(-1)!
    expect(last.kind).toBe('thrashing')
    expect(last.counters.majorFaults).toBeGreaterThan(0)
    expect(last.counters.majorFaults % PAGES_PER_BLOCK).toBe(0)
    expect(last.counters.pagesSwappedIn).toBe(last.counters.majorFaults)
  })

  it('accounts for every block at every step', () => {
    for (const s of steps.filter((x) => x.jobAlive)) {
      const untouched = s.pages.filter((p) => p === 'untouched').length
      expect(jobCells(s, 'ram') + jobCells(s, 'swap') + untouched).toBe(PROGRAM_BLOCKS)
      expect(s.counters.rssGB).toBe(jobCells(s, 'ram') * 4)
      expect(s.pages.filter((p) => p === 'ram').length).toBe(jobCells(s, 'ram'))
    }
  })

  it('stalls far longer on a spinning disk', () => {
    const nvme = simulate({ ...preset('wednesday'), storage: 'nvme' }).steps.at(-1)!.counters
    const hdd = simulate({ ...preset('wednesday'), storage: 'hdd' }).steps.at(-1)!.counters
    expect(hdd.majorFaults).toBe(nvme.majorFaults)
    expect(hdd.stallSeconds / nvme.stallSeconds).toBeCloseTo(100, 6)
  })

  it('is deterministic', () => {
    expect(simulate(preset('wednesday'))).toEqual(run)
  })
})

describe('a working set that fits', () => {
  const run = simulate(preset('fits'))
  it('stops faulting once the working set is back in RAM', () => {
    expect(run.outcome).toBe('steady')
    expect(run.lastRoundMajor).toBe(0)
    expect(run.steps.at(-1)!.kind).toBe('steady')
    // The first pass did bring swapped-out working-set blocks back in
    expect(run.steps.at(-1)!.counters.majorFaults).toBeGreaterThan(0)
  })
})

describe('Thursday: a second job and the OOM killer', () => {
  const run = simulate(preset('thursday'))
  it('accepts every allocation in mode 0, then kills analytics, the biggest user', () => {
    expect(byKind(run.steps, 'job2')[0]!.decisions.every((d) => d.allowed)).toBe(true)
    const oom = byKind(run.steps, 'oom')
    expect(oom).toHaveLength(1)
    expect(oom[0]!.log[0]!.text).toBe(OOM_LOG_LINE)
    expect(OOM_LOG_LINE).toBe('Out of memory: Killed process 4127 (analytics)')
    expect(oom[0]!.jobAlive).toBe(false)
    expect(oom[0]!.ram.some((c) => c?.owner === 'job')).toBe(false)
    expect(oom[0]!.swap.some((c) => c?.owner === 'job')).toBe(false)
    expect(run.outcome).toBe('killed')
  })

  it('reaches the OOM killer only when RAM and swap are both full', () => {
    const i = run.steps.findIndex((s) => s.kind === 'oom')
    const before = run.steps[i - 1]!
    expect(before.ram.every((c) => c !== null)).toBe(true)
    expect(before.swap.every((c) => c !== null)).toBe(true)
  })

  it('in mode 2 refuses some workers at allocation time and nobody is killed', () => {
    const m2 = simulate({ ...preset('thursday'), mode: 2 })
    expect(m2.workersRefused).toBe(2) // 300 + 120 + 120 = 540 fits under 640; the third would make 660
    expect(m2.oomKills).toBe(0)
    expect(m2.outcome).toBe('thrashing')
  })
})

describe('passing the check is not the same as having the memory', () => {
  it('mode 1 with no swap accepts 300 GB, then the OOM killer fires when RAM runs out', () => {
    const run = simulate({ swapGB: 0, mode: 1, workingSetGB: 300, storage: 'nvme', secondJobGB: 0 })
    expect(run.steps[1]!.decisions[0]!.allowed).toBe(true)
    expect(run.outcome).toBe('killed')
    const oom = byKind(run.steps, 'oom')[0]!
    expect(oom.counters.minorFaults).toBe(JOB_RAM_BLOCKS * PAGES_PER_BLOCK)
  })

  it('mode 0 with exactly 44 GB of swap passes the check but other memory still uses 16 GB', () => {
    const run = simulate({ swapGB: 44, mode: 0, workingSetGB: 300, storage: 'nvme', secondJobGB: 0 })
    expect(run.steps[1]!.decisions[0]!.allowed).toBe(true)
    expect(run.outcome).toBe('killed')
  })
})
