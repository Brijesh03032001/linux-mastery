import { Link } from 'react-router'
import { loadFullManifest, guidesUrl } from '@/content'
import { useAsync, usePageMeta } from '@/lib/hooks'
import { PageHeader } from '@/components/layout/PageHeader'

const GROUPS: { id: string; title: string; note: string }[] = [
  {
    id: 'roadmap',
    title: 'Roadmap',
    note: 'The real questions, a study plan, how to answer, and a progress tracker.',
  },
  {
    id: 'case-studies',
    title: 'Case studies',
    note: 'Troubleshooting scenarios that pull several lessons together. Each one has an incident lab.',
  },
  { id: 'cheat-sheets', title: 'Cheat sheets', note: 'Everything on one page for revision.' },
  {
    id: 'mock-interviews',
    title: 'Mock interviews',
    note: 'Read the source here, or run them in Practice with a timer and rubric.',
  },
  { id: 'course', title: 'About the course', note: 'How the material is organised.' },
]

export default function GuidesPage() {
  const manifest = useAsync(() => loadFullManifest(), []).data
  usePageMeta(
    'Guides',
    'Roadmap, case studies, cheat sheets and mock interviews for Linux interview preparation.',
  )
  return (
    <>
      <PageHeader eyebrow="Guides" title="Roadmap, case studies and cheat sheets" />
      <div className="container-page grid gap-12 py-14">
        {GROUPS.map((g) => {
          const items = (manifest?.guides ?? []).filter((x) => x.group === g.id)
          if (!items.length) return null
          return (
            <section key={g.id} aria-labelledby={`g-${g.id}`}>
              <h2 id={`g-${g.id}`} className="font-display text-2xl font-semibold">
                {g.title}
              </h2>
              <p className="mt-1 text-sm text-ink-muted">{g.note}</p>
              <ul className="mt-5 grid gap-3 md:grid-cols-2 lg:grid-cols-3">
                {items.map((it) => (
                  <li key={it.id}>
                    <Link to={guidesUrl(it)} className="card group block h-full p-5 hover:border-line-strong">
                      <span className="font-display text-lg font-semibold group-hover:text-accent">
                        {it.title}
                      </span>
                      <span className="mt-2 line-clamp-3 block text-sm text-ink-muted">{it.blurb}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )
        })}
      </div>
    </>
  )
}
