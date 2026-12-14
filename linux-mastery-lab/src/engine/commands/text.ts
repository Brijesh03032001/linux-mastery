// Text tools: head, tail, wc, grep, sort, uniq, cut, tr, sed, awk (subset), nl, od, dos2unix, xargs.
import { register, parseOpts, type Ctx } from './ctx'
import { badOption, lines, msg, readInput, res, tryHelp } from './common'
import { FsError, quoteaf, quotef, quoteLocale, simNote } from '../util'
import { BUILTINS } from '../shell/builtins'

// ---------------- head / tail ----------------

function headTail(c: Ctx, which: 'head' | 'tail'): number {
  const raw = c.argv.slice(1)
  let n = 10
  let bytes: number | null = null
  let fromStart = false
  let follow = false
  let quiet = false
  let verbose = false
  const files: string[] = []
  for (let i = 0; i < raw.length; i++) {
    const a = raw[i] as string
    if (/^-\d+$/.test(a)) n = Number(a.slice(1))
    else if (a === '-n' || a === '--lines') {
      const v = raw[++i] ?? ''
      if (v.startsWith('+')) fromStart = true
      n = Math.abs(parseInt(v, 10))
      if (Number.isNaN(n)) {
        c.err(`${which}: invalid number of lines: ${quoteLocale(v)}\n`)
        return 1
      }
    } else if (/^-n[+-]?\d+$/.test(a) || /^--lines=/.test(a)) {
      const v = a.replace(/^-n|^--lines=/, '')
      if (v.startsWith('+')) fromStart = true
      n = Math.abs(parseInt(v, 10))
    } else if (a === '-c') bytes = Number(raw[++i])
    else if (/^-c\d+$/.test(a)) bytes = Number(a.slice(2))
    else if (a === '-f' || a === '-F' || a === '--follow') follow = true
    else if (a === '-q') quiet = true
    else if (a === '-v') verbose = true
    else if (a.startsWith('-') && a !== '-')
      return badOption(c, which, a.startsWith('--') ? a : a.slice(1, 2))
    else files.push(a)
  }
  const list = files.length ? files : ['-']
  let status = 0
  list.forEach((f, idx) => {
    let text: string
    try {
      text = readInput(c, f)
    } catch (e) {
      c.err(`${which}: cannot open ${quoteaf(f)} for reading: ${msg(e)}\n`)
      status = 1
      return
    }
    if ((list.length > 1 && !quiet) || verbose)
      c.out(`${idx > 0 ? '\n' : ''}==> ${f === '-' ? 'standard input' : f} <==\n`)
    if (bytes !== null) {
      c.out(which === 'head' ? text.slice(0, bytes) : text.slice(Math.max(0, text.length - bytes)))
      return
    }
    const ls = lines(text)
    const trailing = text.endsWith('\n')
    let pick: string[]
    if (which === 'head') pick = ls.slice(0, n)
    else if (fromStart) pick = ls.slice(Math.max(0, n - 1))
    else pick = n === 0 ? [] : ls.slice(-n)
    if (!pick.length) return
    const lastIncluded = which === 'head' ? pick.length === ls.length : true
    c.out(pick.join('\n') + (lastIncluded && !trailing ? '' : '\n'))
  })
  if (follow && which === 'tail') c.err(simNote('tail -f would keep following the file; it stops here'))
  return status
}

// ---------------- wc ----------------

function wc(c: Ctx): number {
  const o = parseOpts(c.argv.slice(1), {
    flags: 'lwcmL',
    long: { lines: 'l', words: 'w', bytes: 'c', chars: 'm' },
  })
  if (o.bad) return badOption(c, 'wc', o.bad)
  let f = o.flags
  if (!f.size) f = new Set(['l', 'w', 'c'])
  const files = o.rest.length ? o.rest : ['-']
  const rows: { counts: number[]; name: string }[] = []
  const total = [0, 0, 0, 0]
  let status = 0
  let stdinUsed = false
  for (const file of files) {
    let text: string
    try {
      text = readInput(c, file)
      if (file === '-') stdinUsed = true
    } catch (e) {
      c.err(`wc: ${quotef(file)}: ${msg(e)}\n`)
      status = 1
      continue
    }
    const l = (text.match(/\n/g) ?? []).length
    const w = text.split(/\s+/).filter(Boolean).length
    const b = new TextEncoder().encode(text).length
    const m = [...text].length
    const counts: number[] = []
    if (f.has('l')) counts.push(l)
    if (f.has('w')) counts.push(w)
    if (f.has('m')) counts.push(m)
    if (f.has('c')) counts.push(b)
    counts.forEach((v, i) => (total[i] = (total[i] ?? 0) + v))
    rows.push({ counts, name: file === '-' ? (o.rest.length ? '-' : '') : file })
  }
  const ncols = rows[0]?.counts.length ?? f.size
  if (files.length > 1) rows.push({ counts: total.slice(0, ncols), name: 'total' })
  let width = Math.max(1, ...rows.flatMap((r) => r.counts.map((x) => String(x).length)))
  if (stdinUsed && ncols > 1) width = Math.max(width, 7)
  if (ncols === 1 && rows.length === 1) width = 1
  for (const r of rows)
    c.out(r.counts.map((x) => String(x).padStart(width)).join(' ') + (r.name ? ` ${r.name}` : '') + '\n')
  return status
}

// ---------------- grep ----------------

/** Convert a POSIX basic regular expression to a JavaScript one. */
export function breToJs(re: string): string {
  let out = ''
  for (let i = 0; i < re.length; i++) {
    const ch = re[i] as string
    if (ch === '\\' && i + 1 < re.length) {
      const n = re[++i] as string
      if ('+?|(){}'.includes(n)) out += n
      else if (n === 'r') out += '\\r'
      else if (n === 't') out += '\\t'
      else if (n === 'n') out += '\\n'
      else out += '\\' + n
      continue
    }
    if ('+?|(){}'.includes(ch)) out += '\\' + ch
    else out += ch
  }
  return out
}

