// Search inside a document cheat sheet (lesson sheets and the two big sheets). The sheet is cut into
// sections at each heading. A section whose heading matches is kept whole; otherwise only its
// matching table rows, list items, paragraphs and code blocks stay. Headings above a kept section
// stay too, so every result keeps its context.
import type { Block, Inline } from '@/content/types'
import { inlineToText } from '@/content'

export function blockText(b: Block): string {
  switch (b.t) {
    case 'heading':
    case 'p':
      return inlineToText(b.c)
    case 'code':
      return b.v
    case 'callout':
    case 'reveal':
      return b.c.map(blockText).join(' ')
    case 'list':
      return b.items.map((it) => it.c.map(blockText).join(' ')).join(' ')
    case 'table':
      return [...b.head, ...b.rows.flat()].map((c: Inline[]) => inlineToText(c)).join(' ')
    case 'figure':
      return `${b.alt} ${b.caption ?? ''}`
    case 'diagram':
      return b.title ?? ''
    case 'selftest':
    case 'qa':
      return b.items.map((it) => `${inlineToText(it.q)} ${it.a.map(blockText).join(' ')}`).join(' ')
    case 'hr':
      return ''
  }
}

const matches = (text: string, tokens: string[]) => {
  const t = text.toLowerCase()
  return tokens.every((x) => t.includes(x))
}

/** One block narrowed to what matches, or null. `hits` counts the rows, items and blocks kept. */
function narrow(b: Block, tokens: string[]): { block: Block; hits: number } | null {
  switch (b.t) {
    case 'table': {
      const rows = b.rows.filter((r) => matches(r.map((c) => inlineToText(c)).join(' '), tokens))
      return rows.length ? { block: { ...b, rows }, hits: rows.length } : null
    }
    case 'list': {
      const items = b.items.filter((it) => matches(it.c.map(blockText).join(' '), tokens))
      return items.length ? { block: { ...b, items }, hits: items.length } : null
    }
    case 'hr':
    case 'figure':
    case 'diagram':
      return null
    default:
      return matches(blockText(b), tokens) ? { block: b, hits: 1 } : null
  }
}

export interface FilteredBlocks {
  blocks: Block[]
  /** Matching rows, list items and blocks (0 when the query is empty) */
  hits: number
}

export function filterBlocks(blocks: Block[], q: string): FilteredBlocks {
  const tokens = q.toLowerCase().split(/\s+/).filter(Boolean)
  if (!tokens.length) return { blocks, hits: 0 }

  // sections: an optional heading and the blocks up to the next heading
  const sections: { heading: Extract<Block, { t: 'heading' }> | null; body: Block[] }[] = [
    { heading: null, body: [] },
  ]
  for (const b of blocks) {
    if (b.t === 'heading') sections.push({ heading: b, body: [] })
    else (sections[sections.length - 1] as (typeof sections)[number]).body.push(b)
  }

  const out: Block[] = []
  let hits = 0
  // headings above the current position, by depth, and whether each was already emitted
  const stack: { h: Extract<Block, { t: 'heading' }>; emitted: boolean }[] = []
  for (const s of sections) {
    if (s.heading) {
      while (stack.length && (stack[stack.length - 1]?.h.depth ?? 0) >= s.heading.depth) stack.pop()
      stack.push({ h: s.heading, emitted: false })
    }
    let kept: Block[]
    if (s.heading && matches(inlineToText(s.heading.c), tokens)) {
      kept = s.body
      hits += Math.max(1, s.body.length)
    } else {
      kept = []
      for (const b of s.body) {
        const n = narrow(b, tokens)
        if (n) {
          kept.push(n.block)
          hits += n.hits
        }
      }
      if (!kept.length) continue
    }
    for (const entry of stack)
      if (!entry.emitted) {
        out.push(entry.h)
        entry.emitted = true
      }
    out.push(...kept)
  }
  return { blocks: out, hits }
}

/** Headings of a sheet, for its "On this sheet" list. */
export function sheetHeadings(blocks: Block[], maxDepth = 2): { id: string; text: string; depth: number }[] {
  return blocks
    .filter((b): b is Extract<Block, { t: 'heading' }> => b.t === 'heading' && b.depth <= maxDepth)
    .map((b) => ({ id: b.id, text: inlineToText(b.c), depth: b.depth }))
}
