// Labels shared by the lab catalogue and the lab workspace.
import { lessonsById, manifest } from '@/content'
import type { LabMeta } from '@/labs/types'

export const DIFFICULTY: Record<
  LabMeta['difficulty'],
  { label: string; tone: 'neutral' | 'accent' | 'info' }
> = {
  intro: { label: 'Intro', tone: 'neutral' },
  core: { label: 'Core', tone: 'accent' },
  advanced: { label: 'Advanced', tone: 'info' },
}

export function lessonOf(meta: Pick<LabMeta, 'lesson'>) {
  return lessonsById.get(meta.lesson) ?? null
}

export function lessonLabel(meta: Pick<LabMeta, 'lesson'>): string {
  const l = lessonOf(meta)
  return l ? `Lesson ${l.number} · ${l.title}` : meta.lesson
}

export function caseStudyOf(meta: Pick<LabMeta, 'caseStudy'>) {
  if (!meta.caseStudy) return null
  const g = manifest.guides.find((x) => x.id === meta.caseStudy)
  return { id: meta.caseStudy, title: g?.title ?? meta.caseStudy, url: `/guides/${meta.caseStudy}` }
}

export const kindLabel = (meta: Pick<LabMeta, 'kind' | 'order'>) =>
  `${meta.kind === 'incident' ? 'Incident lab' : 'Starter lab'} ${meta.order}`
