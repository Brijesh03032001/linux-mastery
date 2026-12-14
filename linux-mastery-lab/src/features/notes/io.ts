// Notes import and export: validation of untrusted JSON, Markdown and JSON exports, downloads.
import type { Highlight as Item, HighlightColor } from '@/store/types'

export const COLORS: { id: HighlightColor; label: string; swatch: string }[] = [
  { id: 'amber', label: 'Amber', swatch: '#f2b13a' },
  { id: 'mint', label: 'Mint', swatch: '#4fd1a5' },
  { id: 'violet', label: 'Violet', swatch: '#b49cff' },
  { id: 'coral', label: 'Coral', swatch: '#ff8a7a' },
]
const COLOR_IDS = new Set<string>(COLORS.map((c) => c.id))
export const isColor = (v: unknown): v is HighlightColor => typeof v === 'string' && COLOR_IDS.has(v)
export const colorLabel = (c: HighlightColor) => COLORS.find((x) => x.id === c)?.label ?? c

const str = (v: unknown, max: number, fallback = ''): string | null =>
  v === undefined || v === null ? fallback : typeof v === 'string' ? v.slice(0, max) : null
const count = (v: unknown, fallback: number | null): number | null =>
  v === undefined ? fallback : typeof v === 'number' && Number.isInteger(v) && v >= 0 ? v : null
const stamp = (v: unknown, now: number): number | null =>
  v === undefined ? now : typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : null

/** A single record from an untrusted file, or null when it does not have the Highlight shape. */
export function validateItem(r: unknown, now = Date.now()): Item | null {
  if (!r || typeof r !== 'object' || Array.isArray(r)) return null
  const o = r as Record<string, unknown>
  const type = o.type
  if (type !== 'hl' && type !== 'page') return null
  const id = str(o.id, 200)
  const page = str(o.page, 500)
  if (!id || !page || !page.startsWith('/') || page.startsWith('//')) return null
  const pageTitle = str(o.pageTitle, 300)
  const quote = str(o.quote, 5000)
  const prefix = str(o.prefix, 64)
  const suffix = str(o.suffix, 64)
  const note = str(o.note, 20000)
  const heading = str(o.heading, 300)
  const start = count(o.start, type === 'page' ? 0 : null)
  const end = count(o.end, type === 'page' ? 0 : null)
  const color = o.color === undefined && type === 'page' ? 'amber' : o.color
  const createdAt = stamp(o.createdAt, now)
  const updatedAt = stamp(o.updatedAt, now)
  if (
    pageTitle === null ||
    quote === null ||
    prefix === null ||
    suffix === null ||
    note === null ||
    heading === null
  )
    return null
  if (
    start === null ||
    end === null ||
    end < start ||
    !isColor(color) ||
    createdAt === null ||
    updatedAt === null
  )
    return null
  if (type === 'hl' && !quote.trim()) return null
  if (type === 'page' && !note.trim()) return null
  return {
    id,
    type,
    page,
    pageTitle: pageTitle || page,
    quote,
    prefix,
    suffix,
    start,
    end,
    color,
    note,
    heading,
    createdAt,
    updatedAt,
  }
}

export type ParseResult = { ok: true; items: Item[]; skipped: number } | { ok: false; error: string }

/** Accepts this site's export ({ highlights: [...] }) or a bare array of highlights. */
export function parseNotesFile(text: string, now = Date.now()): ParseResult {
  let data: unknown
  try {
    data = JSON.parse(text)
  } catch {
    return { ok: false, error: 'That file is not valid JSON.' }
  }
  const list = Array.isArray(data)
    ? data
    : data && typeof data === 'object' && Array.isArray((data as { highlights?: unknown }).highlights)
      ? (data as { highlights: unknown[] }).highlights
      : null
  if (!list) return { ok: false, error: 'That file is not a notes export: no list of highlights found.' }
  const seen = new Set<string>()
  const items: Item[] = []
  for (const r of list) {
    const it = validateItem(r, now)
    if (it && !seen.has(it.id)) {
      seen.add(it.id)
      items.push(it)
    }
  }
  if (!items.length) return { ok: false, error: 'No valid highlights or notes were found in that file.' }
  return { ok: true, items, skipped: list.length - items.length }
}

export const fileDate = (d: Date) => d.toISOString().slice(0, 10)

export function toJson(items: Item[], now = new Date()): string {
  return JSON.stringify(
    {
      app: 'linux-mastery-lab',
      kind: 'highlights',
      version: 1,
      exported: now.toISOString(),
      highlights: items,
    },
    null,
    2,
  )
}

const oneLine = (s: string) => s.replace(/\s+/g, ' ').trim()

/** Notes grouped by page (pages by title), highlights in reading order, page notes first. */
export function toMarkdown(items: Item[], origin: string, now = new Date()): string {
  const pages = new Map<string, Item[]>()
  for (const it of items) {
    if (it.type === 'page' && !it.note.trim()) continue
    const list = pages.get(it.page) ?? []
    list.push(it)
    pages.set(it.page, list)
  }
  const sorted = [...pages.entries()].sort((a, b) =>
    (a[1][0]?.pageTitle ?? '').localeCompare(b[1][0]?.pageTitle ?? ''),
  )
  let md = `# My highlights and notes\n\nExported from Linux Mastery Lab on ${fileDate(now)}.\n`
  for (const [page, list] of sorted) {
    md += `\n## ${list[0]?.pageTitle ?? page}\n\n${origin}${page}\n`
    const pageNote = list.find((i) => i.type === 'page')
    if (pageNote) md += `\n**Page note:** ${oneLine(pageNote.note)}\n`
    for (const it of list.filter((i) => i.type === 'hl').sort((a, b) => a.start - b.start)) {
      md += `\n- > ${oneLine(it.quote)}\n`
      if (it.heading) md += `  - Section: ${oneLine(it.heading)}\n`
      md += `  - Colour: ${colorLabel(it.color).toLowerCase()}\n`
      if (it.note.trim()) md += `  - **Note:** ${oneLine(it.note)}\n`
    }
  }
  return md
}

export function download(name: string, text: string, type: string) {
  const url = URL.createObjectURL(new Blob([text], { type }))
  const a = document.createElement('a')
  a.href = url
  a.download = name
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
