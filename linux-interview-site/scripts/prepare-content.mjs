// Builds the website content from the course folder.
//
// Reads  ../linux-interview-prep   (override with CONTENT_SRC=/path)
// Writes ./content                 (generated, safe to delete)
//        ./.vitepress/sidebar.generated.json
//
// The source folder is never modified. Run: npm run prepare:content

import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
const root = path.resolve(here, '..')
const src = path.resolve(root, process.env.CONTENT_SRC || '../linux-interview-prep')
const out = path.join(root, 'content')

if (!fs.existsSync(src)) {
  console.error(`Content source not found: ${src}`)
  process.exit(1)
}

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

const QUESTIONS = [
  'Your Linux journey', 'Kernel vs shell', '300 GB on a 256 GB machine', 'LRU page tracking',
  'Environment variables', 'Shared vs static libraries', '"Permission denied" on a script', 'What is systemd',
  'stop vs disable vs mask', 'What is SSH', 'Hard link vs symlink', 'Apache vs GPL',
  'Code of conduct', 'Container vs VM', 'Cloud instance: VM or container', 'deb/rpm vs Snap/Flatpak',
  'WSL', 'Real-time kernel', 'OpenStack', 'FIPS',
]

// ---------- helpers ----------
const rel = (p) => path.relative(src, p).split(path.sep).join('/')
const read = (p) => fs.readFileSync(p, 'utf8')
function write(p, text) {
  fs.mkdirSync(path.dirname(p), { recursive: true })
  fs.writeFileSync(p, text)
}
function walk(dir, skip = new Set(['node_modules', 'tools'])) {
  const files = []
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (e.name.startsWith('.') || skip.has(e.name)) continue
    // Personal answers stay on this computer: never copy them into the public site.
    if (e.name.endsWith('.private.md')) continue
    const full = path.join(dir, e.name)
    if (e.isDirectory()) files.push(...walk(full, skip))
    else files.push(full)
  }
  return files
}
const h1 = (md) => (md.match(/^#\s+(.+)$/m) || [, ''])[1].trim()

// ---------- markdown transforms ----------
// Split markdown into fenced-code and normal segments so we never edit code.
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
    } else {
      buf.push(line)
    }
  }
  if (buf.length) parts.push({ code: inFence, text: buf.join('\n') })
  return parts
}

// Apply fn to text that is outside inline code spans.
function outsideInlineCode(text, fn) {
  return text
    .split(/(`[^`\n]*`)/g)
    .map((seg) => (seg.startsWith('`') && seg.endsWith('`') && seg.length > 1 ? seg : fn(seg)))
    .join('')
}

function fixDetails(text) {
  // One-line form: <details><summary>X</summary>Y</details>
  text = text.replace(/<details><summary>([\s\S]*?)<\/summary>([\s\S]*?)<\/details>/g, (_, s, body) => {
    return `<details>\n<summary>${s}</summary>\n\n${body.trim()}\n\n</details>`
  })
  // Backticks inside <summary> are raw HTML context: turn them into <code>.
  text = text.replace(/<summary>([\s\S]*?)<\/summary>/g, (_, s) =>
    `<summary>${s.replace(/`([^`\n]+)`/g, '<code>$1</code>')}</summary>`)
  // Make sure markdown inside details is parsed: blank line after summary and before </details>.
  text = text.replace(/<\/summary>\n(?!\n)/g, '</summary>\n\n')
  text = text.replace(/([^\n])\n<\/details>/g, '$1\n\n</details>')
  return text
}

function fixLinks(text, fileAbs) {
  return text.replace(/\]\(([^)\s]+)\)/g, (m, target) => {
    if (/^(https?:|mailto:|#)/.test(target)) return m
    const [p, hash] = target.split('#')
    let fixed = p
    if (p.endsWith('/')) {
      const dir = path.resolve(path.dirname(fileAbs), p)
      if (fs.existsSync(path.join(dir, 'lesson.md'))) fixed = p + 'lesson.md'
    }
    return `](${fixed}${hash ? '#' + hash : ''})`
  })
}

