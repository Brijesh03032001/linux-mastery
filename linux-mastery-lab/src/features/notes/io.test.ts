import { describe, expect, it } from 'vitest'
import type { Highlight } from '@/store/types'
import { parseNotesFile, toJson, toMarkdown, validateItem } from './io'

const NOW = 1_765_000_000_000
const hl = (over: Partial<Highlight> = {}): Highlight => ({
  id: 'hl-1',
  type: 'hl',
  page: '/learn/linux-foundations/kernel-vs-shell',
  pageTitle: '1.1 Kernel vs shell',
  quote: 'The kernel is the privileged core',
  prefix: 'before ',
  suffix: ' after',
  start: 10,
  end: 43,
  color: 'mint',
  note: 'Say this first.',
  heading: 'In one sentence',
  createdAt: NOW,
  updatedAt: NOW,
  ...over,
})
const pageNote = (over: Partial<Highlight> = {}): Highlight =>
  hl({
    id: 'page:/learn/linux-foundations/kernel-vs-shell',
    type: 'page',
    quote: '',
    start: 0,
    end: 0,
    color: 'amber',
    note: 'Revisit before the interview.',
    heading: '',
    ...over,
  })

describe('validateItem', () => {
  it('accepts a well-formed highlight and page note', () => {
    expect(validateItem(hl(), NOW)).toEqual(hl())
    expect(validateItem(pageNote(), NOW)).toEqual(pageNote())
  })
  it('fills optional fields with defaults', () => {
    const { prefix: _p, suffix: _s, note: _n, heading: _h, createdAt: _c, updatedAt: _u, ...core } = hl()
    expect(validateItem(core, NOW)).toEqual(
      hl({ prefix: '', suffix: '', note: '', heading: '', createdAt: NOW, updatedAt: NOW }),
    )
  })
  it('rejects records without the Highlight shape', () => {
    for (const bad of [
      null,
      'text',
      [],
      hl({ type: 'other' as 'hl' }),
      hl({ id: '' }),
      hl({ page: 'learn/x' }),
      hl({ page: '//evil.example/x' }),
      hl({ color: 'yellow' as 'amber' }),
      hl({ quote: '   ' }),
      hl({ start: -1 }),
      hl({ start: 1.5 }),
      hl({ start: 50, end: 10 }),
      hl({ note: 42 as unknown as string }),
      hl({ createdAt: Number.NaN }),
      pageNote({ note: '' }),
    ])
      expect(validateItem(bad, NOW)).toBeNull()
  })
  it('truncates long fields', () => {
    const it = validateItem(hl({ prefix: 'x'.repeat(200), quote: 'q'.repeat(9000) }), NOW)
    expect(it?.prefix).toHaveLength(64)
    expect(it?.quote).toHaveLength(5000)
  })
})

describe('parseNotesFile', () => {
  it('round-trips the JSON export', () => {
    const items = [hl(), pageNote(), hl({ id: 'hl-2', color: 'coral', note: '' })]
    const res = parseNotesFile(toJson(items, new Date(NOW)), NOW)
    expect(res).toEqual({ ok: true, items, skipped: 0 })
  })
  it('accepts a bare array, skips invalid and duplicate records', () => {
    const res = parseNotesFile(JSON.stringify([hl(), hl(), { id: 'x' }, hl({ id: 'hl-3' })]), NOW)
    expect(res.ok && res.items.map((i) => i.id)).toEqual(['hl-1', 'hl-3'])
    expect(res.ok && res.skipped).toBe(2)
  })
  it('explains what is wrong with a bad file', () => {
    expect(parseNotesFile('not json', NOW)).toMatchObject({ ok: false })
    expect(parseNotesFile('{"items": 3}', NOW)).toMatchObject({
      ok: false,
      error: expect.stringContaining('not a notes export'),
    })
    expect(parseNotesFile('[{"id": 1}]', NOW)).toMatchObject({
      ok: false,
      error: expect.stringContaining('No valid'),
    })
  })
})

describe('toMarkdown', () => {
  it('groups by page with the page note first and highlights in reading order', () => {
    const md = toMarkdown(
      [
        hl({ id: 'b', start: 90, end: 99, quote: 'second\npassage', note: '' }),
        pageNote(),
        hl({ id: 'a' }),
        hl({ id: 'c', page: '/guides/x', pageTitle: 'A guide' }),
      ],
      'https://example.test',
      new Date(NOW),
    )
    expect(md).toMatch(/^# My highlights and notes/)
    expect(md.indexOf('## 1.1 Kernel vs shell')).toBeLessThan(md.indexOf('## A guide'))
    expect(md).toContain('https://example.test/learn/linux-foundations/kernel-vs-shell')
    const section = md.slice(md.indexOf('## 1.1'))
    expect(section.indexOf('**Page note:** Revisit')).toBeLessThan(section.indexOf('> The kernel'))
    expect(section.indexOf('> The kernel')).toBeLessThan(section.indexOf('> second passage'))
    expect(section).toContain('  - Colour: mint')
    expect(section).toContain('  - **Note:** Say this first.')
    expect(section).toContain('  - Section: In one sentence')
  })
})
