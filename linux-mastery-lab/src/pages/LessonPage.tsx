import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router'
import { motion } from 'motion/react'
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  BookmarkCheck,
  BookOpen,
  Check,
  Clock,
  Cpu,
  FileText,
  FlaskConical,
  Mic,
  Timer,
} from 'lucide-react'
import { lessonsById, loadLesson, lessonUrl, modulesById, neighbours } from '@/content'
import type { AnswerVariant, LessonFile, TocEntry } from '@/content/types'
import { useAsync, usePageMeta } from '@/lib/hooks'
import { useProgress } from '@/store/progress'
import { Blocks } from '@/components/content/Blocks'
import { Inlines } from '@/components/content/Inlines'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Segmented } from '@/components/ui/segmented'
import { PageLoader } from '@/components/layout/PageLoader'
import { simulatorsForLesson } from '@/simulators/registry'
import { labsForLesson } from '@/labs/registry'
import { HighlightLayer } from '@/features/notes/HighlightLayer'
import { cn } from '@/lib/utils'
import NotFoundPage from './NotFoundPage'

type Tab = 'lesson' | 'interview' | 'cheatsheet'

export default function LessonPage() {
  const { module = '', lesson = '' } = useParams()
  const { data, loading } = useAsync(() => loadLesson(module, lesson), [module, lesson])
  if (loading && !data) return <PageLoader />
  if (!data) return <NotFoundPage />
  return <LessonView key={data.meta.id} file={data} />
}

