// How mock attempts are stored and scored. One MockAttempt type covers the three formats:
//
//   full-run                 scores: question number -> 0 | 1 | 2 (the scoring sheet), ticked: checklist items
//   rapid-fire[:group]       scores: row id -> 1 (clean answer) | 0 (missed)
//   follow-up-drill:<chain>  scores: step number -> 2 answered | 1 answered after the hint | 0 stalled or not reached
//                            ticked: { hints: [steps], stalled: [steps] }
import type { MockAttempt, QuizAttempt } from '@/store/types'

export type MockKind = 'full-run' | 'rapid-fire' | 'follow-up-drill'

export const MOCK_KINDS: MockKind[] = ['full-run', 'rapid-fire', 'follow-up-drill']

export const MOCK_LABEL: Record<MockKind, string> = {
  'full-run': 'Full run',
  'rapid-fire': 'Rapid-fire',
  'follow-up-drill': 'Follow-up drill',
}

export function mockKindOf(mockId: string): MockKind | null {
  const k = mockId.split(':')[0]
  return (MOCK_KINDS as string[]).includes(k ?? '') ? (k as MockKind) : null
}

/** Points scored and available. Unknown formats count each answer out of 2. */
export function attemptScore(a: MockAttempt): { score: number; max: number; pct: number } {
  const values = Object.values(a.scores)
  const per = mockKindOf(a.mockId) === 'rapid-fire' ? 1 : 2
  const score = values.reduce((n, v) => n + v, 0)
  const max = values.length * per
  return { score, max, pct: max ? score / max : 0 }
}

export interface ResultRow {
  id: string
  kind: MockKind | 'quiz'
  at: number
  score: number
  max: number
  pct: number
  /** detail such as the chain or group */
  detail: string
}

const DETAIL_LABEL: Record<string, string> = { review: 'missed only', mixed: 'mixed' }

/** Mock attempts and quizzes as one list, newest first. `names` maps chain or group ids to titles. */
export function resultRows(
  mocks: MockAttempt[],
  quizzes: QuizAttempt[],
  names: Record<string, string> = {},
): ResultRow[] {
  const rows: ResultRow[] = []
  for (const m of mocks) {
    const kind = mockKindOf(m.mockId)
    if (!kind) continue
    const sub = m.mockId.split(':')[1] ?? ''
    rows.push({ id: m.id, kind, at: m.at, ...attemptScore(m), detail: names[sub] ?? DETAIL_LABEL[sub] ?? '' })
  }
  for (const q of quizzes) {
    const sub = q.quizId.split(':')[1] ?? ''
    rows.push({
      id: q.id,
      kind: 'quiz',
      at: q.at,
      score: q.score,
      max: q.total,
      pct: q.total ? q.score / q.total : 0,
      detail: names[sub] ?? DETAIL_LABEL[sub] ?? '',
    })
  }
  return rows.sort((a, b) => b.at - a.at)
}

export const RESULT_LABEL: Record<ResultRow['kind'], string> = { ...MOCK_LABEL, quiz: 'Quiz' }

export function formatWhen(at: number, now = Date.now()): string {
  const d = new Date(at)
  const days = Math.floor((startOfDay(now) - startOfDay(at)) / 86_400_000)
  const time = d.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })
  if (days === 0) return `Today, ${time}`
  if (days === 1) return `Yesterday, ${time}`
  return d.toLocaleDateString(undefined, {
    day: 'numeric',
    month: 'short',
    year: days > 300 ? 'numeric' : undefined,
  })
}

function startOfDay(t: number) {
  const d = new Date(t)
  d.setHours(0, 0, 0, 0)
  return d.getTime()
}

/** m:ss, with a leading minus sign avoided: pass absolute values. */
export function clock(ms: number): string {
  const s = Math.floor(Math.max(0, ms) / 1000)
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}
