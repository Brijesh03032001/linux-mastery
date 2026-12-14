// Multiple-choice quizzes built only from the rapid-fire round: each question is a rapid-fire row,
// the correct option is its one-line answer, and the three distractors are answers to other rows in
// the same group. Everything is driven by a seeded PRNG so a seed always gives the same quiz.
import type { Inline, MockRapidFire } from '@/content/types'
import { rng, shuffle } from '@/lib/utils'
import { plain } from './text'

export type QuizGroups = MockRapidFire['groups']

export interface QuizOption {
  /** id of the rapid-fire row this answer belongs to */
  rowId: string
  text: string
  a: Inline[]
}

export interface QuizQuestion {
  id: string
  groupId: string
  groupTitle: string
  q: Inline[]
  options: QuizOption[]
  correct: number
}

export const MIXED = 'mixed'
export const QUIZ_LENGTH = 10
export const OPTIONS = 4

export function buildQuiz(
  groups: QuizGroups,
  opts: { group: string; seed: number; count?: number },
): QuizQuestion[] {
  const { group, seed, count = QUIZ_LENGTH } = opts
  const random = rng(seed)
  const pool = groups
    .filter((g) => group === MIXED || g.id === group)
    .flatMap((g) => g.rows.map((r) => ({ row: r, g })))
  const picked = shuffle(pool, random).slice(0, count)

  return picked.map(({ row, g }) => {
    const correct: QuizOption = { rowId: row.id, text: plain(row.a), a: row.a }
    const seen = new Set([norm(correct.text)])
    const candidates: QuizOption[] = []
    for (const other of shuffle(g.rows, random)) {
      if (other.id === row.id) continue
      const text = plain(other.a)
      const key = norm(text)
      if (seen.has(key)) continue
      seen.add(key)
      candidates.push({ rowId: other.id, text, a: other.a })
    }
    const options = shuffle([correct, ...candidates.slice(0, OPTIONS - 1)], random)
    return {
      id: row.id,
      groupId: g.id,
      groupTitle: g.title,
      q: row.q,
      options,
      correct: options.findIndex((o) => o.rowId === row.id),
    }
  })
}

const norm = (s: string) => s.toLowerCase().replace(/\s+/g, ' ').trim()

/** A fresh 31-bit seed. */
export const newSeed = () => Math.floor(Math.random() * 2 ** 31)

export const quizId = (group: string) => `rapid-fire:${group}`
