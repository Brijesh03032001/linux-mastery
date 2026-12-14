// The command library's categories (docs/CONTENT-STYLE.md), in the order a beginner learns them, and
// the essential "Start here" commands. Pure data and helpers: no React.
import type { CommandEntry } from '@/content/types'

export interface CategoryInfo {
  name: string
  slug: string
  /** One line shown under the category heading */
  blurb: string
}

const ORDER: [string, string][] = [
  ['Navigating the filesystem', 'Find out where you are, move around and see what is there.'],
  ['Working with files', 'Create, copy, move, link and delete files and directories.'],
  ['Viewing and searching text', 'Read files and logs, and find the lines that matter.'],
  ['Shell essentials', 'Variables, history, aliases and how the shell finds a command.'],
  ['Transforming text', 'Cut, sort, count and rewrite text as it flows through a pipe.'],
  ['Permissions and ownership', 'Decide who may read, write and run each file.'],
  ['Users and groups', 'Accounts, groups and who you are right now.'],
  ['Processes and jobs', 'See what is running, and pause, resume or stop it.'],
  ['System information', 'The kernel, memory, CPUs, uptime and other facts about the machine.'],
  ['Disks and storage', 'Filesystems, mounts and where the space went.'],
  ['Archives and compression', 'Bundle and compress files with tar, gzip and zip.'],
  ['Packages', 'Install, query and update software with apt and dpkg.'],
  ['Services and logs', 'Start, stop and inspect services with systemd, and read the journal.'],
  ['Networking', 'Addresses, routes, ports and name lookups.'],
  ['Remote access', 'Log in to other machines and copy files between them with SSH.'],
]

export function slugify(s: string): string {
  return s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

export const CATEGORIES: CategoryInfo[] = ORDER.map(([name, blurb]) => ({ name, slug: slugify(name), blurb }))
const byName = new Map(CATEGORIES.map((c, i) => [c.name, { ...c, rank: i }]))

/** Category info for any name; names outside the style guide sort after the known ones. */
export function categoryInfo(name: string): CategoryInfo & { rank: number } {
  return byName.get(name) ?? { name, slug: slugify(name) || 'other', blurb: '', rank: CATEGORIES.length }
}

/** The commands a beginner should meet first, in order. Only those with pages are shown. */
export const START_HERE = [
  'pwd',
  'ls',
  'cd',
  'mkdir',
  'touch',
  'cp',
  'mv',
  'rm',
  'cat',
  'less',
  'grep',
  'find',
  'chmod',
  'sudo',
  'ps',
  'man',
]

export type Level = 'beginner' | 'intermediate' | 'advanced'
export const LEVELS: Level[] = ['beginner', 'intermediate', 'advanced']

export function levelRank(level: string): number {
  const i = LEVELS.indexOf(level.toLowerCase().trim() as Level)
  return i < 0 ? LEVELS.length : i
}

export function levelLabel(level: string): string {
  const l = level.trim().toLowerCase()
  return l ? l[0]!.toUpperCase() + l.slice(1) : 'Unrated'
}

const startRank = (name: string) => {
  const i = START_HERE.indexOf(name)
  return i < 0 ? START_HERE.length : i
}

/** Learning order: category order, then level, then the Start-here order, then name. */
export function compareCommands(a: CommandEntry, b: CommandEntry): number {
  return (
    categoryInfo(a.category).rank - categoryInfo(b.category).rank ||
    a.category.localeCompare(b.category) ||
    levelRank(a.level) - levelRank(b.level) ||
    startRank(a.name) - startRank(b.name) ||
    a.name.localeCompare(b.name)
  )
}

export function inLearningOrder(entries: CommandEntry[]): CommandEntry[] {
  return [...entries].sort(compareCommands)
}

export interface CategoryGroup<T extends CommandEntry = CommandEntry> {
  info: CategoryInfo
  items: T[]
}

/** Group entries by category, categories in learning order; items keep the order they arrive in. */
export function groupByCategory<T extends CommandEntry>(entries: T[]): CategoryGroup<T>[] {
  const map = new Map<string, T[]>()
  for (const e of entries) {
    const list = map.get(e.category)
    if (list) list.push(e)
    else map.set(e.category, [e])
  }
  return [...map.entries()]
    .map(([name, items]) => ({ info: categoryInfo(name), items }))
    .sort((a, b) => a.info.rank - b.info.rank || a.info.name.localeCompare(b.info.name))
    .map(({ info, items }) => ({ info: { name: info.name, slug: info.slug, blurb: info.blurb }, items }))
}

/** The previous and next command in the same category, in learning order. */
export function categoryNeighbours(
  entries: CommandEntry[],
  name: string,
): { prev: CommandEntry | null; next: CommandEntry | null } {
  const self = entries.find((e) => e.name === name)
  if (!self) return { prev: null, next: null }
  const list = inLearningOrder(entries.filter((e) => e.category === self.category))
  const i = list.findIndex((e) => e.name === name)
  return { prev: list[i - 1] ?? null, next: list[i + 1] ?? null }
}

export function startHere(entries: CommandEntry[]): CommandEntry[] {
  const byCmd = new Map(entries.map((e) => [e.name, e]))
  return START_HERE.map((n) => byCmd.get(n)).filter((e): e is CommandEntry => !!e)
}
