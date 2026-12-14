// Types for the JSON produced by scripts/build-content.mjs. Keep the two in step.

export type Inline =
  | { t: 'text'; v: string }
  | { t: 'code'; v: string }
  | { t: 'br' }
  | { t: 'strong'; c: Inline[] }
  | { t: 'em'; c: Inline[] }
  | { t: 'del'; c: Inline[] }
  | { t: 'link'; href: string; external: boolean; c: Inline[] }

export type CalloutVariant =
  | 'question'
  | 'meta'
  | 'important'
  | 'warning'
  | 'tip'
  | 'dialogue'
  | 'say'
  | 'analogy'
  | 'note'
  | 'key'
  | 'try'
  | 'mistake'

export interface QAItem {
  id: string
  q: Inline[]
  a: Block[]
}

export type Block =
  | { t: 'heading'; depth: number; id: string; c: Inline[] }
  | { t: 'p'; c: Inline[] }
  | { t: 'callout'; variant: CalloutVariant; c: Block[] }
  | { t: 'list'; ordered: boolean; start?: number; items: { checked?: boolean; c: Block[] }[] }
  | { t: 'code'; lang: string; v: string }
  | { t: 'table'; align: (string | null)[]; head: Inline[][]; rows: Inline[][][] }
  | { t: 'hr' }
  | {
      t: 'figure'
      src: string
      alt: string
      caption?: string
      w?: number
      h?: number
      mermaid?: string
      source: string
    }
  | { t: 'selftest'; items: QAItem[] }
  | { t: 'reveal'; label: string; c: Block[] }
  | { t: 'qa'; items: QAItem[] }
  | { t: 'diagram'; mermaid: string; title?: string }

export interface TocEntry {
  id: string
  text: string
  depth: number
}

/** Fields available on first load (manifest-core.json). */
export type LessonCore = Pick<
  LessonMeta,
  | 'id'
  | 'module'
  | 'slug'
  | 'number'
  | 'order'
  | 'title'
  | 'question'
  | 'readingMinutes'
  | 'hasPrep'
  | 'hasCheat'
  | 'diagrams'
  | 'selfTests'
>

export interface LessonMeta {
  id: string
  module: string
  slug: string
  number: string
  order: number
  title: string
  question: number | null
  questionText: string | null
  readingMinutes: number
  words: number
  blurb: string
  objectives: string[]
  toc: TocEntry[]
  hasPrep: boolean
  hasCheat: boolean
  diagrams: number
  selfTests: number
}

export interface ModuleMeta {
  id: string
  number: number
  title: string
  lessons: string[]
}

export interface GuideMeta {
  id: string
  group: 'roadmap' | 'case-studies' | 'cheat-sheets' | 'mock-interviews' | 'course'
  slug: string
  title: string
  order: number
  blurb: string
  words: number
}

export interface Manifest<L = LessonMeta, G = GuideMeta> {
  generatedFrom: string
  modules: ModuleMeta[]
  lessons: L[]
  guides: G[]
  counts: {
    lessons: number
    guides: number
    diagrams: number
    flashcards: number
    searchDocs: number
    commands: number
  }
}

export interface AnswerVariant {
  id: string
  label: string
  title: string
  seconds: number | null
  beats: { beat: Inline[]; say: Inline[]; delivery: Inline[] }[]
  blocks: Block[]
}

export interface PrepDoc {
  title: string
  variants: AnswerVariant[]
  followups: QAItem[]
  blocks: Block[]
}

export interface LessonFile {
  meta: LessonMeta
  lesson: { blocks: Block[] }
  prep: PrepDoc | null
  cheat: { title: string; blocks: Block[] } | null
}

export interface GuideFile {
  meta: GuideMeta
  doc: { blocks: Block[] }
}

export interface Flashcard {
  id: string
  deck: string
  source: 'self-test' | 'follow-up' | 'rapid-fire'
  q: Inline[]
  a: Block[]
}

export interface MockFullRun {
  id: 'full-run'
  kind: 'full-run'
  title: string
  intro: Block[]
  questions: {
    n: number
    q: Inline[]
    seconds: number
    lessonNumber: string
    lessonId: string | null
    topic: string
    checklist: string[]
  }[]
}
export interface MockRapidFire {
  id: 'rapid-fire'
  kind: 'rapid-fire'
  title: string
  groups: { id: string; title: string; rows: { id: string; q: Inline[]; a: Inline[] }[] }[]
}
export interface MockDrill {
  id: 'follow-up-drill'
  kind: 'drill'
  title: string
  chains: { id: string; title: string; steps: { q: Inline[]; hint: string | null }[]; lessons: string[] }[]
}
export type Mock = MockFullRun | MockRapidFire | MockDrill

export interface PracticeData {
  mocks: Mock[]
  flashcards: Flashcard[]
  shortAnswers: Record<string, Block[]>
}

export interface SearchHit {
  id: string
  title: string
  heading: string
  url: string
  kind: 'lesson' | 'interview' | 'cheatsheet' | 'guide' | 'simulator' | 'lab' | 'page' | 'command'
  excerpt: string
}

/** One command in the command library (content/commands/<name>.md). */
export interface CommandEntry {
  name: string
  category: string
  summary: string
  synopsis: string
  level: 'beginner' | 'intermediate' | 'advanced' | string
  package: string
  related: string[]
  lessons: string[]
  aliases: string[]
  tags: string[]
  /** "### title" + code block pairs from the Examples section, reused by the cheat sheets */
  examples: { title: string; code: string }[]
}

export interface CommandFile {
  meta: CommandEntry
  blocks: Block[]
}
