// Content pipeline: content/  ->  typed JSON in src/generated/
//
// * content/ is the site's own copy of the course (lessons, interview answers, cheat sheets, case
//   studies, mock interviews, diagrams). Edit it freely: the original course folder is no longer used.
// * The pipeline never modifies content/.
// * Module discovery and skip rules come from linux-interview-site/scripts/prepare-content.mjs,
//   extended with the privacy rules of this project: never read *.private.md, the-final-answers/,
//   or any .docx / .pdf / .jpg / .jpeg file.
// * Markdown is parsed with remark (CommonMark + GFM) and converted to the Block / Inline types in
//   src/content/types.ts. Blockquotes become callouts, <details> become self-test cards or reveals,
//   code fences become terminal blocks, images become zoomable figures (with Mermaid source when a
//   sibling .mmd file exists).
//
// Run: npm run content      (override the source with CONTENT_SRC=/path)

import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { fileURLToPath } from 'node:url'
import { unified } from 'unified'
import remarkParse from 'remark-parse'
import remarkGfm from 'remark-gfm'
import GithubSlugger from 'github-slugger'
import { toString as mdToString } from 'mdast-util-to-string'
import MiniSearch from 'minisearch'

const here = path.dirname(fileURLToPath(import.meta.url))
const root = path.resolve(here, '..')
const src = path.resolve(root, process.env.CONTENT_SRC || 'content')
// CONTENT_OUT / DIAGRAM_OUT let scripts/check-content.mjs build into a private temporary folder.
const outDir = path.resolve(process.env.CONTENT_OUT || path.join(root, 'src', 'generated'))
const diagramOut = path.resolve(process.env.DIAGRAM_OUT || path.join(root, 'public', 'diagrams'))

if (!fs.existsSync(src)) {
  console.error(`Content source not found: ${src}`)
  process.exit(1)
}

// ---------- discovery rules (shared with the existing site) ----------
const MODULES = {
  '01-linux-foundations': 'Linux foundations',
  '02-memory-and-cpu': 'Memory and CPU',
  '03-processes-and-environment': 'Processes and environment',
  '04-files-permissions-storage': 'Files, permissions, storage',
  '05-libraries-and-packaging': 'Libraries and packaging',
  '06-systemd-and-services': 'systemd and services',
  '07-networking-and-ssh': 'Networking and SSH',
  '08-virtualization-containers-cloud': 'Virtualization, containers, cloud',
  '09-open-source-and-community': 'Open source and community',
  '10-security-and-compliance': 'Security and compliance',
}
const SKIP_DIRS = new Set(['node_modules', 'tools', 'the-final-answers'])
const BLOCKED_FILE = /(\.private\.md|\.docx|\.pdf|\.jpe?g)$/i
// README sections that describe personal source files or local tooling stay off the site.
const README_DROP = ['Source material you already had', 'Editing diagrams']

const GUIDE_GROUPS = {
  '00-roadmap': { group: 'roadmap', label: 'Roadmap' },
  'case-studies': { group: 'case-studies', label: 'Case studies' },
  'cheat-sheets': { group: 'cheat-sheets', label: 'Cheat sheets' },
  'mock-interviews': { group: 'mock-interviews', label: 'Mock interviews' },
}

const allowed = (name) => !name.startsWith('.') && !BLOCKED_FILE.test(name)
const readText = (p) => {
  if (BLOCKED_FILE.test(p) || p.split(path.sep).some((seg) => SKIP_DIRS.has(seg))) {
    throw new Error(`Refusing to read a blocked path: ${p}`)
  }
  return fs.readFileSync(p, 'utf8')
}
const relSrc = (p) => path.relative(src, p).split(path.sep).join('/')
const stripNumber = (name) => name.replace(/^\d+-/, '')
const hash = (s) => crypto.createHash('sha1').update(s).digest('hex').slice(0, 10)

function listDir(dir) {
  return fs
    .readdirSync(dir, { withFileTypes: true })
    .filter((e) => allowed(e.name) && !(e.isDirectory() && SKIP_DIRS.has(e.name)))
}

// ---------- markdown pre-processing (from the existing script) ----------
function splitFences(md) {
  const parts = []
  let buf = []
  let inFence = false
  for (const line of md.split('\n')) {
    if (line.trimStart().startsWith('```')) {
      if (!inFence) {
        if (buf.length) parts.push({ code: false, text: buf.join('\n') })
        buf = [line]
        inFence = true
      } else {
        buf.push(line)
        parts.push({ code: true, text: buf.join('\n') })
        buf = []
        inFence = false
      }
    } else buf.push(line)
  }
  if (buf.length) parts.push({ code: inFence, text: buf.join('\n') })
  return parts
}

function preprocess(md) {
  return splitFences(md)
    .map((part) => {
      if (part.code) return part.text
      let t = part.text.replace(
        /<details><summary>([\s\S]*?)<\/summary>([\s\S]*?)<\/details>/g,
        (_, s, body) => `<details>\n<summary>${s}</summary>\n\n${body.trim()}\n\n</details>`,
      )
      t = t.replace(/<\/summary>\n(?!\n)/g, '</summary>\n\n')
      t = t.replace(/([^\n])\n<\/details>/g, '$1\n\n</details>')
      return t
    })
    .join('\n')
}

const parser = unified().use(remarkParse).use(remarkGfm)
const parse = (md) => parser.parse(preprocess(md))

// ---------- routes for internal links ----------
const routeMap = new Map() // source-relative path -> site route
const lessonDirs = [] // { modDir, lessonDir, moduleSlug, lessonSlug }

