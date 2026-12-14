// One command: header (name, summary, synopsis, package, level), the page body with "Run in
// playground" on runnable examples, an "On this page" outline, related commands and lessons, and
// previous/next within the category.
import { useMemo } from 'react'
import { Link, useParams } from 'react-router'
import { ArrowLeft, ArrowRight, BookOpen, ChevronRight, ListTree, Play, SquareTerminal } from 'lucide-react'
import type { CommandEntry, CommandFile } from '@/content/types'
import { lessonsById, lessonUrl, loadCommand } from '@/content'
import { useAsync, usePageMeta } from '@/lib/hooks'
import { PageLoader } from '@/components/layout/PageLoader'
import { Button } from '@/components/ui/button'
import { categoryInfo, categoryNeighbours } from '@/features/commands/categories'
import { CommandBody, commandOutline, type OutlineEntry } from '@/features/commands/CommandBody'
import { CopyButton } from '@/features/commands/CopyButton'
import { LevelBadge } from '@/features/commands/LevelBadge'
import { OnThisPage, OnThisPageCompact } from '@/features/commands/OnThisPage'
import { useCommandIndex } from '@/features/commands/useCommandIndex'
import { commandSheets } from '@/features/cheatsheets/sheets'
import { isSimulated } from '@/features/playground/supported'
import { playgroundHref, runnableCommands } from '@/features/playground/commands'
import NotFoundPage from './NotFoundPage'

export default function CommandPage() {
  const { name = '' } = useParams()
  const { data, loading } = useAsync(() => loadCommand(name), [name])
  const current = data && data.meta.name === name ? data : null
  usePageMeta(current ? `${current.meta.name} command` : 'Command', current?.meta.summary)
  if (loading && !current) return <PageLoader />
  if (!current) return <NotFoundPage />
  return <CommandView key={name} file={current} />
}

