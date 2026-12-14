// The learner's data. Everything here is local-first: it lives in IndexedDB through a
// StorageAdapter and can later be synced by the API adapter (see src/store/adapters.ts).

export type ISODate = string // YYYY-MM-DD

export interface LessonProgress {
  /** 0..1, furthest scroll position reached in the lesson tab */
  progress: number
  openedAt: number
  completedAt?: number
  lastSection?: string
  updatedAt: number
}

export interface Bookmark {
  id: string
  kind: 'lesson' | 'guide' | 'simulator' | 'lab'
  title: string
  url: string
  createdAt: number
}

/** A highlight (type "hl") or a note on a whole page (type "page"). Ported from the Vue notes app. */
export interface Highlight {
  id: string
  type: 'hl' | 'page'
  page: string
  pageTitle: string
  quote: string
  prefix: string
  suffix: string
  start: number
  end: number
  color: HighlightColor
  note: string
  heading: string
  createdAt: number
  updatedAt: number
}
export type HighlightColor = 'amber' | 'mint' | 'violet' | 'coral'

export interface LabRun {
  startedAt: number
  completedAt?: number
  hintsUsed: number
  commands: number
  solutionViewed: boolean
  updatedAt: number
}

export interface SimulatorVisit {
  firstAt: number
  lastAt: number
  interactions: number
}

/** SM-2 style scheduling state for one card. */
export interface CardState {
  ease: number
  interval: number // days
  reps: number
  lapses: number
  due: number // epoch ms
  last: number
  /** Total answers ever given for this card (SM-2 resets `reps` on "Again"); kept by the store */
  reviews?: number
}

export interface QuizAttempt {
  id: string
  quizId: string
  score: number
  total: number
  at: number
}

export interface MockAttempt {
  id: string
  mockId: string
  at: number
  durationMs: number
  /**
   * Per-item scores. Full run: question number -> 0 | 1 | 2 (the scoring sheet). Rapid fire: row id ->
   * 1 got it, 0 missed. Drill: step -> 2 answered, 1 with hint, 0 stalled. See features/practice/attempts.ts
   */
  scores: Record<string, number>
  /** Full run: question number -> checklist items ticked. Drill: { hints, stalled } step lists */
  ticked: Record<string, number[]>
}

export interface UserData {
  version: 1
  lessons: Record<string, LessonProgress>
  bookmarks: Record<string, Bookmark>
  highlights: Record<string, Highlight>
  labs: Record<string, LabRun>
  simulators: Record<string, SimulatorVisit>
  cards: Record<string, CardState>
  quizzes: QuizAttempt[]
  mocks: MockAttempt[]
  /** activity count per local day, used for streaks */
  activity: Record<ISODate, number>
  achievements: Record<string, number>
}

export const emptyUserData = (): UserData => ({
  version: 1,
  lessons: {},
  bookmarks: {},
  highlights: {},
  labs: {},
  simulators: {},
  cards: {},
  quizzes: [],
  mocks: [],
  activity: {},
  achievements: {},
})
