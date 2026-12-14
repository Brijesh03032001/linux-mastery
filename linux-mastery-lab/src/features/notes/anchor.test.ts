// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest'
import { collectText, headingFor, hitTest, locate, makeAnchor, pointOffset, rangesFor } from './anchor'

const TEXT = 'The kernel manages memory. The shell starts programs. The kernel manages devices.'

describe('makeAnchor', () => {
  it('trims whitespace and captures 32 characters of context', () => {
    const s = TEXT.indexOf('The shell') - 1
    const a = makeAnchor(TEXT, s, s + 1 + 'The shell'.length + 1)
    expect(a?.quote).toBe('The shell')
    expect(a?.prefix).toBe(TEXT.slice(Math.max(0, (a?.start ?? 0) - 32), a?.start))
    expect(a?.prefix).toBe('The kernel manages memory. ')
    expect(a?.suffix).toBe(TEXT.slice(a?.end, (a?.end ?? 0) + 32))
  })
  it('refuses selections under two characters', () => {
    expect(makeAnchor(TEXT, 3, 4)).toBeNull()
    expect(makeAnchor(TEXT, 3, 3)).toBeNull()
    expect(makeAnchor('a   b', 1, 4)).toBeNull()
  })
  it('accepts reversed offsets', () => {
    expect(makeAnchor(TEXT, 10, 4)?.quote).toBe('kernel')
  })
})

describe('locate', () => {
  const second = TEXT.lastIndexOf('The kernel manages')
  const anchor = makeAnchor(TEXT, second, second + 'The kernel manages'.length)
  if (!anchor) throw new Error('anchor')

  it('keeps the stored offsets when the text there still matches', () => {
    expect(locate(TEXT, anchor)).toEqual([anchor.start, anchor.end])
  })
  it('finds the right occurrence by its context after the text shifts', () => {
    const edited = `Intro added. ${TEXT}`
    const at = locate(edited, anchor)
    expect(at).toEqual([second + 13, second + 13 + anchor.quote.length])
  })
  it('prefers the matching context over a copy at the old offset', () => {
    // A different sentence now starts exactly where the anchor used to be.
    const filler = 'Unrelated opening words. '.padEnd(anchor.start, '.')
    const edited = `${filler}The kernel manages caches. More text. The shell starts programs. The kernel manages devices.`
    expect(edited.slice(anchor.start, anchor.end)).toBe(anchor.quote)
    const at = locate(edited, anchor)
    expect(at?.[0]).toBe(edited.lastIndexOf('The kernel manages'))
  })
  it('tolerates whitespace changes inside the quote', () => {
    const a = makeAnchor(TEXT, 0, 'The kernel manages memory.'.length)
    if (!a) throw new Error('anchor')
    expect(locate('The  kernel\nmanages memory. Rest.', a)).toEqual([
      0,
      'The  kernel\nmanages memory.'.length,
    ])
    expect(locate('Thekernelmanagesmemory. Rest.', a)).toEqual([0, 'Thekernelmanagesmemory.'.length])
  })
  it('returns null for an orphan', () => {
    expect(locate('Completely different text.', anchor)).toBeNull()
    expect(locate(TEXT, { ...anchor, quote: '' })).toBeNull()
  })
})

describe('text model over the DOM', () => {
  let root: HTMLElement
  beforeEach(() => {
    document.body.innerHTML = `
      <div id="root">
        <h2 id="a">Kernel <a href="#a" aria-label="Link"><svg><text>x</text></svg></a></h2>
        <p>The <code>kernel</code> manages memory.<span class="sr-only"> (hidden)</span></p>
        <button>Copy</button>
        <h3>Shell</h3>
        <p>The shell <strong>starts</strong> programs.</p>
      </div>`
    root = document.getElementById('root') as HTMLElement
  })

  it('flattens readable text and skips interface chrome', () => {
    const m = collectText(root)
    const flat = m.text.replace(/\s+/g, ' ')
    expect(flat).toContain('The kernel manages memory.')
    expect(flat).toContain('The shell starts programs.')
    expect(m.text).not.toContain('Copy')
    expect(m.text).not.toContain('(hidden)')
    expect(m.text).not.toMatch(/\bx\b/)
  })

  it('maps DOM points to offsets, including element boundaries', () => {
    const m = collectText(root)
    const code = root.querySelector('code')?.firstChild as Text
    const at = pointOffset(m, code, 2)
    expect(m.text.slice(at, at + 4)).toBe('rnel')
    const p = root.querySelectorAll('p')[1] as HTMLElement
    const before = pointOffset(m, p, 0)
    expect(m.text.slice(before, before + 9)).toBe('The shell')
    expect(pointOffset(m, root, root.childNodes.length)).toBe(m.text.length)
  })

  it('builds one range per text node and skips whitespace-only pieces', () => {
    const m = collectText(root)
    const s = m.text.indexOf('The kernel')
    const e = s + 'The kernel manages'.length
    const ranges = rangesFor(m, s, e)
    expect(ranges.map((r) => r.toString()).join('')).toBe('The kernel manages')
    expect(ranges).toHaveLength(3)
  })

  it('finds the heading above a node', () => {
    const strong = root.querySelector('strong') as HTMLElement
    expect(headingFor(root, strong.firstChild as Node)).toBe('Shell')
    const code = root.querySelector('code') as HTMLElement
    expect(headingFor(root, code)).toBe('Kernel')
  })

  it('hit-tests against stored ranges by their boxes', () => {
    const m = collectText(root)
    const s = m.text.indexOf('starts')
    const [r] = rangesFor(m, s, s + 6)
    if (!r) throw new Error('range')
    // jsdom has no layout: give the range a box.
    const box = {
      left: 10,
      right: 60,
      top: 100,
      bottom: 120,
      width: 50,
      height: 20,
      x: 10,
      y: 100,
      toJSON: () => ({}),
    } as DOMRect
    r.getClientRects = () => [box] as unknown as DOMRectList
    expect(hitTest([['h1', [r]]], 30, 110)).toBe('h1')
    expect(hitTest([['h1', [r]]], 300, 110)).toBeNull()
  })
})
