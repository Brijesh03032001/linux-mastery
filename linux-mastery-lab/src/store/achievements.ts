// Achievements: quiet milestones, never a points race. Each is a pure predicate over UserData.
import type { UserData } from './types'

export interface Achievement {
  id: string
  title: string
  description: string
  /** lucide icon name, resolved in the UI */
  icon:
    | 'book-open'
    | 'library'
    | 'flask-conical'
    | 'terminal'
    | 'flame'
    | 'layers'
    | 'mic'
    | 'highlighter'
    | 'cpu'
    | 'trophy'
  test: (d: UserData) => boolean
}

const completedLessons = (d: UserData) => Object.values(d.lessons).filter((l) => l.completedAt).length
const completedLabs = (d: UserData) => Object.values(d.labs).filter((l) => l.completedAt).length
const cleanLabs = (d: UserData) =>
  Object.values(d.labs).filter((l) => l.completedAt && l.hintsUsed === 0 && !l.solutionViewed).length
const activeDays = (d: UserData) => Object.values(d.activity).filter((n) => n > 0).length

function longestRun(d: UserData) {
  const days = Object.keys(d.activity)
    .filter((k) => (d.activity[k] ?? 0) > 0)
    .sort()
  let best = 0
  let run = 0
  let prev = 0
  for (const k of days) {
    const t = new Date(`${k}T12:00:00`).getTime()
    run = prev && Math.round((t - prev) / 86_400_000) === 1 ? run + 1 : 1
    best = Math.max(best, run)
    prev = t
  }
  return best
}

export const ACHIEVEMENTS: Achievement[] = [
  {
    id: 'first-lesson',
    title: 'First page turned',
    description: 'Complete your first lesson.',
    icon: 'book-open',
    test: (d) => completedLessons(d) >= 1,
  },
  {
    id: 'ten-lessons',
    title: 'Well read',
    description: 'Complete ten lessons.',
    icon: 'library',
    test: (d) => completedLessons(d) >= 10,
  },
  {
    id: 'all-lessons',
    title: 'The whole syllabus',
    description: 'Complete all 34 lessons.',
    icon: 'trophy',
    test: (d) => completedLessons(d) >= 34,
  },
  {
    id: 'first-lab',
    title: 'Hands on the keyboard',
    description: 'Finish your first lab.',
    icon: 'terminal',
    test: (d) => completedLabs(d) >= 1,
  },
  {
    id: 'clean-lab',
    title: 'No hints needed',
    description: 'Finish a lab without hints or the solution.',
    icon: 'flask-conical',
    test: (d) => cleanLabs(d) >= 1,
  },
  {
    id: 'six-labs',
    title: 'Incident responder',
    description: 'Finish six labs.',
    icon: 'terminal',
    test: (d) => completedLabs(d) >= 6,
  },
  {
    id: 'simulators-5',
    title: 'Under the hood',
    description: 'Explore five simulators.',
    icon: 'cpu',
    test: (d) => Object.keys(d.simulators).length >= 5,
  },
  {
    id: 'cards-50',
    title: 'Steady recall',
    description: 'Review fifty flashcards.',
    icon: 'layers',
    test: (d) => Object.values(d.cards).reduce((n, c) => n + (c.reviews ?? c.reps + c.lapses), 0) >= 50,
  },
  {
    id: 'first-mock',
    title: 'Said it out loud',
    description: 'Finish a mock interview.',
    icon: 'mic',
    test: (d) => d.mocks.length >= 1,
  },
  {
    id: 'highlighter',
    title: 'Margin notes',
    description: 'Save ten highlights or notes.',
    icon: 'highlighter',
    test: (d) => Object.keys(d.highlights).length >= 10,
  },
  {
    id: 'streak-3',
    title: 'Three days running',
    description: 'Study on three consecutive days.',
    icon: 'flame',
    test: (d) => longestRun(d) >= 3,
  },
  {
    id: 'streak-7',
    title: 'A full week',
    description: 'Study on seven consecutive days.',
    icon: 'flame',
    test: (d) => longestRun(d) >= 7,
  },
  {
    id: 'days-14',
    title: 'Habit formed',
    description: 'Study on fourteen different days.',
    icon: 'flame',
    test: (d) => activeDays(d) >= 14,
  },
]

export function evaluateAchievements(d: UserData): string[] {
  return ACHIEVEMENTS.filter((a) => a.test(d)).map((a) => a.id)
}