function ereToJs(re: string): string {
  return re.replace(/\\</g, '\\b').replace(/\\>/g, '\\b')
}

function grep(c: Ctx): number {
  const name = c.argv[0]?.split('/').pop() ?? 'grep'
  const o = parseOpts(c.argv.slice(1), {
    flags: 'ivnclLrRFEwxqshHoe',
    withArg: 'emA',
    long: {
      'ignore-case': 'i',
      'invert-match': 'v',
      'line-number': 'n',
      count: 'c',
      'files-with-matches': 'l',
      'files-without-match': 'L',
      recursive: 'r',
      'fixed-strings': 'F',
      'extended-regexp': 'E',
      'word-regexp': 'w',
      'line-regexp': 'x',
      quiet: 'q',
      silent: 'q',
      'no-messages': 's',
      'only-matching': 'o',
      color: 'color',
      colour: 'color',
    },
  })
  if (o.bad) {
    c.err(
      o.bad.startsWith('--')
        ? `grep: unrecognized option '${o.bad}'\n`
        : `grep: invalid option -- '${o.bad}'\n`,
    )
    c.err("Usage: grep [OPTION]... PATTERNS [FILE]...\nTry 'grep --help' for more information.\n")
    return 2
  }
  const f = o.flags
  const rest = [...o.rest]
  const patterns = o.values.get('e') ?? []
  if (!patterns.length) {
    const p = rest.shift()
    if (p === undefined) {
      c.err("Usage: grep [OPTION]... PATTERNS [FILE]...\nTry 'grep --help' for more information.\n")
      return 2
    }
    patterns.push(...p.split('\n'))
  }
  const fixed = f.has('F') || name === 'fgrep'
  const extended = f.has('E') || name === 'egrep'
  const recursive = f.has('r') || f.has('R')
  const maxCount = o.values.get('m')?.[0] ? Number(o.values.get('m')?.[0]) : Infinity
  let re: RegExp
  try {
    const parts = patterns.map((p) => {
      let s = fixed ? p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') : extended ? ereToJs(p) : breToJs(p)
      if (f.has('w')) s = `(?<![A-Za-z0-9_])(?:${s})(?![A-Za-z0-9_])`
      if (f.has('x')) s = `^(?:${s})$`
      return s
    })
    re = new RegExp(parts.join('|'), f.has('i') ? 'gi' : 'g')
  } catch {
    c.err('grep: Unmatched ( or \\(\n')
    return 2
  }
  const colorArg = o.values.get('color')?.[0] ?? (f.has('color') ? 'auto' : 'never')
  const color = colorArg === 'always' || (colorArg === 'auto' && c.tty)
  const files = rest.length ? rest : recursive ? ['.'] : ['-']
  const vfs = c.m.vfs
  const targets: { name: string; text: string | null; err?: string }[] = []
  const walk = (path: string, display: string) => {
    let id: number
    try {
      id = res(c, path, true)
    } catch (e) {
      targets.push({ name: display, text: null, err: msg(e) })
      return
    }
    const n = vfs.get(id)
    if (n.type === 'dir') {
      if (!recursive) {
        targets.push({ name: display, text: null, err: 'Is a directory' })
        return
      }
      if (!vfs.can(c.cred, n, 5)) {
        targets.push({ name: display, text: null, err: 'Permission denied' })
        return
      }
      for (const child of vfs.names(n)) {
        const cid = vfs.childId(n, child)
        if (cid === undefined) continue
        const cn = vfs.get(cid)
        if (cn.type === 'symlink' && f.has('r')) continue
        const p = path.endsWith('/') ? path + child : `${path}/${child}`
        const d =
          display === '.' && !rest.length
            ? child
            : display.endsWith('/')
              ? display + child
              : `${display}/${child}`
        walk(p, d)
      }
      return
    }
    if (!vfs.can(c.cred, n, 4)) {
      targets.push({ name: display, text: null, err: 'Permission denied' })
      return
    }
    targets.push({ name: display, text: vfs.readContent(n) })
  }
  for (const file of files) {
    if (file === '-') targets.push({ name: '(standard input)', text: c.io.stdin ?? '' })
    else walk(file, file)
  }
  const showName = (files.length > 1 || recursive) && !f.has('h')
  let matched = false
  let status = 0
  const fn = (s: string) => (color ? `\x1b[35m\x1b[K${s}\x1b[m\x1b[K` : s)
  const sep = (s: string) => (color ? `\x1b[36m\x1b[K${s}\x1b[m\x1b[K` : s)
  const ln = (s: string) => (color ? `\x1b[32m\x1b[K${s}\x1b[m\x1b[K` : s)
  for (const t of targets) {
    if (t.text === null) {
      if (!f.has('s')) c.err(`grep: ${t.name}: ${t.err}\n`)
      status = 2
      continue
    }
    const ls = lines(t.text)
    let count = 0
    let out = ''
    for (let i = 0; i < ls.length && count < maxCount; i++) {
      const line = ls[i] as string
      re.lastIndex = 0
      const hit = re.test(line)
      if (hit === f.has('v')) continue
      count++
      if (f.has('q') || f.has('l') || f.has('L') || f.has('c')) continue
      const prefix =
        (showName ? fn(t.name) + sep(':') : '') + (f.has('n') ? ln(String(i + 1)) + sep(':') : '')
      if (f.has('o') && !f.has('v')) {
        re.lastIndex = 0
        for (const m of line.matchAll(re))
          if (m[0]) out += prefix + (color ? `\x1b[01;31m\x1b[K${m[0]}\x1b[m\x1b[K` : m[0]) + '\n'
        continue
      }
      const body =
        color && !f.has('v') ? line.replace(re, (m) => (m ? `\x1b[01;31m\x1b[K${m}\x1b[m\x1b[K` : m)) : line
      out += prefix + body + '\n'
    }
    if (count) matched = true
    if (f.has('q')) {
      if (matched) return 0
      continue
    }
    if (f.has('l')) {
      if (count) c.out(fn(t.name) + '\n')
    } else if (f.has('L')) {
      if (!count) c.out(fn(t.name) + '\n')
    } else if (f.has('c')) c.out((showName ? fn(t.name) + sep(':') : '') + count + '\n')
    else c.out(out)
  }
  if (status === 2 && !matched) return 2
  if (f.has('L')) return matched || targets.length ? 0 : 1
  return matched ? 0 : status || 1
}

