// Tab completion: command names (builtins, aliases, PATH), paths, and systemctl verbs and units.
import type { Machine } from '../machine'
import type { Completion } from '../protocol'
import { BUILTINS } from './builtins'
import { getVar, byteSort } from './interp'
import { userByName } from '../users'

const SYSTEMCTL_VERBS = [
  'cat',
  'daemon-reload',
  'disable',
  'enable',
  'is-active',
  'is-enabled',
  'is-failed',
  'list-unit-files',
  'list-units',
  'mask',
  'reload',
  'reset-failed',
  'restart',
  'show',
  'start',
  'status',
  'stop',
  'unmask',
]
const KEYWORDS = ['if', 'then', 'else', 'elif', 'fi', 'for', 'in', 'do', 'done']

function commonPrefix(xs: string[]): string {
  if (!xs.length) return ''
  let p = xs[0] as string
  for (const x of xs) while (!x.startsWith(p)) p = p.slice(0, -1)
  return p
}

export function complete(m: Machine, line: string, cursor: number): Completion {
  const sh = m.top()
  const before = line.slice(0, cursor)
  const after = line.slice(cursor)
  const startIdx =
    Math.max(
      before.lastIndexOf(' '),
      before.lastIndexOf('\t'),
      before.lastIndexOf('|'),
      before.lastIndexOf(';'),
      before.lastIndexOf('&'),
      before.lastIndexOf('>'),
      before.lastIndexOf('<'),
    ) + 1
  const word = before.slice(startIdx)
  const head = before.slice(0, startIdx)
  const prevWords = head.split(/[|;&]/).pop()?.trim().split(/\s+/).filter(Boolean) ?? []
  const effective = prevWords[0] === 'sudo' ? prevWords.slice(1).filter((w) => !w.startsWith('-')) : prevWords
  const cmdPos = effective.length === 0
  const cred = m.credOf(sh)
  let cands: string[] = []
  let isPath = false

  if (effective[0] === 'systemctl' && !word.startsWith('-')) {
    const args = effective.slice(1).filter((w) => !w.startsWith('-'))
    if (args.length === 0) cands = SYSTEMCTL_VERBS.filter((v) => v.startsWith(word)).map((v) => v + ' ')
    else {
      const names = new Set<string>()
      for (const dir of ['/etc/systemd/system', '/lib/systemd/system']) {
        const id = m.vfs.tryResolve(dir, m.vfs.rootId(), cred)
        if (id === null) continue
        for (const n of m.vfs.names(m.vfs.get(id))) if (/\.(service|socket|path|timer)$/.test(n)) names.add(n)
      }
      cands = [...names]
        .filter((n) => n.startsWith(word))
        .sort(byteSort)
        .map((n) => n + ' ')
    }
  } else if (cmdPos && !word.includes('/')) {
    const names = new Set<string>([...Object.keys(BUILTINS), ...sh.aliases.keys(), ...KEYWORDS])
    for (const dir of (getVar(sh, 'PATH') ?? '').split(':')) {
      const id = m.vfs.tryResolve(dir || '.', sh.cwdId, cred)
      if (id === null) continue
      const d = m.vfs.get(id)
      if (d.type !== 'dir' || !m.vfs.can(cred, d, 5)) continue
      for (const n of m.vfs.names(d)) {
        const cid = m.vfs.tryResolve(`${dir}/${n}`, sh.cwdId, cred)
        if (cid !== null && m.vfs.get(cid).type === 'file' && m.vfs.can(cred, m.vfs.get(cid), 1)) names.add(n)
      }
    }
    cands = [...names]
      .filter((n) => n.startsWith(word))
      .sort(byteSort)
      .map((n) => n + ' ')
  } else {
    isPath = true
    let w = word
    if (w.startsWith('~')) {
      const slash = w.indexOf('/')
      const user = slash < 0 ? w.slice(1) : w.slice(1, slash)
      const home = user ? userByName(m.vfs, user)?.home : getVar(sh, 'HOME')
      if (!home) return { line, cursor, candidates: [] }
      if (slash < 0)
        return {
          line: head + '~' + user + '/' + after,
          cursor: head.length + user.length + 2,
          candidates: [],
        }
      w = home + w.slice(slash)
    }
    const slash = w.lastIndexOf('/')
    const dirPart = slash < 0 ? '' : w.slice(0, slash + 1)
    const base = slash < 0 ? w : w.slice(slash + 1)
    const typedSlash = word.lastIndexOf('/')
    const typedDir = typedSlash < 0 ? '' : word.slice(0, typedSlash + 1)
    const did = m.vfs.tryResolve(dirPart || '.', sh.cwdId, cred)
    if (did !== null && m.vfs.get(did).type === 'dir' && m.vfs.can(cred, m.vfs.get(did), 5)) {
      const d = m.vfs.get(did)
      for (const n of m.vfs.names(d).sort(byteSort)) {
        if (!n.startsWith(base)) continue
        if (n.startsWith('.') && !base.startsWith('.')) continue
        const full = m.vfs.tryResolve((dirPart || './') + n, sh.cwdId, cred)
        const isDir = full !== null && m.vfs.get(full).type === 'dir'
        if (cmdPos && !isDir && (full === null || !m.vfs.can(cred, m.vfs.get(full), 1))) continue
        cands.push(typedDir + n + (isDir ? '/' : ' '))
      }
    }
  }
  if (!cands.length) return { line, cursor, candidates: [] }
  if (cands.length === 1) {
    const c = cands[0] as string
    return { line: head + c + after.replace(/^ /, ''), cursor: head.length + c.length, candidates: [] }
  }
  const prefix = commonPrefix(cands.map((c) => c.replace(/ $/, '')))
  const display = cands.map((c) => {
    const t = c.replace(/ $/, '')
    if (!isPath) return t
    const i = t.replace(/\/$/, '').lastIndexOf('/')
    return i < 0 ? t : t.slice(i + 1)
  })
  if (prefix.length > word.length)
    return { line: head + prefix + after, cursor: head.length + prefix.length, candidates: [] }
  return { line, cursor, candidates: display }
}
