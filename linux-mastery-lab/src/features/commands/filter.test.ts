import { describe, expect, it } from 'vitest'
import { filterCommands, highlightParts, scoreCommand, tokenize } from './filter'
import {
  categoryInfo,
  categoryNeighbours,
  CATEGORIES,
  groupByCategory,
  inLearningOrder,
  levelLabel,
  startHere,
} from './categories'
import { cmd, FIXTURE } from './fixtures'

const names = (xs: { entry: { name: string } }[]) => xs.map((x) => x.entry.name)

describe('categories', () => {
  it('has the 15 categories of the style guide, with unique slugs', () => {
    expect(CATEGORIES).toHaveLength(15)
    expect(new Set(CATEGORIES.map((c) => c.slug)).size).toBe(15)
    expect(categoryInfo('Navigating the filesystem')).toMatchObject({
      slug: 'navigating-the-filesystem',
      rank: 0,
    })
    expect(categoryInfo('Something new')).toMatchObject({ slug: 'something-new', rank: 15 })
  })

  it('orders commands for learning: category, level, essentials, name', () => {
    expect(inLearningOrder(FIXTURE).map((e) => e.name)).toEqual([
      'pwd',
      'ls',
      'cd',
      'cp',
      'rsync',
      'grep',
      'chmod',
      'strace',
      'tar',
    ])
  })

  it('groups by category in learning order', () => {
    const groups = groupByCategory(inLearningOrder(FIXTURE))
    expect(groups.map((g) => g.info.name)).toEqual([
      'Navigating the filesystem',
      'Working with files',
      'Viewing and searching text',
      'Permissions and ownership',
      'Processes and jobs',
      'Archives and compression',
    ])
    expect(groups[0]?.items.map((e) => e.name)).toEqual(['pwd', 'ls', 'cd'])
  })

  it('finds neighbours within the category', () => {
    expect(categoryNeighbours(FIXTURE, 'ls')).toMatchObject({ prev: { name: 'pwd' }, next: { name: 'cd' } })
    expect(categoryNeighbours(FIXTURE, 'pwd').prev).toBeNull()
    expect(categoryNeighbours(FIXTURE, 'chmod')).toEqual({ prev: null, next: null })
    expect(categoryNeighbours(FIXTURE, 'nope')).toEqual({ prev: null, next: null })
  })

  it('picks the Start-here commands that have pages, in order', () => {
    expect(startHere(FIXTURE).map((e) => e.name)).toEqual(['pwd', 'ls', 'cd', 'cp', 'grep', 'chmod'])
  })

  it('labels levels', () => {
    expect(levelLabel('beginner')).toBe('Beginner')
    expect(levelLabel('')).toBe('Unrated')
  })
})

describe('filterCommands', () => {
  it('returns everything in learning order with no query', () => {
    expect(names(filterCommands(FIXTURE, { q: '', level: 'all' }))).toEqual(
      inLearningOrder(FIXTURE).map((e) => e.name),
    )
  })

  it('ranks an exact name first, then prefixes, aliases and tags', () => {
    expect(names(filterCommands(FIXTURE, { q: 'cp', level: 'all' }))[0]).toBe('cp')
    expect(names(filterCommands(FIXTURE, { q: 'egrep', level: 'all' }))).toEqual(['grep'])
    expect(names(filterCommands(FIXTURE, { q: 'copy', level: 'all' }))).toEqual(['rsync', 'cp'])
    expect(names(filterCommands(FIXTURE, { q: 'regex', level: 'all' }))).toEqual(['grep'])
  })

  it('needs every word to match somewhere', () => {
    expect(names(filterCommands(FIXTURE, { q: 'change permissions', level: 'all' }))).toEqual(['chmod'])
    expect(names(filterCommands(FIXTURE, { q: 'change zebra', level: 'all' }))).toEqual([])
    expect(names(filterCommands(FIXTURE, { q: 'change directory', level: 'all' }))).toEqual(['cd', 'chmod'])
    expect(names(filterCommands(FIXTURE, { q: 'execute file', level: 'all' }))).toEqual(['chmod'])
  })

  it('ignores case and a pasted prompt', () => {
    expect(tokenize('$ GREP  -c ')).toEqual(['grep', '-c'])
    expect(names(filterCommands(FIXTURE, { q: '$ CHMOD', level: 'all' }))).toEqual(['chmod'])
  })

  it('filters by level', () => {
    expect(names(filterCommands(FIXTURE, { q: '', level: 'intermediate' }))).toEqual(['rsync', 'tar'])
    expect(names(filterCommands(FIXTURE, { q: 'copy', level: 'beginner' }))).toEqual(['cp'])
    expect(names(filterCommands(FIXTURE, { q: '', level: 'advanced' }))).toEqual(['strace'])
  })

  it('scales to a library of a hundred commands', () => {
    const big = Array.from({ length: 120 }, (_, i) => cmd(`tool${i}`, { tags: [i % 2 ? 'odd' : 'even'] }))
    const t0 = performance.now()
    for (let i = 0; i < 50; i++) filterCommands(big, { q: 'tool1 odd', level: 'all' })
    expect(performance.now() - t0).toBeLessThan(250)
    expect(
      filterCommands(big, { q: 'tool1 odd', level: 'all' }).every((x) => x.entry.tags[0] === 'odd'),
    ).toBe(true)
  })

  it('scores zero when a word is missing', () => {
    expect(scoreCommand(FIXTURE[0]!, ['list', 'zebra'])).toBe(0)
  })
})

describe('highlightParts', () => {
  it('marks the matched words, case-insensitively', () => {
    expect(highlightParts('Print THE lines, then match', ['the', 'match'])).toEqual([
      { text: 'Print ', hit: false },
      { text: 'THE', hit: true },
      { text: ' lines, ', hit: false },
      { text: 'the', hit: true },
      { text: 'n ', hit: false },
      { text: 'match', hit: true },
    ])
    expect(highlightParts('a.b', ['.'])).toEqual([
      { text: 'a', hit: false },
      { text: '.', hit: true },
      { text: 'b', hit: false },
    ])
    expect(highlightParts('plain', [])).toEqual([{ text: 'plain', hit: false }])
  })
})