// ---------------- sort / uniq / cut / tr ----------------

const HUMAN_MULT: Record<string, number> = { '': 1, K: 1e3, M: 1e6, G: 1e9, T: 1e12, P: 1e15 }

function sort(c: Ctx): number {
  const o = parseOpts(c.argv.slice(1), {
    flags: 'nrufhbsVM',
    withArg: 'ktTo',
    long: {
      numeric: 'n',
      'numeric-sort': 'n',
      reverse: 'r',
      unique: 'u',
      'ignore-case': 'f',
      'human-numeric-sort': 'h',
    },
  })
  if (o.bad) return badOption(c, 'sort', o.bad)
  const f = o.flags
  let text = ''
  let status = 0
  for (const file of o.rest.length ? o.rest : ['-']) {
    try {
      const t = readInput(c, file)
      text += t && !t.endsWith('\n') ? t + '\n' : t
    } catch (e) {
      c.err(`sort: cannot read: ${quotef(file)}: ${msg(e)}\n`)
      status = 2
    }
  }
  if (status) return status
  const sepArg = o.values.get('t')?.[0]
  const keyArg = o.values.get('k')?.[0]
  let keyStart = 0
  let keyEnd: number | null = null
  let keyNumeric = false
  let keyReverse = false
  let keyHuman = false
  if (keyArg) {
    const m = /^(\d+)(?:\.\d+)?([a-z]*)(?:,(\d+)(?:\.\d+)?([a-z]*))?$/.exec(keyArg)
    if (m) {
      keyStart = Number(m[1]) - 1
      keyEnd = m[3] ? Number(m[3]) - 1 : null
      const opts = (m[2] ?? '') + (m[4] ?? '')
      keyNumeric = opts.includes('n')
      keyReverse = opts.includes('r')
      keyHuman = opts.includes('h')
    }
  }
  const key = (line: string) => {
    if (!keyArg) return line
    const fields = sepArg !== undefined ? line.split(sepArg) : line.trim().split(/\s+/)
    return fields.slice(keyStart, keyEnd === null ? undefined : keyEnd + 1).join(sepArg ?? ' ')
  }
  const num = (s: string) => {
    const m = /^\s*(-?\d+(?:\.\d+)?)/.exec(s)
    return m ? Number(m[1]) : 0
  }
  const hnum = (s: string) => {
    const m = /^\s*(-?\d+(?:\.\d+)?)([KMGTP]?)/i.exec(s)
    return m ? Number(m[1]) * (HUMAN_MULT[(m[2] ?? '').toUpperCase()] ?? 1) : 0
  }
  const numeric = f.has('n') || keyNumeric
  const humanSort = f.has('h') || keyHuman
  const cmpStr = (a: string, b: string) => {
    const x = f.has('f') ? a.toUpperCase() : a
    const y = f.has('f') ? b.toUpperCase() : b
    return x < y ? -1 : x > y ? 1 : 0
  }
  const ls = lines(text)
  ls.sort((a, b) => {
    const ka = key(a)
    const kb = key(b)
    let r = humanSort ? hnum(ka) - hnum(kb) : numeric ? num(ka) - num(kb) : cmpStr(ka, kb)
    if (r === 0 && !f.has('s')) r = cmpStr(a, b)
    return (f.has('r') ? -1 : 1) * (keyReverse ? -1 : 1) * r
  })
  let out = ls
  if (f.has('u'))
    out = ls.filter(
      (l, i) =>
        i === 0 ||
        (numeric ? num(key(l)) !== num(key(ls[i - 1] as string)) : key(l) !== key(ls[i - 1] as string)),
    )
  const outFile = o.values.get('o')?.[0]
  const result = out.map((l) => l + '\n').join('')
  if (outFile) {
    try {
      const id = c.m.openWrite(c.sh.cwdId, outFile, c.cred, c.sh.umask, false)
      c.m.vfs.setContent(c.m.vfs.get(id), result, c.cred)
    } catch (e) {
      c.err(`sort: open failed: ${outFile}: ${msg(e)}\n`)
      return 2
    }
    return 0
  }
  c.out(result)
  return 0
}

function uniq(c: Ctx): number {
  const o = parseOpts(c.argv.slice(1), {
    flags: 'cdui',
    long: { count: 'c', repeated: 'd', unique: 'u', 'ignore-case': 'i' },
  })
  if (o.bad) return badOption(c, 'uniq', o.bad)
  let text: string
  const file = o.rest[0] ?? '-'
  try {
    text = readInput(c, file)
  } catch (e) {
    c.err(`uniq: ${quotef(file)}: ${msg(e)}\n`)
    return 1
  }
  const f = o.flags
  const groups: { line: string; n: number }[] = []
  for (const l of lines(text)) {
    const last = groups[groups.length - 1]
    if (last && (f.has('i') ? last.line.toLowerCase() === l.toLowerCase() : last.line === l)) last.n++
    else groups.push({ line: l, n: 1 })
  }
  let out = ''
  for (const g of groups) {
    if (f.has('d') && g.n < 2) continue
    if (f.has('u') && g.n > 1) continue
    out += (f.has('c') ? `${String(g.n).padStart(7)} ` : '') + g.line + '\n'
  }
  c.out(out)
  return 0
}

