// Spaced repetition: the SM-2 algorithm (Wozniak, 1987) with four answer buttons.
//
// - Ease starts at 2.5 and never drops below 1.3.
// - A pass (quality >= 3) gives intervals of 1 day, 6 days, then the previous interval times the ease.
// - A fail (quality < 3) restarts the repetitions: the card comes back after 1 day.
// - After every answer the ease moves by 0.1 - (5 - q) * (0.08 + (5 - q) * 0.02).
// Pure functions only: the page passes `now` in so the scheduler is deterministic and testable.
import type { CardState } from '@/store/types'

export type Grade = 'again' | 'hard' | 'good' | 'easy'

/** SM-2 quality (0..5) for each button. */
export const QUALITY: Record<Grade, number> = { again: 1, hard: 3, good: 4, easy: 5 }

export const GRADES: { id: Grade; label: string; key: string }[] = [
  { id: 'again', label: 'Again', key: '1' },
  { id: 'hard', label: 'Hard', key: '2' },
  { id: 'good', label: 'Good', key: '3' },
  { id: 'easy', label: 'Easy', key: '4' },
]

export const START_EASE = 2.5
export const MIN_EASE = 1.3
export const DAY_MS = 86_400_000

const round2 = (n: number) => Math.round(n * 100) / 100

export function newCardState(now: number): CardState {
  return { ease: START_EASE, interval: 0, reps: 0, lapses: 0, due: now, last: 0 }
}

/** The ease after an answer of the given quality, clamped at MIN_EASE. */
export function nextEase(ease: number, quality: number): number {
  const d = 5 - quality
  return Math.max(MIN_EASE, round2(ease + 0.1 - d * (0.08 + d * 0.02)))
}

/** The interval in days that an answer would produce, before it is applied. */
export function nextInterval(prev: CardState | undefined, grade: Grade): number {
  const s = prev ?? newCardState(0)
  if (QUALITY[grade] < 3) return 1
  if (s.reps === 0) return 1
  if (s.reps === 1) return 6
  return Math.max(1, Math.round(s.interval * s.ease))
}

/** Apply one answer. `reps` counts consecutive passes; `lapses` counts every "Again". */
export function review(prev: CardState | undefined, grade: Grade, now: number): CardState {
  const s = prev ?? newCardState(now)
  const q = QUALITY[grade]
  const interval = nextInterval(s, grade)
  const pass = q >= 3
  return {
    ease: nextEase(s.ease, q),
    interval,
    reps: pass ? s.reps + 1 : 0,
    lapses: pass ? s.lapses : s.lapses + 1,
    due: now + interval * DAY_MS,
    last: now,
  }
}

/** Last millisecond of the local day containing `now`. */
export function endOfDay(now: number): number {
  const d = new Date(now)
  d.setHours(23, 59, 59, 999)
  return d.getTime()
}

/** A card counts as due for the whole of the day it falls due on. */
export const isDue = (s: CardState, now: number) => s.due <= endOfDay(now)

export function countDue(states: Record<string, CardState>, now: number, ids?: Iterable<string>): number {
  let n = 0
  if (ids) {
    for (const id of ids) {
      const s = states[id]
      if (s && isDue(s, now)) n++
    }
    return n
  }
  for (const s of Object.values(states)) if (isDue(s, now)) n++
  return n
}

export interface Queue {
  due: string[]
  fresh: string[]
  /** due first (most overdue first), then new cards in deck order */
  ids: string[]
  /** unseen cards in the deck, before the per-session limit */
  freshAvailable: number
}

/** Build a review session: every due card, then up to `newLimit` cards never seen before. */
export function buildQueue(
  cardIds: string[],
  states: Record<string, CardState>,
  now: number,
  newLimit: number,
): Queue {
  const due: { id: string; due: number }[] = []
  const unseen: string[] = []
  for (const id of cardIds) {
    const s = states[id]
    if (!s) unseen.push(id)
    else if (isDue(s, now)) due.push({ id, due: s.due })
  }
  due.sort((a, b) => a.due - b.due)
  const fresh = unseen.slice(0, Math.max(0, newLimit))
  const dueIds = due.map((d) => d.id)
  return { due: dueIds, fresh, ids: [...dueIds, ...fresh], freshAvailable: unseen.length }
}

/** Short human form of an interval in days: "1 d", "6 d", "3 mo", "1.2 y". */
export function formatInterval(days: number): string {
  if (days < 30) return `${days} d`
  if (days < 365) return `${Math.round(days / 30)} mo`
  return `${Math.round((days / 365) * 10) / 10} y`
}
