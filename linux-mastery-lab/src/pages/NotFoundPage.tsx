import { Link } from 'react-router'
import { usePageMeta } from '@/lib/hooks'
import { Button } from '@/components/ui/button'

export default function NotFoundPage() {
  usePageMeta('Not found')
  return (
    <div className="container-page grid min-h-[60vh] place-items-center py-20 text-center">
      <div>
        <p className="font-mono text-sm text-danger">bash: cd: this-page: No such file or directory</p>
        <h1 className="mt-4 font-display text-4xl font-semibold">Page not found</h1>
        <p className="mt-3 text-ink-muted">The page you asked for does not exist, or it moved.</p>
        <Button asChild variant="primary" className="mt-8">
          <Link to="/">Go home</Link>
        </Button>
      </div>
    </div>
  )
}
