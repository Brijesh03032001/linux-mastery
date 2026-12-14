import { useEffect, useRef, type KeyboardEvent, type ReactNode } from 'react'
import { Link } from 'react-router'
import { BookOpen, Info } from 'lucide-react'
import { SimulatedBadge } from '@/components/ui/badge'
import { lessonsById, lessonUrl } from '@/content'
import { useProgress } from '@/store/progress'
import type { SimulatorMeta } from '../types'
import type { Timeline } from './useTimeline'
import { useCalmMotion } from './useTimeline'

/**
 * Standard chrome for every simulator: title, "Simulated" label, linked lessons, a short
 * explanation of what is modelled and what is simplified, and keyboard shortcuts for a timeline.
 */
export function SimulatorFrame({
  meta,
  children,
  controls,
  aside,
  timeline,
  simplifications,
}: {
  meta: SimulatorMeta
  children: ReactNode
  /** Toolbar row above the stage (presets, sliders, transport) */
  controls?: ReactNode
  /** Right-hand explanation column */
  aside?: ReactNode
  /** When given, Space / arrows / Home drive it while focus is inside the frame */
  timeline?: Timeline
  /** What this model leaves out compared with a real kernel. Shown under "What is simplified". */
  simplifications?: string[]
}) {
  const visit = useProgress((s) => s.visitSimulator)
  const touch = useProgress((s) => s.simulatorInteraction)
  const calm = useCalmMotion()
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    visit(meta.id)
  }, [meta.id, visit])

  const onKey = (e: KeyboardEvent) => {
    if (!timeline) return
    const tag = (e.target as HTMLElement).tagName
    if (
      tag === 'INPUT' ||
      tag === 'TEXTAREA' ||
      tag === 'SELECT' ||
      (e.target as HTMLElement).isContentEditable
    )
      return
    if ((e.target as HTMLElement).closest('[role="slider"]')) return
    if (e.key === ' ' && !(e.target as HTMLElement).closest('button')) {
      e.preventDefault()
      timeline.toggle()
    } else if (
      e.key === 'ArrowRight' &&
      !(e.target as HTMLElement).closest('[role="radiogroup"],[role="group"]')
    ) {
      timeline.next()
    } else if (
      e.key === 'ArrowLeft' &&
      !(e.target as HTMLElement).closest('[role="radiogroup"],[role="group"]')
    ) {
      timeline.prev()
    } else if (e.key === 'Home') {
      timeline.reset()
    } else return
    touch(meta.id)
  }

  return (
    <div ref={ref} onKeyDown={onKey} onPointerDown={() => touch(meta.id)} className="grid grid-cols-1 gap-6">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="max-w-3xl">
          <div className="mb-2 flex flex-wrap items-center gap-2">
            <SimulatedBadge />
            {calm && (
              <span className="text-xs text-ink-muted">Reduced motion: steps change without animation.</span>
            )}
          </div>
          <h1 className="font-display text-3xl font-semibold tracking-tight md:text-4xl">{meta.title}</h1>
          <p className="mt-2 text-ink-muted">{meta.summary}</p>
        </div>
        {meta.lessons.length > 0 && (
          <nav aria-label="Related lessons" className="flex flex-wrap gap-2">
            {meta.lessons.map((id) => {
              const l = lessonsById.get(id)
              if (!l) return null
              return (
                <Link
                  key={id}
                  to={lessonUrl(l)}
                  className="inline-flex items-center gap-1.5 rounded-full border border-line px-3 py-1 text-xs text-ink-muted hover:border-line-strong hover:text-ink"
                >
                  <BookOpen className="size-3.5" aria-hidden />
                  Lesson {l.number}: {l.title}
                </Link>
              )
            })}
          </nav>
        )}
      </header>

      {controls && <div className="card flex flex-wrap items-center gap-4 p-4">{controls}</div>}

      <div
        className={aside ? 'grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_320px]' : 'grid grid-cols-1'}
      >
        <section
          aria-label={`${meta.title} simulation`}
          className="card relative min-w-0 overflow-hidden p-4 md:p-6"
        >
          {children}
        </section>
        {aside && <aside className="card min-w-0 p-5 text-sm leading-relaxed">{aside}</aside>}
      </div>

      {simplifications && simplifications.length > 0 && (
        <details className="card group p-4 text-sm">
          <summary className="flex cursor-pointer list-none items-center gap-2 font-medium text-ink-muted hover:text-ink">
            <Info className="size-4" aria-hidden /> What this simulation simplifies
          </summary>
          <ul className="mt-3 list-disc space-y-1 pl-5 text-ink-muted">
            {simplifications.map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ul>
        </details>
      )}
      {timeline && (
        <p className="text-xs text-ink-faint">
          Keyboard: <kbd className="font-mono">Space</kbd> play or pause, <kbd className="font-mono">←</kbd>{' '}
          <kbd className="font-mono">→</kbd> step, <kbd className="font-mono">Home</kbd> reset.
        </p>
      )}
    </div>
  )
}