function parseList(spec: string): ((i: number) => boolean) | null {
  const ranges: [number, number][] = []
  for (const part of spec.split(',')) {
    const m = /^(\d*)(-?)(\d*)$/.exec(part)
    if (!m || (!m[1] && !m[3])) return null
    const a = m[1] ? Number(m[1]) : 1
    const b = m[2] ? (m[3] ? Number(m[3]) : Infinity) : a
    if (a < 1) return null
    ranges.push([a, b])
  }
  return (i) => ranges.some(([a, b]) => i >= a && i <= b)
}

function cut(c: Ctx): number {
  const o = parseOpts(c.argv.slice(1), {
    flags: 's',
    withArg: 'dfcb',
    long: { 'only-delimited': 's' },
    longArg: ['delimiter', 'fields', 'characters', 'bytes'],
  })
  if (o.bad) return badOption(c, 'cut', o.bad)
  const fields = o.values.get('f')?.[0] ?? o.values.get('fields')?.[0]
  const chars = o.values.get('c')?.[0] ?? o.values.get('b')?.[0] ?? o.values.get('characters')?.[0]
  const delim = o.values.get('d')?.[0] ?? o.values.get('delimiter')?.[0] ?? '\t'
  if (!fields && !chars) {
    c.err('cut: you must specify a list of bytes, characters, or fields\n')
    tryHelp(c, 'cut')
    return 1
  }
  if (delim.length !== 1) {
    c.err('cut: the delimiter must be a single character\n')
    tryHelp(c, 'cut')
    return 1
  }
  const sel = parseList((fields ?? chars) as string)
  if (!sel) {
    c.err(`cut: invalid field value ${quoteLocale((fields ?? chars) as string)}\n`)
    tryHelp(c, 'cut')
    return 1
  }
  let status = 0
  for (const file of o.rest.length ? o.rest : ['-']) {
    let text: string
    try {
      text = readInput(c, file)
    } catch (e) {
      c.err(`cut: ${quotef(file)}: ${msg(e)}\n`)
      status = 1
      continue
    }
    let out = ''
    for (const l of lines(text)) {
      if (chars) {
        out += [...l].filter((_, i) => sel(i + 1)).join('') + '\n'
        continue
      }
      if (!l.includes(delim)) {
        if (!o.flags.has('s')) out += l + '\n'
        continue
      }
      out +=
        l
          .split(delim)
          .filter((_, i) => sel(i + 1))
          .join(delim) + '\n'
    }
    c.out(out)
  }
  return status
}

function expandTrSet(s: string): string[] {
  const classes: Record<string, string> = {
    '[:upper:]': 'ABCDEFGHIJKLMNOPQRSTUVWXYZ',
    '[:lower:]': 'abcdefghijklmnopqrstuvwxyz',
    '[:digit:]': '0123456789',
    '[:space:]': ' \t\n\r\v\f',
    '[:alpha:]': 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz',
    '[:alnum:]': 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789',
    '[:punct:]': '!"#$%&\'()*+,-./:;<=>?@[\\]^_`{|}~',
  }
  const out: string[] = []
  let i = 0
  const esc = (ch: string) =>
    ({ n: '\n', t: '\t', r: '\r', '\\': '\\', v: '\v', f: '\f', a: '\x07', b: '\b' })[ch] ?? ch
  while (i < s.length) {
    const cls = Object.keys(classes).find((k) => s.startsWith(k, i))
    if (cls) {
      out.push(...(classes[cls] as string))
      i += cls.length
      continue
    }
    let ch = s[i] as string
    if (ch === '\\' && i + 1 < s.length) {
      ch = esc(s[i + 1] as string)
      i += 2
    } else i++
    if (s[i] === '-' && i + 1 < s.length) {
      let end = s[i + 1] as string
      let skip = 2
      if (end === '\\' && i + 2 < s.length) {
        end = esc(s[i + 2] as string)
        skip = 3
      }
      for (let code = ch.charCodeAt(0); code <= end.charCodeAt(0); code++) out.push(String.fromCharCode(code))
      i += skip
    } else out.push(ch)
  }
  return out
}

function tr(c: Ctx): number {
  const args = c.argv.slice(1)
  const flags = new Set<string>()
  while (args[0] && /^-[dsc]+$/.test(args[0]))
    for (const ch of (args.shift() as string).slice(1)) flags.add(ch)
  const need = flags.has('d') && !flags.has('s') ? 1 : 2
  if (args.length < (flags.has('s') && !flags.has('d') ? 1 : need)) {
    c.err(
      args.length
        ? `tr: missing operand after ${quoteaf(args[args.length - 1] as string)}\n`
        : 'tr: missing operand\n',
    )
    if (args.length) c.err('Two strings must be given when translating.\n')
    tryHelp(c, 'tr')
    return 1
  }
  const maxOps = flags.has('d') && flags.has('s') ? 2 : flags.has('d') ? 1 : 2
  if (args.length > maxOps) {
    c.err(`tr: extra operand ${quoteLocale(args[maxOps] as string)}\n`)
    if (flags.has('d') && maxOps === 1)
      c.err('Only one string may be given when deleting without squeezing repeats.\n')
    tryHelp(c, 'tr')
    return 1
  }
  const set1 = expandTrSet(args[0] as string)
  const set2 = args[1] !== undefined ? expandTrSet(args[1]) : []
  const input = c.io.stdin ?? ''
  let out = ''
  let prev = ''
  const squeezeSet = new Set(flags.has('d') ? set2 : set2.length ? set2 : set1)
  for (const ch of input) {
    let o: string | null = ch
    const inSet1 = set1.includes(ch) !== flags.has('c')
    if (flags.has('d') && inSet1) o = null
    else if (!flags.has('d') && set2.length && inSet1) {
      const idx = set1.indexOf(ch)
      o = set2[Math.min(idx, set2.length - 1)] ?? ch
    }
    if (o === null) continue
    if (flags.has('s') && o === prev && squeezeSet.has(o)) continue
    out += o
    prev = o
  }
  c.out(out)
  return 0
}

