import { useRef } from 'react'
import { Link, useParams } from 'react-router'
import { FlaskConical, Mic } from 'lucide-react'
import { loadGuide } from '@/content'
import { useAsync, usePageMeta } from '@/lib/hooks'
import { Blocks } from '@/components/content/Blocks'
import { PageLoader } from '@/components/layout/PageLoader'
import { Button } from '@/components/ui/button'
import { labs } from '@/labs/registry'
import { HighlightLayer } from '@/features/notes/HighlightLayer'
import NotFoundPage from './NotFoundPage'

const MOCK_ROUTE: Record<string, string> = {
  'mock-interviews/full-run-original-order': '/practice/mock/full-run',
  'mock-interviews/rapid-fire': '/practice/mock/rapid-fire',
  'mock-interviews/follow-up-drill': '/practice/mock/follow-up-drill',
}

export default function GuidePage() {
  const { group = '', slug = '' } = useParams()
  const { data, loading } = useAsync(() => loadGuide(group, slug), [group, slug])
  const ref = useRef<HTMLDivElement>(null)
  usePageMeta(data?.meta.title ?? 'Guide', data?.meta.blurb)
  if (loading && !data) return <PageLoader />
  if (!data) return <NotFoundPage />
  const { meta, doc } = data
  const lab = labs.find((l) => l.caseStudy === meta.id)
  const mock = MOCK_ROUTE[meta.id]
  return (
    <article>
      <header className="border-b border-line">
        <div className="container-page py-12 md:py-16">
          <nav aria-label="Breadcrumb" className="mb-4 text-sm text-ink-muted">
            <Link to="/guides" className="hover:text-ink">
              Guides
            </Link>{' '}
            / <span className="capitalize">{meta.group.replace('-', ' ')}</span>
          </nav>
          <h1 className="max-w-4xl font-display text-4xl font-semibold leading-tight tracking-tight md:text-5xl">
            {meta.title}
          </h1>
          <div className="mt-6 flex flex-wrap gap-3">
            {lab && (
              <Button asChild variant="primary">
                <Link to={`/labs/${lab.id}`}>
                  <FlaskConical /> Work this incident in the lab
                </Link>
              </Button>
            )}
            {mock && (
              <Button asChild variant="primary">
                <Link to={mock}>
                  <Mic /> Run it as a timed mock
                </Link>
              </Button>
            )}
          </div>
        </div>
      </header>
      <div className="container-page py-10">
        <div ref={ref} data-highlight-root className="prose-lab mx-auto max-w-[76ch]">
          <Blocks blocks={doc.blocks} />
        </div>
        <HighlightLayer rootRef={ref} pageKey={`/guides/${meta.id}`} pageTitle={meta.title} />
      </div>
    </article>
  )
}
