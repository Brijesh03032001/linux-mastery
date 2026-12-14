// Learner state: Zustand in memory, persisted through a StorageAdapter (IndexedDB by default).
import { create } from 'zustand'
import { LocalAdapter, type StorageAdapter } from './adapters'
import {
  emptyUserData,
  type Bookmark,
  type CardState,
  type Highlight,
  type ISODate,
  type LessonProgress,
  type MockAttempt,
  type QuizAttempt,
  type UserData,
} from './types'
import { evaluateAchievements } from './achievements'

let adapter: StorageAdapter = new LocalAdapter()
export const setStorageAdapter = (a: StorageAdapter) => {
  adapter = a
}

export const today = (d = new Date()): ISODate => {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

interface Actions {
  hydrate(): Promise<void>
  touchActivity(weight?: number): void
  openLesson(id: string): void
  setLessonProgress(id: string, progress: number, section?: string): void
  completeLesson(id: string, done?: boolean): void
  toggleBookmark(b: Omit<Bookmark, 'createdAt'>): void
  upsertHighlight(h: Highlight): void
  removeHighlight(id: string): void
  importHighlights(list: Highlight[]): void
  startLab(id: string): void
  labCommand(id: string): void
  labHint(id: string, level: number): void
  labSolutionViewed(id: string): void
  completeLab(id: string): void
  visitSimulator(id: string): void
  simulatorInteraction(id: string): void
  setCard(id: string, s: CardState): void
  addQuiz(a: QuizAttempt): void
  addMock(a: MockAttempt): void
  resetAll(): Promise<void>
  /** Newly unlocked achievement ids since the last call (for toasts) */
  drainUnlocked(): string[]
}

export type ProgressState = UserData & { hydrated: boolean; unlockedQueue: string[] } & Actions

let saveTimer: ReturnType<typeof setTimeout> | null = null
let flushPending: (() => void) | null = null
if (typeof window !== 'undefined') {
  // Do not lose a debounced write when the tab is hidden or closed.
  const flush = () => flushPending?.()
  window.addEventListener('pagehide', flush)
  document.addEventListener('visibilitychange', () => document.visibilityState === 'hidden' && flush())
}
function snapshot(s: ProgressState): UserData {
  return {
    version: 1,
    lessons: s.lessons,
    bookmarks: s.bookmarks,
    highlights: s.highlights,
    labs: s.labs,
    simulators: s.simulators,
    cards: s.cards,
    quizzes: s.quizzes,
    mocks: s.mocks,
    activity: s.activity,
    achievements: s.achievements,
  }
}

export const useProgress = create<ProgressState>()((setState, getState) => {
  const saveNow = () => {
    if (saveTimer) clearTimeout(saveTimer)
    saveTimer = null
    flushPending = null
    void adapter.save(snapshot(getState()))
  }
  const persist = (immediate: boolean) => {
    if (immediate) return saveNow()
    if (saveTimer) clearTimeout(saveTimer)
    flushPending = saveNow
    saveTimer = setTimeout(saveNow, 300)
  }
  /**
   * Apply a change, record activity, evaluate achievements and persist. Milestones (activity of 2 or
   * more: completing a lesson or lab, finishing a quiz or mock) are written at once; small updates
   * such as scroll progress are batched.
   */
  const update = (fn: (s: ProgressState) => Partial<UserData>, activity = 0) => {
    setState((s) => {
      const patch = fn(s)
      const next = { ...s, ...patch } as ProgressState
      if (activity > 0) {
        const d = today()
        next.activity = { ...next.activity, [d]: (next.activity[d] ?? 0) + activity }
      }
      const unlocked = evaluateAchievements(snapshot(next))
      const fresh = unlocked.filter((id) => !next.achievements[id])
      if (fresh.length) {
        const now = Date.now()
        next.achievements = { ...next.achievements, ...Object.fromEntries(fresh.map((id) => [id, now])) }
        next.unlockedQueue = [...next.unlockedQueue, ...fresh]
      }
      return next
    })
    if (getState().hydrated) persist(activity >= 2)
  }
  const now = () => Date.now()

  return {
    ...emptyUserData(),
    hydrated: false,
    unlockedQueue: [],

    async hydrate() {
      const data = await adapter.load()
      setState((s) => ({ ...s, ...(data ?? {}), hydrated: true }))
    },
    touchActivity(weight = 1) {
      update(() => ({}), weight)
    },
    openLesson(id) {
      update((s) => {
        const cur = s.lessons[id]
        return {
          lessons: {
            ...s.lessons,
            [id]: {
              progress: cur?.progress ?? 0,
              ...cur,
              openedAt: cur?.openedAt ?? now(),
              updatedAt: now(),
            },
          },
        }
      }, 1)
    },
    setLessonProgress(id, progress, section) {
      const cur = getState().lessons[id]
      if (cur && progress <= cur.progress && section === cur.lastSection) return
      update((s) => {
        const c = s.lessons[id]
        return {
          lessons: {
            ...s.lessons,
            [id]: {
              openedAt: c?.openedAt ?? now(),
              ...c,
              progress: Math.max(c?.progress ?? 0, Math.min(1, progress)),
              ...(section ? { lastSection: section } : {}),
              updatedAt: now(),
            },
          },
        }
      })
    },
    completeLesson(id, done = true) {
      update(
        (s) => {
          const c = s.lessons[id]
          const base: LessonProgress = c ?? { openedAt: now(), progress: 0, updatedAt: now() }
          const next: LessonProgress = done
            ? { ...base, progress: 1, completedAt: base.completedAt ?? now(), updatedAt: now() }
            : {
                openedAt: base.openedAt,
                progress: base.progress,
                ...(base.lastSection ? { lastSection: base.lastSection } : {}),
                updatedAt: now(),
              }
          return { lessons: { ...s.lessons, [id]: next } }
        },
        done ? 3 : 0,
      )
    },
    toggleBookmark(b) {
      update((s) => {
        const next = { ...s.bookmarks }
        if (next[b.id]) delete next[b.id]
        else next[b.id] = { ...b, createdAt: now() }
        return { bookmarks: next }
      })
    },
    upsertHighlight(h) {
      // Only a new highlight counts as study activity; edits and colour changes do not.
      const isNew = !getState().highlights[h.id]
      update((s) => ({ highlights: { ...s.highlights, [h.id]: h } }), isNew ? 1 : 0)
    },
    removeHighlight(id) {
      update((s) => {
        const next = { ...s.highlights }
        delete next[id]
        return { highlights: next }
      })
    },
    importHighlights(list) {
      update((s) => {
        const next = { ...s.highlights }
        for (const h of list) {
          const cur = next[h.id]
          if (!cur || h.updatedAt >= cur.updatedAt) next[h.id] = h
        }
        return { highlights: next }
      })
    },
    startLab(id) {
      update((s) => {
        const c = s.labs[id]
        return {
          labs: {
            ...s.labs,
            [id]: c ?? {
              startedAt: now(),
              hintsUsed: 0,
              commands: 0,
              solutionViewed: false,
              updatedAt: now(),
            },
          },
        }
      }, 1)
    },
    labCommand(id) {
      update((s) => {
        const c = s.labs[id] ?? {
          startedAt: now(),
          hintsUsed: 0,
          commands: 0,
          solutionViewed: false,
          updatedAt: now(),
        }
        return { labs: { ...s.labs, [id]: { ...c, commands: c.commands + 1, updatedAt: now() } } }
      })
    },
    labHint(id, level) {
      update((s) => {
        const c = s.labs[id] ?? {
          startedAt: now(),
          hintsUsed: 0,
          commands: 0,
          solutionViewed: false,
          updatedAt: now(),
        }
        return {
          labs: { ...s.labs, [id]: { ...c, hintsUsed: Math.max(c.hintsUsed, level), updatedAt: now() } },
        }
      })
    },
    labSolutionViewed(id) {
      update((s) => {
        const c = s.labs[id] ?? {
          startedAt: now(),
          hintsUsed: 0,
          commands: 0,
          solutionViewed: false,
          updatedAt: now(),
        }
        return { labs: { ...s.labs, [id]: { ...c, solutionViewed: true, updatedAt: now() } } }
      })
    },
    completeLab(id) {
      update((s) => {
        const c = s.labs[id] ?? {
          startedAt: now(),
          hintsUsed: 0,
          commands: 0,
          solutionViewed: false,
          updatedAt: now(),
        }
        if (c.completedAt) return {}
        return { labs: { ...s.labs, [id]: { ...c, completedAt: now(), updatedAt: now() } } }
      }, 5)
    },
    visitSimulator(id) {
      update((s) => {
        const c = s.simulators[id]
        return {
          simulators: {
            ...s.simulators,
            [id]: { firstAt: c?.firstAt ?? now(), lastAt: now(), interactions: c?.interactions ?? 0 },
          },
        }
      }, 1)
    },
    simulatorInteraction(id) {
      const c = getState().simulators[id]
      // Count interactions without writing on every slider tick.
      if (c && now() - c.lastAt < 1500) return
      update((s) => {
        const cur = s.simulators[id] ?? { firstAt: now(), lastAt: now(), interactions: 0 }
        return {
          simulators: {
            ...s.simulators,
            [id]: { ...cur, interactions: cur.interactions + 1, lastAt: now() },
          },
        }
      })
    },
    setCard(id, st) {
      update((s) => {
        const prev = s.cards[id]
        const reviews = (prev?.reviews ?? (prev ? prev.reps + prev.lapses : 0)) + 1
        return { cards: { ...s.cards, [id]: { ...st, reviews } } }
      }, 1)
    },
    addQuiz(a) {
      update((s) => ({ quizzes: [...s.quizzes, a] }), 2)
    },
    addMock(a) {
      update((s) => ({ mocks: [...s.mocks, a] }), 3)
    },
    async resetAll() {
      await adapter.clear()
      setState((s) => ({ ...s, ...emptyUserData(), unlockedQueue: [] }))
    },
    drainUnlocked() {
      const q = getState().unlockedQueue
      if (q.length) setState({ unlockedQueue: [] })
      return q
    },
  }
})

/** Current and longest streak of consecutive active days. */
export function streaks(
  activity: Record<string, number>,
  ref = new Date(),
): { current: number; longest: number } {
  const days = new Set(Object.keys(activity).filter((d) => (activity[d] ?? 0) > 0))
  let current = 0
  const cursor = new Date(ref)
  // A streak survives until the end of today: if today has no activity yet, count from yesterday.
  if (!days.has(today(cursor))) cursor.setDate(cursor.getDate() - 1)
  while (days.has(today(cursor))) {
    current++
    cursor.setDate(cursor.getDate() - 1)
  }
  const sorted = [...days].sort()
  let longest = 0
  let run = 0
  let prev: Date | null = null
  for (const d of sorted) {
    const dt = new Date(`${d}T12:00:00`)
    run = prev && Math.round((dt.getTime() - prev.getTime()) / 86_400_000) === 1 ? run + 1 : 1
    longest = Math.max(longest, run)
    prev = dt
  }
  return { current, longest: Math.max(longest, current) }
}