// ---------------- sed (subset) ----------------

interface SedCmd {
  addr: ((line: string, n: number, last: boolean) => boolean) | null
  addr2?: ((line: string, n: number, last: boolean) => boolean) | null
  cmd: string
  re?: RegExp
  repl?: string
  global?: boolean
  print?: boolean
  text?: string
}

function sedRegex(src: string, flags: string): RegExp {
  return new RegExp(breToJs(src), flags)
}

function parseSed(script: string): SedCmd[] | string {
  const cmds: SedCmd[] = []
  let i = 0
  const parseAddr = (): ((l: string, n: number, last: boolean) => boolean) | null => {
    if (script[i] === '$') {
      i++
      return (_l, _n, last) => last
    }
    const num = /^\d+/.exec(script.slice(i))
    if (num) {
      i += num[0].length
      const v = Number(num[0])
      return (_l, n) => n === v
    }
    if (script[i] === '/') {
      const end = findDelim(script, i + 1, '/')
      if (end < 0) return null
      const re = sedRegex(script.slice(i + 1, end), '')
      i = end + 1
      return (l) => re.test(l)
    }
    return null
  }
  while (i < script.length) {
    while (script[i] === ';' || script[i] === ' ' || script[i] === '\n') i++
    if (i >= script.length) break
    const cmd: SedCmd = { addr: null, cmd: '' }
    cmd.addr = parseAddr()
    if (cmd.addr && script[i] === ',') {
      i++
      cmd.addr2 = parseAddr()
    }
    const ch = script[i++]
    if (ch === undefined) return 'missing command'
    cmd.cmd = ch
    if (ch === 's') {
      const d = script[i] as string
      const e1 = findDelim(script, i + 1, d)
      if (e1 < 0) return "unterminated `s' command"
      const e2 = findDelim(script, e1 + 1, d)
      if (e2 < 0) return "unterminated `s' command"
      const pat = script.slice(i + 1, e1)
      cmd.repl = script.slice(e1 + 1, e2)
      i = e2 + 1
      let fl = ''
      while (i < script.length && /[gpiI0-9]/.test(script[i] as string)) fl += script[i++]
      cmd.global = fl.includes('g')
      cmd.print = fl.includes('p')
      try {
        cmd.re = sedRegex(pat, (fl.includes('g') ? 'g' : '') + (/[iI]/.test(fl) ? 'i' : ''))
      } catch {
        return `-e expression #1, char ${i}: Invalid preceding regular expression`
      }
    } else if (ch === 'p' || ch === 'd' || ch === 'q') {
      // no argument
    } else if (ch === 'a' || ch === 'i' || ch === 'c') {
      cmd.text =
        script
          .slice(i)
          .replace(/^\\?\s*/, '')
          .split(/;|\n/)[0] ?? ''
      i += script.slice(i).split(/;|\n/)[0]?.length ?? 0
    } else return `-e expression #1, char ${i}: unknown command: \`${ch}'`
    cmds.push(cmd)
  }
  return cmds
}

function findDelim(s: string, from: number, d: string): number {
  for (let i = from; i < s.length; i++) {
    if (s[i] === '\\') {
      i++
      continue
    }
    if (s[i] === d) return i
  }
  return -1
}

function sedReplace(repl: string, m: RegExpExecArray | string[]): string {
  let out = ''
  for (let i = 0; i < repl.length; i++) {
    const ch = repl[i]
    if (ch === '\\' && i + 1 < repl.length) {
      const n = repl[++i] as string
      if (/\d/.test(n)) out += m[Number(n)] ?? ''
      else if (n === 'n') out += '\n'
      else if (n === 't') out += '\t'
      else out += n
    } else if (ch === '&') out += m[0]
    else out += ch
  }
  return out
}

function runSed(cmds: SedCmd[], text: string, quiet: boolean): string {
  const ls = text.split('\n')
  const trailing = text.endsWith('\n')
  if (trailing) ls.pop()
  let out = ''
  const active = new Map<SedCmd, boolean>()
  for (let n = 1; n <= ls.length; n++) {
    let line = ls[n - 1] as string
    const last = n === ls.length
    let deleted = false
    let quit = false
    for (const cmd of cmds) {
      let hit = true
      if (cmd.addr) {
        if (cmd.addr2 !== undefined) {
          const on = active.get(cmd) ?? false
          if (!on && cmd.addr(line, n, last)) {
            active.set(cmd, true)
            hit = true
            if (cmd.addr2 && cmd.addr2(line, n, last)) active.set(cmd, false)
          } else if (on) {
            hit = true
            if (cmd.addr2 && cmd.addr2(line, n, last)) active.set(cmd, false)
          } else hit = false
        } else hit = cmd.addr(line, n, last)
      }
      if (!hit) continue
      if (cmd.cmd === 'd') {
        deleted = true
        break
      }
      if (cmd.cmd === 'p') out += line + '\n'
      if (cmd.cmd === 'q') {
        quit = true
        break
      }
      if (cmd.cmd === 'a') out += ''
      if (cmd.cmd === 's' && cmd.re) {
        cmd.re.lastIndex = 0
        let changed = false
        if (cmd.global) {
          line = line.replace(cmd.re, (...args: unknown[]) => {
            changed = true
            const groups = args.slice(0, -2).map(String)
            return sedReplace(cmd.repl ?? '', groups)
          })
        } else {
          const m = cmd.re.exec(line)
          if (m) {
            changed = true
            line = line.slice(0, m.index) + sedReplace(cmd.repl ?? '', m) + line.slice(m.index + m[0].length)
          }
        }
        if (changed && cmd.print) out += line + '\n'
      }
    }
    if (!deleted && !quiet) out += line + (last && !trailing ? '' : '\n')
    for (const cmd of cmds)
      if (cmd.cmd === 'a' && (!cmd.addr || cmd.addr(line, n, last)) && !deleted)
        out += (cmd.text ?? '') + '\n'
    if (quit) break
  }
  return out
}

