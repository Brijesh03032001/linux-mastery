// Content access. The manifest is small and imported eagerly; lesson, guide, practice and search
// files are split into their own chunks and fetched on demand.
import manifestJson from '@/generated/manifest-core.json'
import type {
  CommandEntry,
  CommandFile,
  GuideFile,
  GuideMeta,
  Inline,
  LessonCore,
  LessonFile,
  Manifest,
  ModuleMeta,
  PracticeData,
} from './types'

/** Slim manifest, bundled with the first page. Use loadFullManifest() for blurbs and tables of contents. */
export const manifest = manifestJson as unknown as Manifest<LessonCore, Omit<GuideMeta, 'blurb' | 'words'>>

let fullPromise: Promise<Manifest> | null = null
export function loadFullManifest(): Promise<Manifest> {
  fullPromise ??= import('@/generated/manifest.json').then((m) => m.default as unknown as Manifest)
  return fullPromise
}

const lessonLoaders = import.meta.glob<{ default: LessonFile }>('../generated/lessons/*.json')
const guideLoaders = import.meta.glob<{ default: GuideFile }>('../generated/guides/*.json')

export const lessonsById = new Map(manifest.lessons.map((l) => [l.id, l]))
export const modulesById = new Map(manifest.modules.map((m) => [m.id, m]))

export function lessonsOf(module: ModuleMeta): LessonCore[] {
  return module.lessons.map((id) => lessonsById.get(id)).filter((l): l is LessonCore => !!l)
}

export const lessonUrl = (l: Pick<LessonCore, 'module' | 'slug'>) => `/learn/${l.module}/${l.slug}`
export const guidesUrl = (g: Pick<GuideMeta, 'group' | 'slug'>) => `/guides/${g.group}/${g.slug}`

export async function loadLesson(module: string, slug: string): Promise<LessonFile | null> {
  const loader = lessonLoaders[`../generated/lessons/${module}--${slug}.json`]
  return loader ? (await loader()).default : null
}

export async function loadGuide(group: string, slug: string): Promise<GuideFile | null> {
  const loader = guideLoaders[`../generated/guides/${group}--${slug}.json`]
  return loader ? (await loader()).default : null
}

let practicePromise: Promise<PracticeData> | null = null
export function loadPractice(): Promise<PracticeData> {
  practicePromise ??= import('@/generated/practice.json').then((m) => m.default as unknown as PracticeData)
  return practicePromise
}

export function neighbours(id: string): { prev: LessonCore | null; next: LessonCore | null } {
  const i = manifest.lessons.findIndex((l) => l.id === id)
  return { prev: manifest.lessons[i - 1] ?? null, next: manifest.lessons[i + 1] ?? null }
}

export function inlineToText(c: Inline[]): string {
  return c
    .map((n) => {
      if (n.t === 'text' || n.t === 'code') return n.v
      if (n.t === 'br') return ' '
      return inlineToText(n.c)
    })
    .join('')
}

/** Prefix a public asset path with the deploy base (for GitHub Pages sub-paths). */
export const asset = (p: string) => `${import.meta.env.BASE_URL}${p.replace(/^\//, '')}`

// ---------- command library ----------
const commandLoaders = import.meta.glob<{ default: CommandFile }>('../generated/commands/*.json')
let commandIndexPromise: Promise<CommandEntry[]> | null = null
/** All commands (name, category, summary, synopsis, examples...). One lazy chunk. */
export function loadCommandIndex(): Promise<CommandEntry[]> {
  commandIndexPromise ??= import('@/generated/commands-index.json').then(
    (m) => m.default as unknown as CommandEntry[],
  )
  return commandIndexPromise
}
export async function loadCommand(name: string): Promise<CommandFile | null> {
  const loader = commandLoaders[`../generated/commands/${name}.json`]
  return loader ? (await loader()).default : null
}
