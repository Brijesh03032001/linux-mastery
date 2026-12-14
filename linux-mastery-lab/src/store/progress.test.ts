import { beforeEach, describe, expect, it } from 'vitest'
import { streaks, today, useProgress } from './progress'
import { mergeUserData } from './adapters'
import { emptyUserData } from './types'
import { evaluateAchievements } from './achievements'

describe('streaks', () => {
  const ref = new Date('2026-03-10T15:00:00')
  it('counts consecutive days ending today', () => {
    expect(streaks({ '2026-03-08': 1, '2026-03-09': 2, '2026-03-10': 1 }, ref)).toEqual({
      current: 3,
      longest: 3,
    })
  })
  it('keeps a streak alive until the end of today', () => {
    expect(streaks({ '2026-03-08': 1, '2026-03-09': 1 }, ref).current).toBe(2)
  })
  it('breaks on a missed day and remembers the longest run', () => {
    expect(
      streaks({ '2026-03-01': 1, '2026-03-02': 1, '2026-03-03': 1, '2026-03-07': 1, '2026-03-10': 1 }, ref),
    ).toEqual({ current: 1, longest: 3 })
  })
  it('formats local dates', () => {
    expect(today(new Date('2026-01-05T08:00:00'))).toBe('2026-01-05')
  })
})

describe('mergeUserData', () => {
  it('keeps the newest record per key and unions lists', () => {
    const a = emptyUserData()
    const b = emptyUserData()
    a.lessons.x = { progress: 0.5, openedAt: 1, updatedAt: 10 }
    b.lessons.x = { progress: 1, openedAt: 1, completedAt: 20, updatedAt: 20 }
    a.quizzes.push({ id: 'q1', quizId: 'g', score: 3, total: 10, at: 1 })
    b.quizzes.push(
      { id: 'q1', quizId: 'g', score: 3, total: 10, at: 1 },
      { id: 'q2', quizId: 'g', score: 5, total: 10, at: 2 },
    )
    a.activity['2026-01-01'] = 2
    b.activity['2026-01-01'] = 5
    const m = mergeUserData(a, b)
    expect(m.lessons.x?.completedAt).toBe(20)
    expect(m.quizzes.map((q) => q.id)).toEqual(['q1', 'q2'])
    expect(m.activity['2026-01-01']).toBe(5)
  })
})

describe('progress store', () => {
  beforeEach(async () => {
    await useProgress.getState().resetAll()
  })
  it('completes and un-completes a lesson and unlocks the first achievement', () => {
    const s = useProgress.getState()
    s.completeLesson('memory-and-cpu/virtual-memory-and-swap')
    let st = useProgress.getState()
    expect(st.lessons['memory-and-cpu/virtual-memory-and-swap']?.completedAt).toBeTypeOf('number')
    expect(st.achievements['first-lesson']).toBeTypeOf('number')
    expect(st.drainUnlocked()).toContain('first-lesson')
    s.completeLesson('memory-and-cpu/virtual-memory-and-swap', false)
    st = useProgress.getState()
    expect(st.lessons['memory-and-cpu/virtual-memory-and-swap']?.completedAt).toBeUndefined()
  })
  it('records activity for streaks', () => {
    useProgress.getState().touchActivity(2)
    expect(useProgress.getState().activity[today()]).toBe(2)
  })
  it('toggles bookmarks', () => {
    const b = { id: 'lesson:x', kind: 'lesson' as const, title: 'X', url: '/learn/a/b' }
    useProgress.getState().toggleBookmark(b)
    expect(useProgress.getState().bookmarks['lesson:x']).toBeTruthy()
    useProgress.getState().toggleBookmark(b)
    expect(useProgress.getState().bookmarks['lesson:x']).toBeUndefined()
  })
})

describe('achievements', () => {
  it('detects a three-day run', () => {
    const d = emptyUserData()
    d.activity = { '2026-02-01': 1, '2026-02-02': 1, '2026-02-03': 1 }
    expect(evaluateAchievements(d)).toContain('streak-3')
    expect(evaluateAchievements(d)).not.toContain('streak-7')
  })
})

describe('flashcard reviews', () => {
  it('counts every answer even when SM-2 resets reps', async () => {
    await useProgress.getState().resetAll()
    const base = { ease: 2.5, interval: 1, lapses: 0, due: 0, last: 0 }
    const s = useProgress.getState()
    s.setCard('c', { ...base, reps: 1 })
    s.setCard('c', { ...base, reps: 2 })
    s.setCard('c', { ...base, reps: 3 })
    s.setCard('c', { ...base, reps: 0, lapses: 1 })
    expect(useProgress.getState().cards.c?.reviews).toBe(4)
  })
})