function sed(c: Ctx): number {
  const args = c.argv.slice(1)
  let inPlace = false
  let quiet = false
  const scripts: string[] = []
  const files: string[] = []
  for (let i = 0; i < args.length; i++) {
    const a = args[i] as string
    if (a === '-i' || a.startsWith('-i') || a === '--in-place') inPlace = true
    else if (a === '-n' || a === '--quiet') quiet = true
    else if (a === '-e') scripts.push(args[++i] ?? '')
    else if (a === '-E' || a === '-r') continue
    else if (a.startsWith('-') && a !== '-') {
      if (/^-[ni]+$/.test(a)) {
        if (a.includes('n')) quiet = true
        if (a.includes('i')) inPlace = true
        continue
      }
      return badOption(c, 'sed', a.slice(1, 2))
    } else if (!scripts.length) scripts.push(a)
    else files.push(a)
  }
  if (!scripts.length) {
    c.err('Usage: sed [OPTION]... {script-only-if-no-other-script} [input-file]...\n')
    return 1
  }
  const cmds = parseSed(scripts.join('\n'))
  if (typeof cmds === 'string') {
    c.err(`sed: ${cmds}\n`)
    return 1
  }
  if (inPlace && !files.length) {
    c.err('sed: no input files\n')
    return 1
  }
  let status = 0
  const vfs = c.m.vfs
  for (const file of files.length ? files : ['-']) {
    let text: string
    try {
      text = readInput(c, file)
    } catch (e) {
      c.err(`sed: can't read ${file}: ${msg(e)}\n`)
      status = 2
      continue
    }
    const result = runSed(cmds, text, quiet)
    if (!inPlace) {
      c.out(result)
      continue
    }
    // sed -i writes a new file and renames it over the old name: the inode changes and a
    // symlink at that name is replaced by a regular file
    try {
      const { dir, name } = vfs.resolveParent(file, c.sh.cwdId, c.cred)
      const d = vfs.get(dir)
      if (!vfs.can(c.cred, d, 3)) throw new FsError('EACCES')
      const oldId = vfs.childId(d, name)
      const old = oldId === undefined ? null : vfs.get(oldId)
      const realOld = vfs.get(res(c, file, true))
      vfs.unlinkEntry(dir, name)
      const nn = vfs.createIn(dir, name, 'file', realOld.mode, c.cred)
      if (c.cred.uid === 0 || realOld.uid === c.cred.uid) {
        nn.uid = realOld.uid
        nn.gid = realOld.gid
      }
      vfs.setContent(nn, result, c.cred)
      void old
    } catch (e) {
      c.err(`sed: couldn't open temporary file ${file}: ${msg(e)}\n`)
      status = 4
    }
  }
  return status
}

// ---------------- awk (small subset) ----------------

