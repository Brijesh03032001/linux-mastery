// Small, pure helpers for the inline content used by practice cards.
import type { Block, Inline } from '@/content/types'

export function plain(c: Inline[]): string {
  return c
    .map((n) => {
      if (n.t === 'text' || n.t === 'code') return n.v
      if (n.t === 'br') return ' '
      return plain(n.c)
    })
    .join('')
    .replace(/\s+/g, ' ')
    .trim()
}

/**
 * Self-test questions keep their list number ("3. Why is…") and Markdown backticks as literal
 * text. Shown alone on a card, drop the number and render `code` as code.
 */
export function cardInlines(c: Inline[]): Inline[] {
  const out: Inline[] = []
  c.forEach((n, i) => {
    if (n.t !== 'text') {
      out.push(n)
      return
    }
    const v = i === 0 ? n.v.replace(/^\s*\d+\.\s+/, '') : n.v
    const parts = v.split(/`([^`]+)`/)
    parts.forEach((p, j) => {
      if (!p) return
      out.push(j % 2 === 1 ? { t: 'code', v: p } : { t: 'text', v: p })
    })
  })
  return out
}

/** Blocks before the first horizontal rule (the "What this is / How to use it" part of a guide). */
export function guideIntro(blocks: Block[], maxParagraphs = 2): Block[] {
  const out: Block[] = []
  for (const b of blocks) {
    if (b.t === 'hr' || b.t === 'heading') break
    if (b.t === 'p') out.push(b)
    if (out.length >= maxParagraphs) break
  }
  return out
}

/**
 * Paragraphs and lists in the section under a heading whose text starts with `title`. Tables are
 * left out, together with the paragraph that introduces each table.
 */
export function guideSection(blocks: Block[], title: string): Block[] {
  const i = blocks.findIndex(
    (b) => b.t === 'heading' && plain(b.c).toLowerCase().startsWith(title.toLowerCase()),
  )
  if (i < 0) return []
  const head = blocks[i]
  const depth = head && head.t === 'heading' ? head.depth : 2
  const out: Block[] = []
  for (const b of blocks.slice(i + 1)) {
    if (b.t === 'hr' || (b.t === 'heading' && b.depth <= depth)) break
    if (b.t === 'table' && out[out.length - 1]?.t === 'p') out.pop()
    if (b.t === 'p' || b.t === 'list') out.push(b)
  }
  return out
}

/** A random-enough id for attempts and highlights. */
export function uid(prefix = ''): string {
  const c = globalThis.crypto
  const id =
    c && 'randomUUID' in c
      ? c.randomUUID()
      : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
  return prefix ? `${prefix}-${id}` : id
}
