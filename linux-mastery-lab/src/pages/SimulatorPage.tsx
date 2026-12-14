import { Suspense } from 'react'
import { useParams } from 'react-router'
import { simulatorComponent, simulatorsById } from '@/simulators/registry'
import { usePageMeta } from '@/lib/hooks'
import { PageLoader } from '@/components/layout/PageLoader'
import NotFoundPage from './NotFoundPage'

export default function SimulatorPage() {
  const { id = '' } = useParams()
  const meta = simulatorsById.get(id)
  const Comp = simulatorComponent(id)
  usePageMeta(meta ? `${meta.title} (simulator)` : 'Simulator', meta?.summary)
  if (!meta || !Comp) return <NotFoundPage />
  return (
    <div className="container-page py-10">
      <Suspense fallback={<PageLoader />}>
        <Comp />
      </Suspense>
    </div>
  )
}
