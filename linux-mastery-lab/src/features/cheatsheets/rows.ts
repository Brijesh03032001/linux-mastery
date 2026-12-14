// Command cheat sheets are generated from the "Examples" of each command page: every "### task"
// heading and its code block become one row, task -> the command(s) typed (output lines dropped).
import type { CommandEntry } from '@/content/types'
import { extractCommands } from '@/features/playground/commands'

export interface SheetRow {
  id: string
  /** The task, from the example's heading */
  task: string
  /** The command lines, without the "$ " prompt */
  commands: string[]
}

export interface SheetGroup {
  entry: CommandEntry
  rows: SheetRow[]
}

export function exampleRows(e: CommandEntry): SheetRow[] {
  return e.examples
    .map((x, i) => ({
      id: `${e.name}-${i}`,
      task: x.title.trim(),
      commands: extractCommands(x.code, 'bash'),
    }))
    .filter((r) => r.task && r.commands.length > 0)
}

export function sheetGroups(entries: CommandEntry[]): SheetGroup[] {
  return entries.map((entry) => ({ entry, rows: exampleRows(entry) })).filter((g) => g.rows.length > 0)
}

/**
 * Keep the rows that match every word of the query (in the task, the commands or the command's
 * name). A group whose command name or alias matches the whole query keeps all its rows.
 */
export function filterGroups(groups: SheetGroup[], q: string): SheetGroup[] {
  const tokens = q.toLowerCase().split(/\s+/).filter(Boolean)
  if (!tokens.length) return groups
  const out: SheetGroup[] = []
  for (const g of groups) {
    const e = g.entry
    const head = [e.name, ...e.aliases].map((x) => x.toLowerCase())
    if (tokens.every((t) => head.some((h) => h.startsWith(t)))) {
      out.push(g)
      continue
    }
    const rows = g.rows.filter((r) => {
      const hay = `${e.name} ${r.task} ${r.commands.join(' ')}`.toLowerCase()
      return tokens.every((t) => hay.includes(t))
    })
    if (rows.length) out.push({ entry: e, rows })
  }
  return out
}

export const countRows = (groups: SheetGroup[]) => groups.reduce((n, g) => n + g.rows.length, 0)
