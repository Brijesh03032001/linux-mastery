// Small helpers shared by the engine: paths, sizes, dates, quoting, ANSI colours.

export const ERRNO = {
  EPERM: 'Operation not permitted',
  ENOENT: 'No such file or directory',
  ESRCH: 'No such process',
  EACCES: 'Permission denied',
  EEXIST: 'File exists',
  EXDEV: 'Invalid cross-device link',
  ENOTDIR: 'Not a directory',
  EISDIR: 'Is a directory',
  EINVAL: 'Invalid argument',
  ENOSPC: 'No space left on device',
  ENOTEMPTY: 'Directory not empty',
  ELOOP: 'Too many levels of symbolic links',
  EBUSY: 'Device or resource busy',
  ENOEXEC: 'Exec format error',
  EROFS: 'Read-only file system',
  ENAMETOOLONG: 'File name too long',
} as const
export type Errno = keyof typeof ERRNO
export const strerror = (e: Errno) => ERRNO[e]

export class FsError extends Error {
  constructor(public code: Errno) {
    super(ERRNO[code])
  }
}

// ---------- paths ----------

export function normalize(path: string): string {
  const abs = path.startsWith('/')
  const out: string[] = []
  for (const part of path.split('/')) {
    if (!part || part === '.') continue
    if (part === '..') {
      if (out.length) out.pop()
      continue
    }
    out.push(part)
  }
  return (abs ? '/' : '') + out.join('/') || (abs ? '/' : '.')
}

export function join(a: string, b: string): string {
  if (b.startsWith('/')) return b
  if (a.endsWith('/')) return a + b
  return `${a}/${b}`
}

export function basename(p: string): string {
  if (p === '/') return '/'
  const t = p.replace(/\/+$/, '')
  const i = t.lastIndexOf('/')
  return i < 0 ? t : t.slice(i + 1)
}

export function dirname(p: string): string {
  const t = p.replace(/\/+$/, '')
  const i = t.lastIndexOf('/')
  if (i < 0) return '.'
  if (i === 0) return '/'
  return t.slice(0, i)
}

const enc = new TextEncoder()
export const utf8Len = (s: string) => enc.encode(s).length

// ---------- numbers and sizes ----------

export const padL = (s: string | number, w: number) => String(s).padStart(w)
export const padR = (s: string | number, w: number) => String(s).padEnd(w)

/**
 * GNU human-readable size (ls -h, du -h, df -h): powers of 1024, rounded up, one decimal below 10.
 * `suffix` is appended to the unit letter ('' for coreutils, 'i' for procps free).
 */
export function human(bytes: number, suffix = '', byteUnit = ''): string {
  const units = ['K', 'M', 'G', 'T', 'P', 'E']
  if (bytes < 1024) return `${bytes}${byteUnit}`
  let v = bytes
  let u = -1
  while (v >= 1024 && u < units.length - 1) {
    v /= 1024
    u++
  }
  if (v < 10) {
    const r = Math.ceil(v * 10 - 1e-9) / 10
    if (r >= 10) return `10${units[u]}${suffix}`
    return `${r.toFixed(1)}${units[u]}${suffix}`
  }
  const r = Math.ceil(v - 1e-9)
  if (r >= 1024 && u < units.length - 1) return `1.0${units[u + 1]}${suffix}`
  return `${r}${units[u]}${suffix}`
}

/** procps-style human size used by free -h. */
export function humanFree(kib: number): string {
  if (kib === 0) return '0B'
  const units = ['Ki', 'Mi', 'Gi', 'Ti', 'Pi']
  let v = kib
  let u = 0
  while (v >= 1024 && u < units.length - 1) {
    v /= 1024
    u++
  }
  if (u === 0 && v < 1024) {
    // procps shows small values in Ki without decimals
    return `${Math.round(v)}${units[u]}`
  }
  // procps prints one rounded decimal below 10 and truncates larger values ("%ld")
  return v < 10 ? `${(Math.round(v * 10) / 10).toFixed(1)}${units[u]}` : `${Math.floor(v)}${units[u]}`
}