function CommandView({ file }: { file: CommandFile }) {
  const { meta, blocks } = file
  const { index } = useCommandIndex()
  const cat = categoryInfo(meta.category)
  const byName = useMemo(() => new Map((index ?? []).map((e) => [e.name, e])), [index])
  const related = meta.related.map((n) => byName.get(n)).filter((e): e is CommandEntry => !!e)
  const lessons = meta.lessons.map((id) => lessonsById.get(id)).filter((l) => !!l)
  const { prev, next } = index ? categoryNeighbours(index, meta.name) : { prev: null, next: null }
  const hasSheet = useMemo(
    () => !!index && commandSheets(index).some((s) => s.id === `cmd-${cat.slug}`),
    [index, cat.slug],
  )
  const firstRunnable = useMemo(() => {
    for (const ex of meta.examples) {
      const cmds = runnableCommands(ex.code)
      if (cmds) return cmds
    }
    return null
  }, [meta.examples])
  const simulated = isSimulated(meta.name)

  const outline: OutlineEntry[] = [
    ...commandOutline(blocks),
    ...(related.length ? [{ id: 'related-commands', text: 'Related commands', depth: 2 }] : []),
    ...(lessons.length ? [{ id: 'lessons', text: 'Lessons', depth: 2 }] : []),
  ]

  return (
    <article>
      <header className="border-b border-line">
        <div className="container-page py-10 md:py-14">
          <nav
            aria-label="Breadcrumb"
            className="mb-5 flex flex-wrap items-center gap-1.5 text-sm text-ink-muted"
          >
            <Link to="/commands" className="no-underline hover:text-ink">
              Commands
            </Link>
            <ChevronRight className="size-3.5 text-ink-faint" aria-hidden />
            <Link to={`/commands#${cat.slug}`} className="no-underline hover:text-ink">
              {meta.category}
            </Link>
          </nav>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <h1 className="break-all font-mono text-4xl font-semibold tracking-tight md:text-5xl">
              {meta.name}
            </h1>
            <LevelBadge level={meta.level} className="text-xs" />
          </div>
          <p className="mt-3 max-w-3xl text-lg leading-snug text-ink-muted md:text-xl">{meta.summary}</p>

          {meta.synopsis && (
            <div className="mt-6 flex max-w-3xl items-start gap-3 rounded-[var(--radius-card)] border border-line bg-surface px-3.5 py-2.5">
              <span className="eyebrow mt-[0.2rem] shrink-0">Synopsis</span>
              <code className="min-w-0 flex-1 break-words font-mono text-[0.92rem] leading-relaxed text-ink">
                {meta.synopsis}
              </code>
              <CopyButton text={meta.synopsis} label={`the synopsis of ${meta.name}`} className="-my-1" />
            </div>
          )}

          <dl className="mt-5 flex flex-wrap gap-x-8 gap-y-3 text-sm">
            {meta.package && (
              <div>
                <dt className="eyebrow">Package</dt>
                <dd className="mt-0.5 font-mono text-ink">{meta.package}</dd>
              </div>
            )}
            <div>
              <dt className="eyebrow">Category</dt>
              <dd className="mt-0.5">
                <Link to={`/commands#${cat.slug}`} className="text-ink no-underline hover:text-accent">
                  {meta.category}
                </Link>
              </dd>
            </div>
            {meta.aliases.length > 0 && (
              <div>
                <dt className="eyebrow">Also known as</dt>
                <dd className="mt-0.5 font-mono text-ink">{meta.aliases.join(', ')}</dd>
              </div>
            )}
          </dl>

          <div className="mt-7 flex flex-wrap gap-2">
            {simulated && (
              <Button asChild variant="primary">
                <Link to={firstRunnable ? playgroundHref(firstRunnable, meta.name) : '/playground'}>
                  {firstRunnable ? <Play aria-hidden /> : <SquareTerminal aria-hidden />}
                  {firstRunnable ? 'Try the first example' : 'Practise in the playground'}
                </Link>
              </Button>
            )}
            {hasSheet && (
              <Button asChild variant="secondary">
                <Link to={`/cheatsheets/cmd-${cat.slug}`}>
                  <ListTree aria-hidden /> {meta.category} cheat sheet
                </Link>
              </Button>
            )}
          </div>
          {!simulated && (
            <p className="mt-4 max-w-3xl text-sm text-ink-muted">
              The playground’s simulated shell does not model{' '}
              <code className="font-mono text-ink">{meta.name}</code>, so its examples have no Run button. Try
              them on a real Linux machine.
            </p>
          )}
        </div>
      </header>

      <div className="container-page py-10">
        <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_14rem]">
          <div className="min-w-0">
            <OnThisPageCompact entries={outline} className="mb-8 lg:hidden" />
            <div className="prose-lab max-w-[72ch]">
              <CommandBody blocks={blocks} name={meta.name} />
            </div>

            {related.length > 0 && (
              <section
                aria-labelledby="related-commands"
                className="mt-14 max-w-[72ch] border-t border-line pt-8"
              >
                <h2 id="related-commands" className="scroll-mt-24 font-display text-xl font-semibold">
                  Related commands
                </h2>
                <ul className="mt-4 grid gap-2 sm:grid-cols-2">
                  {related.map((r) => (
                    <li key={r.name} className="min-w-0">
                      <Link
                        to={`/commands/${r.name}`}
                        className="card flex h-full flex-col gap-0.5 px-3.5 py-2.5 no-underline transition-colors hover:border-line-strong"
                      >
                        <span className="font-mono font-semibold text-ink">{r.name}</span>
                        <span className="line-clamp-2 text-sm text-ink-muted">{r.summary}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {lessons.length > 0 && (
              <section aria-labelledby="lessons" className="mt-10 max-w-[72ch]">
                <h2 id="lessons" className="scroll-mt-24 font-display text-xl font-semibold">
                  Lessons
                </h2>
                <ul className="mt-4 grid gap-2">
                  {lessons.map((l) => (
                    <li key={l.id}>
                      <Link
                        to={lessonUrl(l)}
                        className="card flex items-center gap-3 px-3.5 py-3 no-underline transition-colors hover:border-line-strong"
                      >
                        <BookOpen className="size-4 shrink-0 text-ink-faint" aria-hidden />
                        <span className="min-w-0">
                          <span className="block text-xs text-ink-faint">Lesson {l.number}</span>
                          <span className="block text-ink">{l.title}</span>
                        </span>
                        <ArrowRight className="ml-auto size-4 shrink-0 text-ink-faint" aria-hidden />
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {(prev || next) && (
              <nav
                aria-label={`More in ${meta.category}`}
                className="mt-12 grid max-w-[72ch] gap-3 border-t border-line pt-8 sm:grid-cols-2"
              >
                {prev ? (
                  <Link
                    to={`/commands/${prev.name}`}
                    rel="prev"
                    className="card group flex flex-col gap-1 p-4 no-underline hover:border-line-strong"
                  >
                    <span className="inline-flex items-center gap-1 text-xs text-ink-faint">
                      <ArrowLeft className="size-3.5" aria-hidden /> Previous in {meta.category}
                    </span>
                    <span className="font-mono font-semibold text-ink group-hover:text-accent">
                      {prev.name}
                    </span>
                  </Link>
                ) : (
                  <span className="hidden sm:block" />
                )}
                {next && (
                  <Link
                    to={`/commands/${next.name}`}
                    rel="next"
                    className="card group flex flex-col items-end gap-1 p-4 text-right no-underline hover:border-line-strong"
                  >
                    <span className="inline-flex items-center gap-1 text-xs text-ink-faint">
                      Next in {meta.category} <ArrowRight className="size-3.5" aria-hidden />
                    </span>
                    <span className="font-mono font-semibold text-ink group-hover:text-accent">
                      {next.name}
                    </span>
                  </Link>
                )}
              </nav>
            )}
          </div>
          <OnThisPage entries={outline} className="hidden lg:block" />
        </div>
      </div>
    </article>
  )
}