function transform(md, fileAbs) {
  return splitFences(md)
    .map((part) => {
      if (part.code) return part.text
      let t = fixDetails(part.text)
      // Keep each line of a multi-line blockquote on its own line (hard break).
      t = t.replace(/^(> [^\n]*[^\s>\n])\n(?=>\s*\S)/gm, '$1  \n')
      // Bold markers inside headings leak into permalink labels; headings are bold already.
      t = t.replace(/^(#{1,6} .*)$/gm, (h) => h.replace(/\*\*/g, ''))
      t = fixLinks(t, fileAbs)
      t = outsideInlineCode(t, (seg) =>
        seg
          .replace(/\[ \]/g, '\u2610')
          .replace(/\[x\]/gi, '\u2611')
          .replace(/\{\{/g, '&#123;&#123;')
          .replace(/\}\}/g, '&#125;&#125;'))
      return t
    })
    .join('\n')
}

// ---------- help text for the highlight and notes feature ----------
const NOTES_HELP = `
## Highlights and notes

You can mark up any lesson as you read it.

1. **Select text** on any page. A small toolbar appears.
2. **Pick a colour** to highlight it, or press **Note** to highlight it and write a note.
3. **Click a highlight** later to edit its note, change its colour or delete it. A small pencil marks highlights that have a note.
4. Press the **Notes** button (bottom right) to open your panel. It lists the highlights on this page and on every page, with search and a note for the whole page. "Go to" jumps back to the passage.
5. Turn on **Highlighter mode** in the panel if you want text to be highlighted the moment you select it.

**Where your notes live.** They are saved only in your own browser, on your own device. Nothing is uploaded and nobody else can see them. That also means they do not follow you to another browser or phone. Use **Export Markdown** for a readable copy, or **Export JSON** and **Import** to move everything to another browser. Clearing your browser data erases them, so export before you do that.
`

// ---------- copy content ----------
fs.rmSync(out, { recursive: true, force: true })
fs.mkdirSync(out, { recursive: true })

let mdCount = 0
let imgCount = 0
for (const file of walk(src)) {
  const r = rel(file)
  if (file.endsWith('.md')) {
    const target = r === 'README.md' ? 'about.md' : r
    let text = transform(read(file), file)
    if (r === 'README.md') {
      // Keep personal source-file notes and local tooling notes off the public About page.
      for (const heading of ['Source material you already had', 'Editing diagrams']) {
        text = text.replace(new RegExp(`\\n## ${heading}[\\s\\S]*?(?=\\n## |$)`), '\n')
      }
      text = text.replace(/\s*$/, '\n') + NOTES_HELP
    }
    write(path.join(out, target), text)
    mdCount++
  } else if (file.endsWith('.png') && r.includes('/diagrams/')) {
    fs.mkdirSync(path.dirname(path.join(out, r)), { recursive: true })
    fs.copyFileSync(file, path.join(out, r))
    imgCount++
  }
}

// favicon
const favicon = path.join(root, 'assets', 'favicon.svg')
if (fs.existsSync(favicon)) {
  fs.mkdirSync(path.join(out, 'public'), { recursive: true })
  fs.copyFileSync(favicon, path.join(out, 'public', 'favicon.svg'))
}

// ---------- discover topics ----------
const link = (r) => '/' + r.replace(/\.md$/, '')
const topicsByModule = {}
const qLinks = {}
for (const mod of Object.keys(MODULES)) {
  const modDir = path.join(src, mod)
  if (!fs.existsSync(modDir)) continue
  const topics = []
  for (const d of fs.readdirSync(modDir, { withFileTypes: true })) {
    if (!d.isDirectory()) continue
    const lesson = path.join(modDir, d.name, 'lesson.md')
    if (!fs.existsSync(lesson)) continue
    const md = read(lesson)
    const title = h1(md)
    const m = title.match(/^(?:Lesson\s+)?(\d+)\.(\d+):?\s*(.+)$/i)
    const head = md.split('\n').slice(0, 10).join('\n')
    const q = (head.match(/\(Q(\d+)\)/) || [])[1]
    let name = m ? m[3] : title
    name = name.replace(/\s*\(Q\d+\)\s*/, '').replace(/`/g, '').trim()
    const num = m ? `${m[1]}.${m[2]}` : ''
    const order = m ? Number(m[1]) * 100 + Number(m[2]) : 9999
    const base = `${mod}/${d.name}`
    const items = [
      { text: 'Lesson', link: link(`${base}/lesson.md`) },
      { text: 'Interview prep', link: link(`${base}/interview-prep.md`) },
      { text: 'Cheat sheet', link: link(`${base}/cheatsheet.md`) },
    ].filter((i) => fs.existsSync(path.join(src, i.link.slice(1) + '.md')))
    topics.push({
      order,
      node: { text: `${num} ${name}${q ? ` \u00b7 Q${q}` : ''}`.trim(), collapsed: true, items },
    })
    if (q) qLinks[Number(q)] = link(`${base}/lesson.md`)
  }
  topics.sort((a, b) => a.order - b.order)
  topicsByModule[mod] = topics.map((t) => t.node)
}

function listFolder(dir, strip) {
  const d = path.join(src, dir)
  if (!fs.existsSync(d)) return []
  return fs
    .readdirSync(d)
    .filter((f) => f.endsWith('.md'))
    .sort()
    .map((f) => {
      const title = h1(read(path.join(d, f)))
      const m = title.match(new RegExp(`^${strip}\\s+(\\d+):\\s*(.+)$`, 'i'))
      return { text: (m ? `${m[1]}. ${m[2]}` : title).replace(/`/g, ''), link: link(`${dir}/${f}`) }
    })
}