function awk(c: Ctx): number {
  const args = c.argv.slice(1)
  let fs: string | null = null
  const files: string[] = []
  let prog: string | null = null
  for (let i = 0; i < args.length; i++) {
    const a = args[i] as string
    if (a === '-F') fs = args[++i] ?? ' '
    else if (a.startsWith('-F')) fs = a.slice(2)
    else if (prog === null) prog = a
    else files.push(a)
  }
  if (prog === null) {
    c.err('usage: awk [-F fs][-v var=value][prog | -f progfile][file ...]\n')
    return 2
  }
  // pattern { print ... } blocks, BEGIN/END, simple comparisons and regex patterns
  const blocks: { pat: string; action: string }[] = []
  const re = /\s*(BEGIN|END|[^{]*?)\s*\{([^}]*)\}\s*/gy
  let m: RegExpExecArray | null
  let consumed = 0
  while ((m = re.exec(prog))) {
    blocks.push({ pat: (m[1] ?? '').trim(), action: (m[2] ?? '').trim() })
    consumed = re.lastIndex
  }
  if (!blocks.length && /^[^{}]+$/.test(prog)) blocks.push({ pat: prog.trim(), action: 'print' })
  else if (consumed < prog.trim().length) {
    c.err(
      simNote(
        'this awk program uses features beyond the small subset modelled here (pattern { print ... } blocks)',
      ),
    )
    return 2
  }
  let text = ''
  for (const f of files.length ? files : ['-']) {
    try {
      text += readInput(c, f)
    } catch (e) {
      c.err(`awk: cannot open "${f}" (${msg(e)})\n`)
      return 2
    }
  }
  const vars: Record<string, number> = {}
  let NR = 0
  let fields: string[] = []
  let line = ''
  const field = (i: number) => (i === 0 ? line : (fields[i - 1] ?? ''))
  const evalExpr = (e: string): string => {
    e = e.trim()
    const sm = /^"(.*)"$/.exec(e)
    if (sm) return (sm[1] ?? '').replace(/\\n/g, '\n').replace(/\\t/g, '\t')
    const fm = /^\$(\d+|NF)$/.exec(e)
    if (fm) return field(fm[1] === 'NF' ? fields.length : Number(fm[1]))
    if (e === 'NR') return String(NR)
    if (e === 'NF') return String(fields.length)
    if (/^-?\d+(\.\d+)?$/.test(e)) return e
    if (/^[A-Za-z_]\w*$/.test(e)) return String(vars[e] ?? '')
    const parts = e.split(/\s+/)
    if (parts.length > 1) return parts.map(evalExpr).join('')
    return ''
  }
  const test = (pat: string): boolean => {
    if (!pat) return true
    const rm = /^\/(.*)\/$/.exec(pat)
    if (rm) return new RegExp(rm[1] as string).test(line)
    const cm = /^(.+?)\s*(==|!=|>=|<=|>|<|~)\s*(.+)$/.exec(pat)
    if (cm) {
      const a = evalExpr(cm[1] as string)
      const op = cm[2]
      if (op === '~') {
        const r = /^\/(.*)\/$/.exec((cm[3] as string).trim())
        return r ? new RegExp(r[1] as string).test(a) : false
      }
      const b = evalExpr(cm[3] as string)
      const na = Number(a)
      const nb = Number(b)
      const numeric = a !== '' && b !== '' && !Number.isNaN(na) && !Number.isNaN(nb)
      const x: number | string = numeric ? na : a
      const y: number | string = numeric ? nb : b
      switch (op) {
        case '==':
          return x === y
        case '!=':
          return x !== y
        case '>':
          return x > y
        case '<':
          return x < y
        case '>=':
          return x >= y
        case '<=':
          return x <= y
      }
    }
    return false
  }
  let out = ''
  let unsupported = false
  const run = (action: string) => {
    for (const stmt of action
      .split(';')
      .map((s) => s.trim())
      .filter(Boolean)) {
      if (stmt === 'print' || stmt === 'print $0') {
        out += line + '\n'
        continue
      }
      const pm = /^print\s+(.*)$/.exec(stmt)
      if (pm) {
        out +=
          (pm[1] as string)
            .split(',')
            .map((x) => evalExpr(x))
            .join(' ') + '\n'
        continue
      }
      const am = /^([A-Za-z_]\w*)\s*(\+=|=)\s*(.+)$/.exec(stmt)
      if (am) {
        const v = Number(evalExpr(am[3] as string)) || 0
        vars[am[1] as string] = am[2] === '+=' ? (vars[am[1] as string] ?? 0) + v : v
        continue
      }
      const im = /^([A-Za-z_]\w*)\+\+$/.exec(stmt)
      if (im) {
        vars[im[1] as string] = (vars[im[1] as string] ?? 0) + 1
        continue
      }
      unsupported = true
    }
  }
  for (const b of blocks) if (b.pat === 'BEGIN') run(b.action)
  for (const l of lines(text)) {
    NR++
    line = l
    fields = fs === null || fs === ' ' ? l.trim().split(/\s+/).filter(Boolean) : l.split(fs)
    for (const b of blocks) if (b.pat !== 'BEGIN' && b.pat !== 'END' && test(b.pat)) run(b.action)
  }
  line = ''
  fields = []
  for (const b of blocks) if (b.pat === 'END') run(b.action)
  c.out(out)
  if (unsupported) c.err(simNote('part of this awk program is beyond the subset modelled here'))
  return 0
}

// ---------------- nl / od / dos2unix / xargs / echo / printf / seq ----------------

function nl(c: Ctx): number {
  let text: string
  const file = c.argv[1] ?? '-'
  try {
    text = readInput(c, file)
  } catch (e) {
    c.err(`nl: ${quotef(file)}: ${msg(e)}\n`)
    return 1
  }
  let n = 0
  c.out(
    lines(text)
      .map((l) => (l === '' ? '' : `${String(++n).padStart(6)}\t${l}`))
      .join('\n') + '\n',
  )
  return 0
}

function od(c: Ctx): number {
  const args = c.argv.slice(1)
  const files = args.filter((a) => !a.startsWith('-'))
  if (!args.includes('-c') && !args.includes('-An')) {
    c.err(simNote('only od -c is modelled here'))
  }
  let text = ''
  for (const f of files.length ? files : ['-']) {
    try {
      text += readInput(c, f)
    } catch (e) {
      c.err(`od: ${f}: ${msg(e)}\n`)
      return 1
    }
  }
  const bytes = new TextEncoder().encode(text)
  const show = (b: number) => {
    const map: Record<number, string> = {
      0: '\\0',
      7: '\\a',
      8: '\\b',
      9: '\\t',
      10: '\\n',
      11: '\\v',
      12: '\\f',
      13: '\\r',
    }
    if (map[b] !== undefined) return map[b] as string
    if (b >= 32 && b < 127) return String.fromCharCode(b)
    return b.toString(8).padStart(3, '0')
  }
  let out = ''
  for (let i = 0; i < bytes.length; i += 16) {
    out += i.toString(8).padStart(7, '0')
    for (const b of bytes.slice(i, i + 16)) out += show(b).padStart(4)
    out += '\n'
  }
  out += bytes.length.toString(8).padStart(7, '0') + '\n'
  c.out(out)
  return 0
}

function dos2unix(c: Ctx, toUnix: boolean): number {
  const name = toUnix ? 'dos2unix' : 'unix2dos'
  const files = c.argv.slice(1).filter((a) => !a.startsWith('-'))
  if (!files.length) {
    const input = c.io.stdin ?? ''
    c.out(toUnix ? input.replace(/\r\n/g, '\n') : input.replace(/\r?\n/g, '\r\n'))
    return 0
  }
  let status = 0
  for (const f of files) {
    try {
      const id = res(c, f)
      const n = c.m.vfs.get(id)
      if (n.type === 'dir') {
        c.err(`${name}: Skipping ${f}, not a regular file.\n`)
        continue
      }
      if (!c.m.vfs.can(c.cred, n, 4)) throw new FsError('EACCES')
      const text = c.m.vfs.readContent(n)
      c.err(`${name}: converting file ${f} to ${toUnix ? 'Unix' : 'DOS'} format...\n`)
      if (!c.m.vfs.can(c.cred, n, 2)) throw new FsError('EACCES')
      c.m.vfs.setContent(n, toUnix ? text.replace(/\r\n/g, '\n') : text.replace(/\r?\n/g, '\r\n'), c.cred)
    } catch (e) {
      c.err(`${name}: ${f}: ${msg(e)}\n`)
      status = 2
    }
  }
  return status
}

