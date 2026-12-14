// @vitest-environment jsdom
// Smoke tests: drive each practice screen with the real generated data and check what gets saved.
import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router'
import practice from '@/generated/practice.json'
import type { MockDrill, MockFullRun, MockRapidFire, PracticeData } from '@/content/types'
import { useProgress } from '@/store/progress'
import { emptyUserData } from '@/store/types'
import { FullRun } from './FullRun'
import { RapidFire } from './RapidFire'
import { Drill } from './Drill'
import { attemptScore } from './attempts'
import PracticePage from '@/pages/PracticePage'
import QuizPage from '@/pages/QuizPage'
import FlashcardsPage from '@/pages/FlashcardsPage'
import DashboardPage from '@/pages/DashboardPage'

const data = practice as unknown as PracticeData
const full = data.mocks.find((m): m is MockFullRun => m.kind === 'full-run')
const rapid = data.mocks.find((m): m is MockRapidFire => m.kind === 'rapid-fire')
const drill = data.mocks.find((m): m is MockDrill => m.kind === 'drill')
if (!full || !rapid || !drill) throw new Error('mocks missing')

beforeAll(() => {
  // jsdom has no matchMedia or scrolling; the components only need them to exist.
  window.matchMedia ??= (q: string) =>
    ({
      matches: false,
      media: q,
      onchange: null,
      addEventListener() {},
      removeEventListener() {},
      addListener() {},
      removeListener() {},
      dispatchEvent: () => false,
    }) as MediaQueryList
  window.scrollTo = () => {}
  globalThis.IntersectionObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
    takeRecords() {
      return []
    }
    root = null
    rootMargin = ''
    thresholds = []
  } as unknown as typeof IntersectionObserver
})
beforeEach(() => useProgress.setState({ ...emptyUserData(), hydrated: true, unlockedQueue: [] }))
afterEach(cleanup)

const wrap = (ui: React.ReactNode, path = '/') =>
  render(<MemoryRouter initialEntries={[path]}>{ui}</MemoryRouter>)
const key = (k: string) => fireEvent.keyDown(window, { key: k })

describe('full run', () => {
  it('times, grades and saves a run', async () => {
    wrap(<FullRun mock={full} shortAnswers={data.shortAnswers} scoring={[]} />)
    fireEvent.click(screen.getByRole('button', { name: /start the run/i }))
    expect(screen.getByRole('heading', { level: 2 }).textContent).toBe(
      'Can you tell me how your journey with Linux started and what experience you have with Ubuntu itself?',
    )
    fireEvent.click(screen.getByRole('button', { name: /start the clock/i }))
    expect(screen.getByRole('button', { name: /pause the clock/i })).toBeTruthy()
    key('Enter') // done answering -> grade
    const first = full.questions[0]
    expect(screen.getByText(first?.checklist[0] ?? '')).toBeTruthy()
    fireEvent.click(screen.getByLabelText(first?.checklist[0] ?? ''))
    key('2')
    fireEvent.click(screen.getByRole('button', { name: /reveal answer/i }))
    expect(screen.getByRole('link', { name: /interview answer/i }).getAttribute('href')).toBe(
      '/learn/linux-foundations/your-linux-journey?tab=interview',
    )
    key('Enter') // next question
    expect(screen.getByRole('heading', { level: 2 }).textContent).toContain('kernel')
    key('Enter') // grade q2
    key('Enter') // no score yet: stays
    expect(screen.getByText(/choose a score/i)).toBeTruthy()
    key('0')
    fireEvent.click(screen.getByRole('button', { name: /end run/i }))
    await screen.findByText('2 out of 4')
    const saved = useProgress.getState().mocks
    expect(saved).toHaveLength(1)
    expect(saved[0]).toMatchObject({
      mockId: 'full-run',
      scores: { '1': 2, '2': 0 },
      ticked: { '1': [0], '2': [] },
    })
    expect(screen.getByText('Gaps to close')).toBeTruthy()
  })
})