const roadmap = [
  { text: 'About this course', link: '/about' },
  { text: 'How to answer', link: '/00-roadmap/02-how-to-answer' },
  { text: 'The 20 real questions', link: '/00-roadmap/00-real-interview-questions' },
  { text: 'Study plan', link: '/00-roadmap/01-study-plan' },
  { text: 'Q17, Q19, Q20: "have you worked with"', link: '/00-roadmap/04-experience-questions-q17-q19-q20' },
  { text: 'Progress tracker', link: '/00-roadmap/03-progress-tracker' },
].filter((i) => i.link === '/about' || fs.existsSync(path.join(src, i.link.slice(1) + '.md')))

const sidebar = [
  { text: 'Start here', collapsed: false, items: roadmap },
  ...Object.entries(MODULES).map(([mod, name], i) => ({
    text: `${i + 1}. ${name}`,
    collapsed: true,
    items: topicsByModule[mod] || [],
  })),
  { text: 'Cheat sheets', collapsed: true, items: [
    { text: 'Master cheat sheet (all 20)', link: '/cheat-sheets/00-master-cheatsheet' },
    { text: 'Commands cheat sheet', link: '/cheat-sheets/01-commands-cheatsheet' },
  ] },
  { text: 'Case studies', collapsed: true, items: listFolder('case-studies', 'Case Study') },
  { text: 'Mock interviews', collapsed: true, items: listFolder('mock-interviews', 'Mock Interview') },
  { text: 'Teaching skill for other chats', link: '/SKILL-linux-teacher' },
].filter((s) => !s.items || s.items.length)

write(path.join(root, '.vitepress', 'sidebar.generated.json'), JSON.stringify(sidebar, null, 2))

// ---------- home page ----------
const firstCase = (listFolder('case-studies', 'Case Study')[0] || {}).link || '/about'
const firstMock = (listFolder('mock-interviews', 'Mock Interview')[0] || {}).link || '/about'
const Y = (v) => JSON.stringify(v)
const qTable = QUESTIONS.map((q, i) => `| ${i + 1} | ${qLinks[i + 1] ? `[${q}](${qLinks[i + 1]})` : q} |`).join('\n')