// xargs(1), GNU findutils subset: -0, -d DELIM, -n MAX-ARGS, -L MAX-LINES, -I REPLACE, -r, -t.
// Exit status as documented: 123 if any run failed with 1 to 125, 127 if the command was not found.
function xargs(c: Ctx): number {
  const args = c.argv.slice(1)
  let nul = false
  let delim: string | null = null
  let maxArgs = 0
  let maxLines = 0
  let replace: string | null = null
  let noRunIfEmpty = false
  let trace = false
  let i = 0
  const need = (opt: string) => {
    const v = args[++i]
    if (v === undefined) {
      c.err(`xargs: option requires an argument -- '${opt}'\n`)
      return null
    }
    return v
  }
  for (; i < args.length; i++) {
    const a = args[i] as string
    if (a === '--') {
      i++
      break
    }
    if (!a.startsWith('-') || a === '-') break
    if (a === '-0' || a === '--null') nul = true
    else if (a === '-r' || a === '--no-run-if-empty') noRunIfEmpty = true
    else if (a === '-t' || a === '--verbose') trace = true
    else if (a === '-d' || a.startsWith('-d')) {
      const v = a === '-d' ? need('d') : a.slice(2)
      if (v === null) return 1
      delim = v === '\\n' ? '\n' : v === '\\t' ? '\t' : v
    } else if (a === '-n' || /^-n\d+$/.test(a) || a.startsWith('--max-args=')) {
      const v = a === '-n' ? need('n') : a.startsWith('--') ? a.split('=')[1]! : a.slice(2)
      if (v === null) return 1
      maxArgs = Number(v)
    } else if (a === '-L' || /^-L\d+$/.test(a)) {
      const v = a === '-L' ? need('L') : a.slice(2)
      if (v === null) return 1
      maxLines = Number(v)
    } else if (a === '-I' || (a.startsWith('-I') && a.length > 2)) {
      const v = a === '-I' ? need('I') : a.slice(2)
      if (v === null) return 1
      replace = v
    } else {
      c.err(simNote(`xargs ${a} is not modelled; supported: -0 -d -n -L -I -r -t`))
      return 1
    }
  }
  const cmd = args.slice(i).length ? args.slice(i) : ['echo']
  const input = c.io.stdin ?? ''
  const lines = input.split('\n').filter((l) => l.trim() !== '')
  const items = nul
    ? input.split('\0').filter(Boolean)
    : delim !== null
      ? input.split(delim).filter((x, k, arr) => x !== '' || k < arr.length - 1)
      : input.split(/\s+/).filter(Boolean)

  // Build the list of command lines to run.
  const runs: string[][] = []
  if (replace !== null) {
    const units = nul || delim !== null ? items : lines.map((l) => l.trim())
    for (const u of units) runs.push(cmd.map((w) => w.split(replace as string).join(u)))
  } else if (maxLines > 0) {
    for (let k = 0; k < lines.length; k += maxLines)
      runs.push([...cmd, ...lines.slice(k, k + maxLines).flatMap((l) => l.split(/\s+/).filter(Boolean))])
  } else if (maxArgs > 0) {
    for (let k = 0; k < items.length; k += maxArgs) runs.push([...cmd, ...items.slice(k, k + maxArgs)])
  } else if (items.length) runs.push([...cmd, ...items])
  if (!runs.length && !noRunIfEmpty && replace === null) runs.push([...cmd])

  let status = 0
  for (const argv of runs) {
    if (BUILTINS[argv[0] as string] && argv[0] !== 'echo' && argv[0] !== 'kill' && argv[0] !== 'printf') {
      c.err(`xargs: ${argv[0]}: No such file or directory\n`)
      return 127
    }
    if (trace) c.err(argv.join(' ') + '\n')
    const code = c.m.interp.execExternal(c.sh, argv, c.env, { ...c.io, stdin: '' }, c.cred, { top: false })
    if (code === 127) return 127
    if (code === 255) {
      c.err(`xargs: ${argv[0]}: exited with status 255; aborting\n`)
      return 124
    }
    if (code !== 0) status = 123
  }
  return status
}

function seq(c: Ctx): number {
  const nums = c.argv.slice(1).map(Number)
  const [a, b, d] =
    nums.length === 1
      ? [1, nums[0] as number, 1]
      : nums.length === 2
        ? [nums[0] as number, nums[1] as number, 1]
        : [nums[0] as number, nums[2] as number, nums[1] as number]
  let out = ''
  for (let i = a; d > 0 ? i <= b : i >= b; i += d) out += `${i}\n`
  c.out(out)
  return 0
}

register('head', (c) => headTail(c, 'head'))
register('tail', (c) => headTail(c, 'tail'))
register('wc', wc)
register(['grep', 'egrep', 'fgrep'], grep)
register('sort', sort)
register('uniq', uniq)
register('cut', cut)
register('tr', tr)
register('sed', sed)
register(['awk', 'mawk'], awk)
register('nl', nl)
register('od', od)
register('dos2unix', (c) => dos2unix(c, true))
register('unix2dos', (c) => dos2unix(c, false))
register('xargs', xargs)
register('seq', seq)
register('echo', (c) => (BUILTINS.echo as (c: Ctx) => number)(c))
register('printf', (c) => (BUILTINS.printf as (c: Ctx) => number)(c))