for (const modDir of Object.keys(MODULES)) {
  const abs = path.join(src, modDir)
  if (!fs.existsSync(abs)) continue
  for (const e of listDir(abs)) {
    if (!e.isDirectory()) continue
    if (!fs.existsSync(path.join(abs, e.name, 'lesson.md'))) continue
    const moduleSlug = stripNumber(modDir)
    const lessonSlug = stripNumber(e.name)
    lessonDirs.push({ modDir, lessonDir: e.name, moduleSlug, lessonSlug })
    const base = `${modDir}/${e.name}`
    const route = `/learn/${moduleSlug}/${lessonSlug}`
    routeMap.set(`${base}/lesson.md`, route)
    routeMap.set(`${base}/interview-prep.md`, `${route}?tab=interview`)
    routeMap.set(`${base}/cheatsheet.md`, `${route}?tab=cheatsheet`)
  }
}
const guideFiles = []
for (const [dir, info] of Object.entries(GUIDE_GROUPS)) {
  const abs = path.join(src, dir)
  if (!fs.existsSync(abs)) continue
  for (const e of listDir(abs)) {
    if (!e.isFile() || !e.name.endsWith('.md')) continue
    const slug = stripNumber(e.name.replace(/\.md$/, ''))
    guideFiles.push({ dir, file: e.name, group: info.group, slug })
    routeMap.set(`${dir}/${e.name}`, `/guides/${info.group}/${slug}`)
  }
}
// Command library: content/commands/<name>.md -> /commands/<name>
const commandFiles = fs.existsSync(path.join(src, 'commands'))
  ? listDir(path.join(src, 'commands')).filter(
      (e) => e.isFile() && e.name.endsWith('.md') && e.name !== 'README.md',
    )
  : []
for (const e of commandFiles) routeMap.set(`commands/${e.name}`, `/commands/${e.name.replace(/\.md$/, '')}`)

if (fs.existsSync(path.join(src, 'README.md'))) {
  guideFiles.push({ dir: '', file: 'README.md', group: 'course', slug: 'about-the-course' })
  routeMap.set('README.md', '/guides/course/about-the-course')
}

// ---------- mdast -> typed JSON ----------
function pngSize(file) {
  try {
    const fd = fs.openSync(file, 'r')
    const buf = Buffer.alloc(24)
    fs.readSync(fd, buf, 0, 24, 0)
    fs.closeSync(fd)
    if (buf.toString('ascii', 1, 4) !== 'PNG') return null
    return { w: buf.readUInt32BE(16), h: buf.readUInt32BE(20) }
  } catch {
    return null
  }
}

const copiedDiagrams = new Set()
let diagramCount = 0

function makeCtx(fileAbs, publicPrefix) {
  return { fileAbs, publicPrefix, slugger: new GithubSlugger(), section: '' }
}

function resolveLink(url, ctx) {
  if (/^(https?:|mailto:)/i.test(url)) return { href: url, external: true }
  if (url.startsWith('#')) return { href: url, external: false }
  // Site paths such as /commands/chmod or /playground are kept as they are.
  if (/^\/(?!\/)/.test(url)) return { href: url, external: false }
  const [p, frag] = url.split('#')
  let abs = path.resolve(path.dirname(ctx.fileAbs), decodeURIComponent(p))
  if (fs.existsSync(abs) && fs.statSync(abs).isDirectory() && fs.existsSync(path.join(abs, 'lesson.md'))) {
    abs = path.join(abs, 'lesson.md')
  }
  const route = routeMap.get(relSrc(abs))
  if (!route) return null
  return { href: route + (frag ? `#${frag}` : ''), external: false }
}

function mergeText(list) {
  const out = []
  for (const n of list) {
    const last = out[out.length - 1]
    if (n.t === 'text' && last && last.t === 'text') last.v += n.v
    else out.push(n)
  }
  return out
}

function convertInline(nodes, ctx) {
  const out = []
  for (const n of nodes || []) {
    switch (n.type) {
      case 'text':
        out.push({ t: 'text', v: n.value })
        break
      case 'strong':
        out.push({ t: 'strong', c: convertInline(n.children, ctx) })
        break
      case 'emphasis':
        out.push({ t: 'em', c: convertInline(n.children, ctx) })
        break
      case 'delete':
        out.push({ t: 'del', c: convertInline(n.children, ctx) })
        break
      case 'inlineCode':
        out.push({ t: 'code', v: n.value })
        break
      case 'break':
        out.push({ t: 'br' })
        break
      case 'link': {
        const r = resolveLink(n.url, ctx)
        const c = convertInline(n.children, ctx)
        if (r) out.push({ t: 'link', href: r.href, external: r.external, c })
        else out.push(...c)
        break
      }
      case 'image':
        out.push({ t: 'text', v: n.alt || '' })
        break
      case 'html': {
        if (/^<br\s*\/?>$/i.test(n.value.trim())) out.push({ t: 'br' })
        else {
          const text = n.value.replace(/<[^>]+>/g, '')
          if (text) out.push({ t: 'text', v: text })
        }
        break
      }
      default:
        if (n.children) out.push(...convertInline(n.children, ctx))
        else if (typeof n.value === 'string') out.push({ t: 'text', v: n.value })
    }
  }
  return mergeText(out)
}

const inlineText = (c) =>
  c
    .map((n) => (n.t === 'text' || n.t === 'code' ? n.v : n.t === 'br' ? ' ' : n.c ? inlineText(n.c) : ''))
    .join('')