export const blocks4k = (size: number) => Math.ceil(size / 4096) * 4096

// ---------- dates (UTC) ----------

const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const DAY = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
const p2 = (n: number) => String(n).padStart(2, '0')

export function hms(ms: number) {
  const d = new Date(ms)
  return `${p2(d.getUTCHours())}:${p2(d.getUTCMinutes())}:${p2(d.getUTCSeconds())}`
}
export function hm(ms: number) {
  const d = new Date(ms)
  return `${p2(d.getUTCHours())}:${p2(d.getUTCMinutes())}`
}

/** ls -l date column: "Dec 14 09:00", or "Jun  3  2025" when older than six months or in the future. */
export function lsDate(ms: number, now: number) {
  const d = new Date(ms)
  const six = 182.5 * 24 * 3600 * 1000
  const recent = now - ms < six && ms <= now + 60_000
  const day = String(d.getUTCDate()).padStart(2)
  return recent
    ? `${MON[d.getUTCMonth()]} ${day} ${hm(ms)}`
    : `${MON[d.getUTCMonth()]} ${day}  ${d.getUTCFullYear()}`
}

/** date(1) default output in the C.UTF-8 locale: "Mon Dec 14 09:00:00 UTC 2026". */
export function dateLong(ms: number) {
  const d = new Date(ms)
  return `${DAY[d.getUTCDay()]} ${MON[d.getUTCMonth()]} ${String(d.getUTCDate()).padStart(2)} ${hms(ms)} UTC ${d.getUTCFullYear()}`
}

/** systemd timestamp: "Mon 2026-12-14 09:00:00 UTC". */
export function sdDate(ms: number) {
  const d = new Date(ms)
  return `${DAY[d.getUTCDay()]} ${d.getUTCFullYear()}-${p2(d.getUTCMonth() + 1)}-${p2(d.getUTCDate())} ${hms(ms)} UTC`
}

/** journalctl short format: "Dec 14 09:00:03". */
export function journalDate(ms: number) {
  const d = new Date(ms)
  return `${MON[d.getUTCMonth()]} ${p2(d.getUTCDate())} ${hms(ms)}`
}

/** stat(1) timestamp: "2026-12-14 09:00:00.000000000 +0000". */
export function statDate(ms: number) {
  const d = new Date(ms)
  return `${d.getUTCFullYear()}-${p2(d.getUTCMonth() + 1)}-${p2(d.getUTCDate())} ${hms(ms)}.000000000 +0000`
}

/** systemd format_timestamp_relative(): "12min ago", "1h 3min ago", "4s ago". */
export function sdRelative(deltaMs: number) {
  const s = Math.floor(deltaMs / 1000)
  if (s <= 0) return 'now'
  const MIN = 60
  const H = 3600
  const D = 86400
  if (s >= 2 * D) return `${Math.floor(s / D)} days ago`
  if (s >= 25 * H) return `1 day ${Math.floor((s - D) / H)}h ago`
  if (s >= 6 * H) return `${Math.floor(s / H)}h ago`
  if (s >= H) return `${Math.floor(s / H)}h ${Math.floor((s % H) / MIN)}min ago`
  if (s >= 5 * MIN) return `${Math.floor(s / MIN)}min ago`
  if (s >= MIN) return `${Math.floor(s / MIN)}min ${s % MIN}s ago`
  return `${s}s ago`
}

// ---------- quoting (GNU coreutils styles) ----------

const SAFE = /^[A-Za-z0-9_@%+=:,./-]+$/

/** shell-escape quoting, only when needed (quotef): used by cat, wc, grep, tee... */
export function quotef(name: string): string {
  if (name !== '' && SAFE.test(name)) return name
  return quoteShell(name)
}

/** shell-escape-always quoting (quoteaf): rm, ls, cp, touch, head... */
export function quoteaf(name: string): string {
  if (name !== '' && SAFE.test(name)) return `'${name}'`
  return quoteShell(name)
}

