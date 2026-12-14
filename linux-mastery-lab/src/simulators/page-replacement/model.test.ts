import { describe, expect, it } from 'vitest'
import { beladyPoints, parseReferenceString, simulate } from './model'

const lesson = '7 0 1 2 0 3 0 4 2 3 0 3 2 1 2 0 1 7 0 1'.split(' ').map(Number)
const belady = '1 2 3 4 1 2 5 1 2 3 4 5'.split(' ').map(Number)
const loop = Array.from({ length: 20 }, (_, i) => (i % 4) + 1)

describe('page replacement (figures from Lesson 2.2)', () => {
  it('matches the worked example with 3 frames', () => {
    expect(simulate('FIFO', lesson, 3).faults).toBe(15)
    expect(simulate('LRU', lesson, 3).faults).toBe(12)
    expect(simulate('OPT', lesson, 3).faults).toBe(9)
  })

  it('reproduces the LRU trace in the lesson table', () => {
    const run = simulate('LRU', lesson, 3)
    expect(run.steps[3]).toMatchObject({ hit: false, evicted: 7 })
    expect(run.steps[4]).toMatchObject({ hit: true })
    expect(run.steps[5]).toMatchObject({ hit: false, evicted: 1 })
    expect(run.steps[7]).toMatchObject({ hit: false, evicted: 2 })
  })

  it("shows Belady's anomaly for FIFO but not LRU", () => {
    expect(simulate('FIFO', belady, 3).faults).toBe(9)
    expect(simulate('FIFO', belady, 4).faults).toBe(10)
    expect(simulate('LRU', belady, 3).faults).toBe(10)
    expect(simulate('LRU', belady, 4).faults).toBe(8)
    expect(beladyPoints(belady)).toContain(3)
  })

  it('makes LRU fault on every reference of a loop larger than memory', () => {
    expect(simulate('LRU', loop, 3).faults).toBe(20)
    expect(simulate('OPT', loop, 3).faults).toBe(9)
  })

  it('implements the clock diagram: hand clears every bit and evicts page 1', () => {
    const run = simulate('CLOCK', [1, 2, 3, 4], 3)
    const last = run.steps[3]!
    expect(last.evicted).toBe(1)
    expect(last.frames).toEqual([4, 2, 3])
    expect(last.cleared).toEqual([0, 1, 2])
    expect(last.bits).toEqual([1, 0, 0])
    expect(last.hand).toBe(1)
  })

  it('gives a referenced page a second chance under Clock', () => {
    // 1 2 3 fill; touching 1 again does not change its bit (already 1); after a full sweep 4 evicts 1.
    // Then 1 returns and must evict 2 (bit 0, next under the hand).
    const run = simulate('CLOCK', [1, 2, 3, 4, 1], 3)
    expect(run.steps[4]).toMatchObject({ hit: false, evicted: 2 })
  })

  it('never faults more with more frames under LRU or OPT (stack algorithms)', () => {
    for (const refs of [lesson, belady, loop]) {
      for (const algo of ['LRU', 'OPT'] as const) {
        let prev = Infinity
        for (let f = 1; f <= 6; f++) {
          const n = simulate(algo, refs, f).faults
          expect(n).toBeLessThanOrEqual(prev)
          prev = n
        }
      }
    }
  })

  it('parses and validates a reference string', () => {
    expect(parseReferenceString('1, 2  3')).toEqual({ pages: [1, 2, 3], error: null })
    expect(parseReferenceString('1 x').error).toMatch(/not a page number/)
    expect(parseReferenceString('').error).toMatch(/at least one/)
  })
})
