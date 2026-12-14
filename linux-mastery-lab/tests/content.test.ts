// Checks on the generated content (run `npm run content` first; `npm test` in CI runs after build).
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import type { Block, Inline, LessonFile, Manifest, PracticeData } from '@/content/types'

const gen = path.resolve(__dirname, '../src/generated')
const manifest = JSON.parse(fs.readFileSync(path.join(gen, 'manifest.json'), 'utf8')) as Manifest
const practice = JSON.parse(fs.readFileSync(path.join(gen, 'practice.json'), 'utf8')) as PracticeData
const lessonFile = (id: string) =>
  JSON.parse(
    fs.readFileSync(path.join(gen, 'lessons', `${id.replace('/', '--')}.json`), 'utf8'),
  ) as LessonFile

function* blocksDeep(bs: Block[]): Generator<Block> {
  for (const b of bs) {
    yield b
    if (b.t === 'callout' || b.t === 'reveal') yield* blocksDeep(b.c)
    if (b.t === 'list') for (const it of b.items) yield* blocksDeep(it.c)
    if (b.t === 'selftest' || b.t === 'qa') for (const it of b.items) yield* blocksDeep(it.a)
  }
}
function* inlinesDeep(c: Inline[]): Generator<Inline> {
  for (const n of c) {
    yield n
    if ('c' in n) yield* inlinesDeep(n.c)
  }
}
function* linksOf(bs: Block[]): Generator<string> {
  for (const b of blocksDeep(bs)) {
    const groups: Inline[][] =
      b.t === 'p' || b.t === 'heading'
        ? [b.c]
        : b.t === 'table'
          ? [...b.head, ...b.rows.flat()]
          : b.t === 'selftest' || b.t === 'qa'
            ? b.items.map((i) => i.q)
            : []
    for (const g of groups) for (const n of inlinesDeep(g)) if (n.t === 'link' && !n.external) yield n.href
  }
}

describe('generated content', () => {
  it('has all 34 lessons in 10 modules', () => {
    expect(manifest.lessons).toHaveLength(34)
    expect(manifest.modules).toHaveLength(10)
    for (const m of manifest.modules) expect(m.lessons.length).toBeGreaterThan(0)
  })

  it('gives every lesson a lesson, an interview page and a cheat sheet', () => {
    for (const l of manifest.lessons) {
      const f = lessonFile(l.id)
      expect(f.lesson.blocks.length, l.id).toBeGreaterThan(10)
      expect(f.prep, l.id).not.toBeNull()
      expect(f.cheat, l.id).not.toBeNull()
      expect(l.number).toMatch(/^\d+\.\d+$/)
    }
  })

  it('turns self-tests into cards and keeps diagrams with real files and sizes', () => {
    let selfTests = 0
    for (const l of manifest.lessons) {
      for (const b of blocksDeep(lessonFile(l.id).lesson.blocks)) {
        if (b.t === 'selftest') selfTests += b.items.length
        if (b.t === 'figure') {
          expect(fs.existsSync(path.resolve(__dirname, '../public', b.src)), b.src).toBe(true)
          expect(b.w && b.h, b.src).toBeTruthy()
        }
      }
    }
    expect(selfTests).toBeGreaterThan(200)
  })

  it('resolves every internal link to a known route', () => {
    const lessonRoutes = new Set(manifest.lessons.map((l) => `/learn/${l.module}/${l.slug}`))
    const guideRoutes = new Set(manifest.guides.map((g) => `/guides/${g.group}/${g.slug}`))
    const commandNames = new Set(
      (JSON.parse(fs.readFileSync(path.join(gen, 'commands-index.json'), 'utf8')) as { name: string }[]).map(
        (c) => c.name,
      ),
    )
    for (const l of manifest.lessons) {
      const f = lessonFile(l.id)
      for (const href of [
        ...linksOf(f.lesson.blocks),
        ...linksOf(f.prep?.blocks ?? []),
        ...linksOf(f.cheat?.blocks ?? []),
      ]) {
        if (href.startsWith('#')) continue
        const p = href.split(/[?#]/)[0]!
        const cmd = p.match(/^\/commands\/(.+)$/)
        if (cmd) {
          expect(commandNames.has(cmd[1]!), `${l.id}: unknown command ${href}`).toBe(true)
          continue
        }
        const site = /^\/(playground|cheatsheets|commands|simulators|labs|practice)(\/|$)/.test(p)
        expect(lessonRoutes.has(p) || guideRoutes.has(p) || site, `${l.id}: ${href}`).toBe(true)
      }
    }
  })

  it('builds the three mock formats and unique flashcards', () => {
    const ids = practice.mocks.map((m) => m.id).sort()
    expect(ids).toEqual(['follow-up-drill', 'full-run', 'rapid-fire'])
    const full = practice.mocks.find((m) => m.kind === 'full-run')
    expect(full && full.kind === 'full-run' ? full.questions.length : 0).toBe(20)
    if (full?.kind === 'full-run')
      for (const q of full.questions) expect(q.checklist.length, `Q${q.n}`).toBeGreaterThan(2)
    const cardIds = practice.flashcards.map((c) => c.id)
    expect(new Set(cardIds).size).toBe(cardIds.length)
  })

  it('never includes private sources', () => {
    const all = fs.readdirSync(gen, { recursive: true }) as string[]
    for (const f of all) {
      const full = path.join(gen, f)
      if (fs.statSync(full).isDirectory()) continue
      const text = fs.readFileSync(full, 'utf8')
      expect(text, f).not.toMatch(/the-final-answers/)
      expect(text, f).not.toMatch(/Source material you already had/)
    }
  })
})
