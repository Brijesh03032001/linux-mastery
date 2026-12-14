// File and directory programs (GNU coreutils 8.32 behaviour and wording).
import { register, parseOpts, type Ctx } from './ctx'
import {
  badOption,
  columns,
  group,
  lsDate,
  modeString,
  msg,
  owner,
  readInput,
  res,
  sizeCol,
  tryHelp,
  tryRes,
} from './common'
import type { Inode } from '../vfs'
import {
  C,
  FsError,
  basename,
  blocks4k,
  dirname,
  fnmatch,
  human,
  join,
  quoteaf,
  quotef,
  quoteLocale,
  simNote,
  statDate,
} from '../util'
import { byteSort } from '../shell/interp'
import { groupByName, userByName } from '../users'

// ---------------- ls ----------------

const ARCHIVE = /\.(tar|tgz|gz|zip|xz|bz2|deb|rpm|zst|7z|iso)$/
const IMAGE = /\.(png|jpg|jpeg|gif|svg|bmp)$/

function colorFor(n: Inode, dangling: boolean): string {
  if (n.type === 'dir') {
    if (n.mode & 0o1000 && n.mode & 0o002) return '30;42'
    if (n.mode & 0o002) return '34;42'
    if (n.mode & 0o1000) return '37;44'
    return '01;34'
  }
  if (n.type === 'symlink') return dangling ? '40;31;01' : '01;36'
  if (n.type === 'char' || n.type === 'block') return '40;33;01'
  if (n.type === 'fifo') return '40;33'
  if (n.type === 'socket') return '01;35'
  if (n.mode & 0o4000) return '37;41'
  if (n.mode & 0o2000) return '30;43'
  if (n.mode & 0o111) return '01;32'
  return ''
}

function classify(n: Inode | null): string {
  if (!n) return ''
  if (n.type === 'dir') return '/'
  if (n.type === 'symlink') return '@'
  if (n.type === 'fifo') return '|'
  if (n.type === 'socket') return '='
  if (n.type === 'file' && n.mode & 0o111) return '*'
  return ''
}

const NEEDS_QUOTE = /[^A-Za-z0-9_@%+=:,./~^-]/

interface LsEntry {
  name: string
  node: Inode | null
  path: string
}

