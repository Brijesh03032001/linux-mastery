import { describe, expect, it } from 'vitest'
import type { Block } from '@/content/types'
import { manifest } from '@/content'
import { cmd, FIXTURE } from '@/features/commands/fixtures'
import { countRows, exampleRows, filterGroups, sheetGroups } from './rows'
import { blockText, filterBlocks, sheetHeadings } from './filterBlocks'
import {
  allSheets,
  commandSheets,
  commandsOfSheet,
  filterSheets,
  groupSheets,
  guideSheets,
  parseSheetId,
  topicSheets,
} from './sheets'

describe('command sheet rows', () => {
  it('turns each example into task -> commands, dropping output', () => {
    const chmod = FIXTURE.find((e) => e.name === 'chmod')!
    expect(exampleRows(chmod)).toEqual([
      {
        id: 'chmod-0',
        task: 'Make a script executable',
        commands: ['chmod u+x deploy.sh', 'ls -l deploy.sh'],
      },
      { id: 'chmod-1', task: 'Set exact permissions with octal', commands: ['chmod 640 notes.txt'] },
    ])
  })

  it('skips examples without a command and commands without examples', () => {
    const e = cmd('x', {
      examples: [
        { title: 'Only output', code: 'some output' },
        { title: '', code: '$ x' },
      ],
    })
    // a block with no prompt is read as commands, so "some output" counts; an untitled one does not
    expect(exampleRows(e).map((r) => r.task)).toEqual(['Only output'])
    expect(sheetGroups(FIXTURE).map((g) => g.entry.name)).not.toContain('strace')
  })

  it('filters rows by task, command or name, keeping whole groups that match by name, alias or tag', () => {
    const groups = sheetGroups(FIXTURE)
    expect(countRows(groups)).toBe(11)
    const octal = filterGroups(groups, 'octal')
    expect(octal.map((g) => g.entry.name)).toEqual(['chmod'])
    expect(octal[0]?.rows.map((r) => r.task)).toEqual(['Set exact permissions with octal'])
    expect(filterGroups(groups, 'egrep')[0]?.rows).toHaveLength(2)
    expect(filterGroups(groups, 'ls -l').map((g) => g.entry.name)).toEqual(['ls', 'chmod'])
    expect(filterGroups(groups, 'nothing matches this')).toEqual([])
    expect(filterGroups(groups, '  ')).toBe(groups)
  })
})

describe('sheet list', () => {
  it('has one command sheet per category with examples, in learning order', () => {
    const sheets = commandSheets(FIXTURE)
    expect(sheets.map((s) => s.id)).toEqual([
      'cmd-navigating-the-filesystem',
      'cmd-working-with-files',
      'cmd-viewing-and-searching-text',
      'cmd-permissions-and-ownership',
      'cmd-archives-and-compression',
    ])
    expect(sheets[0]).toMatchObject({ count: 3, subtitle: '3 commands · 4 tasks' })
    expect(commandsOfSheet(FIXTURE, 'navigating-the-filesystem').map((e) => e.name)).toEqual([
      'pwd',
      'ls',
      'cd',
    ])
  })

  it('has a topic sheet for every lesson with a cheat sheet, grouped by module', () => {
    const topics = topicSheets()
    expect(topics).toHaveLength(manifest.lessons.filter((l) => l.hasCheat).length)
    expect(topics[0]?.id).toBe('topic-linux-foundations--kernel-vs-shell')
    expect(topics[0]?.group).toBe('Module 1 · Linux foundations')
    expect(new Set(topics.map((t) => t.id)).size).toBe(topics.length)
  })

  it('has the two big sheets', () => {
    expect(guideSheets().map((g) => g.id)).toEqual(['master', 'commands'])
    expect(guideSheets()[0]?.title).toMatch(/master/i)
  })

  it('parses every id it produces', () => {
    for (const s of allSheets(FIXTURE)) expect(parseSheetId(s.id), s.id).not.toBeNull()
    expect(parseSheetId('topic-files-permissions-storage--vim-essentials')).toEqual({
      kind: 'topic',
      module: 'files-permissions-storage',
      lesson: 'vim-essentials',
    })
    expect(parseSheetId('cmd-packages')).toEqual({ kind: 'command', slug: 'packages' })
    expect(parseSheetId('master')).toEqual({ kind: 'guide', slug: 'master-cheatsheet' })
    expect(parseSheetId('nonsense')).toBeNull()
    expect(parseSheetId('cmd-')).toBeNull()
  })

  it('filters and groups the list', () => {
    const list = allSheets(FIXTURE)
    expect(filterSheets(list, 'permissions').map((s) => s.id)).toContain('cmd-permissions-and-ownership')
    expect(filterSheets(list, 'module 6').every((s) => s.group.startsWith('Module 6'))).toBe(true)
    const groups = groupSheets(list)
    expect(groups[0]?.group).toBe('Complete sheets')
    expect(groups[1]?.group).toBe('Command cheat sheets')
    expect(groups.length).toBe(2 + manifest.modules.length)
  })
})

