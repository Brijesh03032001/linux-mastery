import { describe, expect, it } from 'vitest'
import practice from '@/generated/practice.json'
import type { MockRapidFire, PracticeData } from '@/content/types'
import { buildQuiz, MIXED, QUIZ_LENGTH } from './quiz'
import { cardInlines, plain } from './text'

const data = practice as unknown as PracticeData
const rapid = data.mocks.find((m): m is MockRapidFire => m.kind === 'rapid-fire')
if (!rapid) throw new Error('rapid-fire mock missing from practice.json')
const groups = rapid.groups
const groupOf = new Map(groups.flatMap((g) => g.rows.map((r) => [r.id, g.id] as const)))
const rowById = new Map(groups.flatMap((g) => g.rows.map((r) => [r.id, r] as const)))

const choices = [MIXED, ...groups.map((g) => g.id)]
const seeds = Array.from({ length: 40 }, (_, i) => i * 7919 + 1)

describe('quiz generation from rapid-fire rows', () => {
  it('asks ten distinct questions', () => {
    for (const group of choices)
      for (const seed of seeds) {
        const quiz = buildQuiz(groups, { group, seed })
        expect(quiz).toHaveLength(QUIZ_LENGTH)
        expect(new Set(quiz.map((q) => q.id)).size).toBe(QUIZ_LENGTH)
      }
  })

  it('always includes the correct answer exactly once, at the recorded index', () => {
    for (const group of choices)
      for (const seed of seeds)
        for (const q of buildQuiz(groups, { group, seed })) {
          expect(q.options.filter((o) => o.rowId === q.id)).toHaveLength(1)
          const right = q.options[q.correct]
          expect(right?.rowId).toBe(q.id)
          expect(right?.text).toBe(plain(rowById.get(q.id)?.a ?? []))
          expect(q.q).toEqual(rowById.get(q.id)?.q)
        }
  })

  it('draws the three distractors from the same group, with no duplicates', () => {
    for (const group of choices)
      for (const seed of seeds)
        for (const q of buildQuiz(groups, { group, seed })) {
          expect(q.options).toHaveLength(4)
          for (const o of q.options) expect(groupOf.get(o.rowId)).toBe(q.groupId)
          expect(new Set(q.options.map((o) => o.rowId)).size).toBe(4)
          expect(new Set(q.options.map((o) => o.text.toLowerCase())).size).toBe(4)
          if (group !== MIXED) expect(q.groupId).toBe(group)
        }
  })

  it('is deterministic for a seed and varies across seeds', () => {
    for (const group of choices) {
      expect(buildQuiz(groups, { group, seed: 42 })).toEqual(buildQuiz(groups, { group, seed: 42 }))
      const a = buildQuiz(groups, { group, seed: 1 }).map((q) => q.id + q.correct)
      const b = buildQuiz(groups, { group, seed: 2 }).map((q) => q.id + q.correct)
      expect(a).not.toEqual(b)
    }
  })

  it('places the correct answer in every position across seeds (no positional bias)', () => {
    const seen = new Set<number>()
    for (const seed of seeds) for (const q of buildQuiz(groups, { group: MIXED, seed })) seen.add(q.correct)
    expect([...seen].sort()).toEqual([0, 1, 2, 3])
  })

  it('mixes groups in a mixed quiz', () => {
    const quiz = buildQuiz(groups, { group: MIXED, seed: 3 })
    expect(new Set(quiz.map((q) => q.groupId)).size).toBeGreaterThan(1)
  })

  it('copes with a short group by offering fewer options', () => {
    const tiny = [{ id: 'g', title: 'g', rows: (groups[0]?.rows ?? []).slice(0, 2) }]
    const quiz = buildQuiz(tiny, { group: 'g', seed: 5 })
    expect(quiz).toHaveLength(2)
    for (const q of quiz) {
      expect(q.options).toHaveLength(2)
      expect(q.options[q.correct]?.rowId).toBe(q.id)
    }
  })
})

describe('card text helpers', () => {
  it('drops the list number and renders backticks as code', () => {
    expect(
      cardInlines([{ t: 'text', v: '2. Does the shell read the file when you run `cat notes.txt`?' }]),
    ).toEqual([
      { t: 'text', v: 'Does the shell read the file when you run ' },
      { t: 'code', v: 'cat notes.txt' },
      { t: 'text', v: '?' },
    ])
    expect(cardInlines([{ t: 'text', v: 'What is a system call?' }])).toEqual([
      { t: 'text', v: 'What is a system call?' },
    ])
  })
})
