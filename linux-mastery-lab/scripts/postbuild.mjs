// After `vite build`:
//  * writes dist/<route>/index.html for every known route, each with its own <title>, description
//    and Open Graph tags, so deep links work on static hosts and crawlers see real metadata;
//  * writes dist/404.html (the app shell) so unknown paths still load the SPA on GitHub Pages;
//  * writes sitemap.xml and a robots.txt Sitemap line when the site URL is known: SITE_URL
//    (e.g. SITE_URL=https://example.com/), or on Vercel the production domain it provides.

import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const dist = path.join(root, 'dist')
const vercelUrl = process.env.VERCEL_PROJECT_PRODUCTION_URL
  ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}/`
  : ''
const SITE_URL = (process.env.SITE_URL || vercelUrl).replace(/\/?$/, '/')
const hasSite = SITE_URL !== '/'

const shell = fs.readFileSync(path.join(dist, 'index.html'), 'utf8')
const BASE = process.env.BASE ?? '/'

// ---------- per-route preloads (from Vite's build manifest) ----------
// A deep link would otherwise fetch the app, then the route's code, then its data, one after the
// other. Preloading the route's own chunks and the text fonts lets them download in parallel.
const manifestFile = path.join(dist, '.vite', 'manifest.json')
const viteManifest = fs.existsSync(manifestFile) ? JSON.parse(fs.readFileSync(manifestFile, 'utf8')) : {}
if (!fs.existsSync(manifestFile))
  console.warn('postbuild: no build manifest (run vite build first); route preloads skipped.')
function chunkFiles(srcKeys) {
  const seen = new Set()
  const files = []
  const visit = (key) => {
    const e = viteManifest[key]
    if (!e || seen.has(key) || e.isEntry) return
    seen.add(key)
    files.push(e.file)
    for (const imp of e.imports ?? []) visit(imp)
  }
  srcKeys.forEach(visit)
  return files
}
const fonts = fs.existsSync(path.join(dist, 'assets'))
  ? fs
      .readdirSync(path.join(dist, 'assets'))
      .filter((f) => /^ubuntu-sans-latin-wght-normal-.*\.woff2$/.test(f))
  : []
function preloadTags(srcKeys) {
  const js = chunkFiles(srcKeys).map((f) => `<link rel="modulepreload" crossorigin href="${BASE}${f}" />`)
  const font = fonts.map(
    (f) => `<link rel="preload" as="font" type="font/woff2" crossorigin href="${BASE}assets/${f}" />`,
  )
  return [...font, ...js].join('\n    ')
}
function routeSources(route) {
  let m
  if ((m = route.match(/^\/learn\/([^/]+)\/([^/]+)$/)))
    return ['src/pages/LessonPage.tsx', `src/generated/lessons/${m[1]}--${m[2]}.json`]
  if (route === '/learn' || /^\/learn\/[^/]+$/.test(route)) return ['src/pages/LibraryPage.tsx']
  if ((m = route.match(/^\/guides\/([^/]+)\/([^/]+)$/)))
    return ['src/pages/GuidePage.tsx', `src/generated/guides/${m[1]}--${m[2]}.json`]
  if ((m = route.match(/^\/simulators\/([^/]+)$/)))
    return ['src/pages/SimulatorPage.tsx', `src/simulators/${m[1]}/index.tsx`]
  if ((m = route.match(/^\/labs\/([^/]+)$/))) return ['src/pages/LabPage.tsx', `src/labs/data/${m[1]}.ts`]
  if ((m = route.match(/^\/commands\/([^/]+)$/)))
    return ['src/pages/CommandPage.tsx', `src/generated/commands/${m[1]}.json`]
  if (route.startsWith('/cheatsheets')) return ['src/pages/CheatSheetsPage.tsx']
  const pages = {
    '/guides': 'GuidesPage',
    '/simulators': 'SimulatorsPage',
    '/labs': 'LabsPage',
    '/practice': 'PracticePage',
    '/practice/flashcards': 'FlashcardsPage',
    '/practice/quiz': 'QuizPage',
    '/dashboard': 'DashboardPage',
    '/notes': 'NotesPage',
    '/about': 'AboutPage',
    '/commands': 'CommandsPage',
    '/playground': 'PlaygroundPage',
  }
  if (route.startsWith('/practice/mock/')) return ['src/pages/MockPage.tsx']
  return pages[route] ? [`src/pages/${pages[route]}.tsx`] : []
}
const manifest = JSON.parse(fs.readFileSync(path.join(root, 'src/generated/manifest.json'), 'utf8'))
const commandIndex = JSON.parse(fs.readFileSync(path.join(root, 'src/generated/commands-index.json'), 'utf8'))
// Same as slugify() in src/features/commands/categories.ts
const slugify = (s) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')

/** Read string fields of `export const meta = { ... }` from a TS source without executing it. */
function readMeta(file) {
  const src = fs.readFileSync(file, 'utf8')
  const start = src.indexOf('export const meta')
  if (start === -1) return null
  const open = src.indexOf('{', start)
  let depth = 0
  let end = open
  for (let i = open; i < src.length; i++) {
    if (src[i] === '{') depth++
    else if (src[i] === '}' && --depth === 0) {
      end = i
      break
    }
  }
  const body = src.slice(open, end + 1)
  const out = {}
  const re = /(\w+):\s*(['"`])((?:\\.|(?!\2)[\s\S])*?)\2/g
  let m
  while ((m = re.exec(body)))
    if (!(m[1] in out)) out[m[1]] = m[3].replace(/\\(.)/g, '$1').replace(/\s+/g, ' ')
  return out
}

