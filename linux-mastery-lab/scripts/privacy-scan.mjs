// Privacy scan over source and build output. Exits 1 on any hit.
//
// What it looks for:
//  1. Private terms you supply (never committed):
//       - env PRIVATE_TERMS_REGEX='term1|term2', and/or
//       - privacy-terms.local.txt (one regex per line, git-ignored)
//  2. Identity of this machine, read at run time so it is never written into the repo:
//       OS user name, home directory, git user.name and user.email.
//  3. Generic personal data: email addresses, phone numbers.
//  4. Leaks of private sources: "*.private.md", "the-final-answers", .docx/.pdf/.jpg/.jpeg names,
//     and absolute paths such as /Users/<name>/ or /home/<name>/.
//
// Scanned: src/, scripts/, public/, docs/, e2e/, tests/, backend/ (if present), index.html,
// README.md and dist/ (if built). node_modules, .venv and binary files are skipped.

import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { execSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const TARGETS = [
  'content',
  'src',
  'scripts',
  'public',
  'docs',
  'e2e',
  'tests',
  'backend',
  'deploy',
  'index.html',
  'README.md',
  'dist',
]
const SKIP_DIRS = new Set(['node_modules', '.venv', '__pycache__', '.pytest_cache', '.git'])
const BINARY = /\.(png|woff2?|ttf|otf|ico|gif|webp|avif|zip|gz)$/i
const SELF = path.join(root, 'scripts', 'privacy-scan.mjs')

const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
const git = (k) => {
  try {
    return execSync(`git config --get ${k}`, { cwd: root, stdio: ['ignore', 'pipe', 'ignore'] })
      .toString()
      .trim()
  } catch {
    return ''
  }
}

const rules = []
const add = (name, re, only) => rules.push({ name, re, only })

// 1. user-supplied private terms
const userTerms = []
if (process.env.PRIVATE_TERMS_REGEX) userTerms.push(process.env.PRIVATE_TERMS_REGEX)
const localFile = path.join(root, 'privacy-terms.local.txt')
if (fs.existsSync(localFile)) {
  for (const line of fs.readFileSync(localFile, 'utf8').split('\n')) {
    const t = line.trim()
    if (t && !t.startsWith('#')) userTerms.push(t)
  }
}
for (const t of userTerms) add('private term', new RegExp(t, 'i'))

// 2. machine identity (computed, never stored)
const user = os.userInfo().username
const home = os.homedir()
const gitName = git('user.name')
const gitEmail = git('user.email')
if (user && user.length > 2) add('OS user name', new RegExp(`\\b${escape(user)}\\b`, 'i'))
if (home) add('home directory', new RegExp(escape(home)))
if (gitName && gitName.length > 2) add('git user.name', new RegExp(escape(gitName), 'i'))
if (gitEmail) add('git user.email', new RegExp(escape(gitEmail), 'i'))
// Name-like parts of the git name and OS user name (split on separators and letter/digit boundaries).
const parts = (s) =>
  s.split(/[\s._-]+|(?<=\D)(?=\d)|(?<=\d)(?=\D)/).filter((p) => p.length >= 5 && !/^\d+$/.test(p))
for (const part of new Set([...parts(gitName || ''), ...parts(user || '')])) {
  add('part of a local name', new RegExp(`\\b${escape(part)}`, 'i'))
}

// 3. generic personal data
// Domains reserved for documentation (RFC 2606) are never personal: example.com, *.example.org, …
add(
  'email address',
  /[A-Za-z0-9._%+-]+@(?![A-Za-z0-9.-]*\bexample\.(?:com|org|net)\b)[A-Za-z0-9.-]+\.(?:com|org|net|edu|io|in|co|uk|de|gov)\b/,
)
add('phone number', /(?<![\w.:/-])\+?\d{1,3}[ -]?\(?\d{3}\)?[ -]\d{3}[ -]\d{4}(?![\w.])/)

// 4. private sources and absolute paths
// Policy text in scripts/ and docs/ names these on purpose; the rule guards content and build output.
add('private file reference', /\.private\.md|the-final-answers/i, [
  'content',
  'src',
  'public',
  'dist',
  'backend',
])
add('personal document reference', /(?<![.\w])[\w-]+\.(docx|pdf|jpe?g)\b(?!\s*[=;(])/i)
add('absolute user path', /\/(Users|home)\/[a-z][\w.-]{2,}\//)

// Allowed occurrences: generic, documented strings that are not personal data.
const ALLOW = [
  /noreply@anthropic\.com/,
  // Ubuntu's public developer mailing list: real `apt show` output prints it as the Maintainer.
  /ubuntu-devel-discuss@lists\.ubuntu\.com/,
  /user@host/,
  /git@github\.com/,
  // The lesson tells learners their personal answer lives in a local-only file. The file name is generic.
  /my-answer\.private\.md/,
  // Simulated home directories inside the lab engine, e.g. /home/ana/ for the case-study engineers.
  /\/home\/(ana|asha|ben|chen|dev|alice|bob|ubuntu|ops|student|learner|user|team|admin|deploy)\b/,
  // Generic example file names used in lessons and command pages (not the owner's documents).
  /\b(photo|image|holiday)\.jpe?g\b/,
  /\b(report|invoice|manual|guide|slides|scan)\.pdf\b/,
  // Placeholder paths in teaching text ("you" is the reader, not a person).
  /\/(Users|home)\/you\//,
]

function* walk(p) {
  if (!fs.existsSync(p)) return
  const st = fs.statSync(p)
  if (st.isFile()) {
    yield p
    return
  }
  for (const e of fs.readdirSync(p, { withFileTypes: true })) {
    if (SKIP_DIRS.has(e.name)) continue
    yield* walk(path.join(p, e.name))
  }
}

let files = 0
const hits = []
for (const t of TARGETS) {
  for (const file of walk(path.join(root, t))) {
    if (file === SELF || BINARY.test(file)) continue
    if (path.basename(file) === 'privacy-terms.local.txt') continue
    let text
    try {
      text = fs.readFileSync(file, 'utf8')
    } catch {
      continue
    }
    files++
    const rel = path.relative(root, file)
    const lines = text.split('\n')
    lines.forEach((line, i) => {
      for (const r of rules) {
        if (r.only && !r.only.some((d) => rel.startsWith(d + '/'))) continue
        const m = line.match(r.re)
        if (!m) continue
        const ctx = line.slice(Math.max(0, (m.index ?? 0) - 40), (m.index ?? 0) + m[0].length + 40)
        if (ALLOW.some((a) => a.test(ctx))) continue
        hits.push({ file: path.relative(root, file), line: i + 1, rule: r.name })
      }
    })
  }
}

console.log(
  `Privacy scan: ${files} files, ${rules.length} rules (${userTerms.length} private term pattern(s) supplied).`,
)
if (!userTerms.length) {
  console.log(
    'Note: no private terms supplied. Set PRIVATE_TERMS_REGEX or create privacy-terms.local.txt to add yours.',
  )
}
if (hits.length) {
  // Never print the matched text itself: it may be the private data.
  for (const h of hits.slice(0, 200)) console.log(`  HIT  ${h.file}:${h.line}  (${h.rule})`)
  console.log(`${hits.length} hit(s).`)
  process.exit(1)
}
console.log('0 hits.')
