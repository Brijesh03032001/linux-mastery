import { describe, expect, it } from 'vitest'
import {
  DEADLINE_US,
  generateLatencies,
  histogram,
  inversionTasks,
  latencyStats,
  percentile,
  SAMPLES,
  schedule,
  throughputIndex,
  type Kernel,
  type LatencyParams,
} from './model'

const params = (kernel: Kernel, over: Partial<LatencyParams> = {}): LatencyParams => ({
  kernel,
  load: 0.5,
  priority: 80,
  samples: SAMPLES,
  seed: 1,
  ...over,
})
const statsOf = (kernel: Kernel, over: Partial<LatencyParams> = {}) =>
  latencyStats(generateLatencies(params(kernel, over)))

describe('latency generator', () => {
  it('is deterministic for a given seed and changes with the seed', () => {
    const a = generateLatencies(params('standard', { samples: 5000 }))
    const b = generateLatencies(params('standard', { samples: 5000 }))
    const c = generateLatencies(params('standard', { samples: 5000, seed: 2 }))
    expect(Array.from(a)).toEqual(Array.from(b))
    expect(Array.from(a)).not.toEqual(Array.from(c))
    expect(a.length).toBe(5000)
    expect(Math.min(...a)).toBeGreaterThan(0)
  })

  it('gives the standard kernel the better average (Lesson 2.4: real-time is not faster)', () => {
    for (const load of [0, 0.5, 1])
      expect(statsOf('standard', { load }).mean).toBeLessThan(statsOf('rt', { load }).mean)
  })

  it('reproduces Team A on the standard kernel: about 20 µs on average, occasional multi-millisecond stalls', () => {
    const s = statsOf('standard')
    expect(s.mean).toBeGreaterThan(15)
    expect(s.mean).toBeLessThan(25)
    expect(s.max).toBeGreaterThan(1000)
    expect(s.misses).toBeGreaterThan(0)
    // Occasional: a tiny fraction of wake-ups.
    expect(s.misses / s.count).toBeLessThan(0.001)
  })

  it('bounds the worst case on PREEMPT_RT for a real-time task, under every load', () => {
    for (const load of [0, 0.25, 0.5, 0.75, 1])
      for (const priority of [1, 50, 80, 99]) {
        const s = statsOf('rt', { load, priority })
        expect(s.max).toBeLessThan(DEADLINE_US)
        expect(s.misses).toBe(0)
      }
  })

  it('does not make a normal-class task real-time just by switching kernels', () => {
    const s = statsOf('rt', { priority: 0, load: 0.5 })
    expect(s.misses).toBeGreaterThan(100)
    expect(s.max).toBeGreaterThan(1000)
  })

  it('makes the standard kernel worse under load (same random sequence, more stalls)', () => {
    expect(statsOf('standard', { load: 1 }).misses).toBeGreaterThanOrEqual(
      statsOf('standard', { load: 0.25 }).misses,
    )
    expect(statsOf('standard', { load: 1 }).max).toBeGreaterThanOrEqual(statsOf('standard', { load: 0 }).max)
  })

  it('costs throughput on PREEMPT_RT at every load', () => {
    for (const load of [0, 0.5, 1]) {
      expect(throughputIndex('standard', load)).toBe(100)
      expect(throughputIndex('rt', load)).toBeLessThan(100)
      expect(throughputIndex('rt', load)).toBeGreaterThan(80)
    }
  })
})

describe('statistics', () => {
  const oneToHundred = Array.from({ length: 100 }, (_, i) => i + 1)
  it('computes mean, nearest-rank p99, max and misses', () => {
    expect(latencyStats(oneToHundred, 95)).toEqual({ count: 100, mean: 50.5, p99: 99, max: 100, misses: 5 })
    expect(latencyStats([30, 10, 20], 15)).toEqual({ count: 3, mean: 20, p99: 30, max: 30, misses: 2 })
  })
  it('uses the nearest rank for percentiles', () => {
    expect(percentile([1, 2, 3, 4], 50)).toBe(2)
    expect(percentile([1, 2, 3, 4], 100)).toBe(4)
    expect(percentile([5], 99)).toBe(5)
    expect(Number.isNaN(percentile([], 99))).toBe(true)
  })
  it('bins every value into a log-spaced histogram', () => {
    const values = [0.5, 1, 9.9, 10, 150, 5000, 20000]
    const h = histogram(values)
    expect(h.counts.reduce((a, b) => a + b, 0)).toBe(values.length)
    expect(h.edges[0]).toBe(1)
    expect(h.edges.at(-1)).toBe(10000)
    expect(h.counts[0]).toBe(2) // 0.5 is clamped into the first bin with 1
    expect(h.counts.at(-1)).toBe(1) // 20000 is clamped into the last bin
  })
})

describe('priority inversion (Lesson 2.4, section 6)', () => {
  const runs = (inh: boolean, m = 6) => schedule(inversionTasks(m), inh)
  const who = (inh: boolean, m = 6) =>
    runs(inh, m)
      .ticks.map((t) => t.running)
      .join('')

  it('without inheritance: L takes the lock, H waits, M outranks L, H is stuck behind M', () => {
    expect(who(false)).toBe('LLHLMMMMMMLHHHL')
    const s = runs(false)
    expect(s.ticks[1]!.events).toContain('L takes the lock.')
    expect(s.ticks[3]!.state.H).toBe('blocked')
    expect(s.ticks[4]!.events).toContain('M outranks L and runs.')
    expect(s.inversion).toEqual([4, 5, 6, 7, 8, 9])
    expect(s.blocked.H).toBe(8)
    expect(s.finish.H).toBe(13)
  })

  it('with inheritance: L runs at H’s priority until it releases the lock, then H runs, then M', () => {
    expect(who(true)).toBe('LLHLLHHHMMMMMML')
    const s = runs(true)
    expect(s.ticks[3]!.boosted).toBe(true)
    expect(s.ticks[3]!.prio.L).toBe(3)
    expect(s.ticks[4]!.boosted).toBe(true)
    expect(s.ticks[4]!.state.M).toBe('ready')
    expect(s.ticks[5]!.events).toContain('L releases the lock.')
    expect(s.ticks[5]!.prio.L).toBe(1)
    expect(s.inversion).toEqual([])
    expect(s.blocked.H).toBe(2)
    expect(s.finish.H).toBe(7)
  })

  it('H’s wait grows with M’s work without inheritance (unbounded) and stays fixed with it', () => {
    for (const m of [2, 6, 10, 14]) {
      expect(runs(false, m).blocked.H).toBe(2 + m)
      expect(runs(true, m).blocked.H).toBe(2)
    }
  })

  it('does the same total work either way: inheritance reorders, it does not add CPU time', () => {
    for (const m of [2, 6, 10]) expect(runs(false, m).ticks.length).toBe(runs(true, m).ticks.length)
  })
})
