import { describe, expect, it } from 'vitest'
import {
  buildQueue,
  DAY_MS,
  endOfDay,
  formatInterval,
  isDue,
  MIN_EASE,
  nextEase,
  nextInterval,
  review,
  START_EASE,
  type Grade,
} from './srs'
import type { CardState } from '@/store/types'

const NOW = new Date(2026, 11, 14, 10, 0, 0).getTime()

function run(grades: Grade[], start?: CardState): CardState {
  let s = start
  let t = NOW
  for (const g of grades) {
    s = review(s, g, t)
    t += s.interval * DAY_MS
  }
  if (!s) throw new Error('no grades')
  return s
}

describe('SM-2 scheduling', () => {
  it('starts a new card at ease 2.5 with intervals 1, 6, then interval x ease', () => {
    const a = review(undefined, 'good', NOW)
    expect(a).toMatchObject({ ease: START_EASE, interval: 1, reps: 1, lapses: 0, last: NOW })
    expect(a.due).toBe(NOW + DAY_MS)
    const b = review(a, 'good', NOW + DAY_MS)
    expect(b.interval).toBe(6)
    expect(b.reps).toBe(2)
    const c = review(b, 'good', NOW + 7 * DAY_MS)
    expect(c.interval).toBe(15) // 6 x 2.5
    const d = review(c, 'good', NOW + 22 * DAY_MS)
    expect(d.interval).toBe(38) // round(15 x 2.5)
  })

  it('moves the ease by the SM-2 formula for each grade', () => {
    expect(nextEase(2.5, 5)).toBeCloseTo(2.6) // Easy +0.10
    expect(nextEase(2.5, 4)).toBeCloseTo(2.5) // Good  0
    expect(nextEase(2.5, 3)).toBeCloseTo(2.36) // Hard -0.14
    expect(nextEase(2.5, 1)).toBeCloseTo(1.96) // Again -0.54
    expect(review(undefined, 'easy', NOW).ease).toBeCloseTo(2.6)
    expect(review(undefined, 'hard', NOW).ease).toBeCloseTo(2.36)
  })

  it('never lets the ease fall below 1.3', () => {
    const s = run(['again', 'again', 'again', 'again', 'again'])
    expect(s.ease).toBe(MIN_EASE)
    expect(nextEase(1.3, 3)).toBe(MIN_EASE)
  })

  it('uses the ease before the answer for the new interval', () => {
    const s = run(['good', 'good']) // interval 6, ease 2.5
    expect(review(s, 'easy', NOW).interval).toBe(15)
    expect(review(s, 'hard', NOW).interval).toBe(15)
    const hardEase = run(['hard', 'hard']) // ease 2.5 -> 2.36 -> 2.22, interval 6
    expect(hardEase.ease).toBeCloseTo(2.22)
    expect(review(hardEase, 'good', NOW).interval).toBe(Math.round(6 * 2.22))
  })

  it('restarts repetitions on Again and counts a lapse', () => {
    const learnt = run(['good', 'good', 'good'])
    expect(learnt.reps).toBe(3)
    const failed = review(learnt, 'again', NOW)
    expect(failed).toMatchObject({ reps: 0, interval: 1, lapses: 1 })
    expect(failed.due).toBe(NOW + DAY_MS)
    // and climbs again from 1 day, then 6 days
    const back = review(failed, 'good', NOW + DAY_MS)
    expect(back.interval).toBe(1)
    expect(review(back, 'good', NOW + 2 * DAY_MS).interval).toBe(6)
  })

  it('previews intervals without changing the card', () => {
    const s = run(['good', 'good'])
    expect(nextInterval(s, 'again')).toBe(1)
    expect(nextInterval(s, 'good')).toBe(15)
    expect(nextInterval(undefined, 'easy')).toBe(1)
    expect(s.interval).toBe(6)
  })
})

describe('due cards and the session queue', () => {
  const state = (due: number): CardState => ({
    ease: 2.5,
    interval: 1,
    reps: 1,
    lapses: 0,
    due,
    last: due - DAY_MS,
  })

  it('treats a card as due for the whole day it falls due on', () => {
    expect(isDue(state(endOfDay(NOW)), NOW)).toBe(true)
    expect(isDue(state(NOW - DAY_MS), NOW)).toBe(true)
    expect(isDue(state(endOfDay(NOW) + 1), NOW)).toBe(false)
  })

  it('puts due cards first, most overdue first, then limits new cards', () => {
    const ids = ['a', 'b', 'c', 'd', 'e', 'f']
    const states = {
      b: state(NOW - 3 * DAY_MS),
      d: state(NOW - 5 * DAY_MS),
      f: state(NOW + 4 * DAY_MS), // not due
    }
    const q = buildQueue(ids, states, NOW, 2)
    expect(q.due).toEqual(['d', 'b'])
    expect(q.fresh).toEqual(['a', 'c'])
    expect(q.ids).toEqual(['d', 'b', 'a', 'c'])
    expect(q.freshAvailable).toBe(3)
    expect(buildQueue(ids, states, NOW, 0).ids).toEqual(['d', 'b'])
  })

  it('formats intervals compactly', () => {
    expect(formatInterval(1)).toBe('1 d')
    expect(formatInterval(45)).toBe('2 mo')
    expect(formatInterval(400)).toBe('1.1 y')
  })
})
