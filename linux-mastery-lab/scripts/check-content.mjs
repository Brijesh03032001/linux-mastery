// Validate content/ without touching src/generated: builds into a private temporary folder, then
// checks the structure the site relies on. Safe to run while other people run it too.
//   node scripts/check-content.mjs            all checks
//   node scripts/check-content.mjs --quiet    only print problems
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lml-content-'))
const out = path.join(tmp, 'generated')
const dia = path.join(tmp, 'diagrams')
const quiet = process.argv.includes('--quiet')

const run = spawnSync(process.execPath, [path.join(root, 'scripts/build-content.mjs')], {
  env: { ...process.env, CONTENT_OUT: out, DIAGRAM_OUT: dia },
  encoding: 'utf8',
})
if (run.status !== 0) {
  console.error(run.stderr || run.stdout)
  process.exit(1)
}
if (!quiet) process.stdout.write(run.stdout)

const problems = []
const read = (f) => JSON.parse(fs.readFileSync(path.join(out, f), 'utf8'))
const manifest = read('manifest.json')
const commands = read('commands-index.json')
const commandNames = new Set(commands.map((c) => c.name))
const lessonRoutes = new Set(manifest.lessons.map((l) => `/learn/${l.module}/${l.slug}`))
const guideRoutes = new Set(manifest.guides.map((g) => `/guides/${g.group}/${g.slug}`))
const SITE =
  /^\/(playground|cheatsheets|commands|simulators|labs|practice|learn|guides|dashboard|notes|about)(\/|$|\?|#)/

function* walk(blocks) {
  for (const b of blocks ?? []) {
    yield b
    if (b.t === 'callout' || b.t === 'reveal') yield* walk(b.c)
    if (b.t === 'list') for (const it of b.items) yield* walk(it.c)
    if (b.t === 'selftest' || b.t === 'qa') for (const it of b.items) yield* walk(it.a)
  }
}
function* inl(c) {
  for (const n of c ?? []) {
    yield n
    if (n.c) yield* inl(n.c)
  }
}
function checkLinks(where, blocks) {
  for (const b of walk(blocks)) {
    const groups =
      b.t === 'p' || b.t === 'heading'
        ? [b.c]
        : b.t === 'table'
          ? [...b.head, ...b.rows.flat()]
          : b.t === 'selftest' || b.t === 'qa'
            ? b.items.map((i) => i.q)
            : []
    for (const g of groups)
      for (const n of inl(g)) {
        if (n.t !== 'link' || n.external || n.href.startsWith('#')) continue
        const p = n.href.split(/[?#]/)[0]
        const cmd = p.match(/^\/commands\/(.+)$/)
        if (cmd && !commandNames.has(cmd[1])) problems.push(`${where}: link to unknown command ${n.href}`)
        else if (lessonRoutes.has(p) || guideRoutes.has(p) || SITE.test(n.href)) continue
        else problems.push(`${where}: link does not resolve: ${n.href}`)
      }
  }
}

if (manifest.lessons.length !== 34) problems.push(`expected 34 lessons, found ${manifest.lessons.length}`)
let selfTests = 0
for (const l of manifest.lessons) {
  const f = read(`lessons/${l.module}--${l.slug}.json`)
  if (!/^\d+\.\d+$/.test(l.number)) problems.push(`${l.id}: title must start "# Lesson N.M: Title"`)
  if (!f.prep) problems.push(`${l.id}: missing interview-prep.md`)
  if (!f.cheat) problems.push(`${l.id}: missing cheatsheet.md`)
  if (!l.objectives.length) problems.push(`${l.id}: no "What you will be able to do" list`)
  if (!l.blurb) problems.push(`${l.id}: no summary paragraph`)
  for (const b of walk(f.lesson.blocks)) {
    if (b.t === 'selftest') selfTests += b.items.length
    if (b.t === 'figure' && !fs.existsSync(path.join(dia, '..', b.src)))
      problems.push(`${l.id}: missing diagram ${b.src}`)
  }
  if (!f.lesson.blocks.some((b) => b.t === 'selftest'))
    problems.push(`${l.id}: no self-test (<details><summary>…)`)
  checkLinks(`${l.id} lesson`, f.lesson.blocks)
  checkLinks(`${l.id} interview`, f.prep?.blocks)
  checkLinks(`${l.id} cheatsheet`, f.cheat?.blocks)
}
if (selfTests < 250) problems.push(`only ${selfTests} self-test cards in total (expected at least 250)`)
for (const c of commands) {
  const f = read(`commands/${c.name}.json`)
  if (!c.summary) problems.push(`command ${c.name}: missing summary`)
  if (!c.synopsis) problems.push(`command ${c.name}: missing synopsis`)
  if (!c.examples.length) problems.push(`command ${c.name}: no "## Examples" with "### title" + code block`)
  for (const r of c.related)
    if (!commandNames.has(r)) problems.push(`command ${c.name}: related "${r}" has no page (fine if planned)`)
  checkLinks(`command ${c.name}`, f.blocks)
}
fs.rmSync(tmp, { recursive: true, force: true })
if (problems.length) {
  console.log(problems.map((p) => `PROBLEM ${p}`).join('\n'))
  console.log(`${problems.length} problem(s).`)
  process.exit(1)
}
console.log(
  `Content OK: ${manifest.lessons.length} lessons, ${selfTests} self-test cards, ${commands.length} commands.`,
)
