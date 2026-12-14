import { lazy, Suspense } from 'react'
import { Outlet, Route, Routes } from 'react-router'
import { Layout } from './components/layout/Layout'
import { HomePage } from './pages/HomePage'
import { PageLoader } from './components/layout/PageLoader'

const LibraryPage = lazy(() => import('./pages/LibraryPage'))
const LessonPage = lazy(() => import('./pages/LessonPage'))
const GuidesPage = lazy(() => import('./pages/GuidesPage'))
const GuidePage = lazy(() => import('./pages/GuidePage'))
const SimulatorsPage = lazy(() => import('./pages/SimulatorsPage'))
const SimulatorPage = lazy(() => import('./pages/SimulatorPage'))
const LabsPage = lazy(() => import('./pages/LabsPage'))
const LabPage = lazy(() => import('./pages/LabPage'))
const PracticePage = lazy(() => import('./pages/PracticePage'))
const MockPage = lazy(() => import('./pages/MockPage'))
const FlashcardsPage = lazy(() => import('./pages/FlashcardsPage'))
const QuizPage = lazy(() => import('./pages/QuizPage'))
const DashboardPage = lazy(() => import('./pages/DashboardPage'))
const NotesPage = lazy(() => import('./pages/NotesPage'))
const AboutPage = lazy(() => import('./pages/AboutPage'))
const CommandsPage = lazy(() => import('./pages/CommandsPage'))
const CommandPage = lazy(() => import('./pages/CommandPage'))
const CheatSheetsPage = lazy(() => import('./pages/CheatSheetsPage'))
const PlaygroundPage = lazy(() => import('./pages/PlaygroundPage'))
const NotFoundPage = lazy(() => import('./pages/NotFoundPage'))

export function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<HomePage />} />
        <Route element={<Lazy />}>
          <Route path="learn" element={<LibraryPage />} />
          <Route path="learn/:module" element={<LibraryPage />} />
          <Route path="learn/:module/:lesson" element={<LessonPage />} />
          <Route path="guides" element={<GuidesPage />} />
          <Route path="guides/:group/:slug" element={<GuidePage />} />
          <Route path="simulators" element={<SimulatorsPage />} />
          <Route path="simulators/:id" element={<SimulatorPage />} />
          <Route path="labs" element={<LabsPage />} />
          <Route path="labs/:id" element={<LabPage />} />
          <Route path="practice" element={<PracticePage />} />
          <Route path="practice/mock/:id" element={<MockPage />} />
          <Route path="practice/flashcards" element={<FlashcardsPage />} />
          <Route path="practice/quiz" element={<QuizPage />} />
          <Route path="dashboard" element={<DashboardPage />} />
          <Route path="notes" element={<NotesPage />} />
          <Route path="about" element={<AboutPage />} />
          <Route path="commands" element={<CommandsPage />} />
          <Route path="commands/:name" element={<CommandPage />} />
          <Route path="cheatsheets" element={<CheatSheetsPage />} />
          <Route path="cheatsheets/:id" element={<CheatSheetsPage />} />
          <Route path="playground" element={<PlaygroundPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Route>
    </Routes>
  )
}

function Lazy() {
  return (
    <Suspense fallback={<PageLoader />}>
      <Outlet />
    </Suspense>
  )
}
