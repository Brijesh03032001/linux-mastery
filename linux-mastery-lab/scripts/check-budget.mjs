// Performance budget: the JavaScript the landing page loads must stay under 200 KB gzipped.
// Counts the entry module and every chunk it preloads (from dist/index.html), plus the chunks the
// entry imports statically.

import fs from 'node:fs'
import path from 'node:path'
import zlib from 'node:zlib'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const dist = path.join(root, 'dist')
const LIMIT = 200 * 1024

const html = fs.readFileSync(path.join(dist, 'index.html'), 'utf8')
const refs = new Set()
for (const m of html.matchAll(/<script[^>]+src="([^"]+\.js)"/g)) refs.add(m[1])
for (const m of html.matchAll(/<link[^>]+rel="modulepreload"[^>]+href="([^"]+\.js)"/g)) refs.add(m[1])

const base = process.env.BASE ?? '/'
const toFile = (u) => path.join(dist, u.startsWith(base) ? u.slice(base.length) : u.replace(/^\//, ''))

// Follow static imports from the entry chunks.
const seen = new Set()
const queue = [...refs].map(toFile)
while (queue.length) {
  const f = queue.pop()
  if (seen.has(f) || !fs.existsSync(f)) continue
  seen.add(f)
  const code = fs.readFileSync(f, 'utf8')
  for (const m of code.matchAll(
    /(?:^|[;\n}])\s*import\s*(?:[\w*{}\s,$]+from\s*)?["'](\.\/[^"']+\.js)["']/g,
  )) {
    queue.push(path.join(path.dirname(f), m[1]))
  }
}

let total = 0
const rows = []
for (const f of seen) {
  const gz = zlib.gzipSync(fs.readFileSync(f), { level: 9 }).length
  total += gz
  rows.push([path.relative(dist, f), gz])
}
rows.sort((a, b) => b[1] - a[1])
for (const [f, gz] of rows) console.log(`${(gz / 1024).toFixed(1).padStart(8)} KB  ${f}`)
console.log(
  `Landing page JS: ${(total / 1024).toFixed(1)} KB gzipped (budget ${(LIMIT / 1024).toFixed(0)} KB).`,
)
if (total > LIMIT) {
  console.error('Over budget.')
  process.exit(1)
}

// Largest lazy chunks, for information.
const all = fs
  .readdirSync(path.join(dist, 'assets'))
  .filter((f) => f.endsWith('.js'))
  .map((f) => [f, zlib.gzipSync(fs.readFileSync(path.join(dist, 'assets', f))).length])
  .filter(([f]) => !rows.some(([r]) => r.endsWith(f)))
  .sort((a, b) => b[1] - a[1])
  .slice(0, 5)
console.log('Largest lazy chunks:', all.map(([f, s]) => `${f} ${(s / 1024).toFixed(0)} KB`).join(', '))