const listMetas = (dir, file) =>
  fs.existsSync(dir)
    ? fs
        .readdirSync(dir)
        .map((d) => (file ? path.join(dir, d, file) : path.join(dir, d)))
        .filter((f) => fs.existsSync(f) && f.endsWith('.ts') && !f.endsWith('.test.ts'))
        .map(readMeta)
        .filter((m) => m && m.id)
    : []

const sims = listMetas(path.join(root, 'src/simulators'), 'meta.ts')
const labs = listMetas(path.join(root, 'src/labs/data'))

const clip = (s, n = 158) => (s.length > n ? s.slice(0, n - 1).replace(/\s+\S*$/, '') + '…' : s)
const routes = [
  [
    '/',
    'Linux Mastery Lab: learn Linux by doing',
    'Learn Linux and operating-system engineering through clear lessons, animated simulators and hands-on labs in a simulated shell.',
  ],
  [
    '/learn',
    'Library · Linux Mastery Lab',
    'All ten modules and 34 lessons of the Linux learning path, from the kernel and boot process to systemd, SSH, containers and FIPS.',
  ],
  ['/guides', 'Guides · Linux Mastery Lab', 'Roadmap, case studies, cheat sheets and mock interviews.'],
  [
    '/simulators',
    'Simulators · Linux Mastery Lab',
    'Animated, step-through simulators of paging, page replacement, permissions, links, systemd, real-time latency and more.',
  ],
  ['/labs', 'Labs · Linux Mastery Lab', 'Hands-on labs and incident scenarios in a simulated Linux shell.'],
  [
    '/practice',
    'Practice · Linux Mastery Lab',
    'Timed mock interviews, spaced-repetition flashcards and quizzes.',
  ],
  [
    '/practice/flashcards',
    'Flashcards · Linux Mastery Lab',
    'Spaced-repetition review of every self-test and follow-up question.',
  ],
  [
    '/practice/quiz',
    'Quizzes · Linux Mastery Lab',
    'Multiple-choice checks built from the rapid-fire round.',
  ],
  [
    '/practice/mock/full-run',
    'Mock interview: the full run · Linux Mastery Lab',
    'The 20 real questions with a timer and the scoring checklist.',
  ],
  [
    '/practice/mock/rapid-fire',
    'Mock interview: rapid fire · Linux Mastery Lab',
    'Short questions, ten seconds each.',
  ],
  [
    '/practice/mock/follow-up-drill',
    'Mock interview: follow-up drill · Linux Mastery Lab',
    'Chains of follow-up questions, the way interviewers dig.',
  ],
  [
    '/dashboard',
    'Progress · Linux Mastery Lab',
    'Your progress, streak and achievements, stored only in this browser.',
  ],
  ['/notes', 'Notes and bookmarks · Linux Mastery Lab', 'Your highlights, notes and bookmarks.'],
  [
    '/commands',
    'Linux commands, explained · Linux Mastery Lab',
    `${commandIndex.length} Linux commands explained like a teacher would: what each is for, the options you will use, worked examples, common mistakes, and a terminal to try them.`,
  ],
  [
    '/cheatsheets',
    'Cheat sheets · Linux Mastery Lab',
    'Every Linux cheat sheet in one place: commands by category and every topic, searchable, copyable and printable.',
  ],
  [
    '/playground',
    'Terminal playground · Linux Mastery Lab',
    'A simulated Ubuntu terminal in your browser: practise Linux commands safely, then reset.',
  ],
  ...commandIndex.map((c) => [
    `/commands/${c.name}`,
    `${c.name}: ${c.summary.replace(/\.$/, '')} · Linux Mastery Lab`,
    clip(`${c.summary} Usage: ${c.synopsis}. Examples, common mistakes and a terminal to try it.`),
  ]),
  ...manifest.lessons.map((l) => [
    `/cheatsheets/topic-${l.module}--${l.slug}`,
    `Cheat sheet: ${l.number} ${l.title} · Linux Mastery Lab`,
    `One-page cheat sheet for lesson ${l.number}, ${l.title}: the key ideas and commands, printable.`,
  ]),
  [
    '/cheatsheets/master',
    'Master cheat sheet · Linux Mastery Lab',
    'Every interview topic on one page: the answer in one line and the facts behind it.',
  ],
  [
    '/cheatsheets/commands',
    'Commands cheat sheet · Linux Mastery Lab',
    'The long Linux commands reference, on one printable page.',
  ],
  ...[...new Set(commandIndex.map((c) => c.category))].map((cat) => [
    `/cheatsheets/cmd-${slugify(cat)}`,
    `${cat} cheat sheet · Linux Mastery Lab`,
    `Printable cheat sheet: ${cat.toLowerCase()}, as task and command pairs you can copy.`,
  ]),
  [
    '/about',
    'About · Linux Mastery Lab',
    'How the site is built, what is simulated, how accuracy is checked, and where your data lives.',
  ],
  ...manifest.lessons.map((l) => [
    `/learn/${l.module}/${l.slug}`,
    `${l.number} ${l.title} · Linux Mastery Lab`,
    clip(l.questionText ? `Interview question: “${l.questionText}” ${l.blurb}` : l.blurb),
  ]),
  ...manifest.guides.map((g) => [
    `/guides/${g.group}/${g.slug}`,
    `${g.title} · Linux Mastery Lab`,
    clip(g.blurb),
  ]),
  ...sims.map((s) => [
    `/simulators/${s.id}`,
    `${s.title} (simulator) · Linux Mastery Lab`,
    clip(s.summary || ''),
  ]),
  ...labs.map((l) => [`/labs/${l.id}`, `${l.title} (lab) · Linux Mastery Lab`, clip(l.objective || '')]),
]

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;')
function page(route, title, desc) {
  const url = hasSite ? SITE_URL + route.replace(/^\//, '') : ''
  const extra = [
    `<meta property="og:type" content="website" />`,
    `<meta property="og:site_name" content="Linux Mastery Lab" />`,
    `<meta property="og:title" content="${esc(title)}" />`,
    `<meta property="og:description" content="${esc(desc)}" />`,
    ...(url
      ? [`<link rel="canonical" href="${esc(url)}" />`, `<meta property="og:url" content="${esc(url)}" />`]
      : []),
  ].join('\n    ')
  const pre = preloadTags(routeSources(route))
  return shell
    .replace('</head>', pre ? `    ${pre}\n  </head>` : '</head>')
    .replace(/<title>[\s\S]*?<\/title>/, `<title>${esc(title)}</title>`)
    .replace(
      /<meta\s+name="description"[\s\S]*?\/>/,
      `<meta name="description" content="${esc(desc)}" />\n    ${extra}`,
    )
}

let written = 0
for (const [route, title, desc] of routes) {
  const html = page(route, title, desc || 'Linux Mastery Lab')
  if (route === '/') {
    fs.writeFileSync(path.join(dist, 'index.html'), html)
  } else {
    // Both forms: /x/index.html for hosts that map /x/ to a folder (GitHub Pages), and /x.html for
    // hosts that serve extensionless URLs from .html files (Vercel cleanUrls, vite preview).
    fs.mkdirSync(path.join(dist, route), { recursive: true })
    fs.writeFileSync(path.join(dist, route, 'index.html'), html)
    fs.writeFileSync(path.join(dist, `${route}.html`), html)
  }
  written++
}
fs.writeFileSync(
  path.join(dist, '404.html'),
  page('/404', 'Page not found · Linux Mastery Lab', 'This page does not exist.').replace(
    '<head>',
    '<head>\n    <meta name="robots" content="noindex" />',
  ),
)

if (hasSite) {
  const urls = routes
    .map(([r]) => `  <url><loc>${esc(SITE_URL + r.replace(/^\//, ''))}</loc></url>`)
    .join('\n')
  fs.writeFileSync(
    path.join(dist, 'sitemap.xml'),
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`,
  )
  fs.appendFileSync(path.join(dist, 'robots.txt'), `Sitemap: ${SITE_URL}sitemap.xml\n`)
}

// The manifest has served its purpose; do not publish it.
fs.rmSync(path.join(dist, '.vite'), { recursive: true, force: true })

console.log(
  `postbuild: ${written} route pages (${sims.length} simulators, ${labs.length} labs), 404.html${hasSite ? ', sitemap.xml' : ''}.`,
)
