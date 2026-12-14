// Helpers shared by command implementations.
import type { Ctx } from './ctx'
import type { Inode } from '../vfs'
import { FsError, human, lsDate } from '../util'
import { gname, uname } from '../users'

export function modeString(n: Inode): string {
  const t =
    n.type === 'dir'
      ? 'd'
      : n.type === 'symlink'
        ? 'l'
        : n.type === 'char'
          ? 'c'
          : n.type === 'block'
            ? 'b'
            : n.type === 'fifo'
              ? 'p'
              : n.type === 'socket'
                ? 's'
                : '-'
  const m = n.mode
  const tri = (r: number, w: number, x: number, special: number, ch: string) =>
    (m & r ? 'r' : '-') +
    (m & w ? 'w' : '-') +
    (m & special ? (m & x ? ch : ch.toUpperCase()) : m & x ? 'x' : '-')
  return (
    t +
    tri(0o400, 0o200, 0o100, 0o4000, 's') +
    tri(0o40, 0o20, 0o10, 0o2000, 's') +
    tri(0o4, 0o2, 0o1, 0o1000, 't')
  )
}

export const octal = (n: Inode) => (n.mode & 0o7777).toString(8).padStart(4, '0')

/** Resolve a path argument for a program (relative to the shell's cwd). */
export function res(c: Ctx, path: string, follow = true): number {
  return c.m.vfs.resolve(path, c.sh.cwdId, c.cred, follow)
}

export function tryRes(c: Ctx, path: string, follow = true): number | null {
  try {
    return res(c, path, follow)
  } catch {
    return null
  }
}

export const msg = (e: unknown) => (e instanceof FsError ? e.message : String(e))

export function owner(c: Ctx, n: Inode) {
  return uname(c.m.vfs, n.uid)
}
export function group(c: Ctx, n: Inode) {
  return gname(c.m.vfs, n.gid)
}

/** Read a file argument as the program's credentials; "-" means stdin. */
export function readInput(c: Ctx, file: string): string {
  if (file === '-') return c.io.stdin ?? ''
  const id = res(c, file)
  const n = c.m.vfs.get(id)
  if (n.type === 'dir') throw new FsError('EISDIR')
  if (!c.m.vfs.can(c.cred, n, 4)) throw new FsError('EACCES')
  return c.m.vfs.readContent(n)
}

export const lines = (text: string) => {
  if (text === '') return []
  const ls = text.split('\n')
  if (ls[ls.length - 1] === '') ls.pop()
  return ls
}

export function sizeCol(n: Inode, h: boolean) {
  if (n.type === 'char' || n.type === 'block') return `${n.rdev?.[0] ?? 0}, ${n.rdev?.[1] ?? 0}`
  return h ? human(n.size) : String(n.size)
}

export { lsDate }

/** Report "Try 'X --help' for more information." after an option error. */
export function tryHelp(c: Ctx, name: string) {
  c.err(`Try '${name} --help' for more information.\n`)
}

export function badOption(c: Ctx, name: string, opt: string) {
  if (opt.startsWith('--')) c.err(`${name}: unrecognized option '${opt}'\n`)
  else c.err(`${name}: invalid option -- '${opt}'\n`)
  tryHelp(c, name)
  return name === 'ls' ? 2 : 1
}

/** GNU column layout for ls and completion lists. */
export function columns(items: { text: string; width: number }[], width: number): string {
  const n = items.length
  if (!n) return ''
  let best = 1
  let bestWidths: number[] = [Math.max(...items.map((i) => i.width))]
  for (let cols = Math.min(n, Math.max(1, Math.floor(width / 3))); cols >= 1; cols--) {
    const rows = Math.ceil(n / cols)
    const realCols = Math.ceil(n / rows)
    if (realCols !== cols) continue
    const widths: number[] = []
    for (let i = 0; i < n; i++) {
      const col = Math.floor(i / rows)
      const w = (items[i] as { width: number }).width + (col === cols - 1 ? 0 : 2)
      widths[col] = Math.max(widths[col] ?? 0, w)
    }
    const total = widths.reduce((a, b) => a + b, 0)
    if (total < width) {
      best = cols
      bestWidths = widths
      break
    }
  }
  const rows = Math.ceil(n / best)
  let out = ''
  for (let r = 0; r < rows; r++) {
    let line = ''
    for (let col = 0; col < best; col++) {
      const i = col * rows + r
      const it = items[i]
      if (!it) continue
      const isLast = col === best - 1 || (col + 1) * rows + r >= n
      line += it.text + (isLast ? '' : ' '.repeat(Math.max(0, (bestWidths[col] ?? 0) - it.width)))
    }
    out += line + '\n'
  }
  return out
}