describe('rapid-fire', () => {
  it('reveals, marks and drills the misses', async () => {
    wrap(<RapidFire mock={rapid} intro={[]} scoring={[]} />)
    fireEvent.click(screen.getByLabelText(new RegExp(rapid.groups[0]?.title ?? '')))
    fireEvent.click(screen.getByRole('button', { name: /start the round/i }))
    key('g') // ignored before reveal
    key(' ')
    expect(screen.getByText(/The privileged core of the OS/)).toBeTruthy()
    key('g')
    key(' ')
    key('m')
    fireEvent.click(screen.getByRole('button', { name: /end round/i }))
    await screen.findByText('1 of 2 clean')
    const [a] = useProgress.getState().mocks
    expect(a?.mockId).toBe(`rapid-fire:${rapid.groups[0]?.id}`)
    expect(a && attemptScore(a)).toMatchObject({ score: 1, max: 2 })
    fireEvent.click(screen.getByRole('button', { name: /drill the 1 miss/i }))
    expect(screen.getByRole('heading', { level: 2 }).textContent).toBe('Shell in one sentence?')
  })
})

describe('follow-up drill', () => {
  it('records the step where you stalled', async () => {
    const chain = drill.chains[0]
    wrap(<Drill mock={drill} intro={[]} />)
    fireEvent.click(
      screen.getByRole('button', { name: new RegExp(chain?.title.replace(/[()]/g, '.') ?? '') }),
    )
    key('h')
    expect(screen.getByText(chain?.steps[0]?.hint ?? '')).toBeTruthy()
    key('Enter')
    key('Enter')
    fireEvent.click(screen.getByRole('button', { name: /i stalled here/i }))
    expect(screen.getByText(/you stalled at this question/i)).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: /stop and review/i }))
    await screen.findByText(`First stall at follow-up 3 of ${chain?.steps.length}`)
    const [a] = useProgress.getState().mocks
    expect(a?.mockId).toBe(`follow-up-drill:${chain?.id}`)
    expect(a?.scores).toMatchObject({ '1': 1, '2': 2, '3': 0, '4': 0 })
    expect(a?.ticked).toEqual({ hints: [1], stalled: [3] })
  })
})

describe('pages', () => {
  it('quiz: answers ten questions and saves the score', async () => {
    wrap(
      <Routes>
        <Route path="/practice/quiz" element={<QuizPage />} />
      </Routes>,
      '/practice/quiz?group=mixed&seed=12345',
    )
    await screen.findByText(/question 1 of 10/i)
    for (let i = 0; i < 10; i++) {
      key('1')
      key('Enter')
    }
    await screen.findByText(/out of 10/)
    const [q] = useProgress.getState().quizzes
    expect(q).toMatchObject({ quizId: 'rapid-fire:mixed', total: 10 })
  })

  it('flashcards: flips, grades and schedules a card', async () => {
    wrap(<FlashcardsPage />)
    const start = await screen.findByRole('button', { name: /review 20 cards/i })
    fireEvent.click(start)
    key(' ')
    key('3')
    const cards = useProgress.getState().cards
    expect(Object.keys(cards)).toHaveLength(1)
    expect(Object.values(cards)[0]).toMatchObject({ reps: 1, interval: 1, ease: 2.5 })
    expect(screen.getAllByText(/card 2 of 20/i).length).toBeGreaterThan(0)
  })

  it('practice hub and dashboard render with saved results', async () => {
    act(() => {
      useProgress.getState().addMock({
        id: 'm1',
        mockId: 'full-run',
        at: Date.now(),
        durationMs: 1000,
        scores: { '1': 2 },
        ticked: { '1': [] },
      })
      useProgress
        .getState()
        .addQuiz({ id: 'q1', quizId: 'rapid-fire:mixed', score: 7, total: 10, at: Date.now() })
    })
    wrap(<PracticePage />)
    await waitFor(() => expect(screen.getAllByText('Full run').length).toBeGreaterThan(0))
    cleanup()
    wrap(<DashboardPage />)
    expect(screen.getByText('Progress by module')).toBeTruthy()
    expect(screen.getByText('Said it out loud')).toBeTruthy()
    expect(screen.getByRole('img', { name: /score history/i })).toBeTruthy()
  })
})
