// Anchoring highlights to page text without touching the DOM.
//
// The page is flattened into one string: the text nodes inside the root, in document order, minus
// interface chrome (buttons, icons, screen-reader-only labels). A highlight is stored as character
// offsets into that string plus the quoted text and 32 characters of context on each side. When
// the content changes a little, the offsets drift; `locate` then finds the quote again, preferring
// the occurrence whose context matches and that sits closest to where it used to be. If the quote
// cannot be found at all the highlight is an orphan: still listed, not painted.

/** Interface chrome inside content roots that is not part of the readable text. */
export const SKIP = 'button, svg, script, style, textarea, input, select, .sr-only, [data-hl-skip]'
export const CONTEXT = 32
export const MAX_QUOTE = 5000

export interface Seg {
  node: Text
  start: number
  end: number
}
export interface TextModel {
  segs: Seg[]
  text: string
  index: Map<Node, Seg>
}
export interface Anchor {
  start: number
  end: number
  quote: string
  prefix: string
  suffix: string
}

export function collectText(root: Element): TextModel {
  const doc = root.ownerDocument
  const walker = doc.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
    acceptNode(n) {
      const p = n.parentElement
      if (!p) return NodeFilter.FILTER_REJECT
      const skip = p.closest(SKIP)
      return skip && root.contains(skip) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT
    },
  })
  const segs: Seg[] = []
  const index = new Map<Node, Seg>()
  const parts: string[] = []
  let pos = 0
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    const t = n as Text
    const seg = { node: t, start: pos, end: pos + t.data.length }
    segs.push(seg)
    index.set(t, seg)
    parts.push(t.data)
    pos = seg.end
  }
  return { segs, text: parts.join(''), index }
}

/** Offset in the flat text of a DOM boundary point (container, offset). */
export function pointOffset(model: TextModel, container: Node, offset: number): number {
  const seg = model.index.get(container)
  if (seg) return seg.start + Math.max(0, Math.min(offset, seg.end - seg.start))
  const doc = container.ownerDocument ?? document
  const point = doc.createRange()
  point.setStart(container, offset)
  point.collapse(true)
  // Every segment that ends at or before the point lies wholly before it.
  let lo = 0
  let hi = model.segs.length
  while (lo < hi) {
    const mid = (lo + hi) >> 1
    const s = model.segs[mid]
    if (s && point.comparePoint(s.node, s.node.data.length) <= 0) lo = mid + 1
    else hi = mid
  }
  return lo > 0 ? (model.segs[lo - 1]?.end ?? 0) : 0
}

/** Trim the selection to non-space characters and capture context. Null if under two characters. */
export function makeAnchor(text: string, start: number, end: number): Anchor | null {
  let s = Math.max(0, Math.min(start, end))
  let e = Math.min(text.length, Math.max(start, end))
  while (s < e && /\s/.test(text[s] ?? '')) s++
  while (e > s && /\s/.test(text[e - 1] ?? '')) e--
  if (e - s < 2) return null
  return {
    start: s,
    end: e,
    quote: text.slice(s, e),
    prefix: text.slice(Math.max(0, s - CONTEXT), s),
    suffix: text.slice(e, e + CONTEXT),
  }
}

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/** All places the quote occurs: exact matches first; if none, matches that ignore whitespace differences. */
function occurrences(text: string, quote: string): [number, number][] {
  const out: [number, number][] = []
  for (let i = text.indexOf(quote); i !== -1; i = text.indexOf(quote, i + 1)) out.push([i, i + quote.length])
  if (out.length) return out
  const words = quote.split(/\s+/).filter(Boolean)
  if (!words.length) return out
  const re = new RegExp(words.map(escapeRe).join('\\s*'), 'g')
  for (let m = re.exec(text); m; m = re.exec(text)) {
    out.push([m.index, m.index + m[0].length])
    if (m[0].length === 0) re.lastIndex++
  }
  return out
}

/** How many characters `a` and `b` share at their ends (fromEnd) or starts. */
function shared(a: string, b: string, fromEnd: boolean): number {
  const n = Math.min(a.length, b.length)
  let k = 0
  while (k < n && (fromEnd ? a[a.length - 1 - k] === b[b.length - 1 - k] : a[k] === b[k])) k++
  return k
}

