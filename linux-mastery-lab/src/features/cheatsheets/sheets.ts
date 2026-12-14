// The list of every cheat sheet and their ids:
//   cmd-<category-slug>        one per command category, generated from commands-index.json examples
//   topic-<module>--<lesson>   the cheat sheet at the end of each lesson
//   master, commands           the two big sheets in content/cheat-sheets
import type { CommandEntry } from '@/content/types'
import { manifest } from '@/content'
import { CATEGORIES, categoryInfo, groupByCategory, inLearningOrder } from '@/features/commands/categories'
import { plural } from '@/lib/utils'
import { exampleRows } from './rows'

export type SheetKind = 'command' | 'topic' | 'guide'

export interface SheetRef {
  id: string
  kind: SheetKind
  title: string
  /** Heading of the group the sheet is listed under */
  group: string
  /** One line for lists and cards */
  subtitle: string
  /** A sentence about the sheet, for cards */
  blurb?: string
  /** Number of commands (command sheets) */
  count?: number
  /** Page the sheet summarises */
  source: { url: string; label: string }
}

export const GUIDE_SHEETS = [
  { id: 'master', slug: 'master-cheatsheet', fallback: 'Master cheat sheet' },
  { id: 'commands', slug: 'commands-cheatsheet', fallback: 'Commands cheat sheet' },
] as const

export const GROUP_COMMANDS = 'Command cheat sheets'
export const GROUP_GUIDES = 'Complete sheets'

export const commandSheetId = (category: string) => `cmd-${categoryInfo(category).slug}`
export const topicSheetId = (lessonId: string) => `topic-${lessonId.replace('/', '--')}`

/** One sheet per category that has at least one command with examples, in learning order. */
export function commandSheets(index: CommandEntry[]): SheetRef[] {
  return groupByCategory(inLearningOrder(index))
    .map(({ info, items }) => {
      const withRows = items.filter((e) => exampleRows(e).length > 0)
      const rows = withRows.reduce((n, e) => n + exampleRows(e).length, 0)
      return {
        id: `cmd-${info.slug}`,
        kind: 'command' as const,
        title: info.name,
        group: GROUP_COMMANDS,
        subtitle: `${plural(withRows.length, 'command')} · ${plural(rows, 'task')}`,
        blurb: info.blurb,
        count: withRows.length,
        source: { url: `/commands#${info.slug}`, label: `${info.name} in the command library` },
      }
    })
    .filter((s) => s.count > 0)
}

/** The 34 lesson cheat sheets, grouped by module. */
export function topicSheets(): SheetRef[] {
  const out: SheetRef[] = []
  for (const mod of manifest.modules) {
    for (const id of mod.lessons) {
      const l = manifest.lessons.find((x) => x.id === id)
      if (!l || !l.hasCheat) continue
      out.push({
        id: topicSheetId(l.id),
        kind: 'topic',
        title: l.title,
        group: `Module ${mod.number} · ${mod.title}`,
        subtitle: `Lesson ${l.number}`,
        blurb: `The cheat sheet of lesson ${l.number}.`,
        source: { url: `/learn/${l.module}/${l.slug}`, label: `Lesson ${l.number}: ${l.title}` },
      })
    }
  }
  return out
}

export function guideSheets(): SheetRef[] {
  return GUIDE_SHEETS.map((g) => {
    const meta = manifest.guides.find((x) => x.group === 'cheat-sheets' && x.slug === g.slug)
    const title = meta?.title ?? g.fallback
    return {
      id: g.id,
      kind: 'guide' as const,
      title,
      group: GROUP_GUIDES,
      subtitle:
        g.id === 'master'
          ? 'The 20 interview questions, one screen each'
          : 'Every command from the 20 questions',
      blurb:
        g.id === 'master'
          ? 'A one-sentence answer and the key facts for each interview question.'
          : 'How to read a command, the shell’s punctuation, and every command by question, A to Z.',
      source: { url: `/guides/cheat-sheets/${g.slug}`, label: 'Open as a guide' },
    }
  })
}

/** Every sheet, in the order of the left-hand list. */
export function allSheets(index: CommandEntry[]): SheetRef[] {
  return [...guideSheets(), ...commandSheets(index), ...topicSheets()]
}

export type SheetTarget =
  | { kind: 'command'; slug: string }
  | { kind: 'topic'; module: string; lesson: string }
  | { kind: 'guide'; slug: string }

/** What an id points at, without checking that it exists. */
export function parseSheetId(id: string): SheetTarget | null {
  if (id.startsWith('cmd-') && id.length > 4) return { kind: 'command', slug: id.slice(4) }
  const t = id.match(/^topic-([a-z0-9-]+)--([a-z0-9-]+)$/)
  if (t) return { kind: 'topic', module: t[1] as string, lesson: t[2] as string }
  const g = GUIDE_SHEETS.find((x) => x.id === id)
  if (g) return { kind: 'guide', slug: g.slug }
  return null
}

/** Commands of one category sheet, in learning order. */
export function commandsOfSheet(index: CommandEntry[], slug: string): CommandEntry[] {
  return inLearningOrder(index.filter((e) => categoryInfo(e.category).slug === slug))
}

/** Known category slugs, for ids that point at a category with no pages yet. */
export const KNOWN_CATEGORY_SLUGS = new Set(CATEGORIES.map((c) => c.slug))

/** Group a sheet list for display, keeping the first-seen order of groups. */
export function groupSheets(list: SheetRef[]): { group: string; sheets: SheetRef[] }[] {
  const out: { group: string; sheets: SheetRef[] }[] = []
  for (const s of list) {
    const g = out.find((x) => x.group === s.group)
    if (g) g.sheets.push(s)
    else out.push({ group: s.group, sheets: [s] })
  }
  return out
}

/** Filter the sheet list by title, group or subtitle (every word must match). */
export function filterSheets(list: SheetRef[], q: string): SheetRef[] {
  const tokens = q.toLowerCase().split(/\s+/).filter(Boolean)
  if (!tokens.length) return list
  return list.filter((s) => {
    const hay = `${s.title} ${s.group} ${s.subtitle} ${s.id}`.toLowerCase()
    return tokens.every((t) => hay.includes(t))
  })
}