function quoteShell(name: string): string {
  if (!name.includes("'")) return `'${name}'`
  if (!/["$`\\]/.test(name)) return `"${name}"`
  return `'${name.replace(/'/g, "'\\''")}'`
}

/** Locale quoting in a UTF-8 locale (quote()): mkdir, chmod invalid mode, find. */
export const quoteLocale = (name: string) => `‘${name}’`

// ---------- ANSI ----------

export const C = {
  reset: '\x1b[0m',
  bold: '\x1b[1m',
  // Bright black, not SGR 2 (dim): xterm renders dim at half opacity, which fails contrast.
  dim: '\x1b[90m',
  red: '\x1b[31m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  magenta: '\x1b[35m',
  cyan: '\x1b[36m',
  boldRed: '\x1b[1;31m',
  boldGreen: '\x1b[1;32m',
  boldBlue: '\x1b[1;34m',
  boldCyan: '\x1b[1;36m',
}

/** A clearly marked note from the simulator (never presented as real program output). */
export const simNote = (text: string) => `${C.dim}(simulated) ${text}${C.reset}\n`

// eslint-disable-next-line no-control-regex -- ANSI escapes start with ESC
export const stripAnsi = (s: string) => s.replace(/\x1b\[[0-9;?]*[A-Za-z]/g, '')

// ---------- glob ----------

/** Convert a shell glob (one path segment) to a RegExp. `quoted` marks characters that must match literally. */
export function globSegmentToRegex(seg: string, quoted?: boolean[]): RegExp {
  let re = '^'
  for (let i = 0; i < seg.length; i++) {
    const ch = seg[i] as string
    const q = quoted?.[i]
    if (!q && ch === '*') re += '.*'
    else if (!q && ch === '?') re += '.'
    else if (!q && ch === '[') {
      const end = seg.indexOf(']', i + 2)
      if (end < 0) {
        re += '\\['
        continue
      }
      let cls = seg.slice(i + 1, end)
      if (cls.startsWith('!') || cls.startsWith('^')) cls = '^' + cls.slice(1)
      re += `[${cls.replace(/\\/g, '\\\\')}]`
      i = end
    } else re += ch.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&')
  }
  return new RegExp(re + '$')
}

export const hasGlob = (s: string) => /[*?[]/.test(s)

/** fnmatch for patterns used by find -name, case patterns etc. */
export function fnmatch(pattern: string, name: string, ci = false): boolean {
  const re = globSegmentToRegex(pattern)
  return ci ? new RegExp(re.source, 'i').test(name) : re.test(name)
}

/** Deterministic hex from a string seed (for UUIDs, fingerprints, boot ids). */
export function hashHex(seed: string, len: number): string {
  let h1 = 0x811c9dc5
  let out = ''
  let i = 0
  while (out.length < len) {
    for (const ch of seed + String(i)) {
      h1 ^= ch.charCodeAt(0)
      h1 = Math.imul(h1, 0x01000193) >>> 0
    }
    out += h1.toString(16).padStart(8, '0')
    i++
  }
  return out.slice(0, len)
}

export function uuidFrom(seed: string) {
  const h = hashHex(seed, 32)
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-a${h.slice(17, 20)}-${h.slice(20, 32)}`
}

/** Base64 alphabet output from a seed (for key material and fingerprints). */
export function b64From(seed: string, len: number) {
  const A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/'
  const h = hashHex(seed, len * 2)
  let out = ''
  for (let i = 0; i < len; i++) out += A[parseInt(h.slice(i * 2, i * 2 + 2), 16) % 64]
  return out
}

export function parseSize(s: string): number | null {
  const m = /^(\d+(?:\.\d+)?)([KMGTP]?)(i?B)?$/i.exec(s.trim())
  if (!m) return null
  const n = parseFloat(m[1] as string)
  const u = (m[2] ?? '').toUpperCase()
  const pow = { '': 0, K: 1, M: 2, G: 3, T: 4, P: 5 }[u] ?? 0
  const base = m[3] && /^B$/i.test(m[3]) && u ? 1000 : 1024
  return Math.round(n * base ** pow)
}