function ls(c: Ctx): number {
  const o = parseOpts(c.argv.slice(1), {
    flags: 'lainhdRrtS1CFAUc',
    long: {
      all: 'a',
      'almost-all': 'A',
      'human-readable': 'h',
      inode: 'i',
      directory: 'd',
      recursive: 'R',
      reverse: 'r',
      classify: 'F',
      color: 'color',
      'numeric-uid-gid': 'n',
    },
  })
  if (o.bad) return badOption(c, 'ls', o.bad)
  const f = o.flags
  const long = f.has('l') || f.has('n')
  const colorArg = o.values.get('color')?.[0] ?? (f.has('color') ? 'always' : 'never')
  const color =
    colorArg === 'always' || colorArg === 'yes' || ((colorArg === 'auto' || colorArg === 'tty') && c.tty)
  const oneCol = f.has('1') || (!c.tty && !f.has('C'))
  const all = f.has('a')
  const almost = f.has('A')
  const vfs = c.m.vfs
  let status = 0
  const now = c.m.s.clock

  const quoteName = (name: string) => (c.tty && NEEDS_QUOTE.test(name) ? quoteaf(name) : name)
  const paint = (name: string, n: Inode | null, dangling = false) => {
    const q = quoteName(name)
    if (!color || !n) return q
    let code = colorFor(n, dangling)
    if (!code && ARCHIVE.test(name)) code = '01;31'
    if (!code && IMAGE.test(name)) code = '01;35'
    return code ? `\x1b[${code}m${q}\x1b[0m` : q
  }

  const target = (e: LsEntry): { node: Inode | null; dangling: boolean } => {
    if (!e.node || e.node.type !== 'symlink') return { node: null, dangling: false }
    const id = vfs.tryResolve(e.path, c.sh.cwdId, c.cred, true)
    return id === null ? { node: null, dangling: true } : { node: vfs.get(id), dangling: false }
  }

  const sortEntries = (es: LsEntry[]) => {
    if (!f.has('U')) {
      es.sort((a, b) => {
        if (f.has('t') && a.node && b.node) {
          const d = f.has('c') ? b.node.ctime - a.node.ctime : b.node.mtime - a.node.mtime
          if (d !== 0) return d
        }
        if (f.has('S') && a.node && b.node && b.node.size !== a.node.size) return b.node.size - a.node.size
        return byteSort(a.name, b.name)
      })
    }
    if (f.has('r')) es.reverse()
    return es
  }

  const render = (es: LsEntry[], showTotal: boolean): string => {
    if (!es.length) return showTotal && long ? 'total 0\n' : ''
    const anyQuoted = c.tty && es.some((e) => NEEDS_QUOTE.test(e.name))
    const pad = (e: LsEntry) => (anyQuoted && !NEEDS_QUOTE.test(e.name) ? ' ' : '')
    if (long) {
      const nodes = es.map((e) => e.node)
      const w = (fn: (n: Inode) => string) => Math.max(0, ...nodes.map((n) => (n ? fn(n).length : 1)))
      const wIno = w((n) => String(n.ino))
      const wLink = w((n) => String(n.nlink))
      const wOwn = w((n) => (f.has('n') ? String(n.uid) : owner(c, n)))
      const wGrp = w((n) => (f.has('n') ? String(n.gid) : group(c, n)))
      const wSize = w((n) => sizeCol(n, f.has('h')))
      let out = ''
      if (showTotal) {
        const kib = es.reduce((a, e) => a + (e.node ? allocated(e.node) / 1024 : 0), 0)
        out += `total ${f.has('h') ? (kib === 0 ? '0' : human(kib * 1024)) : kib}\n`
      }
      for (const e of es) {
        const n = e.node
        if (!n) {
          out += `${f.has('i') ? '?'.padStart(wIno) + ' ' : ''}-????????? ? ${'?'.padEnd(wOwn)} ${'?'.padEnd(wGrp)} ${'?'.padStart(wSize)}            ? ${e.name}\n`
          continue
        }
        const t = target(e)
        let name = pad(e) + paint(e.name, n, t.dangling)
        if (n.type === 'symlink') {
          const tgt = n.target ?? ''
          name += ` -> ${t.node ? paint(tgt, t.node) : color ? `\x1b[40;31;01m${tgt}\x1b[0m` : tgt}`
          if (f.has('F') && t.node) name += classify(t.node)
        } else if (f.has('F')) name += classify(n)
        out +=
          (f.has('i') ? String(n.ino).padStart(wIno) + ' ' : '') +
          `${modeString(n)} ${String(n.nlink).padStart(wLink)} ${(f.has('n') ? String(n.uid) : owner(c, n)).padEnd(wOwn)} ${(f.has('n') ? String(n.gid) : group(c, n)).padEnd(wGrp)} ${sizeCol(n, f.has('h')).padStart(wSize)} ${lsDate(n.mtime, now)} ${name}\n`
      }
      return out
    }
    const wIno = f.has('i') ? Math.max(...es.map((e) => String(e.node?.ino ?? '?').length)) : 0
    const items = es.map((e) => {
      const t = target(e)
      const cls = f.has('F') ? classify(e.node) : ''
      const plain = pad(e) + quoteName(e.name) + cls
      const ino = f.has('i') ? String(e.node?.ino ?? '?').padStart(wIno) + ' ' : ''
      return {
        text: ino + pad(e) + paint(e.name, e.node, t.dangling) + cls,
        width: ino.length + plain.length,
      }
    })
    if (oneCol) return items.map((i) => i.text + '\n').join('')
    return columns(items, c.m.s.cols || 80)
  }

  const listDir = (path: string, id: number): { entries: LsEntry[]; error: string | null } => {
    const d = vfs.get(id)
    if (!vfs.can(c.cred, d, 4))
      return { entries: [], error: `ls: cannot open directory ${quoteaf(path)}: Permission denied\n` }
    const canStat = vfs.can(c.cred, d, 1)
    const names = vfs.names(d).filter((n) => all || almost || !n.startsWith('.'))
    if (all) names.push('.', '..')
    const entries: LsEntry[] = names.map((name) => {
      const p = path === '/' ? `/${name}` : `${path.replace(/\/$/, '')}/${name}`
      if (!canStat && (long || color || f.has('F') || f.has('i') || f.has('t')))
        return { name, node: null, path: p }
      let node: Inode | null
      if (name === '.') node = d
      else if (name === '..') node = vfs.get(vfs.parentOf(id))
      else {
        const cid = vfs.childId(d, name)
        node = cid === undefined ? null : vfs.get(vfs.cross(cid))
      }
      return { name, node, path: p }
    })
    if (!canStat && long) {
      let err = ''
      for (const e of entries) err += `ls: cannot access ${quoteaf(e.path)}: Permission denied\n`
      return { entries, error: err || null }
    }
    return { entries: sortEntries(entries), error: null }
  }

  const args = o.rest.length ? o.rest : ['.']
  const files: LsEntry[] = []
  const dirs: { path: string; id: number }[] = []
  for (const a of args) {
    let id: number
    try {
      id = res(c, a, false)
    } catch (e) {
      c.err(`ls: cannot access ${quoteaf(a)}: ${msg(e)}\n`)
      status = 2
      continue
    }
    let n = vfs.get(id)
    const followCmdline = !long && !f.has('d') && !f.has('F')
    if (n.type === 'symlink' && (followCmdline || a.endsWith('/'))) {
      const tid = tryRes(c, a, true)
      if (tid !== null) {
        id = tid
        n = vfs.get(id)
      }
    } else if (n.type === 'symlink' && !f.has('d')) {
      const tid = tryRes(c, a, true)
      if (tid !== null && vfs.get(tid).type === 'dir' && a.endsWith('/')) {
        id = tid
        n = vfs.get(id)
      }
    }
    if (n.type === 'dir' && !f.has('d')) dirs.push({ path: a, id })
    else files.push({ name: a, node: n, path: a })
  }
  let out = ''
  if (files.length) out += render(sortEntries(files), false)
  const multi = args.length > 1 || f.has('R')
  const walk = (path: string, id: number, first: boolean) => {
    const { entries, error } = listDir(path, id)
    if (!first || files.length) out += '\n'
    if (multi) out += `${quoteName(path)}:\n`
    if (error) {
      c.out(out)
      out = ''
      c.err(error)
      status = 2
      if (!entries.length || !long) return
    }
    out += render(entries, true)
    if (f.has('R')) {
      for (const e of entries) {
        if (e.name === '.' || e.name === '..' || !e.node || e.node.type !== 'dir') continue
        walk(e.path, e.node.id, false)
      }
    }
  }
  sortEntriesByName(dirs).forEach((d, i) => walk(d.path, d.id, i === 0))
  c.out(out)
  return status
}

function sortEntriesByName<T extends { path: string }>(xs: T[]): T[] {
  return xs.sort((a, b) => byteSort(a.path, b.path))
}

export function allocated(n: Inode): number {
  if (n.type === 'dir') return 4096
  if (n.type === 'file') return blocks4k(n.size)
  if (n.type === 'symlink' && (n.target ?? '').length >= 60) return 4096
  return 0
}

// ---------------- cat ----------------

function showNonPrinting(s: string, ends: boolean, tabs: boolean): string {
  let out = ''
  for (const ch of s) {
    const code = ch.charCodeAt(0)
    if (ch === '\n') out += (ends ? '$' : '') + '\n'
    else if (ch === '\t') out += tabs ? '^I' : '\t'
    else if (code < 32) out += '^' + String.fromCharCode(code + 64)
    else if (code === 127) out += '^?'
    else out += ch
  }
  return out
}

function cat(c: Ctx): number {
  const o = parseOpts(c.argv.slice(1), {
    flags: 'nAETvbse',
    long: { number: 'n', 'show-all': 'A', 'show-ends': 'E', 'show-tabs': 'T', 'show-nonprinting': 'v' },
  })
  if (o.bad) return badOption(c, 'cat', o.bad)
  const f = o.flags
  const ends = f.has('A') || f.has('E') || f.has('e')
  const tabs = f.has('A') || f.has('T')
  const nonp = f.has('A') || f.has('v') || f.has('e') || f.has('T')
  let status = 0
  let lineNo = 0
  for (const file of o.rest.length ? o.rest : ['-']) {
    let text: string
    try {
      text = readInput(c, file)
    } catch (e) {
      c.err(`cat: ${quotef(file)}: ${msg(e)}\n`)
      status = 1
      continue
    }
    if (f.has('n') || f.has('b')) {
      const ls = text.split('\n')
      const trailing = text.endsWith('\n')
      if (trailing) ls.pop()
      text =
        ls.map((l) => (f.has('b') && l === '' ? '' : `${String(++lineNo).padStart(6)}\t${l}`)).join('\n') +
        (trailing ? '\n' : '')
    }
    if (nonp || ends) text = showNonPrinting(text, ends, tabs)
    c.out(text)
  }
  return status
}

// ---------------- touch / mkdir / rmdir ----------------

function touch(c: Ctx): number {
  const o = parseOpts(c.argv.slice(1), { flags: 'acm', withArg: 'dt', long: { 'no-create': 'c' } })
  if (!o.rest.length) {
    c.err('touch: missing file operand\n')
    tryHelp(c, 'touch')
    return 1
  }
  let status = 0
  const vfs = c.m.vfs
  for (const file of o.rest) {
    try {
      const id = tryRes(c, file)
      if (id !== null) {
        const n = vfs.get(id)
        if (n.uid !== c.cred.uid && c.cred.uid !== 0 && !vfs.can(c.cred, n, 2)) throw new FsError('EACCES')
        n.mtime = n.atime = n.ctime = c.m.s.clock
        continue
      }
      if (o.flags.has('c')) continue
      c.m.openWrite(c.sh.cwdId, file, c.cred, c.sh.umask, true)
    } catch (e) {
      c.err(`touch: cannot touch ${quoteaf(file)}: ${msg(e)}\n`)
      status = 1
    }
  }
  return status
}

function mkdir(c: Ctx): number {
  const o = parseOpts(c.argv.slice(1), {
    flags: 'pv',
    withArg: 'm',
    long: { parents: 'p', verbose: 'v' },
    longArg: ['mode'],
  })
  if (o.bad) return badOption(c, 'mkdir', o.bad)
  if (!o.rest.length) {
    c.err('mkdir: missing operand\n')
    tryHelp(c, 'mkdir')
    return 1
  }
  const vfs = c.m.vfs
  const modeArg = o.values.get('m')?.[0] ?? o.values.get('mode')?.[0]
  let status = 0
  const make = (path: string, explicit: boolean): boolean => {
    try {
      const { dir, name } = vfs.resolveParent(path, c.sh.cwdId, c.cred)
      const d = vfs.get(dir)
      if (vfs.childId(d, name) !== undefined || name === '.' || name === '..') {
        if (o.flags.has('p')) {
          const id = tryRes(c, path)
          if (id !== null && vfs.get(id).type === 'dir') return true
        }
        throw new FsError('EEXIST')
      }
      if (!vfs.can(c.cred, d, 3)) throw new FsError('EACCES')
      let mode = 0o777 & ~c.sh.umask
      if (explicit && modeArg) mode = parseChmod(modeArg, 0o777 & ~c.sh.umask, true, c.sh.umask) ?? mode
      vfs.createIn(dir, name, 'dir', mode, c.cred)
      if (o.flags.has('v')) c.out(`mkdir: created directory ${quoteaf(path)}\n`)
      return true
    } catch (e) {
      c.err(`mkdir: cannot create directory ${quoteLocale(path)}: ${msg(e)}\n`)
      status = 1
      return false
    }
  }
  for (const path of o.rest) {
    if (o.flags.has('p')) {
      const parts = path.split('/').filter(Boolean)
      let acc = path.startsWith('/') ? '/' : ''
      for (let i = 0; i < parts.length; i++) {
        acc = acc === '' ? (parts[i] as string) : acc.endsWith('/') ? acc + parts[i] : `${acc}/${parts[i]}`
        const existing = tryRes(c, acc)
        if (existing !== null && vfs.get(existing).type === 'dir') continue
        if (existing !== null && i < parts.length - 1) {
          c.err(`mkdir: cannot create directory ${quoteLocale(path)}: Not a directory\n`)
          status = 1
          break
        }
        if (!make(acc, i === parts.length - 1)) break
      }
    } else make(path, true)
  }
  return status
}

function rmdir(c: Ctx): number {
  const args = c.argv.slice(1).filter((a) => a !== '-p' && a !== '-v')
  if (!args.length) {
    c.err('rmdir: missing operand\n')
    tryHelp(c, 'rmdir')
    return 1
  }
  const vfs = c.m.vfs
  let status = 0
  for (const path of args) {
    try {
      const id = res(c, path, false)
      const n = vfs.get(id)
      if (n.type !== 'dir') throw new FsError('ENOTDIR')
      if (vfs.names(n).length) throw new FsError('ENOTEMPTY')
      const { dir, name } = vfs.resolveParent(path, c.sh.cwdId, c.cred)
      const d = vfs.get(dir)
      if (!vfs.can(c.cred, d, 3)) throw new FsError('EACCES')
      if (stickyBlocks(c, d, n)) throw new FsError('EPERM')
      if (n.id === vfs.cross(n.id) && c.m.s.vfs.covered.has(id)) throw new FsError('EBUSY')
      vfs.unlinkEntry(dir, name)
    } catch (e) {
      c.err(`rmdir: failed to remove ${quoteaf(path)}: ${msg(e)}\n`)
      status = 1
    }
  }
  return status
}

function stickyBlocks(c: Ctx, dir: Inode, n: Inode) {
  return (dir.mode & 0o1000) !== 0 && c.cred.uid !== 0 && c.cred.uid !== n.uid && c.cred.uid !== dir.uid
}

// ---------------- rm ----------------

function rm(c: Ctx): number {
  const o = parseOpts(c.argv.slice(1), {
    flags: 'rRfivdI',
    long: {
      recursive: 'r',
      force: 'f',
      verbose: 'v',
      dir: 'd',
      'no-preserve-root': 'npr',
      'preserve-root': 'pr',
      interactive: 'i',
    },
  })
  if (o.bad) return badOption(c, 'rm', o.bad)
  const f = o.flags
  const recursive = f.has('r') || f.has('R')
  const force = f.has('f')
  if (!o.rest.length) {
    if (force) return 0
    c.err('rm: missing operand\n')
    tryHelp(c, 'rm')
    return 1
  }
  const vfs = c.m.vfs
  let status = 0
  if ((f.has('i') || f.has('I')) && !force)
    c.err(simNote('rm -i would ask before each removal; the simulator answers yes'))
  const fail = (path: string, e: unknown) => {
    c.err(`rm: cannot remove ${quoteaf(path)}: ${msg(e)}\n`)
    status = 1
  }
  const removeOne = (path: string, dirId: number, name: string, n: Inode): boolean => {
    const d = vfs.get(dirId)
    if (!vfs.can(c.cred, d, 3)) {
      fail(path, new FsError('EACCES'))
      return false
    }
    if (stickyBlocks(c, d, n)) {
      fail(path, new FsError('EPERM'))
      return false
    }
    if (n.type === 'file' && !force && c.io.stdin === null && c.cred.uid !== 0 && !vfs.can(c.cred, n, 2)) {
      c.err(
        simNote(
          `rm would ask "remove write-protected regular file ${quoteaf(path)}?" here; the simulator answers yes`,
        ),
      )
    }
    vfs.unlinkEntry(dirId, name)
    if (f.has('v'))
      c.out(n.type === 'dir' ? `removed directory ${quoteaf(path)}\n` : `removed ${quoteaf(path)}\n`)
    return true
  }
  const removeTree = (path: string, dirId: number, name: string, n: Inode): boolean => {
    if (n.type === 'dir') {
      if (!vfs.can(c.cred, n, 5)) {
        // cannot list it; try removing it as an (empty?) directory
        if (vfs.names(n).length) {
          fail(path, new FsError('EACCES'))
          return false
        }
      } else {
        let ok = true
        for (const child of [...vfs.names(n)]) {
          const cid = vfs.childId(n, child)
          if (cid === undefined) continue
          const cn = vfs.get(cid)
          if (!removeTree(`${path.replace(/\/$/, '')}/${child}`, n.id, child, cn)) ok = false
        }
        if (!ok) return false
      }
    }
    return removeOne(path, dirId, name, n)
  }
  for (const path of o.rest) {
    const clean = path.replace(/\/+$/, '')
    if (recursive && (clean === '' || normalizeRoot(c, path))) {
      if (!f.has('npr')) {
        c.err(
          `rm: it is dangerous to operate recursively on ${quoteaf('/')}\nrm: use --no-preserve-root to override this failsafe\n`,
        )
        status = 1
        continue
      }
    }
    const base = basename(clean)
    if (base === '.' || base === '..') {
      c.err(`rm: refusing to remove '.' or '..' directory: skipping ${quoteaf(path)}\n`)
      status = 1
      continue
    }
    let id: number
    let parent: { dir: number; name: string }
    try {
      parent = vfs.resolveParent(path, c.sh.cwdId, c.cred)
      id = res(c, clean, false)
    } catch (e) {
      if (force && e instanceof FsError && e.code === 'ENOENT') continue
      fail(path, e)
      continue
    }
    const n = vfs.get(id)
    if (n.type === 'dir' && !recursive) {
      if (f.has('d')) {
        if (vfs.names(n).length) fail(path, new FsError('ENOTEMPTY'))
        else removeOne(path, parent.dir, parent.name, n)
        continue
      }
      fail(path, new FsError('EISDIR'))
      continue
    }
    if (c.m.s.vfs.covered.has(id)) {
      fail(path, new FsError('EBUSY'))
      continue
    }
    if (recursive) removeTree(path, parent.dir, parent.name, n)
    else removeOne(path, parent.dir, parent.name, n)
  }
  return status
}

function normalizeRoot(c: Ctx, path: string) {
  const id = tryRes(c, path)
  return id !== null && id === c.m.vfs.rootId()
}

// ---------------- cp / mv ----------------

function copyNode(
  c: Ctx,
  srcId: number,
  dstPath: string,
  opts: {
    recursive: boolean
    preserve: boolean
    noDeref: boolean
    verbose: boolean
    srcPath: string
    hard: boolean
  },
): boolean {
  const vfs = c.m.vfs
  const src = vfs.get(srcId)
  if (src.type === 'dir') {
    if (!opts.recursive) {
      c.err(`cp: -r not specified; omitting directory ${quoteaf(opts.srcPath)}\n`)
      return false
    }
    let dstId = tryRes(c, dstPath)
    if (dstId === null) {
      try {
        const { dir, name } = vfs.resolveParent(dstPath, c.sh.cwdId, c.cred)
        if (!vfs.can(c.cred, vfs.get(dir), 3)) throw new FsError('EACCES')
        const nd = vfs.createIn(
          dir,
          name,
          'dir',
          opts.preserve ? src.mode : src.mode & ~c.sh.umask & 0o777,
          c.cred,
        )
        if (opts.preserve && c.cred.uid === 0) {
          nd.uid = src.uid
          nd.gid = src.gid
        }
        dstId = nd.id
        if (opts.verbose) c.out(`${quoteaf(opts.srcPath)} -> ${quoteaf(dstPath)}\n`)
      } catch (e) {
        c.err(`cp: cannot create directory ${quoteaf(dstPath)}: ${msg(e)}\n`)
        return false
      }
    }
    if (!vfs.can(c.cred, src, 5)) {
      c.err(`cp: cannot access ${quoteaf(opts.srcPath)}: Permission denied\n`)
      return false
    }
    let ok = true
    for (const name of vfs.names(src)) {
      const cid = vfs.childId(src, name)
      if (cid === undefined) continue
      if (!copyNode(c, vfs.cross(cid), join(dstPath, name), { ...opts, srcPath: join(opts.srcPath, name) }))
        ok = false
    }
    return ok
  }
  if (src.type === 'symlink' && opts.noDeref) {
    try {
      const { dir, name } = vfs.resolveParent(dstPath, c.sh.cwdId, c.cred)
      const existing = vfs.childId(vfs.get(dir), name)
      if (existing !== undefined) vfs.unlinkEntry(dir, name)
      const ln = vfs.createIn(dir, name, 'symlink', 0o777, c.cred)
      ln.target = src.target ?? ''
      ln.size = ln.target.length
      return true
    } catch (e) {
      c.err(`cp: cannot create symbolic link ${quoteaf(dstPath)}: ${msg(e)}\n`)
      return false
    }
  }
  if (!vfs.can(c.cred, src, 4)) {
    c.err(`cp: cannot open ${quoteaf(opts.srcPath)} for reading: Permission denied\n`)
    return false
  }
  const existing = tryRes(c, dstPath)
  if (existing === srcId) {
    c.err(`cp: ${quoteaf(opts.srcPath)} and ${quoteaf(dstPath)} are the same file\n`)
    return false
  }
  if (opts.hard) {
    try {
      const { dir, name } = vfs.resolveParent(dstPath, c.sh.cwdId, c.cred)
      vfs.link(dir, name, srcId)
      return true
    } catch (e) {
      c.err(`cp: cannot create hard link ${quoteaf(dstPath)} to ${quoteaf(opts.srcPath)}: ${msg(e)}\n`)
      return false
    }
  }
  let id: number
  try {
    id = c.m.openWrite(c.sh.cwdId, dstPath, c.cred, c.sh.umask, false)
  } catch (e) {
    c.err(`cp: cannot create regular file ${quoteaf(dstPath)}: ${msg(e)}\n`)
    return false
  }
  const dst = vfs.get(id)
  const fresh = existing === null
  try {
    if (src.blob) {
      vfs.checkSpace(dst.dev, blocks4k(src.size), c.cred)
      dst.blob = true
      dst.size = src.size
      dst.content = src.content
      dst.mtime = dst.ctime = c.m.s.clock
    } else vfs.setContent(dst, vfs.readContent(src), c.cred)
  } catch (e) {
    c.err(`cp: error writing ${quoteaf(dstPath)}: ${msg(e)}\n`)
    return false
  }
  if (fresh) dst.mode = opts.preserve ? src.mode : src.mode & 0o777 & ~c.sh.umask
  if (opts.preserve) {
    dst.mode = src.mode
    dst.mtime = src.mtime
    if (c.cred.uid === 0) {
      dst.uid = src.uid
      dst.gid = src.gid
    }
  }
  if (opts.verbose) c.out(`${quoteaf(opts.srcPath)} -> ${quoteaf(dstPath)}\n`)
  return true
}

function cp(c: Ctx): number {
  const o = parseOpts(c.argv.slice(1), {
    flags: 'rRpafivPLlndHT',
    long: {
      recursive: 'r',
      archive: 'a',
      force: 'f',
      verbose: 'v',
      'no-dereference': 'P',
      dereference: 'L',
      link: 'l',
      preserve: 'p',
    },
  })
  if (o.bad) return badOption(c, 'cp', o.bad)
  const f = o.flags
  const args = o.rest
  if (args.length < 2) {
    c.err(
      args.length
        ? `cp: missing destination file operand after ${quoteaf(args[0] as string)}\n`
        : 'cp: missing file operand\n',
    )
    tryHelp(c, 'cp')
    return 1
  }
  const vfs = c.m.vfs
  const dest = args[args.length - 1] as string
  const sources = args.slice(0, -1)
  const destId = tryRes(c, dest)
  const destIsDir = destId !== null && vfs.get(destId).type === 'dir'
  if (sources.length > 1 && !destIsDir) {
    c.err(`cp: target ${quoteaf(dest)} is not a directory\n`)
    return 1
  }
  const recursive = f.has('r') || f.has('R') || f.has('a')
  let status = 0
  for (const s of sources) {
    const noDeref = f.has('P') || f.has('a') || f.has('d') || (recursive && !f.has('L'))
    let id: number
    try {
      id = res(c, s, !noDeref)
    } catch (e) {
      c.err(`cp: cannot stat ${quoteaf(s)}: ${msg(e)}\n`)
      status = 1
      continue
    }
    const target = destIsDir ? join(dest, basename(s)) : dest
    if (
      !copyNode(c, id, target, {
        recursive,
        preserve: f.has('p') || f.has('a'),
        noDeref,
        verbose: f.has('v'),
        srcPath: s,
        hard: f.has('l'),
      })
    )
      status = 1
  }
  return status
}

/** Is directory `dirId` the same as, or below, directory `ancestor`? */
function isInside(c: Ctx, dirId: number, ancestor: number): boolean {
  let cur = dirId
  for (let i = 0; i < 64; i++) {
    if (cur === ancestor) return true
    const p = c.m.vfs.parentOf(cur)
    if (p === cur) return false
    cur = p
  }
  return false
}

function mv(c: Ctx): number {
  const o = parseOpts(c.argv.slice(1), { flags: 'fivnT', long: { force: 'f', verbose: 'v' } })
  if (o.bad) return badOption(c, 'mv', o.bad)
  const args = o.rest
  if (args.length < 2) {
    c.err(
      args.length
        ? `mv: missing destination file operand after ${quoteaf(args[0] as string)}\n`
        : 'mv: missing file operand\n',
    )
    tryHelp(c, 'mv')
    return 1
  }
  const vfs = c.m.vfs
  const dest = args[args.length - 1] as string
  const sources = args.slice(0, -1)
  const destId = tryRes(c, dest)
  const destIsDir = destId !== null && vfs.get(destId).type === 'dir'
  if (sources.length > 1 && !destIsDir) {
    c.err(`mv: target ${quoteaf(dest)} is not a directory\n`)
    return 1
  }
  let status = 0
  for (const s of sources) {
    const target = destIsDir ? join(dest, basename(s)) : dest
    let srcId: number
    let sp: { dir: number; name: string }
    try {
      srcId = res(c, s, false)
      sp = vfs.resolveParent(s, c.sh.cwdId, c.cred)
    } catch (e) {
      c.err(`mv: cannot stat ${quoteaf(s)}: ${msg(e)}\n`)
      status = 1
      continue
    }
    try {
      const tp = vfs.resolveParent(target, c.sh.cwdId, c.cred)
      const sdir = vfs.get(sp.dir)
      const tdir = vfs.get(tp.dir)
      const n = vfs.get(srcId)
      if (!vfs.can(c.cred, sdir, 3) || !vfs.can(c.cred, tdir, 3)) throw new FsError('EACCES')
      if (stickyBlocks(c, sdir, n)) throw new FsError('EPERM')
      const existingId = vfs.childId(tdir, tp.name)
      if (existingId === srcId) continue
      if (n.type === 'dir' && isInside(c, tp.dir, srcId)) {
        c.err(`mv: cannot move ${quoteaf(s)} to a subdirectory of itself, ${quoteaf(target)}\n`)
        status = 1
        continue
      }
      if (existingId !== undefined) {
        const ex = vfs.get(existingId)
        if (ex.type === 'dir' && n.type !== 'dir') {
          c.err(`mv: cannot overwrite directory ${quoteaf(target)} with non-directory\n`)
          status = 1
          continue
        }
        if (ex.type === 'dir' && vfs.names(ex).length) throw new FsError('ENOTEMPTY')
        if (stickyBlocks(c, tdir, ex)) throw new FsError('EPERM')
      }
      if (n.dev !== tdir.dev) {
        // across filesystems: copy, then delete
        if (
          !copyNode(c, srcId, target, {
            recursive: true,
            preserve: true,
            noDeref: true,
            verbose: false,
            srcPath: s,
            hard: false,
          })
        ) {
          status = 1
          continue
        }
        const del = (dirId: number, name: string, node: Inode) => {
          if (node.type === 'dir')
            for (const ch of vfs.names(node)) del(node.id, ch, vfs.get(vfs.childId(node, ch) as number))
          vfs.unlinkEntry(dirId, name)
        }
        del(sp.dir, sp.name, n)
      } else {
        if (existingId !== undefined) vfs.unlinkEntry(tp.dir, tp.name)
        sdir.entries?.delete(sp.name)
        tdir.entries?.set(tp.name, srcId)
        if (n.type !== 'dir') n.parent = tp.dir
        if (n.type === 'dir') {
          n.parent = tp.dir
          sdir.nlink--
          tdir.nlink++
        }
        n.ctime = sdir.mtime = tdir.mtime = c.m.s.clock
      }
      if (o.flags.has('v')) c.out(`renamed ${quoteaf(s)} -> ${quoteaf(target)}\n`)
    } catch (e) {
      c.err(`mv: cannot move ${quoteaf(s)} to ${quoteaf(target)}: ${msg(e)}\n`)
      status = 1
    }
  }
  return status
}

// ---------------- ln ----------------

function ln(c: Ctx): number {
  const o = parseOpts(c.argv.slice(1), {
    flags: 'sfnvTrLP',
    long: { symbolic: 's', force: 'f', 'no-dereference': 'n', verbose: 'v', relative: 'r' },
  })
  if (o.bad) return badOption(c, 'ln', o.bad)
  const f = o.flags
  const args = o.rest
  if (!args.length) {
    c.err('ln: missing file operand\n')
    tryHelp(c, 'ln')
    return 1
  }
  const vfs = c.m.vfs
  const sources = args.length === 1 ? args : args.slice(0, -1)
  const dest = args.length === 1 ? '.' : (args[args.length - 1] as string)
  const destId = f.has('T') ? null : tryRes(c, dest, !f.has('n'))
  const destIsDir = destId !== null && vfs.get(destId).type === 'dir'
  if (sources.length > 1 && !destIsDir) {
    c.err(`ln: target ${quoteaf(dest)} is not a directory\n`)
    return 1
  }
  let status = 0
  for (const src of sources) {
    const linkPath = destIsDir ? join(dest, basename(src)) : dest
    const sym = f.has('s')
    const kind = sym ? 'symbolic link' : 'hard link'
    let srcId: number | null = null
    if (!sym) {
      try {
        srcId = res(c, src, f.has('L'))
      } catch (e) {
        c.err(`ln: failed to access ${quoteaf(src)}: ${msg(e)}\n`)
        status = 1
        continue
      }
      if (vfs.get(srcId).type === 'dir') {
        c.err(`ln: ${quotef(src)}: hard link not allowed for directory\n`)
        status = 1
        continue
      }
    }
    try {
      const { dir, name } = vfs.resolveParent(linkPath, c.sh.cwdId, c.cred)
      const d = vfs.get(dir)
      if (!vfs.can(c.cred, d, 3)) throw new FsError('EACCES')
      const existing = vfs.childId(d, name)
      if (existing !== undefined) {
        if (!f.has('f')) throw new FsError('EEXIST')
        if (srcId !== null && existing === srcId) {
          c.err(`ln: ${quoteaf(src)} and ${quoteaf(linkPath)} are the same file\n`)
          status = 1
          continue
        }
        const ex = vfs.get(existing)
        if (ex.type === 'dir') {
          c.err(`ln: ${quoteaf(linkPath)}: cannot overwrite directory\n`)
          status = 1
          continue
        }
        vfs.unlinkEntry(dir, name)
      }
      if (sym) {
        const node = vfs.createIn(dir, name, 'symlink', 0o777, c.cred)
        node.target = src
        node.size = new TextEncoder().encode(src).length
        if (f.has('v')) c.out(`${quoteaf(linkPath)} -> ${quoteaf(src)}\n`)
      } else {
        vfs.link(dir, name, srcId as number)
        if (f.has('v')) c.out(`${quoteaf(linkPath)} => ${quoteaf(src)}\n`)
      }
    } catch (e) {
      const code = e instanceof FsError ? e.code : ''
      if (sym || code === 'EEXIST' || code === 'ENOSPC' || code === 'EROFS')
        c.err(`ln: failed to create ${kind} ${quoteaf(linkPath)}: ${msg(e)}\n`)
      else c.err(`ln: failed to create ${kind} ${quoteaf(linkPath)} => ${quoteaf(src)}: ${msg(e)}\n`)
      status = 1
    }
  }
  return status
}

// ---------------- chmod / chown / chgrp ----------------

/**
 * Parse a chmod mode against the current mode. Returns null for an invalid mode.
 * Numeric modes keep a directory's setuid/setgid bits unless 5+ digits are given (coreutils rule).
 */
export function parseChmod(spec: string, cur: number, isDir: boolean, umask: number): number | null {
  if (/^[0-7]+$/.test(spec)) {
    if (spec.length > 5) return null
    let v = parseInt(spec, 8)
    if (isDir && spec.length < 5) v |= cur & 0o6000
    return v & 0o7777
  }
  let mode = cur & 0o7777
  for (const clause of spec.split(',')) {
    const m = /^([ugoa]*)((?:[-+=](?:[rwxXst]*|[ugo]))+)$/.exec(clause)
    if (!m) return null
    const who = m[1] || ''
    const ops = (m[2] as string).match(/[-+=](?:[rwxXst]*|[ugo])/g) ?? []
    const whoMask = (w: string) => {
      let mask = 0
      if (w.includes('u') || w.includes('a')) mask |= 0o4700
      if (w.includes('g') || w.includes('a')) mask |= 0o2070
      if (w.includes('o') || w.includes('a')) mask |= 0o1007
      return mask
    }
    const all = who === ''
    const affected = all ? 0o7777 : whoMask(who)
    for (const op of ops) {
      const kind = op[0]
      const perms = op.slice(1)
      let bits = 0
      if (/^[ugo]$/.test(perms)) {
        const src = perms === 'u' ? (mode >> 6) & 7 : perms === 'g' ? (mode >> 3) & 7 : mode & 7
        bits = (src << 6) | (src << 3) | src
      } else {
        for (const p of perms) {
          if (p === 'r') bits |= 0o444
          if (p === 'w') bits |= 0o222
          if (p === 'x') bits |= 0o111
          if (p === 'X' && (isDir || mode & 0o111)) bits |= 0o111
          if (p === 's') bits |= 0o6000
          if (p === 't') bits |= 0o1000
        }
      }
      let eff = bits & affected
      if (all) eff &= ~umask | 0o7000
      if (kind === '+') mode |= eff
      else if (kind === '-') mode &= ~eff
      else {
        const clear = all ? 0o777 | (isDir ? 0 : 0o6000) : affected & (isDir ? 0o1777 : 0o7777)
        mode = (mode & ~clear) | eff
      }
    }
  }
  return mode
}

function chmod(c: Ctx): number {
  const raw = c.argv.slice(1)
  const flags = new Set<string>()
  const rest: string[] = []
  for (const a of raw) {
    if (/^-[Rvcf]+$/.test(a)) for (const ch of a.slice(1)) flags.add(ch)
    else if (a === '--recursive') flags.add('R')
    else if (a === '--verbose') flags.add('v')
    else rest.push(a)
  }
  if (!rest.length) {
    c.err('chmod: missing operand\n')
    tryHelp(c, 'chmod')
    return 1
  }
  const spec = rest[0] as string
  if (rest.length < 2) {
    c.err(`chmod: missing operand after ${quoteLocale(spec)}\n`)
    tryHelp(c, 'chmod')
    return 1
  }
  if (parseChmod(spec, 0, false, 0) === null) {
    c.err(`chmod: invalid mode: ${quoteLocale(spec)}\n`)
    tryHelp(c, 'chmod')
    return 1
  }
  const vfs = c.m.vfs
  let status = 0
  const apply = (path: string, n: Inode) => {
    if (c.cred.uid !== 0 && c.cred.uid !== n.uid) {
      c.err(`chmod: changing permissions of ${quoteaf(path)}: Operation not permitted\n`)
      status = 1
      return
    }
    const old = n.mode
    let next = parseChmod(spec, n.mode, n.type === 'dir', c.sh.umask) as number
    // the kernel clears setgid when a non-member, non-root owner sets it on a file
    if (c.cred.uid !== 0 && n.type !== 'dir' && next & 0o2000 && !c.cred.groups.includes(n.gid))
      next &= ~0o2000
    n.mode = next
    n.ctime = c.m.s.clock
    if (flags.has('v') || (flags.has('c') && old !== next)) {
      const fmt = (m: number) => modeString({ ...n, mode: m }).slice(1)
      c.out(
        old === next
          ? `mode of ${quoteaf(path)} retained as ${(old & 0o7777).toString(8).padStart(4, '0')} (${fmt(old)})\n`
          : `mode of ${quoteaf(path)} changed from ${(old & 0o7777).toString(8).padStart(4, '0')} (${fmt(old)}) to ${(next & 0o7777).toString(8).padStart(4, '0')} (${fmt(next)})\n`,
      )
    }
  }
  const walk = (path: string, n: Inode) => {
    apply(path, n)
    if (n.type !== 'dir') return
    if (!vfs.can(c.cred, n, 5)) {
      c.err(`chmod: cannot read directory ${quoteaf(path)}: Permission denied\n`)
      status = 1
      return
    }
    for (const name of vfs.names(n)) {
      const cid = vfs.childId(n, name)
      if (cid === undefined) continue
      const cn = vfs.get(cid)
      if (cn.type === 'symlink') continue
      walk(`${path.replace(/\/$/, '')}/${name}`, cn)
    }
  }
  for (const path of rest.slice(1)) {
    let id: number
    try {
      id = res(c, path, true)
    } catch (e) {
      c.err(`chmod: cannot access ${quoteaf(path)}: ${msg(e)}\n`)
      status = 1
      continue
    }
    if (flags.has('R')) walk(path, vfs.get(id))
    else apply(path, vfs.get(id))
  }
  return status
}

function chownLike(c: Ctx, name: 'chown' | 'chgrp'): number {
  const raw = c.argv.slice(1)
  const flags = new Set<string>()
  const rest: string[] = []
  for (const a of raw) {
    if (/^-[Rvhcf]+$/.test(a)) for (const ch of a.slice(1)) flags.add(ch)
    else if (a === '--recursive') flags.add('R')
    else rest.push(a)
  }
  if (rest.length < 2) {
    c.err(
      rest.length
        ? `${name}: missing operand after ${quoteLocale(rest[0] as string)}\n`
        : `${name}: missing operand\n`,
    )
    tryHelp(c, name)
    return 1
  }
  const spec = rest[0] as string
  const vfs = c.m.vfs
  let uid: number | null = null
  let gid: number | null = null
  if (name === 'chgrp') {
    const g = groupByName(vfs, spec) ?? (/^\d+$/.test(spec) ? { gid: Number(spec) } : null)
    if (!g) {
      c.err(`chgrp: invalid group: ${quoteLocale(spec)}\n`)
      return 1
    }
    gid = g.gid
  } else {
    const m = /^([^:.]*)(?:[:.](.*))?$/.exec(spec) as RegExpExecArray
    const u = m[1] as string
    const g = m[2]
    if (u) {
      const pw = userByName(vfs, u) ?? (/^\d+$/.test(u) ? { uid: Number(u), gid: Number(u) } : null)
      if (!pw) {
        c.err(`chown: invalid user: ${quoteLocale(spec)}\n`)
        return 1
      }
      uid = pw.uid
      if (g === '') gid = pw.gid
    }
    if (g) {
      const gr = groupByName(vfs, g) ?? (/^\d+$/.test(g) ? { gid: Number(g) } : null)
      if (!gr) {
        c.err(`chown: invalid group: ${quoteLocale(spec)}\n`)
        return 1
      }
      gid = gr.gid
    }
  }
  let status = 0
  const apply = (path: string, n: Inode) => {
    const changingUid = uid !== null && uid !== n.uid
    const groupOk =
      gid === null ||
      gid === n.gid ||
      c.cred.uid === 0 ||
      (c.cred.uid === n.uid && c.cred.groups.includes(gid))
    if ((changingUid && c.cred.uid !== 0) || !groupOk || (c.cred.uid !== 0 && c.cred.uid !== n.uid)) {
      c.err(
        name === 'chgrp'
          ? `chgrp: changing group of ${quoteaf(path)}: Operation not permitted\n`
          : `chown: changing ownership of ${quoteaf(path)}: Operation not permitted\n`,
      )
      status = 1
      return
    }
    if (uid !== null) n.uid = uid
    if (gid !== null) n.gid = gid
    if (n.type === 'file' && (changingUid || gid !== null)) n.mode &= ~0o4000
    n.ctime = c.m.s.clock
    if (flags.has('v')) c.out(`ownership of ${quoteaf(path)} retained\n`)
  }
  const walk = (path: string, n: Inode) => {
    apply(path, n)
    if (n.type !== 'dir' || !flags.has('R')) return
    for (const nm of vfs.names(n)) {
      const cid = vfs.childId(n, nm)
      if (cid !== undefined) walk(`${path.replace(/\/$/, '')}/${nm}`, vfs.get(cid))
    }
  }
  for (const path of rest.slice(1)) {
    let id: number
    try {
      id = res(c, path, !flags.has('h'))
    } catch (e) {
      c.err(`${name}: cannot access ${quoteaf(path)}: ${msg(e)}\n`)
      status = 1
      continue
    }
    walk(path, vfs.get(id))
  }
  return status
}

// ---------------- stat / readlink / realpath / file / namei ----------------

function fileTypeName(n: Inode): string {
  switch (n.type) {
    case 'file':
      return n.size === 0 ? 'regular empty file' : 'regular file'
    case 'dir':
      return 'directory'
    case 'symlink':
      return 'symbolic link'
    case 'char':
      return 'character special file'
    case 'block':
      return 'block special file'
    case 'fifo':
      return 'fifo'
    case 'socket':
      return 'socket'
  }
}

function statFormat(c: Ctx, fmt: string, n: Inode, path: string): string {
  const f = c.m.vfs.fs(n.dev)
  return fmt
    .replace(/\\n/g, '\n')
    .replace(/\\t/g, '\t')
    .replace(/%([a-zA-Z%])/g, (_m, k: string) => {
      switch (k) {
        case 'n':
          return path
        case 'N':
          return n.type === 'symlink' ? `${quoteaf(path)} -> ${quoteaf(n.target ?? '')}` : quoteaf(path)
        case 'a':
          return (n.mode & 0o7777).toString(8)
        case 'A':
          return modeString(n)
        case 'U':
          return owner(c, n)
        case 'G':
          return group(c, n)
        case 'u':
          return String(n.uid)
        case 'g':
          return String(n.gid)
        case 's':
          return String(n.size)
        case 'i':
          return String(n.ino)
        case 'h':
          return String(n.nlink)
        case 'F':
          return fileTypeName(n)
        case 'b':
          return String(allocated(n) / 512)
        case 'B':
          return '512'
        case 'd':
          return String(f.devNum)
        case 'D':
          return f.devNum.toString(16)
        case 'y':
          return statDate(n.mtime)
        case 'x':
          return statDate(n.atime)
        case 'z':
          return statDate(n.ctime)
        case 'w':
          return statDate(n.btime)
        case 'Y':
          return String(Math.floor(n.mtime / 1000))
        case 'm':
          return c.m.vfs.mountTarget(n.dev)
        case '%':
          return '%'
      }
      return `?`
    })
}

function stat(c: Ctx): number {
  const o = parseOpts(c.argv.slice(1), {
    flags: 'Lft',
    withArg: 'c',
    long: { dereference: 'L' },
    longArg: ['format', 'printf'],
  })
  if (o.bad) return badOption(c, 'stat', o.bad)
  if (!o.rest.length) {
    c.err('stat: missing operand\n')
    tryHelp(c, 'stat')
    return 1
  }
  const fmt = o.values.get('c')?.[0] ?? o.values.get('format')?.[0] ?? o.values.get('printf')?.[0]
  let status = 0
  for (const path of o.rest) {
    let n: Inode
    try {
      n = c.m.vfs.get(res(c, path, o.flags.has('L')))
    } catch (e) {
      c.err(`stat: cannot statx ${quoteaf(path)}: ${msg(e)}\n`)
      status = 1
      continue
    }
    if (fmt !== undefined) {
      c.out(statFormat(c, fmt, n, path) + (o.values.has('printf') ? '' : '\n'))
      continue
    }
    const f = c.m.vfs.fs(n.dev)
    const name = n.type === 'symlink' ? `${path} -> ${n.target}` : path
    const blocks = allocated(n) / 512
    const devLine = `Device: ${f.devNum.toString(16)}h/${f.devNum}d\tInode: ${String(n.ino).padEnd(11)} Links: ${n.nlink}`
    const devType =
      n.type === 'char' || n.type === 'block'
        ? `     Device type: ${(n.rdev?.[0] ?? 0).toString(16)},${(n.rdev?.[1] ?? 0).toString(16)}`
        : ''
    c.out(
      `  File: ${name}\n` +
        `  Size: ${String(n.size).padEnd(10)}\tBlocks: ${String(blocks).padEnd(10)} IO Block: ${'4096'.padEnd(6)} ${fileTypeName(n)}\n` +
        `${devLine}${devType}\n` +
        `Access: (${(n.mode & 0o7777).toString(8).padStart(4, '0')}/${modeString(n)})  Uid: (${String(n.uid).padStart(5)}/${owner(c, n).padStart(8)})   Gid: (${String(n.gid).padStart(5)}/${group(c, n).padStart(8)})\n` +
        `Access: ${statDate(n.atime)}\nModify: ${statDate(n.mtime)}\nChange: ${statDate(n.ctime)}\n Birth: ${statDate(n.btime)}\n`,
    )
  }
  return status
}

function canonical(c: Ctx, path: string, mustExist: boolean, depth = 0): string | null {
  const vfs = c.m.vfs
  const id = tryRes(c, path, true)
  if (id !== null) return vfs.pathOf(id)
  if (mustExist || depth > 40) return null
  const parent = tryRes(c, dirname(path), true)
  if (parent === null) return null
  const p = vfs.pathOf(parent)
  // the last component may be a dangling symlink: canonicalize what it points to (readlink -f)
  const lid = tryRes(c, path, false)
  const ln = lid === null ? null : vfs.get(lid)
  if (ln && ln.type === 'symlink') {
    const t = ln.target ?? ''
    return canonical(c, t.startsWith('/') ? t : `${p === '/' ? '' : p}/${t}`, false, depth + 1)
  }
  return p === '/' ? `/${basename(path)}` : `${p}/${basename(path)}`
}

function readlink(c: Ctx): number {
  const args = c.argv.slice(1)
  const canon = args.includes('-f') || args.includes('-e') || args.includes('-m')
  const files = args.filter((a) => !a.startsWith('-'))
  let status = 0
  for (const p of files) {
    if (canon) {
      const r = canonical(c, p, args.includes('-e'))
      if (r === null) status = 1
      else c.out(`${r}\n`)
      continue
    }
    const id = tryRes(c, p, false)
    const n = id === null ? null : c.m.vfs.get(id)
    if (!n || n.type !== 'symlink') {
      status = 1
      continue
    }
    c.out(`${n.target}\n`)
  }
  return status
}

function realpath(c: Ctx): number {
  let status = 0
  for (const p of c.argv.slice(1).filter((a) => !a.startsWith('-'))) {
    const id = tryRes(c, p, true)
    if (id === null) {
      let e = 'No such file or directory'
      try {
        res(c, p, true)
      } catch (er) {
        e = msg(er)
      }
      c.err(`realpath: ${quotef(p)}: ${e}\n`)
      status = 1
      continue
    }
    c.out(`${c.m.vfs.pathOf(id)}\n`)
  }
  return status
}

export function describeFile(c: Ctx, n: Inode, path: string): string {
  const vfs = c.m.vfs
  if (n.type === 'dir') return n.mode & 0o1000 ? 'sticky, directory' : 'directory'
  if (n.type === 'symlink') {
    const t = tryRes(c, path, true)
    return t === null ? `broken symbolic link to ${n.target}` : `symbolic link to ${n.target}`
  }
  if (n.type === 'char') return `character special (${n.rdev?.[0] ?? 0}/${n.rdev?.[1] ?? 0})`
  if (n.type === 'block') return `block special (${n.rdev?.[0] ?? 0}/${n.rdev?.[1] ?? 0})`
  const text = vfs.readContent(n)
  if (n.size === 0) return 'empty'
  if (text.startsWith('\x7fELF')) {
    const meta = text.split('\n')
    const id = (meta[0] ?? '').slice(5)
    const bid = (id + 'build')
      .split('')
      .reduce((a, ch) => (a * 31 + ch.charCodeAt(0)) >>> 0, 7)
      .toString(16)
      .padStart(8, '0')
      .repeat(5)
    if (meta.includes('linkage=static-go'))
      return `ELF 64-bit LSB executable, x86-64, version 1 (SYSV), statically linked, Go BuildID=${bid.slice(0, 20)}/${bid.slice(20, 40)}, with debug_info, not stripped`
    if (meta.includes('linkage=static'))
      return `ELF 64-bit LSB executable, x86-64, version 1 (GNU/Linux), statically linked, BuildID[sha1]=${bid}, for GNU/Linux 3.2.0, stripped`
    if (meta.includes('setuid'))
      return `setuid ELF 64-bit LSB pie executable, x86-64, version 1 (SYSV), dynamically linked, interpreter /lib64/ld-linux-x86-64.so.2, BuildID[sha1]=${bid}, for GNU/Linux 3.2.0, stripped`
    return `ELF 64-bit LSB pie executable, x86-64, version 1 (SYSV), dynamically linked, interpreter /lib64/ld-linux-x86-64.so.2, BuildID[sha1]=${bid}, for GNU/Linux 3.2.0, stripped`
  }
  if (n.blob) {
    if (text.startsWith('\0SWAPSPACE2')) {
      const uuid = text.split(':')[1] ?? ''
      return `Linux swap file, 4k page size, little endian, version 1, size ${Math.floor(n.size / 4096) - 1} pages, 0 bad pages, no label, UUID=${uuid}`
    }
    if (!text || /\0/.test(text)) return 'data'
  }
  if (text.startsWith('-----BEGIN OPENSSH PRIVATE KEY-----')) return 'OpenSSH private key'
  if (/^ssh-ed25519 /.test(text)) return 'OpenSSH ED25519 public key'
  if (/^ssh-rsa /.test(text)) return 'OpenSSH RSA public key'
  const crlf = /\r\n/.test(text)
  // eslint-disable-next-line no-control-regex -- the ASCII range starts at NUL
  const ascii = !/[^\x00-\x7f]/.test(text)
  const noTerm = !text.includes('\n')
  let kind = ascii ? 'ASCII text' : 'Unicode text, UTF-8 text'
  if (text.startsWith('#!')) {
    const interp = (text.split('\n')[0] as string).slice(2).trim().replace(/\r$/, '')
    const prog = interp.startsWith('/usr/bin/env')
      ? (interp.split(/\s+/)[1] ?? '')
      : basename(interp.split(/\s+/)[0] ?? '')
    const label =
      prog === 'bash'
        ? 'Bourne-Again shell script'
        : prog === 'sh' || prog === 'dash'
          ? 'POSIX shell script'
          : prog.startsWith('python')
            ? 'Python script'
            : prog === 'perl'
              ? 'Perl script text'
              : `a ${interp} script`
    kind = `${label}, ${ascii ? 'ASCII' : 'Unicode'} text executable`
  }
  if (crlf) kind += ', with CRLF line terminators'
  if (noTerm) kind += ', with no line terminators'
  return kind
}

function file(c: Ctx): number {
  const args = c.argv.slice(1).filter((a) => a !== '-L' && a !== '-b')
  const brief = c.argv.includes('-b')
  if (!args.length) {
    c.err(
      'Usage: file [-bcCdEhikLlNnprsSvzZ0] [--apple] [--extension] [--mime-encoding]\n            [--mime-type] [-e <testname>] [-F <separator>]  [-f <namefile>]\n            [-m <magicfiles>] [-P <parameter=value>] [--exclude-quiet]\n            <file> ...\n       file -C [-m <magicfiles>]\n       file [--help]\n',
    )
    return 1
  }
  const width = Math.max(...args.map((a) => a.length)) + 1
  for (const p of args) {
    const prefix = brief ? '' : `${p}:`.padEnd(width) + ' '
    let id: number
    try {
      id = res(c, p, c.argv.includes('-L'))
    } catch (e) {
      c.out(`${prefix}cannot open \`${p}' (${msg(e)})\n`)
      continue
    }
    const n = c.m.vfs.get(id)
    if (n.type === 'file' && !c.m.vfs.can(c.cred, n, 4)) {
      c.out(`${prefix}regular file, no read permission\n`)
      continue
    }
    c.out(`${prefix}${describeFile(c, n, p)}\n`)
  }
  return 0
}

function namei(c: Ctx): number {
  const args = c.argv.slice(1)
  const long = args.some((a) => /^-[a-z]*l/.test(a)) || args.includes('--long')
  const modes = long || args.some((a) => /^-[a-z]*m/.test(a))
  const owners = long || args.some((a) => /^-[a-z]*o/.test(a))
  const paths = args.filter((a) => !a.startsWith('-'))
  if (!paths.length) {
    c.err("namei: pathname argument is missing\nTry 'namei --help' for more information.\n")
    return 1
  }
  const vfs = c.m.vfs
  let status = 0
  for (const p of paths) {
    c.out(`f: ${p}\n`)
    const parts = p.split('/').filter(Boolean)
    const rows: { mode: string; own: string; grp: string; name: string; err?: string; link?: string }[] = []
    let cur = p.startsWith('/') ? vfs.rootId() : c.sh.cwdId
    let curPath = p.startsWith('/') ? '/' : '.'
    if (p.startsWith('/')) {
      const r = vfs.get(cur)
      rows.push({ mode: modeString(r), own: owner(c, r), grp: group(c, r), name: '/' })
    }
    for (const name of parts) {
      const d = vfs.get(cur)
      const childPath = curPath === '/' ? `/${name}` : `${curPath}/${name}`
      if (d.type !== 'dir' || !vfs.can(c.cred, d, 1)) {
        rows.push({
          mode: '',
          own: '',
          grp: '',
          name,
          err: d.type !== 'dir' ? 'Not a directory' : 'Permission denied',
        })
        break
      }
      const cid = vfs.childId(d, name)
      if (cid === undefined) {
        rows.push({ mode: '', own: '', grp: '', name, err: 'No such file or directory' })
        break
      }
      const n = vfs.get(vfs.cross(cid))
      const row: (typeof rows)[number] = { mode: modeString(n), own: owner(c, n), grp: group(c, n), name }
      if (n.type === 'symlink') row.link = n.target ?? ''
      rows.push(row)
      if (n.type === 'symlink') {
        const t = vfs.tryResolve(childPath, c.sh.cwdId, c.cred, true)
        if (t === null) break
        cur = t
      } else cur = n.id
      curPath = childPath
    }
    const uw = Math.max(0, ...rows.map((r) => r.own.length))
    const gw = Math.max(0, ...rows.map((r) => r.grp.length))
    for (const r of rows) {
      const lead =
        (modes ? (r.err ? ' '.repeat(10) : r.mode) + ' ' : '') +
        (owners ? (r.err ? ' '.repeat(uw + gw + 2) : `${r.own.padEnd(uw)} ${r.grp.padEnd(gw)} `) : '')
      if (r.err) {
        c.out(`${modes || owners ? lead : ' '}${r.name} - ${r.err}\n`)
        status = 1
      } else c.out(`${modes || owners ? lead : ' '}${r.name}${r.link !== undefined ? ` -> ${r.link}` : ''}\n`)
    }
  }
  return status
}

// ---------------- truncate / tee ----------------

function truncate(c: Ctx): number {
  const o = parseOpts(c.argv.slice(1), { flags: 'c', withArg: 's', longArg: ['size'] })
  const sizeArg = o.values.get('s')?.[0] ?? o.values.get('size')?.[0]
  if (sizeArg === undefined) {
    c.err("truncate: you must specify either '--size' or '--reference'\n")
    tryHelp(c, 'truncate')
    return 1
  }
  if (!o.rest.length) {
    c.err('truncate: missing file operand\n')
    tryHelp(c, 'truncate')
    return 1
  }
  const m = /^([+-]?)(\d+)([KMGT]?)$/.exec(sizeArg)
  if (!m) {
    c.err(`truncate: Invalid number: ${quoteLocale(sizeArg)}\n`)
    return 1
  }
  const mult = { '': 1, K: 1024, M: 1024 ** 2, G: 1024 ** 3, T: 1024 ** 4 }[m[3] as '' | 'K'] ?? 1
  let status = 0
  for (const p of o.rest) {
    try {
      let id = tryRes(c, p)
      if (id === null) {
        if (o.flags.has('c')) continue
        id = c.m.openWrite(c.sh.cwdId, p, c.cred, c.sh.umask, true)
      }
      const n = c.m.vfs.get(id)
      if (n.type === 'dir') throw new FsError('EISDIR')
      if (!c.m.vfs.can(c.cred, n, 2)) throw new FsError('EACCES')
      const v = Number(m[2]) * mult
      const size = m[1] === '+' ? n.size + v : m[1] === '-' ? Math.max(0, n.size - v) : v
      c.m.vfs.truncate(n, size)
    } catch (e) {
      c.err(`truncate: cannot open ${quoteaf(p)} for writing: ${msg(e)}\n`)
      status = 1
    }
  }
  return status
}

function tee(c: Ctx): number {
  const args = c.argv.slice(1)
  const append = args.includes('-a') || args.includes('--append')
  const files = args.filter((a) => a !== '-a' && a !== '--append')
  const input = c.io.stdin ?? ''
  let status = 0
  for (const f of files) {
    try {
      const id = c.m.openWrite(c.sh.cwdId, f, c.cred, c.sh.umask, append)
      const n = c.m.vfs.get(id)
      if (append) c.m.vfs.appendContent(n, input, c.cred)
      else c.m.vfs.setContent(n, input, c.cred)
    } catch (e) {
      c.err(`tee: ${quotef(f)}: ${msg(e)}\n`)
      status = 1
    }
  }
  c.out(input)
  return status
}

// ---------------- find ----------------

type Pred = (path: string, n: Inode, depth: number) => boolean

function find(c: Ctx): number {
  const args = c.argv.slice(1)
  const starts: string[] = []
  let i = 0
  while (i < args.length && !(args[i] as string).startsWith('-') && args[i] !== '(' && args[i] !== '!')
    starts.push(args[i++] as string)
  if (!starts.length) starts.push('.')
  const vfs = c.m.vfs
  let maxDepth = Infinity
  let minDepth = 0
  let hasAction = false
  let status = 0
  const now = c.m.s.clock
  const execs: { cmd: string[]; plus: boolean; acc: string[] }[] = []
  const deletes: { path: string }[] = []

  // recursive descent over the expression: or -> and -> not -> primary
  const toks = args.slice(i)
  let p = 0
  const parseErr = (m: string) => {
    throw new Error(m)
  }
  const primary = (): Pred => {
    const t = toks[p++]
    if (t === undefined) parseErr('expected an expression')
    const need = () => {
      const v = toks[p++]
      if (v === undefined) parseErr(`missing argument to \`${t}'`)
      return v as string
    }
    switch (t) {
      case '(': {
        const e = orExpr()
        if (toks[p++] !== ')')
          parseErr("invalid expression; I was expecting to find a ')' somewhere but did not see one.")
        return e
      }
      case '-name':
      case '-iname': {
        const pat = need()
        return (path) => fnmatch(pat, basename(path) || path, t === '-iname')
      }
      case '-path':
      case '-wholename': {
        const pat = need()
        return (path) => fnmatch(pat.replace(/\//g, '\u0001'), path.replace(/\//g, '\u0001'))
      }
      case '-type': {
        const ty = need()
        const map: Record<string, Inode['type']> = {
          f: 'file',
          d: 'dir',
          l: 'symlink',
          c: 'char',
          b: 'block',
          p: 'fifo',
          s: 'socket',
        }
        const want = ty.split(',').map((x) => map[x])
        return (_p, n) => want.includes(n.type)
      }
      case '-xtype': {
        const ty = need()
        return (path, n) => {
          if (n.type !== 'symlink') return ty === { file: 'f', dir: 'd' }[n.type as 'file']
          const t = vfs.tryResolve(path, c.sh.cwdId, c.cred, true)
          if (t === null) return ty === 'l'
          const tn = vfs.get(t)
          return ty === (tn.type === 'dir' ? 'd' : tn.type === 'file' ? 'f' : 'l')
        }
      }
      case '-perm': {
        const spec = need()
        const mode = (s: string) => parseChmod(s, 0, false, 0) ?? 0
        if (spec.startsWith('-')) {
          const m = mode(spec.slice(1))
          return (_p, n) => (n.mode & m) === m
        }
        if (spec.startsWith('/')) {
          const m = mode(spec.slice(1))
          return (_p, n) => m === 0 || (n.mode & m) !== 0
        }
        const m = mode(spec)
        return (_p, n) => (n.mode & 0o7777) === m
      }
      case '-size': {
        const spec = need()
        const mm = /^([+-]?)(\d+)([bckwMG]?)$/.exec(spec)
        if (!mm) parseErr(`invalid argument \`${spec}' to \`-size'`)
        const unit =
          { b: 512, c: 1, w: 2, k: 1024, M: 1024 ** 2, G: 1024 ** 3, '': 512 }[
            (mm as RegExpExecArray)[3] as 'b'
          ] ?? 512
        const v = Number((mm as RegExpExecArray)[2])
        const sign = (mm as RegExpExecArray)[1]
        return (_p, n) => {
          const units = Math.ceil(n.size / unit)
          return sign === '+' ? units > v : sign === '-' ? units < v : units === v
        }
      }
      case '-user': {
        const u = need()
        const pw = userByName(vfs, u)
        if (!pw && !/^\d+$/.test(u)) parseErr(`‘${u}’ is not the name of a known user`)
        const uid = pw ? pw.uid : Number(u)
        return (_p, n) => n.uid === uid
      }
      case '-group': {
        const g = need()
        const gr = groupByName(vfs, g)
        if (!gr && !/^\d+$/.test(g)) parseErr(`‘${g}’ is not the name of an existing group`)
        const gid = gr ? gr.gid : Number(g)
        return (_p, n) => n.gid === gid
      }
      case '-mtime':
      case '-mmin': {
        const spec = need()
        const per = t === '-mtime' ? 86400_000 : 60_000
        const sign = spec[0] === '+' || spec[0] === '-' ? spec[0] : ''
        const v = Number(spec.replace(/^[+-]/, ''))
        return (_p, n) => {
          const age = Math.floor((now - n.mtime) / per)
          return sign === '+' ? age > v : sign === '-' ? age < v : age === v
        }
      }
      case '-newer': {
        const ref = need()
        const id = tryRes(c, ref)
        if (id === null) parseErr(`‘${ref}’: No such file or directory`)
        const mt = vfs.get(id as number).mtime
        return (_p, n) => n.mtime > mt
      }
      case '-empty':
        return (_p, n) => (n.type === 'dir' ? vfs.names(n).length === 0 : n.type === 'file' && n.size === 0)
      case '-inum': {
        const v = Number(need())
        return (_p, n) => n.ino === v
      }
      case '-samefile': {
        const ref = need()
        const id = tryRes(c, ref)
        if (id === null) parseErr(`‘${ref}’: No such file or directory`)
        return (_p, n) => n.id === id
      }
      case '-links': {
        const v = need()
        const num = Number(v.replace(/^[+-]/, ''))
        return (_p, n) =>
          v.startsWith('+') ? n.nlink > num : v.startsWith('-') ? n.nlink < num : n.nlink === num
      }
      case '-maxdepth':
        maxDepth = Number(need())
        return () => true
      case '-mindepth':
        minDepth = Number(need())
        return () => true
      case '-xdev':
      case '-mount':
        return () => true
      case '-print':
        hasAction = true
        return (path) => {
          c.out(`${path}\n`)
          return true
        }
      case '-print0':
        hasAction = true
        return (path) => {
          c.out(`${path}\0`)
          return true
        }
      case '-ls':
        hasAction = true
        return (path, n) => {
          c.out(
            `${String(n.ino).padStart(8)} ${String(allocated(n) / 1024).padStart(6)} ${modeString(n)} ${String(n.nlink).padStart(3)} ${owner(c, n).padEnd(8)} ${group(c, n).padEnd(8)} ${String(n.size).padStart(8)} ${lsDate(n.mtime, now)} ${path}${n.type === 'symlink' ? ` -> ${n.target}` : ''}\n`,
          )
          return true
        }
      case '-delete':
        hasAction = true
        return (path) => {
          deletes.push({ path })
          return true
        }
      case '-exec':
      case '-ok': {
        hasAction = true
        const cmd: string[] = []
        let plus = false
        for (;;) {
          const v = toks[p++]
          if (v === undefined) parseErr(`missing argument to \`${t}'`)
          if (v === ';') break
          if (v === '+' && cmd[cmd.length - 1] === '{}') {
            plus = true
            cmd.pop()
            break
          }
          cmd.push(v as string)
        }
        const ex = { cmd, plus, acc: [] as string[] }
        execs.push(ex)
        return (path) => {
          if (plus) {
            ex.acc.push(path)
            return true
          }
          const argv = cmd.map((a) => a.replace(/\{\}/g, path))
          return c.m.interp.execExternal(c.sh, argv, c.env, c.io, c.cred, { top: false }) === 0
        }
      }
      case '-true':
        return () => true
      case '-false':
        return () => false
    }
    parseErr(t?.startsWith('-') ? `unknown predicate \`${t}'` : `paths must precede expression: \`${t}'`)
    return () => false
  }
  const notExpr = (): Pred => {
    if (toks[p] === '!' || toks[p] === '-not') {
      p++
      const e = notExpr()
      return (a, b, d) => !e(a, b, d)
    }
    return primary()
  }
  const andExpr = (): Pred => {
    let left = notExpr()
    while (p < toks.length && toks[p] !== '-o' && toks[p] !== '-or' && toks[p] !== ')') {
      if (toks[p] === '-a' || toks[p] === '-and') p++
      const l = left
      const r = notExpr()
      left = (a, b, d) => l(a, b, d) && r(a, b, d)
    }
    return left
  }
  const orExpr = (): Pred => {
    let left = andExpr()
    while (toks[p] === '-o' || toks[p] === '-or') {
      p++
      const l = left
      const r = andExpr()
      left = (a, b, d) => l(a, b, d) || r(a, b, d)
    }
    return left
  }
  let expr: Pred = () => true
  try {
    if (toks.length) expr = orExpr()
    if (p < toks.length) parseErr(`paths must precede expression: \`${toks[p]}'`)
  } catch (e) {
    c.err(`find: ${(e as Error).message}\n`)
    return 1
  }
  const visit = (path: string, n: Inode, depth: number) => {
    if (depth >= minDepth) {
      const ok = expr(path, n, depth)
      if (ok && !hasAction) c.out(`${path}\n`)
    }
    if (n.type !== 'dir' || depth >= maxDepth) return
    if (!vfs.can(c.cred, n, 5)) {
      c.err(`find: ${quoteLocale(path)}: Permission denied\n`)
      status = 1
      return
    }
    for (const name of vfs.names(n)) {
      const cid = vfs.childId(n, name)
      if (cid === undefined) continue
      const child = vfs.get(vfs.cross(cid))
      visit(path.endsWith('/') ? path + name : `${path}/${name}`, child, depth + 1)
    }
  }
  for (const s of starts) {
    let id: number
    try {
      id = res(c, s, false)
    } catch (e) {
      c.err(`find: ${quoteLocale(s)}: ${msg(e)}\n`)
      status = 1
      continue
    }
    let n = vfs.get(id)
    if (n.type === 'symlink' && s.endsWith('/')) n = vfs.get(res(c, s, true))
    visit(s, n, 0)
  }
  for (const ex of execs)
    if (ex.plus && ex.acc.length)
      c.m.interp.execExternal(c.sh, [...ex.cmd, ...ex.acc], c.env, c.io, c.cred, { top: false })
  for (const d of deletes.reverse()) {
    try {
      const { dir, name } = vfs.resolveParent(d.path, c.sh.cwdId, c.cred)
      const id = res(c, d.path, false)
      const n = vfs.get(id)
      if (n.type === 'dir' && vfs.names(n).length) throw new FsError('ENOTEMPTY')
      if (!vfs.can(c.cred, vfs.get(dir), 3)) throw new FsError('EACCES')
      vfs.unlinkEntry(dir, name)
    } catch (e) {
      c.err(`find: cannot delete ${quoteLocale(d.path)}: ${msg(e)}\n`)
      status = 1
    }
  }
  return status
}

function basenameCmd(c: Ctx): number {
  const a = c.argv[1]
  if (a === undefined) {
    c.err('basename: missing operand\n')
    tryHelp(c, 'basename')
    return 1
  }
  let b = basename(a)
  const suffix = c.argv[2]
  if (suffix && b.endsWith(suffix) && b !== suffix) b = b.slice(0, -suffix.length)
  c.out(`${b}\n`)
  return 0
}

function dirnameCmd(c: Ctx): number {
  const a = c.argv[1]
  if (a === undefined) {
    c.err('dirname: missing operand\n')
    tryHelp(c, 'dirname')
    return 1
  }
  c.out(`${dirname(a)}\n`)
  return 0
}

register('ls', ls)
register('cat', cat)
register(['less', 'more'], (c) => {
  const r = cat({ ...c, argv: ['cat', ...c.argv.slice(1).filter((a) => !a.startsWith('-') || a === '-')] })
  return r
})
register('touch', touch)
register('mkdir', mkdir)
register('rmdir', rmdir)
register('rm', rm)
register('cp', cp)
register('mv', mv)
register('ln', ln)
register('chmod', chmod)
register('chown', (c) => chownLike(c, 'chown'))
register('chgrp', (c) => chownLike(c, 'chgrp'))
register('stat', stat)
register('readlink', readlink)
register('realpath', realpath)
register('file', file)
register('namei', namei)
register('truncate', truncate)
register('tee', tee)
register('find', find)
register('basename', basenameCmd)
register('dirname', dirnameCmd)
void C