const t = (v: string) => [{ t: 'text' as const, v }]
const h = (depth: number, text: string): Block => ({
  t: 'heading',
  depth,
  id: text.toLowerCase(),
  c: t(text),
})

describe('filterBlocks', () => {
  const doc: Block[] = [
    { t: 'p', c: t('Intro about files') },
    h(2, 'Files'),
    {
      t: 'p',
      c: [
        { t: 'code', v: 'touch f' },
        { t: 'text', v: ' creates a file' },
      ],
    },
    h(3, 'Copying'),
    {
      t: 'table',
      align: [null, null],
      head: [t('Command'), t('Does')],
      rows: [
        [[{ t: 'code', v: 'cp a b' }], t('Copy a file')],
        [[{ t: 'code', v: 'mv a b' }], t('Rename a file')],
      ],
    },
    h(2, 'Processes'),
    {
      t: 'list',
      ordered: false,
      items: [
        { c: [{ t: 'p', c: t('ps aux lists processes') }] },
        { c: [{ t: 'p', c: t('kill sends a signal') }] },
      ],
    },
    { t: 'hr' },
  ]

  it('returns the sheet unchanged for an empty query', () => {
    expect(filterBlocks(doc, ' ')).toEqual({ blocks: doc, hits: 0 })
  })

  it('keeps matching rows and items with their headings', () => {
    const r = filterBlocks(doc, 'rename')
    expect(r.hits).toBe(1)
    expect(r.blocks.map((b) => (b.t === 'heading' ? `h${b.depth}` : b.t))).toEqual(['h2', 'h3', 'table'])
    const table = r.blocks[2] as Extract<Block, { t: 'table' }>
    expect(table.rows).toHaveLength(1)
    const k = filterBlocks(doc, 'signal')
    expect(k.blocks.map((b) => blockText(b))).toEqual(['Processes', 'kill sends a signal'])
  })

  it('keeps a whole section when its heading matches', () => {
    const r = filterBlocks(doc, 'copying')
    expect(r.blocks.map((b) => (b.t === 'heading' ? b.id : b.t))).toEqual(['files', 'copying', 'table'])
    expect((r.blocks[2] as Extract<Block, { t: 'table' }>).rows).toHaveLength(2)
  })

  it('needs every word and drops rules and figures', () => {
    expect(filterBlocks(doc, 'file zebra').blocks).toEqual([])
    expect(filterBlocks(doc, 'file').blocks.some((b) => b.t === 'hr')).toBe(false)
    expect(filterBlocks(doc, 'intro').blocks).toEqual([doc[0]])
  })

  it('lists headings for the sheet outline', () => {
    expect(sheetHeadings(doc)).toEqual([
      { id: 'files', text: 'Files', depth: 2 },
      { id: 'processes', text: 'Processes', depth: 2 },
    ])
  })
})