function LessonView({ file }: { file: LessonFile }) {
  const { meta, lesson, prep, cheat } = file
  const [params, setParams] = useSearchParams()
  const tab = (
    ['lesson', 'interview', 'cheatsheet'].includes(params.get('tab') ?? '') ? params.get('tab') : 'lesson'
  ) as Tab
  const mod = modulesById.get(meta.module)
  const { prev, next } = neighbours(meta.id)
  const articleRef = useRef<HTMLDivElement>(null)
  const progress = useProgress((s) => s.lessons[meta.id])
  const bookmarked = useProgress((s) => !!s.bookmarks[`lesson:${meta.id}`])
  const { openLesson, setLessonProgress, completeLesson, toggleBookmark } = useProgress.getState()
  const sims = simulatorsForLesson(meta.id)
  const labs = labsForLesson(meta.id)

  usePageMeta(`${meta.number} ${meta.title}`, meta.blurb.slice(0, 160))

  useEffect(() => {
    openLesson(meta.id)
  }, [meta.id, openLesson])

  const setTab = (t: string) => {
    const p = new URLSearchParams(params)
    if (t === 'lesson') p.delete('tab')
    else p.set('tab', t)
    setParams(p, { replace: true })
  }

  const readFrac = useReadingProgress(articleRef, tab === 'lesson', (f, section) =>
    setLessonProgress(meta.id, f, section),
  )
  const toc =
    tab === 'lesson'
      ? meta.toc
      : tab === 'interview'
        ? tocFrom(prep?.blocks ?? [])
        : tocFrom(cheat?.blocks ?? [])

  return (
    <article className="relative">
      <div aria-hidden className="fixed inset-x-0 top-16 z-30 h-0.5 bg-transparent">
        <div
          className="h-full origin-left bg-accent transition-transform duration-150"
          style={{ transform: `scaleX(${tab === 'lesson' ? readFrac : 0})` }}
        />
      </div>

      <header className="relative overflow-hidden border-b border-line">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 [background:radial-gradient(50%_90%_at_0%_0%,var(--accent-soft),transparent_65%)]"
        />
        <div className="container-page relative py-12 md:py-16">
          <nav aria-label="Breadcrumb" className="mb-5 flex items-center gap-2 text-sm text-ink-muted">
            <Link to="/learn" className="hover:text-ink">
              Library
            </Link>
            <span aria-hidden>/</span>
            <Link to={`/learn#module-${meta.module}`} className="hover:text-ink">
              {mod ? `${mod.number}. ${mod.title}` : meta.module}
            </Link>
          </nav>
          <div className="flex items-start gap-4">
            <motion.span layoutId={`lesson-num-${meta.id}`} className="mt-2 font-mono text-lg text-accent">
              {meta.number}
            </motion.span>
            <motion.h1
              layoutId={`lesson-title-${meta.id}`}
              className="max-w-4xl font-display text-4xl font-semibold leading-[1.08] tracking-tight md:text-[3.25rem]"
            >
              {meta.title}
            </motion.h1>
          </div>
          {meta.questionText && (
            <p className="mt-5 max-w-3xl border-l-2 border-accent pl-4 font-display text-lg italic leading-relaxed text-ink-muted">
              “{meta.questionText}”
            </p>
          )}
          <div className="mt-6 flex flex-wrap items-center gap-3 text-sm text-ink-muted">
            <span className="inline-flex items-center gap-1.5">
              <Clock className="size-4" aria-hidden /> {meta.readingMinutes} min read
            </span>
            {meta.question && <Badge tone="accent">Interview Q{meta.question}</Badge>}
            {meta.diagrams > 0 && <Badge>{meta.diagrams} diagrams</Badge>}
            {meta.selfTests > 0 && <Badge>{meta.selfTests} self-test cards</Badge>}
            <div className="ml-auto flex gap-2">
              <Button
                size="sm"
                variant="ghost"
                aria-pressed={bookmarked}
                onClick={() =>
                  toggleBookmark({
                    id: `lesson:${meta.id}`,
                    kind: 'lesson',
                    title: `${meta.number} ${meta.title}`,
                    url: lessonUrl(meta),
                  })
                }
              >
                {bookmarked ? <BookmarkCheck className="text-accent" /> : <Bookmark />}
                {bookmarked ? 'Bookmarked' : 'Bookmark'}
              </Button>
              <Button
                size="sm"
                variant={progress?.completedAt ? 'success' : 'secondary'}
                onClick={() => completeLesson(meta.id, !progress?.completedAt)}
                aria-pressed={!!progress?.completedAt}
              >
                <Check />
                {progress?.completedAt ? 'Completed' : 'Mark complete'}
              </Button>
            </div>
          </div>
        </div>
      </header>

      <Tabs value={tab} onValueChange={setTab}>
        <div className="sticky top-16 z-20 border-b border-line bg-bg/85 backdrop-blur-md">
          <div className="container-page flex items-center gap-4 py-2.5">
            <TabsList aria-label="Lesson views">
              <TabsTrigger value="lesson">
                <BookOpen aria-hidden /> Lesson
              </TabsTrigger>
              {prep && (
                <TabsTrigger value="interview">
                  <Mic aria-hidden /> Interview answer
                </TabsTrigger>
              )}
              {cheat && (
                <TabsTrigger value="cheatsheet">
                  <FileText aria-hidden /> Cheat sheet
                </TabsTrigger>
              )}
            </TabsList>
          </div>
        </div>

        <div className="container-page grid gap-10 py-10 lg:grid-cols-[minmax(0,1fr)_240px] xl:grid-cols-[200px_minmax(0,1fr)_240px]">
          <ModuleRail current={meta.id} module={meta.module} />
          <div className="min-w-0">
            {(sims.length > 0 || labs.length > 0) && tab === 'lesson' && <TryIt sims={sims} labs={labs} />}
            <div ref={articleRef} data-highlight-root className="mx-auto max-w-[72ch]">
              <TabsContent value="lesson" className="prose-lab">
                <Blocks blocks={lesson.blocks} />
              </TabsContent>
              {prep && (
                <TabsContent value="interview">
                  <InterviewTab variants={prep.variants} />
                  <div className="prose-lab mt-10">
                    <Blocks blocks={prep.blocks} />
                  </div>
                </TabsContent>
              )}
              {cheat && (
                <TabsContent value="cheatsheet" className="prose-lab">
                  <Blocks blocks={cheat.blocks} />
                </TabsContent>
              )}
            </div>
            <HighlightLayer
              rootRef={articleRef}
              pageKey={`/learn/${meta.module}/${meta.slug}${tab === 'lesson' ? '' : `?tab=${tab}`}`}
              pageTitle={`${meta.number} ${meta.title}`}
            />

            {tab === 'lesson' && (
              <div className="mx-auto mt-16 max-w-[72ch]">
                {(sims.length > 0 || labs.length > 0) && <TryIt sims={sims} labs={labs} end />}
                <div className="card mt-8 flex flex-wrap items-center justify-between gap-4 p-5">
                  <div>
                    <p className="font-display text-lg font-semibold">
                      {progress?.completedAt ? 'Lesson complete.' : 'Finished reading?'}
                    </p>
                    <p className="text-sm text-ink-muted">
                      Then rehearse the interview answer and review the cheat sheet.
                    </p>
                  </div>
                  <Button
                    variant={progress?.completedAt ? 'success' : 'primary'}
                    onClick={() => completeLesson(meta.id, true)}
                  >
                    <Check /> {progress?.completedAt ? 'Completed' : 'Mark lesson complete'}
                  </Button>
                </div>
              </div>
            )}

            <nav
              aria-label="Lesson navigation"
              className="mx-auto mt-10 grid max-w-[72ch] gap-3 sm:grid-cols-2"
            >
              {prev ? (
                <Link to={lessonUrl(prev)} className="card group p-4 hover:border-line-strong">
                  <span className="flex items-center gap-1 text-xs text-ink-faint">
                    <ArrowLeft className="size-3.5" aria-hidden /> Previous
                  </span>
                  <span className="mt-1 block font-display font-semibold group-hover:text-accent">
                    {prev.number} {prev.title}
                  </span>
                </Link>
              ) : (
                <span />
              )}
              {next && (
                <Link to={lessonUrl(next)} className="card group p-4 text-right hover:border-line-strong">
                  <span className="flex items-center justify-end gap-1 text-xs text-ink-faint">
                    Next <ArrowRight className="size-3.5" aria-hidden />
                  </span>
                  <span className="mt-1 block font-display font-semibold group-hover:text-accent">
                    {next.number} {next.title}
                  </span>
                </Link>
              )}
            </nav>
          </div>
          <Toc entries={toc} />
        </div>
      </Tabs>
    </article>
  )
}

