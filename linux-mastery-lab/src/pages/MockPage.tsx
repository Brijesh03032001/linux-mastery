import { Link, useParams } from 'react-router'
import { ArrowLeft, FileText } from 'lucide-react'
import { loadGuide } from '@/content'
import type { Mock } from '@/content/types'
import { useAsync, usePageMeta } from '@/lib/hooks'
import { PageLoader } from '@/components/layout/PageLoader'
import { usePracticeData } from '@/features/practice/hooks'
import { FullRun } from '@/features/practice/FullRun'
import { RapidFire } from '@/features/practice/RapidFire'
import { Drill } from '@/features/practice/Drill'
import { guideIntro, guideSection } from '@/features/practice/text'
import NotFoundPage from './NotFoundPage'

/** Each mock format comes from one guide; the guide supplies the intro and the scoring notes. */
const GUIDE: Record<Mock['id'], string> = {
  'full-run': 'full-run-original-order',
  'rapid-fire': 'rapid-fire',
  'follow-up-drill': 'follow-up-drill',
}

const SUBTITLE: Record<Mock['kind'], string> = {
  'full-run':
    'Twenty questions in the order they were asked, each against a time budget, scored with the checklist.',
  'rapid-fire': 'Short questions, one-sentence answers, a ten-second clock.',
  drill: 'One opening question, then the follow-ups an interviewer would ask next. Find where you stall.',
}

export default function MockPage() {
  const { id = '' } = useParams()
  const { data, loading } = usePracticeData()
  const slug = (GUIDE as Record<string, string | undefined>)[id]
  const guide = useAsync(() => (slug ? loadGuide('mock-interviews', slug) : Promise.resolve(null)), [slug])
  const mock = data?.mocks.find((m) => m.id === id)
  usePageMeta(mock?.title ?? 'Mock interview', mock ? SUBTITLE[mock.kind] : undefined)

  if ((loading && !data) || (slug && guide.loading && !guide.data)) return <PageLoader />
  if (!data || !mock) return <NotFoundPage />
  const blocks = guide.data?.doc.blocks ?? []

  return (
    <>
      <header className="relative overflow-hidden border-b border-line">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 opacity-60 [background:radial-gradient(60%_90%_at_8%_0%,var(--accent-soft),transparent_60%)]"
        />
        <div className="container-page relative py-10 md:py-12">
          <nav aria-label="Breadcrumb" className="mb-4 flex items-center gap-2 text-sm text-ink-muted">
            <Link to="/practice" className="inline-flex items-center gap-1 hover:text-ink">
              <ArrowLeft className="size-3.5" aria-hidden /> Practice
            </Link>
            <span aria-hidden>/</span>
            <span>Mock interview</span>
          </nav>
          <h1 className="max-w-3xl font-display text-3xl font-semibold leading-tight tracking-tight md:text-[2.6rem]">
            {mock.title}
          </h1>
          <p className="mt-3 max-w-2xl text-ink-muted">{SUBTITLE[mock.kind]}</p>
          {slug && (
            <Link
              to={`/guides/mock-interviews/${slug}`}
              className="mt-4 inline-flex items-center gap-1.5 text-sm text-accent hover:underline"
            >
              <FileText className="size-4" aria-hidden /> Read the full guide
            </Link>
          )}
        </div>
      </header>
      <div className="container-page py-10">
        {mock.kind === 'full-run' && (
          <FullRun
            mock={mock}
            shortAnswers={data.shortAnswers}
            scoring={guideSection(blocks, 'Scoring sheet')}
          />
        )}
        {mock.kind === 'rapid-fire' && (
          <RapidFire mock={mock} intro={guideIntro(blocks)} scoring={guideSection(blocks, 'Scoring')} />
        )}
        {mock.kind === 'drill' && <Drill mock={mock} intro={guideIntro(blocks)} />}
      </div>
    </>
  )
}