const home = `---
layout: home
title: ${Y('Linux Interview Prep')}
hero:
  name: ${Y('Linux Interview Prep')}
  text: ${Y('Learn it as if a teacher were sitting next to you')}
  tagline: ${Y('20 real interview questions explained from first principles, with diagrams, spoken-answer scripts, cheat sheets, case studies and mock interviews. Built for a theory-only Linux and Ubuntu interview.')}
  actions:
    - theme: brand
      text: ${Y('Start with Question 2')}
      link: ${qLinks[2] || '/about'}
    - theme: alt
      text: ${Y('See the 20 real questions')}
      link: /00-roadmap/00-real-interview-questions
    - theme: alt
      text: ${Y('How to answer')}
      link: /00-roadmap/02-how-to-answer
features:
  - icon: "\u{1F9D1}\u200D\u{1F3EB}"
    title: ${Y('Teacher-style lessons')}
    details: ${Y('Each topic starts with a story you can picture, then the real mechanism, a worked example and the common misconceptions.')}
    link: ${qLinks[3] || '/about'}
    linkText: ${Y('Read the memory lesson')}
  - icon: "\u{1F5E3}\uFE0F"
    title: ${Y('Learn how to say it')}
    details: ${Y('Every answer comes with a beat-by-beat script showing what to say, what to stress, and the hook that leads the interviewer to the next question.')}
    link: /00-roadmap/02-how-to-answer
    linkText: ${Y('See the answer shapes')}
  - icon: "\u{1F501}"
    title: ${Y('Follow-ups and traps')}
    details: ${Y('Ten or more follow-up questions per topic, with crisp answers and the mistakes that cost points.')}
    link: ${qLinks[9] ? qLinks[9].replace('lesson', 'interview-prep') : '/about'}
    linkText: ${Y('Try stop, disable, mask')}
  - icon: "\u{1F5BC}\uFE0F"
    title: ${Y('Diagrams that explain')}
    details: ${Y('Over fifty diagrams: page tables, the boot chain, symlinks, namespaces, the SSH handshake and more. Click an image to enlarge it.')}
    link: ${qLinks[10] || '/about'}
    linkText: ${Y('Explore the SSH lesson')}
  - icon: "\u{1F9EA}"
    title: ${Y('Case studies')}
    details: ${Y('Six scenario walk-throughs that pull several lessons together, the way real interview questions do.')}
    link: ${firstCase}
    linkText: ${Y('Open the first case')}
  - icon: "\u{1F3AF}"
    title: ${Y('Mock interviews')}
    details: ${Y('A full run of the 20 real questions with a scoring sheet, a rapid-fire round, and an escalating follow-up drill.')}
    link: ${firstMock}
    linkText: ${Y('Start a mock')}
  - icon: "\u{1F58D}\uFE0F"
    title: ${Y('Highlight and take notes')}
    details: ${Y('Select any text to highlight it in five colours and attach a note. Everything is saved in your own browser, and you can export it as Markdown.')}
    link: /about#highlights-and-notes
    linkText: ${Y('See how it works')}
  - icon: "\u{1F50E}"
    title: ${Y('Search everything')}
    details: ${Y('Press Ctrl+K or Cmd+K to search every lesson, cheat sheet and mock interview. Your own highlights and notes have a separate search in the Notes panel.')}
---

## The 20 real questions

| # | Topic |
|---|---|
${qTable}

## How to study each topic

1. **Read** the lesson once, slowly.
2. **Close it** and explain the topic aloud.
3. **Practise the narration**, the "Tell it like this" script.
4. **Drill the follow-ups** on the Interview prep page, then review the Cheat sheet.
5. **Revise** from the [master cheat sheet](/cheat-sheets/00-master-cheatsheet), and learn the commands from the [commands cheat sheet](/cheat-sheets/01-commands-cheatsheet).
6. **Mark it up** as you go: [highlight the lines you keep forgetting and add a note](/about#highlights-and-notes), then review them all from the Notes button.

*Honesty note: for the three "have you worked with..." questions (WSL, OpenStack, FIPS) and your own journey, the lessons give you knowledge. They never claim experience on your behalf.*
`
write(path.join(out, 'index.md'), home)

console.log(`Prepared ${mdCount} markdown files and ${imgCount} diagrams into ${path.relative(root, out)}/`)
console.log(`Sidebar sections: ${sidebar.length}`)