function figureFromImage(img, ctx) {
  const url = decodeURIComponent(img.url.split('#')[0])
  const abs = path.resolve(path.dirname(ctx.fileAbs), url)
  if (!/\.png$/i.test(abs) || !fs.existsSync(abs) || BLOCKED_FILE.test(abs)) return null
  const rel = relSrc(abs)
  const target = ctx.publicPrefix + '/' + path.basename(abs)
  if (!copiedDiagrams.has(target)) {
    fs.mkdirSync(path.join(diagramOut, path.dirname(target)), { recursive: true })
    fs.copyFileSync(abs, path.join(diagramOut, target))
    copiedDiagrams.add(target)
    diagramCount++
  }
  const mmdPath = abs.replace(/\.png$/i, '.mmd')
  const mermaid = fs.existsSync(mmdPath) ? readText(mmdPath) : undefined
  const size = pngSize(abs)
  return {
    t: 'figure',
    src: `diagrams/${target}`,
    alt: img.alt || '',
    ...(img.title ? { caption: img.title } : {}),
    ...(size ? { w: size.w, h: size.h } : {}),
    ...(mermaid ? { mermaid } : {}),
    source: rel,
  }
}

function summaryInline(raw, ctx) {
  const md = raw
    .replace(/<code>([\s\S]*?)<\/code>/g, '`$1`')
    .replace(/<[^>]+>/g, '')
    .trim()
    // A question such as "9. What does `x` do?" must stay a sentence, not become a list item.
    .replace(/^(\d+)([.)])(\s)/, '$1\\$2$3')
    .replace(/^([-*+#>])(\s)/, '\\$1$2')
  const tree = parser.parse(md)
  const para = tree.children.find((c) => c.type === 'paragraph')
  return para ? convertInline(para.children, ctx) : [{ t: 'text', v: md }]
}

function calloutVariant(blocks, ctx, isHeader) {
  const first = blocks[0]
  const firstInline = first && first.t === 'p' ? first.c : []
  const lead = firstInline[0] && firstInline[0].t === 'strong' ? inlineText(firstInline[0].c).trim() : ''
  const text = inlineText(firstInline).trim()
  if (isHeader) return 'meta'
  if (/^interview question/i.test(lead)) return 'question'
  if (
    /^(priority|builds on|leads into|covers|format|syllabus topic|preparation time|reading time)/i.test(lead)
  )
    return 'meta'
  if (/^(key idea|big idea|in plain words|the one idea|the short version)/i.test(lead)) return 'key'
  if (/^(try it|try this|your turn|do it yourself)/i.test(lead)) return 'try'
  if (/^(common mistake|mistake|pitfall|gotcha)/i.test(lead)) return 'mistake'
  if (/^(check yourself|quick check|pause and think)/i.test(lead)) return 'tip'
  if (/^(important|note|remember|this lesson is different|where this fits)/i.test(lead)) return 'important'
  if (/^\[only if true\]/i.test(lead)) return 'warning'
  if (/^(warning|careful|trap|watch out)/i.test(lead)) return 'warning'
  if (/^(tip|hint)/i.test(lead)) return 'tip'
  if (/^(student|you|interviewer|teacher)$/i.test(lead.replace(/[:.]$/, ''))) return 'dialogue'
  if (/^say it like this/i.test(lead) || /^["“]/.test(text)) return 'say'
  if (/tell it like this|answer|say it|narrat|script|template/i.test(ctx.section)) return 'say'
  if (/analogy|picture|imagine/i.test(lead)) return 'analogy'
  return 'note'
}

function convertBlocks(nodes, ctx, opts = {}) {
  const out = []
  let detail = null // { summary, nodes }
  const pushTo = (b) => (detail ? detail.nodes.push(b) : out.push(b))

  const closeDetail = () => {
    if (!detail) return
    const q = summaryInline(detail.summary, ctx)
    const a = convertBlocks(detail.nodes, ctx)
    const label = inlineText(q).trim()
    const d = detail
    detail = null
    if (/^(answer|show (the )?answer|reveal|solution|hint|show)\b/i.test(label) || label === '') {
      out.push({ t: 'reveal', label: label || 'Show', c: a })
    } else {
      const last = out[out.length - 1]
      if (last && last.t === 'selftest') last.items.push({ id: hash(inlineText(q)), q, a })
      else out.push({ t: 'selftest', items: [{ id: hash(inlineText(q)), q, a }] })
    }
    void d
  }

  nodes.forEach((n, index) => {
    if (n.type === 'html') {
      const v = n.value
      const re = /<details[^>]*>|<\/details>|<summary>([\s\S]*?)<\/summary>/gi
      let m
      let matched = false
      while ((m = re.exec(v))) {
        matched = true
        const tok = m[0].toLowerCase()
        if (tok.startsWith('<details')) {
          closeDetail()
          detail = { summary: '', nodes: [] }
        } else if (tok === '</details>') {
          closeDetail()
        } else if (detail) {
          detail.summary = m[1]
        }
      }
      if (!matched) {
        if (/^<!--/.test(v.trim())) return
        const text = v.replace(/<[^>]+>/g, '').trim()
        if (text) pushTo({ t: 'p', c: [{ t: 'text', v: text }] })
      }
      return
    }
    if (detail) {
      detail.nodes.push(n)
      return
    }
    switch (n.type) {
      case 'heading': {
        const c = convertInline(n.children, ctx)
        const flat = c.length === 1 && c[0].t === 'strong' ? c[0].c : c
        const text = mdToString(n)
        const id = ctx.slugger.slug(text)
        if (n.depth <= 2) ctx.section = text
        out.push({ t: 'heading', depth: n.depth, id, c: flat })
        break
      }
      case 'paragraph': {
        const meaningful = n.children.filter(
          (c) => !(c.type === 'text' && !c.value.trim()) && c.type !== 'break',
        )
        if (meaningful.length && meaningful.every((c) => c.type === 'image')) {
          for (const img of meaningful) {
            const fig = figureFromImage(img, ctx)
            if (fig) out.push(fig)
          }
          break
        }
        out.push({ t: 'p', c: convertInline(n.children, ctx) })
        break
      }
      case 'blockquote': {
        const c = convertBlocks(n.children, ctx)
        const isHeader = opts.headerIndex === index
        out.push({ t: 'callout', variant: calloutVariant(c, ctx, isHeader), c })
        break
      }
      case 'list':
        out.push({
          t: 'list',
          ordered: !!n.ordered,
          ...(n.ordered && n.start && n.start !== 1 ? { start: n.start } : {}),
          items: n.children.map((li) => ({
            ...(typeof li.checked === 'boolean' ? { checked: li.checked } : {}),
            c: convertBlocks(li.children, ctx),
          })),
        })
        break
      case 'code':
        if ((n.lang || '').toLowerCase() === 'mermaid') {
          // A workflow or concept diagram written as Mermaid in the content: rendered live and zoomable.
          const title = (n.meta || '')
            .replace(/^title=/, '')
            .replace(/^["']|["']$/g, '')
            .trim()
          out.push({ t: 'diagram', mermaid: n.value, ...(title ? { title } : {}) })
        } else out.push({ t: 'code', lang: (n.lang || '').toLowerCase(), v: n.value })
        break
      case 'table': {
        const rows = n.children.map((r) => r.children.map((cell) => convertInline(cell.children, ctx)))
        out.push({ t: 'table', align: n.align || [], head: rows[0] || [], rows: rows.slice(1) })
        break
      }
      case 'thematicBreak':
        out.push({ t: 'hr' })
        break
      default:
        break
    }
  })
  closeDetail()
  return out
}

function headerIndexOf(tree) {
  // The first blockquote right after the H1 is the lesson header (question, priority, reading time).
  const i = tree.children.findIndex((c) => c.type === 'heading' && c.depth === 1)
  const next = tree.children[i + 1]
  return next && next.type === 'blockquote' ? i + 1 : -1
}

function docFromFile(fileAbs, publicPrefix, { dropSections = [] } = {}) {
  let md = readText(fileAbs)
  for (const heading of dropSections) {
    md = md.replace(new RegExp(`\\n## ${heading}[\\s\\S]*?(?=\\n## |$)`), '\n')
  }
  const tree = parse(md)
  const ctx = makeCtx(fileAbs, publicPrefix)
  const blocks = convertBlocks(tree.children, ctx, { headerIndex: headerIndexOf(tree) })
  const h1 = blocks.find((b) => b.t === 'heading' && b.depth === 1)
  return { title: h1 ? inlineText(h1.c).trim() : '', blocks: blocks.filter((b) => b !== h1) }
}

// ---------- helpers over converted blocks ----------
function blockText(b) {
  switch (b.t) {
    case 'heading':
    case 'p':
      return inlineText(b.c)
    case 'callout':
    case 'reveal':
      return b.c.map(blockText).join('\n')
    case 'list':
      return b.items.map((i) => i.c.map(blockText).join(' ')).join('\n')
    case 'code':
      return b.v
    case 'table':
      return [b.head, ...b.rows].map((r) => r.map(inlineText).join(' | ')).join('\n')
    case 'selftest':
      return b.items.map((i) => inlineText(i.q) + '\n' + i.a.map(blockText).join('\n')).join('\n')
    case 'qa':
      return b.items.map((i) => inlineText(i.q) + '\n' + i.a.map(blockText).join('\n')).join('\n')
    case 'figure':
      return b.alt
    default:
      return ''
  }
}
const wordCount = (blocks) => blocks.map(blockText).join(' ').split(/\s+/).filter(Boolean).length

function sections(blocks, depth = 2) {
  // Split a block list into sections at headings of the given depth.
  const out = []
  let cur = { id: '', title: '', blocks: [] }
  for (const b of blocks) {
    if (b.t === 'heading' && b.depth <= depth) {
      if (cur.title || cur.blocks.length) out.push(cur)
      cur = { id: b.id, title: inlineText(b.c), heading: b, blocks: [] }
    } else cur.blocks.push(b)
  }
  if (cur.title || cur.blocks.length) out.push(cur)
  return out
}

function toc(blocks) {
  return blocks
    .filter((b) => b.t === 'heading' && (b.depth === 2 || b.depth === 3))
    .map((b) => ({ id: b.id, text: inlineText(b.c).replace(/\*\*/g, ''), depth: b.depth }))
}

// Turn "**Q. question?**\nanswer" paragraphs into a structured Q&A block.
function extractQA(blocks) {
  const items = []
  const rest = []
  let cur = null
  for (const b of blocks) {
    if (b.t === 'p' && b.c[0] && b.c[0].t === 'strong' && /^Q[.:]\s/.test(inlineText(b.c[0].c))) {
      if (cur) items.push(cur)
      const qText = inlineText(b.c[0].c).replace(/^Q[.:]\s*/, '')
      const qInline = b.c[0].c.map((n, i) =>
        i === 0 && n.t === 'text' ? { ...n, v: n.v.replace(/^Q[.:]\s*/, '') } : n,
      )
      let tail = b.c.slice(1)
      while (tail[0] && (tail[0].t === 'br' || (tail[0].t === 'text' && !tail[0].v.trim())))
        tail = tail.slice(1)
      if (tail[0] && tail[0].t === 'text')
        tail = [{ ...tail[0], v: tail[0].v.replace(/^\s+/, '') }, ...tail.slice(1)]
      cur = { id: hash(qText), q: qInline, a: tail.length ? [{ t: 'p', c: tail }] : [] }
    } else if (cur && b.t !== 'heading' && b.t !== 'hr') {
      cur.a.push(b)
    } else {
      if (cur) {
        items.push(cur)
        cur = null
      }
      rest.push(b)
    }
  }
  if (cur) items.push(cur)
  return { items, rest }
}

// ---------- lessons ----------
fs.rmSync(outDir, { recursive: true, force: true })
fs.rmSync(diagramOut, { recursive: true, force: true })
fs.mkdirSync(path.join(outDir, 'lessons'), { recursive: true })
fs.mkdirSync(path.join(outDir, 'guides'), { recursive: true })

const searchDocs = []
const flashcards = []
const lessonsMeta = []
const shortAnswers = {}

for (const d of lessonDirs) {
  const dirAbs = path.join(src, d.modDir, d.lessonDir)
  const id = `${d.moduleSlug}/${d.lessonSlug}`
  const prefix = `${d.moduleSlug}/${d.lessonSlug}`
  const route = `/learn/${d.moduleSlug}/${d.lessonSlug}`
  const lessonDoc = docFromFile(path.join(dirAbs, 'lesson.md'), prefix)

  const tm = lessonDoc.title.match(/^(?:Lesson\s+)?(\d+)\.(\d+):?\s*(.+)$/i)
  const number = tm ? `${tm[1]}.${tm[2]}` : ''
  const order = tm ? Number(tm[1]) * 100 + Number(tm[2]) : 9999
  const title = (tm ? tm[3] : lessonDoc.title)
    .replace(/\s*\(Q\d+\)\s*/, '')
    .replace(/`/g, '')
    .trim()
  const headText = readText(path.join(dirAbs, 'lesson.md')).split('\n').slice(0, 10).join('\n')
  const q = (headText.match(/\(Q(\d+)\)/) || [])[1]
  const header = lessonDoc.blocks.find((b) => b.t === 'callout')
  const headerText = header ? header.c.map(blockText).join('\n') : ''
  const qText =
    (headerText.match(/Interview question \(Q\d+\):\s*["“]?([\s\S]+?)["”]?(?:\n|$)/) || [])[1] || null
  const rt = headerText.match(/Reading time:\s*(?:about\s*)?(\d+)/i)
  const words = wordCount(lessonDoc.blocks)
  const readingMinutes = rt ? Number(rt[1]) : Math.max(3, Math.round(words / 200))

  const secs = sections(lessonDoc.blocks)
  const objSec = secs.find((s) => /what you will be able to do/i.test(s.title))
  const objectives = objSec
    ? objSec.blocks
        .filter((b) => b.t === 'list')
        .flatMap((l) => l.items.map((i) => i.c.map(blockText).join(' ')))
    : []
  const sumSec = secs.find((s) => /summary/i.test(s.title))
  const summary = sumSec
    ? sumSec.blocks.find((b) => b.t === 'p')
      ? blockText(sumSec.blocks.find((b) => b.t === 'p'))
      : ''
    : ''
  const firstPara = lessonDoc.blocks.find((b) => b.t === 'p')
  const blurb = (summary || (firstPara ? blockText(firstPara) : '')).replace(/\s+/g, ' ').trim()

  // Self-tests become flashcards.
  for (const b of lessonDoc.blocks) {
    if (b.t !== 'selftest') continue
    for (const it of b.items) {
      flashcards.push({
        id: `st-${hash(id + inlineText(it.q))}`,
        deck: id,
        source: 'self-test',
        q: it.q,
        a: it.a,
      })
    }
  }

  // Interview prep.
  let prep = null
  const prepPath = path.join(dirAbs, 'interview-prep.md')
  if (fs.existsSync(prepPath)) {
    const doc = docFromFile(prepPath, prefix)
    const ps = sections(doc.blocks)
    // Answer variants shown as tabs: 30-second, narrated, 60-second template, Answer A/B/C.
    const VARIANT = /30[- ]second|narrated answer|^template:|^answer [a-c]:/i
    const variantLabel = (t) => {
      const sec = (t.match(/(\d+)\s*seconds/i) || [])[1]
      if (/30[- ]second/i.test(t)) return /know it/i.test(t) ? '30 s explanation' : '30 s'
      if (/narrated/i.test(t)) return sec ? `Narrated · ~${sec} s` : 'Narrated'
      if (/^template: 60/i.test(t)) return '60 s template'
      if (/^template:/i.test(t)) return t.replace(/^template:\s*/i, '').replace(/^if /i, 'If ')
      const ab = t.match(/^answer ([a-c]):\s*(.*)$/i)
      if (ab) return `${ab[1].toUpperCase()} · ${ab[2].replace(/\s*\(.*\)\s*$/, '')}`
      return t
    }
    const variants = []
    const followups = []
    const rest = []
    for (const s of ps) {
      if (s.title && VARIANT.test(s.title)) {
        const table = s.blocks.find((b) => b.t === 'table' && b.head.length >= 2)
        const beats = table
          ? table.rows.map((r) => ({ beat: r[0] || [], say: r[1] || [], delivery: r[2] || [] }))
          : []
        const secMatch = s.title.match(/(\d+)\s*seconds/i)
        variants.push({
          id: s.id,
          label: variantLabel(s.title),
          title: s.title,
          seconds: secMatch ? Number(secMatch[1]) : /30[- ]second/i.test(s.title) ? 30 : null,
          beats,
          blocks: s.blocks.filter((b) => b !== table && b.t !== 'hr'),
        })
        continue
      }
      const { items, rest: r } = extractQA(s.blocks)
      if (s.heading) rest.push(s.heading)
      if (items.length) {
        followups.push(...items)
        rest.push({ t: 'qa', items })
      }
      rest.push(...r)
    }
    for (const f of followups) {
      flashcards.push({
        id: `fu-${hash(id + inlineText(f.q))}`,
        deck: id,
        source: 'follow-up',
        q: f.q,
        a: f.a,
      })
    }
    const short = variants.find((v) => /^30 s/.test(v.label)) || variants[0] || null
    prep = { title: doc.title, variants, followups, blocks: rest.filter(Boolean) }
    if (short) shortAnswers[id] = short.blocks
  }

  let cheat = null
  const cheatPath = path.join(dirAbs, 'cheatsheet.md')
  if (fs.existsSync(cheatPath)) cheat = docFromFile(cheatPath, prefix)

  const meta = {
    id,
    module: d.moduleSlug,
    slug: d.lessonSlug,
    number,
    order,
    title,
    question: q ? Number(q) : null,
    questionText: qText,
    readingMinutes,
    words,
    blurb,
    objectives,
    toc: toc(lessonDoc.blocks),
    hasPrep: !!prep,
    hasCheat: !!cheat,
    diagrams: lessonDoc.blocks.filter((b) => b.t === 'figure').length,
    selfTests: lessonDoc.blocks.filter((b) => b.t === 'selftest').reduce((n, b) => n + b.items.length, 0),
  }
  lessonsMeta.push({ ...meta, modDir: d.modDir })

  fs.writeFileSync(
    path.join(outDir, 'lessons', `${d.moduleSlug}--${d.lessonSlug}.json`),
    JSON.stringify({ meta, lesson: { blocks: lessonDoc.blocks }, prep, cheat }),
  )

  // Search documents: one per H2 section of each tab.
  const addSearch = (kind, blocks, tab, docTitle) => {
    for (const s of sections(blocks)) {
      const text = s.blocks.map(blockText).join('\n').replace(/\s+/g, ' ').trim()
      if (!text && !s.title) continue
      const tabQ = tab ? `?tab=${tab}` : ''
      searchDocs.push({
        id: `${kind}:${id}:${s.id || 'top'}`,
        kind,
        title: `${number} ${title}`.trim(),
        heading: s.title || docTitle,
        text,
        url: `${route}${tabQ}${s.id ? '#' + s.id : ''}`,
        excerpt: text.slice(0, 180),
      })
    }
  }
  addSearch('lesson', lessonDoc.blocks, '', 'Lesson')
  if (prep) addSearch('interview', prep.blocks, 'interview', 'Interview answer')
  if (cheat) addSearch('cheatsheet', cheat.blocks, 'cheatsheet', 'Cheat sheet')
}

lessonsMeta.sort((a, b) => a.order - b.order)

const modules = Object.entries(MODULES).map(([dir, name], i) => ({
  id: stripNumber(dir),
  number: i + 1,
  title: name,
  lessons: lessonsMeta.filter((l) => l.modDir === dir).map((l) => l.id),
}))

// ---------- guides (roadmap, case studies, cheat sheets, mock interviews, about) ----------
const guidesMeta = []
const guideDocs = {}
for (const g of guideFiles) {
  const abs = path.join(src, g.dir, g.file)
  const doc = docFromFile(
    abs,
    `guides/${g.group}`,
    g.file === 'README.md' ? { dropSections: README_DROP } : {},
  )
  const titleMatch = doc.title.match(/^(?:Case Study|Mock Interview)\s+(\d+):\s*(.+)$/i)
  const title = (titleMatch ? titleMatch[2] : doc.title).replace(/`/g, '')
  const firstPara = doc.blocks.find((b) => b.t === 'p')
  const meta = {
    id: `${g.group}/${g.slug}`,
    group: g.group,
    slug: g.slug,
    title,
    order: Number((g.file.match(/^(\d+)/) || [0, 99])[1]),
    blurb: firstPara ? blockText(firstPara).replace(/\s+/g, ' ').slice(0, 220) : '',
    words: wordCount(doc.blocks),
  }
  guidesMeta.push(meta)
  guideDocs[meta.id] = doc
  fs.writeFileSync(
    path.join(outDir, 'guides', `${g.group}--${g.slug}.json`),
    JSON.stringify({ meta, doc: { blocks: doc.blocks } }),
  )
  for (const s of sections(doc.blocks)) {
    const text = s.blocks.map(blockText).join('\n').replace(/\s+/g, ' ').trim()
    if (!text) continue
    searchDocs.push({
      id: `guide:${meta.id}:${s.id || 'top'}`,
      kind: 'guide',
      title,
      heading: s.title || title,
      text,
      url: `/guides/${meta.id}${s.id ? '#' + s.id : ''}`,
      excerpt: text.slice(0, 180),
    })
  }
}
guidesMeta.sort((a, b) => a.group.localeCompare(b.group) || a.order - b.order)

// ---------- command library ----------
// Each file starts with a front-matter block (between --- lines) of simple `key: value` pairs.
// Lists (related, lessons, aliases, tags) are comma separated. The body is ordinary lesson Markdown;
// the "## Examples" section's "### title" + code block pairs also feed the cheat sheets.
fs.mkdirSync(path.join(outDir, 'commands'), { recursive: true })
const LIST_KEYS = new Set(['related', 'lessons', 'aliases', 'tags'])
const commandIndex = []
for (const e of commandFiles) {
  const abs = path.join(src, 'commands', e.name)
  const raw = readText(abs)
  const fm = raw.match(/^---\n([\s\S]*?)\n---\n/)
  if (!fm) throw new Error(`commands/${e.name}: missing front matter`)
  const meta = {}
  for (const line of fm[1].split('\n')) {
    const m = line.match(/^([a-zA-Z]+):\s*(.*)$/)
    if (!m) continue
    const v = m[2].trim().replace(/^["']|["']$/g, '')
    meta[m[1]] = LIST_KEYS.has(m[1])
      ? v
          .split(',')
          .map((x) => x.trim())
          .filter(Boolean)
      : v
  }
  const name = meta.name || e.name.replace(/\.md$/, '')
  const tree = parse(raw.slice(fm[0].length))
  const ctx = makeCtx(abs, 'commands')
  const blocks = convertBlocks(tree.children, ctx)
  const exSec = sections(blocks).find((x) => /^examples?$/i.test(x.title.trim()))
  const examples = []
  if (exSec) {
    let title = ''
    for (const b of exSec.blocks) {
      if (b.t === 'heading' && b.depth === 3) title = inlineText(b.c).trim()
      else if (b.t === 'code' && title) {
        examples.push({ title, code: b.v })
        title = ''
      }
    }
  }
  const entry = {
    name,
    category: meta.category || 'Other',
    summary: meta.summary || '',
    synopsis: meta.synopsis || '',
    level: meta.level || 'beginner',
    package: meta.package || '',
    related: meta.related || [],
    lessons: (meta.lessons || []).filter((id) =>
      lessonDirs.some((d) => `${d.moduleSlug}/${d.lessonSlug}` === id),
    ),
    aliases: meta.aliases || [],
    tags: meta.tags || [],
    examples,
  }
  commandIndex.push(entry)
  fs.writeFileSync(path.join(outDir, 'commands', `${name}.json`), JSON.stringify({ meta: entry, blocks }))
  const text = blocks.map(blockText).join('\n').replace(/\s+/g, ' ').trim()
  searchDocs.push({
    id: `command:${name}`,
    kind: 'command',
    title: name,
    heading: entry.summary || name,
    text: `${entry.synopsis} ${entry.aliases.join(' ')} ${text}`,
    url: `/commands/${name}`,
    excerpt: entry.summary.slice(0, 180),
  })
}
commandIndex.sort((a, b) => a.category.localeCompare(b.category) || a.name.localeCompare(b.name))
fs.writeFileSync(path.join(outDir, 'commands-index.json'), JSON.stringify(commandIndex))

// ---------- practice data ----------
const lessonByNumber = new Map(lessonsMeta.map((l) => [l.number, l.id]))
const mocks = []

const mockFull = guideDocs['mock-interviews/full-run-original-order']
if (mockFull) {
  const table = mockFull.blocks.find((b) => b.t === 'table' && b.head.length >= 4)
  const checklists = new Map()
  for (const b of mockFull.blocks) {
    if (b.t !== 'p') continue
    const txt = inlineText(b.c)
    const m = txt.match(/^Q(\d+)\s*\(([^)]*)\):\s*([\s\S]+)$/)
    if (!m) continue
    const items = m[3]
      .split(/\[ \]/)
      .map((s) => s.trim())
      .filter(Boolean)
    checklists.set(Number(m[1]), { topic: m[2], items })
  }
  const intro = []
  for (const b of mockFull.blocks) {
    if (b.t === 'heading' && b.depth === 2) break
    intro.push(b)
  }
  mocks.push({
    id: 'full-run',
    kind: 'full-run',
    title: 'The full run, in the original order',
    intro,
    questions: (table ? table.rows : []).map((r) => {
      const n = Number(inlineText(r[0] || []))
      const secs = Number((inlineText(r[2] || []).match(/\d+/) || [60])[0])
      const lessonNumber = inlineText(r[3] || []).trim()
      const lessonId = lessonByNumber.get(lessonNumber) || null
      const cl = checklists.get(n)
      return {
        n,
        q: r[1] || [],
        seconds: secs,
        lessonNumber,
        lessonId,
        topic: cl ? cl.topic : '',
        checklist: cl ? cl.items : [],
      }
    }),
  })
}

const mockRapid = guideDocs['mock-interviews/rapid-fire']
const rapidGroups = []
if (mockRapid) {
  for (const s of sections(mockRapid.blocks)) {
    const table = s.blocks.find((b) => b.t === 'table')
    if (!table || !s.title) continue
    const rows = table.rows.map((r) => ({
      id: `rf-${hash(s.title + inlineText(r[0] || []))}`,
      q: r[0] || [],
      a: r[1] || [],
    }))
    rapidGroups.push({ id: hash(s.title), title: s.title, rows })
    for (const r of rows) {
      flashcards.push({
        id: r.id,
        deck: `rapid-fire/${s.title}`,
        source: 'rapid-fire',
        q: r.q,
        a: [{ t: 'p', c: r.a }],
      })
    }
  }
  mocks.push({ id: 'rapid-fire', kind: 'rapid-fire', title: 'Rapid-fire round', groups: rapidGroups })
}

const mockDrill = guideDocs['mock-interviews/follow-up-drill']
if (mockDrill) {
  const chains = []
  for (const s of sections(mockDrill.blocks)) {
    const list = s.blocks.find((b) => b.t === 'list' && b.ordered)
    if (!list || !s.title) continue
    const steps = list.items.map((it) => {
      const p = it.c.find((b) => b.t === 'p')
      const c = p ? p.c : []
      const hintNode = [...c].reverse().find((n) => n.t === 'em')
      const hint = hintNode
        ? inlineText(hintNode.c)
            .replace(/^\(|\)$/g, '')
            .trim()
        : null
      const q = c.filter((n) => n !== hintNode)
      return { q, hint }
    })
    const lessonsLine = s.blocks
      .map(blockText)
      .join('\n')
      .match(/Lessons?:\s*([\d.,\s]+)/)
    const lessons = lessonsLine
      ? lessonsLine[1]
          .split(/[,\s]+/)
          .map((x) => x.replace(/\.$/, ''))
          .filter(Boolean)
          .map((num) => lessonByNumber.get(num))
          .filter(Boolean)
      : []
    chains.push({ id: hash(s.title), title: s.title, steps, lessons })
  }
  mocks.push({ id: 'follow-up-drill', kind: 'drill', title: 'The follow-up drill', chains })
}

// ---------- search index ----------
const SEARCH_OPTIONS = {
  fields: ['title', 'heading', 'text'],
  storeFields: ['title', 'heading', 'url', 'kind', 'excerpt'],
}
const mini = new MiniSearch(SEARCH_OPTIONS)
mini.addAll(searchDocs)

// ---------- lab catalogue ----------
// The catalogue (title, lesson, minutes...) ships with the first page; the full lab definitions in
// src/labs/data/*.ts load only on lab pages. Reading `export const meta = {...}` as text keeps the
// two apart (src/labs/catalog.test.ts checks this file matches the real exports).
function readMetaLiteral(text) {
  const start = text.indexOf('export const meta')
  if (start === -1) return null
  const open = text.indexOf('{', start)
  let depth = 0
  let end = open
  for (let i = open; i < text.length; i++) {
    if (text[i] === '{') depth++
    else if (text[i] === '}' && --depth === 0) {
      end = i
      break
    }
  }
  const body = text.slice(open + 1, end)
  const out = {}
  const re = /(\w+):\s*(?:(['"`])((?:\\.|(?!\2)[\s\S])*?)\2|(-?\d+(?:\.\d+)?))/g
  let m
  while ((m = re.exec(body))) {
    if (m[1] in out) continue
    out[m[1]] = m[4] !== undefined ? Number(m[4]) : m[3].replace(/\\(.)/g, '$1')
  }
  return out
}
const labDataDir = path.join(root, 'src', 'labs', 'data')
const labCatalog = fs.existsSync(labDataDir)
  ? fs
      .readdirSync(labDataDir)
      .filter((f) => f.endsWith('.ts') && !f.endsWith('.test.ts'))
      .sort()
      .map((f) => readMetaLiteral(fs.readFileSync(path.join(labDataDir, f), 'utf8')))
      .filter((m) => m && m.id)
  : []

// ---------- write ----------
const manifest = {
  generatedFrom: 'content',
  modules,
  lessons: lessonsMeta.map(({ modDir: _m, ...rest }) => rest),
  guides: guidesMeta,
  counts: {
    lessons: lessonsMeta.length,
    guides: guidesMeta.length,
    diagrams: diagramCount,
    flashcards: flashcards.length,
    searchDocs: searchDocs.length,
    commands: commandIndex.length,
  },
}
fs.writeFileSync(path.join(outDir, 'manifest.json'), JSON.stringify(manifest))
// A slim manifest for the first page load: no blurbs, objectives or tables of contents.
const CORE_KEYS = [
  'id',
  'module',
  'slug',
  'number',
  'order',
  'title',
  'question',
  'readingMinutes',
  'hasPrep',
  'hasCheat',
  'diagrams',
  'selfTests',
]
const core = {
  ...manifest,
  lessons: manifest.lessons.map((l) => Object.fromEntries(CORE_KEYS.map((k) => [k, l[k]]))),
  guides: manifest.guides.map(({ blurb: _b, words: _w, ...g }) => g),
}
fs.writeFileSync(path.join(outDir, 'manifest-core.json'), JSON.stringify(core))
fs.writeFileSync(path.join(outDir, 'labs-catalog.json'), JSON.stringify(labCatalog))
fs.writeFileSync(path.join(outDir, 'practice.json'), JSON.stringify({ mocks, flashcards, shortAnswers }))
fs.writeFileSync(path.join(outDir, 'search-index.json'), JSON.stringify(mini))
fs.writeFileSync(path.join(outDir, 'search-options.json'), JSON.stringify(SEARCH_OPTIONS))

console.log(
  `Content: ${lessonsMeta.length} lessons in ${modules.filter((m) => m.lessons.length).length} modules, ` +
    `${guidesMeta.length} guides, ${diagramCount} diagrams, ${flashcards.length} flashcards, ` +
    `${mocks.length} mock formats, ${searchDocs.length} search sections, ${labCatalog.length} labs, ${commandIndex.length} commands.`,
)
if (lessonsMeta.length !== 34) console.warn(`Expected 34 lessons, found ${lessonsMeta.length}`)