/** 0..2 for each side: how much of the stored prefix and suffix still surround [s, e). */
function contextScore(text: string, a: Anchor, s: number, e: number): number {
  let score = 0
  if (a.prefix)
    score += (2 * shared(text.slice(Math.max(0, s - a.prefix.length), s), a.prefix, true)) / a.prefix.length
  if (a.suffix) score += (2 * shared(text.slice(e, e + a.suffix.length), a.suffix, false)) / a.suffix.length
  return score
}

/** Where the anchor sits in `text` now, or null if the quote is gone. */
export function locate(text: string, a: Anchor): [number, number] | null {
  if (!a.quote) return null
  const full = (a.prefix ? 2 : 0) + (a.suffix ? 2 : 0)
  // Fast path: same text at the same place with the same surroundings.
  if (text.slice(a.start, a.end) === a.quote && contextScore(text, a, a.start, a.end) >= full - 0.25)
    return [a.start, a.end]
  let best: [number, number] | null = null
  let bestScore = -Infinity
  for (const [s, e] of occurrences(text, a.quote)) {
    const score = contextScore(text, a, s, e) - Math.min(1, Math.abs(s - a.start) / Math.max(text.length, 1))
    if (score > bestScore) {
      bestScore = score
      best = [s, e]
    }
  }
  return best
}

/** One Range per text node covered by [start, end), skipping whitespace-only pieces. */
export function rangesFor(model: TextModel, start: number, end: number): Range[] {
  const out: Range[] = []
  for (const seg of model.segs) {
    if (seg.end <= start) continue
    if (seg.start >= end) break
    const a = Math.max(start, seg.start) - seg.start
    const b = Math.min(end, seg.end) - seg.start
    if (b <= a || !seg.node.data.slice(a, b).trim()) continue
    const r = seg.node.ownerDocument.createRange()
    r.setStart(seg.node, a)
    r.setEnd(seg.node, b)
    out.push(r)
  }
  return out
}

/** Text of the nearest heading at or before `node` inside the root (interface chrome left out). */
export function headingFor(root: Element, node: Node): string {
  let found: Element | null = null
  for (const h of root.querySelectorAll('h1, h2, h3, h4')) {
    if (h.contains(node) || h.compareDocumentPosition(node) & Node.DOCUMENT_POSITION_FOLLOWING) found = h
    else break
  }
  return found ? collectText(found).text.replace(/\s+/g, ' ').trim().slice(0, 300) : ''
}

const inside = (r: DOMRect, x: number, y: number, pad = 1) =>
  x >= r.left - pad && x <= r.right + pad && y >= r.top - pad && y <= r.bottom + pad

/** Caret position under a point, using the standard API where it exists and WebKit's otherwise. */
export function caretAt(doc: Document, x: number, y: number): { node: Node; offset: number } | null {
  if (typeof doc.caretPositionFromPoint === 'function') {
    const p = doc.caretPositionFromPoint(x, y)
    return p ? { node: p.offsetNode, offset: p.offset } : null
  }
  if (typeof doc.caretRangeFromPoint === 'function') {
    const r = doc.caretRangeFromPoint(x, y)
    return r ? { node: r.startContainer, offset: r.startOffset } : null
  }
  return null
}

/**
 * Which stored highlight is under the pointer. Candidates are the ranges whose boxes contain the
 * point; when highlights overlap, the one that contains the caret position wins.
 */
export function hitTest(
  entries: Iterable<[string, Range[]]>,
  x: number,
  y: number,
  doc: Document = document,
): string | null {
  const hits: [string, Range][] = []
  for (const [id, ranges] of entries)
    for (const r of ranges)
      for (const rect of r.getClientRects())
        if (inside(rect, x, y)) {
          hits.push([id, r])
          break
        }
  if (hits.length <= 1) return hits[0]?.[0] ?? null
  const caret = caretAt(doc, x, y)
  if (caret) for (const [id, r] of hits) if (r.isPointInRange(caret.node, caret.offset)) return id
  return hits[0]?.[0] ?? null
}
