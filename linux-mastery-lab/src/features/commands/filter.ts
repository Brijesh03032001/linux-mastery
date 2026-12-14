// Instant filtering of the command library by name, aliases, tags and summary, plus a level filter.
// Every query token must match somewhere; the score ranks name matches above tag and summary matches.
import type { CommandEntry } from '@/content/types'
import { compareCommands, type Level } from './categories'

export type LevelFilter = 'all' | Level

export interface ScoredCommand {
  entry: CommandEntry
  score: number
}

/** Lower-case tokens of a query. A leading "$ " (pasted from a code block) is ignored. */
export function tokenize(q: string): string[] {
  return q
    .replace(/^\s*\$\s+/, '')
    .toLowerCase()
    .split(/\s+/)
    .map((t) => t.trim())
    .filter(Boolean)
}

function tokenScore(e: CommandEntry, t: string): number {
  const name = e.name.toLowerCase()
  if (name === t) return 100
  const aliases = e.aliases.map((a) => a.toLowerCase())
  if (aliases.includes(t)) return 80
  if (name.startsWith(t)) return 60
  if (aliases.some((a) => a.startsWith(t))) return 50
  if (name.includes(t)) return 40
  const tags = e.tags.map((x) => x.toLowerCase())
  if (tags.includes(t)) return 30
  if (tags.some((x) => x.startsWith(t))) return 20
  const summary = e.summary.toLowerCase()
  if (new RegExp(`\\b${escapeRe(t)}`).test(summary)) return 15
  if (summary.includes(t)) return 10
  if (e.synopsis.toLowerCase().includes(t) || e.category.toLowerCase().includes(t)) return 5
  return 0
}

/** 0 when the entry does not match every token; otherwise a relevance score (higher is better). */
export function scoreCommand(e: CommandEntry, tokens: string[]): number {
  let total = 0
  for (const t of tokens) {
    const s = tokenScore(e, t)
    if (!s) return 0
    total += s
  }
  return tokens.length ? total : 1
}

export function matchesLevel(e: CommandEntry, level: LevelFilter): boolean {
  return level === 'all' || e.level.trim().toLowerCase() === level
}

/**
 * Filter and rank. With no query the result is in learning order; with a query, best matches first
 * (ties in learning order).
 */
export function filterCommands(
  entries: CommandEntry[],
  opts: { q: string; level: LevelFilter },
): ScoredCommand[] {
  const tokens = tokenize(opts.q)
  const out: ScoredCommand[] = []
  for (const entry of entries) {
    if (!matchesLevel(entry, opts.level)) continue
    const score = scoreCommand(entry, tokens)
    if (score > 0) out.push({ entry, score })
  }
  return out.sort((a, b) => (tokens.length ? b.score - a.score : 0) || compareCommands(a.entry, b.entry))
}

export function escapeRe(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

/** Split text into plain and matched parts for highlighting the query tokens. */
export function highlightParts(text: string, tokens: string[]): { text: string; hit: boolean }[] {
  const ts = tokens.filter(Boolean)
  if (!ts.length || !text) return [{ text, hit: false }]
  const re = new RegExp(
    `(${ts
      .map(escapeRe)
      .sort((a, b) => b.length - a.length)
      .join('|')})`,
    'gi',
  )
  return text
    .split(re)
    .filter((p) => p !== '')
    .map((p) => ({ text: p, hit: ts.some((t) => t === p.toLowerCase()) }))
}