function tocFrom(blocks: { t: string }[]): TocEntry[] {
  return blocks
    .filter((b): b is { t: 'heading'; depth: number; id: string; c: never[] } => b.t === 'heading')
    .filter((b) => b.depth === 2 || b.depth === 3)
    .map((b) => ({ id: b.id, depth: b.depth, text: textOf(b.c) }))
}
const textOf = (c: unknown[]): string =>
  (c as { t: string; v?: string; c?: unknown[] }[]).map((n) => n.v ?? (n.c ? textOf(n.c) : '')).join('')

/** Tracks how far through the article the reader is, and which section is in view. */
function useReadingProgress(
  ref: React.RefObject<HTMLElement | null>,
  active: boolean,
  onChange: (f: number, section?: string) => void,
) {
  const [frac, setFrac] = useState(0)
  const cb = useRef(onChange)
  cb.current = onChange
  useEffect(() => {
    if (!active) return
    let raf = 0
    let lastSaved = 0
    const measure = () => {
      raf = 0
      const el = ref.current
      if (!el) return
      const r = el.getBoundingClientRect()
      const total = r.height - window.innerHeight * 0.6
      const f = Math.max(0, Math.min(1, (window.innerHeight * 0.4 - r.top) / Math.max(1, total)))
      setFrac(f)
      if (Math.abs(f - lastSaved) > 0.05 || f >= 0.99) {
        lastSaved = f
        const heads = [...el.querySelectorAll('h2[id]')] as HTMLElement[]
        const current = heads.filter((h) => h.getBoundingClientRect().top < 120).pop()
        cb.current(f, current?.id)
      }
    }
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(measure)
    }
    measure()
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onScroll)
    return () => {
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onScroll)
      if (raf) cancelAnimationFrame(raf)
    }
  }, [ref, active])
  return frac
}

function Toc({ entries }: { entries: TocEntry[] }) {
  const [activeId, setActiveId] = useState<string | null>(null)
  useEffect(() => {
    const els = entries.map((e) => document.getElementById(e.id)).filter((e): e is HTMLElement => !!e)
    if (!els.length) return
    const obs = new IntersectionObserver(
      (records) => {
        const visible = records
          .filter((r) => r.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)
        if (visible[0]) setActiveId(visible[0].target.id)
      },
      { rootMargin: '-90px 0px -65% 0px' },
    )
    els.forEach((e) => obs.observe(e))
    return () => obs.disconnect()
  }, [entries])
  if (!entries.length) return <div className="hidden lg:block" />
  return (
    <nav aria-label="On this page" className="hidden lg:block">
      <div className="sticky top-32 max-h-[calc(100vh-9rem)] overflow-y-auto pb-8">
        <p className="eyebrow mb-3">On this page</p>
        <ul className="grid gap-0.5 border-l border-line text-[0.82rem]">
          {entries.map((e) => (
            <li key={e.id}>
              <a
                href={`#${e.id}`}
                className={cn(
                  '-ml-px block border-l py-1 pr-2 leading-snug transition-colors',
                  e.depth === 3 ? 'pl-6' : 'pl-3',
                  activeId === e.id
                    ? 'border-accent text-ink'
                    : 'border-transparent text-ink-faint hover:text-ink-muted',
                )}
                aria-current={activeId === e.id ? 'location' : undefined}
              >
                {e.text}
              </a>
            </li>
          ))}
        </ul>
      </div>
    </nav>
  )
}

function ModuleRail({ module, current }: { module: string; current: string }) {
  const mod = modulesById.get(module)
  const progress = useProgress((s) => s.lessons)
  const lessons = useMemo(() => (mod ? mod.lessons : []), [mod])
  if (!mod) return null
  return (
    <nav aria-label={`Module ${mod.number}`} className="hidden xl:block">
      <div className="sticky top-32">
        <p className="eyebrow mb-3">Module {mod.number}</p>
        <ul className="grid gap-1 text-sm">
          {lessons.map((id) => {
            const [m, s] = id.split('/')
            const done = !!progress[id]?.completedAt
            const isCurrent = id === current
            return (
              <li key={id}>
                <Link
                  to={`/learn/${m}/${s}`}
                  aria-current={isCurrent ? 'page' : undefined}
                  className={cn(
                    'flex items-start gap-2 rounded-md px-2 py-1.5 leading-snug',
                    isCurrent ? 'bg-surface-2 text-ink' : 'text-ink-muted hover:text-ink',
                  )}
                >
                  <span
                    className={cn(
                      'mt-1.5 size-1.5 shrink-0 rounded-full',
                      done ? 'bg-success' : isCurrent ? 'bg-accent' : 'bg-line-strong',
                    )}
                    aria-hidden
                  />
                  {titleOf(id)}
                </Link>
              </li>
            )
          })}
        </ul>
      </div>
    </nav>
  )
}
const titleOf = (id: string) => {
  const l = lessonsById.get(id)
  return l ? `${l.number} ${l.title}` : id
}

function TryIt({
  sims,
  labs,
  end,
}: {
  sims: ReturnType<typeof simulatorsForLesson>
  labs: ReturnType<typeof labsForLesson>
  end?: boolean
}) {
  return (
    <section aria-label="Try it" className={cn('mx-auto max-w-[72ch]', !end && 'mb-10')}>
      <p className="eyebrow mb-3">{end ? 'Now try it' : 'Try it while you read'}</p>
      <div className="grid gap-3 sm:grid-cols-2">
        {sims.map((s) => (
          <Link
            key={s.id}
            to={`/simulators/${s.id}`}
            className="card group flex items-start gap-3 p-4 hover:border-line-strong"
          >
            <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-info-soft text-info">
              <Cpu className="size-4" aria-hidden />
            </span>
            <span>
              <span className="block font-medium group-hover:text-accent">{s.title}</span>
              <span className="mt-0.5 line-clamp-2 block text-xs text-ink-muted">{s.summary}</span>
            </span>
          </Link>
        ))}
        {labs.map((l) => (
          <Link
            key={l.id}
            to={`/labs/${l.id}`}
            className="card group flex items-start gap-3 p-4 hover:border-line-strong"
          >
            <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-success-soft text-success">
              <FlaskConical className="size-4" aria-hidden />
            </span>
            <span>
              <span className="block font-medium group-hover:text-accent">{l.title}</span>
              <span className="mt-0.5 flex items-center gap-2 text-xs text-ink-muted">
                <Timer className="size-3" aria-hidden /> {l.minutes} min ·{' '}
                {l.kind === 'incident' ? 'Incident lab' : 'Lab'}
              </span>
            </span>
          </Link>
        ))}
      </div>
    </section>
  )
}

function InterviewTab({ variants }: { variants: AnswerVariant[] }) {
  const [id, setId] = useState(variants[0]?.id ?? '')
  const v = variants.find((x) => x.id === id) ?? variants[0]
  if (!v) return null
  return (
    <section aria-label="Answer to rehearse" className="card overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line bg-surface-2/50 px-5 py-3">
        <p className="eyebrow">Rehearse the answer</p>
        {variants.length > 1 && (
          <Segmented
            label="Answer length"
            value={v.id}
            onChange={setId}
            options={variants.map((x) => ({ value: x.id, label: x.label }))}
            size="sm"
          />
        )}
      </div>
      <div className="p-5 md:p-6">
        {v.beats.length > 0 ? (
          <ol className="grid gap-4">
            {v.beats.map((b, i) => (
              <li key={i} className="grid gap-2 md:grid-cols-[150px_minmax(0,1fr)]">
                <span className="font-mono text-xs uppercase tracking-wider text-accent [&_strong]:font-semibold">
                  <Inlines c={b.beat} />
                </span>
                <div>
                  <p className="font-display text-[1.06rem] leading-relaxed">
                    <Inlines c={b.say} />
                  </p>
                  {b.delivery.length > 0 && (
                    <p className="mt-1.5 text-sm text-ink-muted">
                      <span className="font-medium text-ink-faint">Delivery: </span>
                      <Inlines c={b.delivery} />
                    </p>
                  )}
                </div>
              </li>
            ))}
          </ol>
        ) : null}
        {v.blocks.length > 0 && (
          <div className={cn('prose-lab', v.beats.length > 0 && 'mt-6')}>
            <Blocks blocks={v.blocks} />
          </div>
        )}
      </div>
    </section>
  )
}
