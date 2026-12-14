// A tiny two-filesystem model of names, inodes and data blocks, replayed command by command.
// Source: Lesson 4.2 (hard links vs symlinks). Facts modelled:
//  - a directory entry maps a name to an inode number; the inode holds type, link count, size and
//    data pointers but no name; a symlink is its own inode whose content is a path
//  - ln adds a name (same inode, link count + 1); ln -s makes a new inode storing the path text,
//    whose size is the length of that path
//  - rm (unlink) removes one name; the inode and data are freed when the count reaches 0 and no
//    process has the file open
//  - hard links cannot cross filesystems or point to directories; symlinks can do both, and can dangle
//  - a relative symlink is resolved from the directory that contains the link
// Messages are GNU coreutils / bash wording. Anything the model cannot reproduce exactly is reported
// as a simulator note instead of invented output.

export type FsId = 'root' | 'data'
export type InodeType = 'file' | 'dir' | 'symlink'

export interface Inode {
  key: string
  fs: FsId
  ino: number
  type: InodeType
  nlink: number
  size: number
  mode: number
  /** Data block key (regular files) */
  block: string | null
  /** Stored path (symlinks) */
  target: string | null
  /** name -> inode key (directories) */
  entries: Record<string, string> | null
  /** Parent directory key (directories) */
  parent: string | null
}

export interface DataBlock {
  key: string
  fs: FsId
  id: number
  content: string
}

export interface FsState {
  inodes: Record<string, Inode>
  blocks: Record<string, DataBlock>
  next: { root: number; data: number; block: number }
  /** Inode keys held open by the simulated process */
  open: string[]
}

export const OWNER = 'asha'
export const CWD = '/home/asha'
export const DATA_MOUNT = '/mnt/data'
/** Inode numbers: the first file gets the number from the lesson's test; the second ext4
 * filesystem numbers its own inodes from 12. Both illustrative. */
export const FIRST_INO = 129657244
const ROOT_KEY = 'root:2'
const HOME_KEY = 'root:131073'
const CWD_KEY = 'root:131074'
const MNT_KEY = 'root:393217'
const MOUNTPOINT_KEY = 'root:393218'
const DATA_ROOT_KEY = 'data:2'
const MOUNTS: Record<string, string> = { [MOUNTPOINT_KEY]: DATA_ROOT_KEY }
export const DATE = 'Dec 11 10:02'

const dir = (key: string, parent: string, entries: Record<string, string> = {}): Inode => {
  const [fs, ino] = key.split(':') as [FsId, string]
  return {
    key,
    fs,
    ino: Number(ino),
    type: 'dir',
    nlink: 2,
    size: 4096,
    mode: 0o755,
    block: null,
    target: null,
    entries,
    parent,
  }
}

export function initialState(): FsState {
  return {
    inodes: {
      [ROOT_KEY]: dir(ROOT_KEY, ROOT_KEY, { home: HOME_KEY, mnt: MNT_KEY }),
      [HOME_KEY]: dir(HOME_KEY, ROOT_KEY, { asha: CWD_KEY }),
      [CWD_KEY]: dir(CWD_KEY, HOME_KEY),
      [MNT_KEY]: dir(MNT_KEY, ROOT_KEY, { data: MOUNTPOINT_KEY }),
      [MOUNTPOINT_KEY]: dir(MOUNTPOINT_KEY, MNT_KEY),
      [DATA_ROOT_KEY]: dir(DATA_ROOT_KEY, MNT_KEY),
    },
    blocks: {},
    next: { root: FIRST_INO, data: 12, block: 1 },
    open: [],
  }
}

function clone(s: FsState): FsState {
  const inodes: Record<string, Inode> = {}
  for (const [k, v] of Object.entries(s.inodes))
    inodes[k] = { ...v, entries: v.entries ? { ...v.entries } : null }
  const blocks: Record<string, DataBlock> = {}
  for (const [k, v] of Object.entries(s.blocks)) blocks[k] = { ...v }
  return { inodes, blocks, next: { ...s.next }, open: [...s.open] }
}

// ---------------------------------------------------------------------------------------------
// Path resolution

type Errno = 'ENOENT' | 'ENOTDIR' | 'ELOOP'
export type Lookup =
  | { ok: true; key: string; dir: string; name: string }
  | {
      ok: false
      errno: Errno
      /** directory where the missing last name would go */ dir: string | null
      name: string
    }

const MAX_SYMLINKS = 40

function walkFrom(s: FsState, path: string, start: string, follow: boolean, depth: number): Lookup {
  let cur = path.startsWith('/') ? ROOT_KEY : start
  const parts = path.split('/').filter((p) => p.length > 0)
  if (parts.length === 0) return { ok: true, key: cur, dir: s.inodes[cur]?.parent ?? ROOT_KEY, name: '.' }
  for (let i = 0; i < parts.length; i++) {
    const part = parts[i]!
    const last = i === parts.length - 1
    const d = s.inodes[cur]
    if (!d || d.type !== 'dir') return { ok: false, errno: 'ENOTDIR', dir: null, name: part }
    let key: string | undefined = part === '.' ? cur : part === '..' ? (d.parent ?? cur) : d.entries![part]
    if (key && MOUNTS[key]) key = MOUNTS[key]
    if (!key || !s.inodes[key]) return { ok: false, errno: 'ENOENT', dir: last ? cur : null, name: part }
    const node = s.inodes[key]!
    if (node.type === 'symlink' && (!last || follow)) {
      if (depth >= MAX_SYMLINKS) return { ok: false, errno: 'ELOOP', dir: null, name: part }
      const r = walkFrom(s, node.target!, cur, true, depth + 1)
      if (last) return r
      if (!r.ok) return { ok: false, errno: r.errno, dir: null, name: part }
      key = r.key
    }
    if (last) return { ok: true, key, dir: cur, name: part }
    cur = key
  }
  return { ok: false, errno: 'ENOENT', dir: null, name: path }
}

export const lookup = (s: FsState, path: string, follow: boolean): Lookup =>
  walkFrom(s, path, CWD_KEY, follow, 0)

const basename = (p: string) => p.replace(/\/+$/, '').split('/').pop() ?? p
const joinPath = (d: string, n: string) => `${d.replace(/\/+$/, '')}/${n}`
const ERRNO_TEXT: Record<Errno, string> = {
  ENOENT: 'No such file or directory',
  ENOTDIR: 'Not a directory',
  ELOOP: 'Too many levels of symbolic links',
}

/** Absolute path of a directory key, for labels. */
export function dirPath(s: FsState, key: string): string {
  if (key === ROOT_KEY) return '/'
  if (key === DATA_ROOT_KEY) return DATA_MOUNT
  const d = s.inodes[key]
  if (!d?.parent) return '?'
  const parent = s.inodes[d.parent]!
  const name = Object.entries(parent.entries ?? {}).find(([, k]) => k === key)?.[0] ?? '?'
  const pp = dirPath(s, d.parent)
  return pp === '/' ? `/${name}` : `${pp}/${name}`
}

// ---------------------------------------------------------------------------------------------
// Commands

export type HistoryEntry = { cmd: string } | { proc: 'open'; name: string } | { proc: 'close' }
export interface OutLine {
  kind: 'out' | 'err' | 'sim'
  text: string
}
export interface Freed {
  inode: Inode
  block: DataBlock | null
}
export interface Step {
  input: HistoryEntry | null
  /** What to show at the prompt, or a description of a process event */
  display: string
  output: OutLine[]
  note: string
  state: FsState
  /** Inode keys created or changed in this step */
  changed: string[]
  /** Entries added in this step, as `${dirKey}/${name}` */
  added: string[]
  freed: Freed[]
  /** True when the command failed */
  failed: boolean
}

export const SUPPORTED = [
  'echo TEXT > NAME',
  'echo TEXT >> NAME',
  'cat NAME',
  'ln TARGET NAME',
  'ln -s TARGET NAME',
  'rm NAME',
  'mkdir NAME',
  'mv SOURCE DEST',
  'readlink NAME',
  'ls -li',
]

interface Ctx {
  s: FsState
  out: OutLine[]
  changed: Set<string>
  added: string[]
  freed: Freed[]
  note: string
  failed: boolean
}

const err = (c: Ctx, text: string, note: string) => {
  c.out.push({ kind: 'err', text })
  c.note = note
  c.failed = true
}
const sim = (c: Ctx, text: string) => {
  c.out.push({ kind: 'sim', text })
  c.note = text
  c.failed = true
}

function newIno(c: Ctx, fs: FsId): number {
  const n = c.s.next[fs]
  c.s.next[fs] = n + 1
  return n
}

function addEntry(c: Ctx, dirKey: string, name: string, key: string) {
  c.s.inodes[dirKey]!.entries![name] = key
  c.added.push(`${dirKey}/${name}`)
}

function maybeFree(c: Ctx, key: string) {
  const node = c.s.inodes[key]
  if (!node || node.nlink > 0 || c.s.open.includes(key)) return false
  const block = node.block ? (c.s.blocks[node.block] ?? null) : null
  c.freed.push({ inode: { ...node }, block: block ? { ...block } : null })
  delete c.s.inodes[key]
  if (node.block) delete c.s.blocks[node.block]
  return true
}

function writeFile(c: Ctx, key: string, text: string, append: boolean) {
  const node = c.s.inodes[key]!
  if (!node.block) {
    const id = c.s.next.block++
    const bkey = `${node.fs}:b${id}`
    c.s.blocks[bkey] = { key: bkey, fs: node.fs, id, content: '' }
    node.block = bkey
  }
  const b = c.s.blocks[node.block]!
  b.content = append ? b.content + text : text
  node.size = byteLength(b.content)
  c.changed.add(key)
}

const byteLength = (t: string) => new TextEncoder().encode(t).length
const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? '' : 's'}`
const fsName = (fs: FsId) =>
  fs === 'root' ? 'the root filesystem' : `the filesystem mounted on ${DATA_MOUNT}`

function tokenize(cmd: string): string[] {
  return cmd.trim().split(/\s+/).filter(Boolean)
}

function cmdEcho(c: Ctx, t: string[]) {
  const op = t.findIndex((x) => x === '>' || x === '>>')
  if (op === -1 || op !== t.length - 2) {
    sim(c, 'This simulation supports echo only with a redirection: echo TEXT > NAME or echo TEXT >> NAME.')
    return
  }
  const name = t[t.length - 1]!
  const append = t[op] === '>>'
  const text = t.slice(1, op).join(' ') + '\n'
  const r = lookup(c.s, name, true)
  const via = lookup(c.s, name, false)
  const throughLink = via.ok && c.s.inodes[via.key]?.type === 'symlink'
  if (r.ok) {
    const node = c.s.inodes[r.key]!
    if (node.type === 'dir')
      return err(
        c,
        `bash: ${name}: Is a directory`,
        `${name} is a directory; the shell cannot open it for writing.`,
      )
    const before = node.size
    writeFile(c, r.key, text, append)
    const others = namesOf(c.s, r.key).filter((n) => n !== name)
    c.note = `${throughLink ? `The kernel followed the symlink ${name} to the file it names, inode ${node.ino}, and ` : `${name} names inode ${node.ino}; the shell `}${append ? 'appended to' : 'rewrote'} its data: ${before} → ${node.size} bytes, same inode, same block.${others.length ? ` Every name of this inode (${others.join(', ')}) sees the change, because it is the same file.` : ''}`
    return
  }
  if (r.errno === 'ENOENT' && r.dir) {
    const fs = c.s.inodes[r.dir]!.fs
    const ino = newIno(c, fs)
    const key = `${fs}:${ino}`
    c.s.inodes[key] = {
      key,
      fs,
      ino,
      type: 'file',
      nlink: 1,
      size: 0,
      mode: 0o644,
      block: null,
      target: null,
      entries: null,
      parent: null,
    }
    addEntry(c, r.dir, r.name, key)
    writeFile(c, key, text, false)
    c.note = throughLink
      ? `${name} was dangling, so writing through it created a new file at the path it stores (${r.name} in ${dirPath(c.s, r.dir)}): a brand-new inode ${ino}, unrelated to any old data.`
      : `Created ${r.name}: a new inode ${ino} with link count 1 and one data block holding ${plural(byteLength(text), 'byte')}. The directory ${dirPath(c.s, r.dir)} gained the entry ${r.name} → ${ino}.`
    return
  }
  err(c, `bash: ${name}: ${ERRNO_TEXT[r.errno]}`, `The shell could not open ${name} for writing.`)
}

function cmdCat(c: Ctx, t: string[]) {
  if (t.length !== 2) return sim(c, 'This simulation supports cat with exactly one name.')
  const name = t[1]!
  const r = lookup(c.s, name, true)
  const via = lookup(c.s, name, false)
  const link = via.ok && c.s.inodes[via.key]?.type === 'symlink' ? c.s.inodes[via.key]! : null
  if (!r.ok) {
    return err(
      c,
      `cat: ${name}: ${ERRNO_TEXT[r.errno]}`,
      link && r.errno === 'ENOENT'
        ? `${name} is a symlink that still stores the path ${link.target}, but nothing exists at that path: a dangling link.`
        : r.errno === 'ELOOP'
          ? 'The symlinks point at each other; the kernel gives up after 40 levels.'
          : `There is no entry called ${name}.`,
    )
  }
  const node = c.s.inodes[r.key]!
  if (node.type === 'dir') return err(c, `cat: ${name}: Is a directory`, `${name} is a directory.`)
  const content = node.block ? (c.s.blocks[node.block]?.content ?? '') : ''
  for (const line of content.replace(/\n$/, '').split('\n'))
    if (content) c.out.push({ kind: 'out', text: line })
  c.note = link
    ? `The kernel read the path ${link.target} stored in symlink ${name} (inode ${link.ino}) and opened what it names: inode ${node.ino}.`
    : `${name} → inode ${node.ino} → its data block.`
}

function cmdLn(c: Ctx, t: string[]) {
  const symbolic = t[1] === '-s'
  const args = t.slice(symbolic ? 2 : 1)
  if (args.length !== 2 || args.some((a) => a.startsWith('-')))
    return sim(c, 'This simulation supports ln TARGET NAME and ln -s TARGET NAME.')
  const [target, name] = args as [string, string]
  let dest = name
  const asDir = lookup(c.s, name, true)
  if (asDir.ok && c.s.inodes[asDir.key]?.type === 'dir') dest = joinPath(name, basename(target))
  const d = lookup(c.s, dest, false)

  if (symbolic) {
    if (d.ok)
      return err(
        c,
        `ln: failed to create symbolic link '${dest}': File exists`,
        `${dest} already exists; ln does not replace it without -f.`,
      )
    if (!d.dir)
      return err(
        c,
        `ln: failed to create symbolic link '${dest}': No such file or directory`,
        `The directory for ${dest} does not exist.`,
      )
    const fs = c.s.inodes[d.dir]!.fs
    const ino = newIno(c, fs)
    const key = `${fs}:${ino}`
    c.s.inodes[key] = {
      key,
      fs,
      ino,
      type: 'symlink',
      nlink: 1,
      size: byteLength(target),
      mode: 0o777,
      block: null,
      target,
      entries: null,
      parent: null,
    }
    addEntry(c, d.dir, d.name, key)
    c.changed.add(key)
    const resolved = symlinkTarget(c.s, key)
    const where = dirPath(c.s, d.dir)
    c.note = `ln -s made a new inode ${ino} of type symlink. Its content is the text "${target}" (${plural(byteLength(target), 'byte')}), so its size is ${byteLength(target)}. It points at a name, not an inode.${
      resolved.dangling
        ? target.startsWith('/')
          ? ` Nothing exists at ${target} yet, so it dangles.`
          : ` A relative path is resolved from the directory that holds the link (${where}), and there is no ${joinPath(where, target)}: it dangles.`
        : fs !== c.s.inodes[resolved.key!]!.fs
          ? ' It crosses filesystems without trouble: a path is just text.'
          : ''
    }`
    return
  }

  const src = lookup(c.s, target, false)
  if (!src.ok)
    return err(
      c,
      `ln: failed to access '${target}': ${ERRNO_TEXT[src.errno]}`,
      `There is no ${target} to link to.`,
    )
  const node = c.s.inodes[src.key]!
  if (node.type === 'dir')
    return err(
      c,
      `ln: ${target}: hard link not allowed for directory`,
      'Hard links to directories are refused: they could create loops in the tree and confuse tools like find and fsck. (The kernel manages . and .. itself.) A symlink to a directory is fine.',
    )
  if (d.ok)
    return err(
      c,
      `ln: failed to create hard link '${dest}': File exists`,
      `${dest} already exists; ln does not replace it without -f.`,
    )
  if (!d.dir)
    return err(
      c,
      `ln: failed to create hard link '${dest}' => '${target}': No such file or directory`,
      `The directory for ${dest} does not exist.`,
    )
  const destFs = c.s.inodes[d.dir]!.fs
  if (destFs !== node.fs)
    return err(
      c,
      `ln: failed to create hard link '${dest}' => '${target}': Invalid cross-device link`,
      `Inode numbers mean something only inside one filesystem. A directory entry on ${fsName(destFs)} cannot name inode ${node.ino} of ${fsName(node.fs)}. Use a symlink instead.`,
    )
  addEntry(c, d.dir, d.name, src.key)
  node.nlink++
  c.changed.add(src.key)
  c.note = `ln added a directory entry ${d.name} for the same inode ${node.ino}. Link count ${node.nlink - 1} → ${node.nlink}. No data is copied, and neither name is the original.${node.type === 'symlink' ? ' (ln without -L links the symlink itself, not what it points to.)' : ''}`
}

function cmdRm(c: Ctx, t: string[]) {
  if (t.length !== 2 || t[1]!.startsWith('-'))
    return sim(c, 'This simulation supports rm with exactly one name and no options.')
  const name = t[1]!
  const r = lookup(c.s, name, false)
  if (!r.ok)
    return err(c, `rm: cannot remove '${name}': ${ERRNO_TEXT[r.errno]}`, `There is no entry called ${name}.`)
  const node = c.s.inodes[r.key]!
  if (node.type === 'dir')
    return err(c, `rm: cannot remove '${name}': Is a directory`, 'rm without -r does not remove directories.')
  delete c.s.inodes[r.dir]!.entries![r.name]
  node.nlink--
  c.changed.add(r.key)
  const what = node.type === 'symlink' ? 'symlink' : 'file'
  if (maybeFree(c, r.key)) {
    c.note =
      node.type === 'symlink'
        ? `rm removed the symlink's only name, so its inode ${node.ino} is freed. Removing a symlink never touches its target.`
        : `rm (the unlink system call) removed the last name. Link count 1 → 0 and no process has the file open, so inode ${node.ino} and its data block are freed.`
  } else if (node.nlink === 0) {
    c.note = `Link count 1 → 0, but a process still has the ${what} open, so inode ${node.ino} and its data stay until it closes it. This is the "deleted but still using space" case: df counts it, du cannot see it.`
  } else {
    c.note = `rm removes one name (the system call is unlink). Link count ${node.nlink + 1} → ${node.nlink}. The data is intact: ${namesOf(c.s, r.key).join(', ')} still name${namesOf(c.s, r.key).length === 1 ? 's' : ''} inode ${node.ino}.`
  }
}

function cmdMkdir(c: Ctx, t: string[]) {
  if (t.length !== 2 || t[1]!.startsWith('-'))
    return sim(c, 'This simulation supports mkdir with exactly one name.')
  const name = t[1]!
  const r = lookup(c.s, name, false)
  if (r.ok) return err(c, `mkdir: cannot create directory ‘${name}’: File exists`, `${name} already exists.`)
  if (!r.dir)
    return err(
      c,
      `mkdir: cannot create directory ‘${name}’: No such file or directory`,
      `The parent of ${name} does not exist.`,
    )
  const fs = c.s.inodes[r.dir]!.fs
  const ino = newIno(c, fs)
  const key = `${fs}:${ino}`
  c.s.inodes[key] = { ...dir(key, r.dir) }
  c.s.inodes[r.dir]!.nlink++
  addEntry(c, r.dir, r.name, key)
  c.changed.add(key)
  c.note = `A new directory inode ${ino} with link count 2: its entry ${r.name} in the parent, plus its own "." entry. The parent’s count also goes up by one, for the new directory’s "..".`
}

function cmdMv(c: Ctx, t: string[]) {
  if (t.length !== 3 || t.slice(1).some((a) => a.startsWith('-')))
    return sim(c, 'This simulation supports mv SOURCE DEST.')
  const [, src, destArg] = t as [string, string, string]
  const s0 = lookup(c.s, src, false)
  if (!s0.ok) return err(c, `mv: cannot stat '${src}': ${ERRNO_TEXT[s0.errno]}`, `There is no ${src}.`)
  const node = c.s.inodes[s0.key]!
  if (node.type === 'dir') return sim(c, 'Moving directories is not modelled in this simulation.')
  let dest = destArg
  const asDir = lookup(c.s, destArg, true)
  if (asDir.ok && c.s.inodes[asDir.key]?.type === 'dir') dest = joinPath(destArg, basename(src))
  const d = lookup(c.s, dest, false)
  if (!d.dir && !d.ok)
    return err(
      c,
      `mv: cannot move '${src}' to '${dest}': No such file or directory`,
      `The directory for ${dest} does not exist.`,
    )
  const destDir = d.ok ? d.dir : d.dir!
  if (c.s.inodes[destDir]!.fs !== node.fs)
    return sim(
      c,
      'Moving to another filesystem copies the data to a new inode there and removes the old name. That is not modelled here.',
    )
  if (d.ok) {
    if (d.key === s0.key) return sim(c, 'Source and destination are the same file; nothing changes.')
    const old = c.s.inodes[d.key]!
    if (old.type === 'dir') return sim(c, 'Replacing a directory with mv is not modelled here.')
    old.nlink--
    c.changed.add(d.key)
    maybeFree(c, d.key)
  }
  delete c.s.inodes[s0.dir]!.entries![s0.name]
  addEntry(c, destDir, d.name, s0.key)
  c.changed.add(s0.key)
  let note = `mv within one filesystem is a rename: the entry moves, the inode ${node.ino} stays the same, and its link count does not change.`
  if (node.type === 'symlink') {
    const res = symlinkTarget(c.s, s0.key)
    note += res.dangling
      ? ` The stored text "${node.target}" did not change, but a relative path is resolved from the link's new directory (${dirPath(c.s, destDir)}), where it leads nowhere: the link now dangles.`
      : ` The stored text "${node.target}" did not change${node.target!.startsWith('/') ? '; an absolute path means the same thing from anywhere' : ', and it still resolves from here'}.`
  }
  c.note = note
}

function cmdReadlink(c: Ctx, t: string[]) {
  if (t.length !== 2) return sim(c, 'This simulation supports readlink NAME.')
  const r = lookup(c.s, t[1]!, false)
  const node = r.ok ? c.s.inodes[r.key]! : null
  if (node?.type === 'symlink') {
    c.out.push({ kind: 'out', text: node.target! })
    c.note = `readlink prints the path stored in the symlink’s inode ${node.ino}, without following it.`
  } else {
    c.out.push({
      kind: 'sim',
      text: 'readlink prints nothing and exits with status 1: this name is not a symlink.',
    })
    c.note = 'readlink only prints something for a symlink.'
  }
}

function apply(prev: FsState, entry: HistoryEntry): Omit<Step, 'input' | 'display'> {
  const c: Ctx = {
    s: clone(prev),
    out: [],
    changed: new Set(),
    added: [],
    freed: [],
    note: '',
    failed: false,
  }
  if ('proc' in entry) {
    if (entry.proc === 'open') {
      const r = lookup(c.s, entry.name, true)
      if (!r.ok || c.s.inodes[r.key]!.type !== 'file') {
        sim(c, `There is no regular file at ${entry.name} for the process to open.`)
      } else {
        c.s.open = [...new Set([...c.s.open, r.key])]
        c.changed.add(r.key)
        c.note = `A process (for example tail -f ${entry.name}) opens inode ${c.s.inodes[r.key]!.ino} and keeps it open. An open file refers to the inode, not to a name.`
      }
    } else {
      const wasOpen = c.s.open
      c.s.open = []
      const freed = wasOpen.filter((k) => maybeFree(c, k))
      c.note = freed.length
        ? 'The process closes the file. Its link count was already 0, so the inode and data block are freed now.'
        : 'The process closes the file. It still has names, so nothing is freed.'
    }
  } else {
    const t = tokenize(entry.cmd)
    switch (t[0]) {
      case 'echo':
        cmdEcho(c, t)
        break
      case 'cat':
        cmdCat(c, t)
        break
      case 'ln':
        cmdLn(c, t)
        break
      case 'rm':
        cmdRm(c, t)
        break
      case 'mkdir':
        cmdMkdir(c, t)
        break
      case 'mv':
        cmdMv(c, t)
        break
      case 'readlink':
        cmdReadlink(c, t)
        break
      case 'ls':
        if (t.length === 2 && t[1] === '-li') {
          for (const line of lsLi(c.s)) c.out.push({ kind: 'out', text: line })
          c.note =
            'Each line starts with the inode number. Names that share a number are hard links to one file.'
        } else sim(c, 'This simulation supports ls -li (in /home/asha).')
        break
      default:
        sim(c, `Supported here: ${SUPPORTED.join(', ')}.`)
    }
  }
  c.note += danglingChanges(prev, c.s, c.changed)
  return {
    output: c.out,
    note: c.note,
    state: c.s,
    changed: [...c.changed],
    added: c.added,
    freed: c.freed,
    failed: c.failed,
  }
}

/** Mention symlinks (other than the ones this command touched) that broke or were repaired. */
function danglingChanges(before: FsState, after: FsState, touched: Set<string>): string {
  const status = (st: FsState) =>
    new Map(
      Object.values(st.inodes)
        .filter((n) => n.type === 'symlink')
        .map((n) => [n.key, symlinkTarget(st, n.key).dangling] as const),
    )
  const b = status(before)
  const notes: string[] = []
  for (const [key, dangling] of status(after)) {
    if (touched.has(key) || !b.has(key) || b.get(key) === dangling) continue
    const n = after.inodes[key]!
    const names = namesOf(after, key).join(', ')
    notes.push(
      dangling
        ? `${names} now dangles: it still stores the path ${n.target}, which leads nowhere.`
        : `${names} works again: its stored path ${n.target} leads to a file once more (a new one, if it was recreated).`,
    )
  }
  return notes.length ? ' ' + notes.join(' ') : ''
}

export function displayOf(e: HistoryEntry): string {
  if ('cmd' in e) return e.cmd.trim()
  return e.proc === 'open' ? `A process opens ${e.name} and keeps it open` : 'The process closes its file'
}

/** Replay a history from the empty directory. Step 0 is the starting state. */
export function replay(history: HistoryEntry[]): Step[] {
  const s0 = initialState()
  const steps: Step[] = [
    {
      input: null,
      display: '',
      output: [],
      note: `An empty directory, ${CWD}, on the root filesystem. A second ext4 filesystem is mounted on ${DATA_MOUNT}.`,
      state: s0,
      changed: [],
      added: [],
      freed: [],
      failed: false,
    },
  ]
  let s = s0
  for (const e of history) {
    const r = apply(s, e)
    steps.push({ input: e, display: displayOf(e), ...r })
    s = r.state
  }
  return steps
}

// ---------------------------------------------------------------------------------------------
// Views

/** All names (relative to the cwd where possible) of an inode. */
export function namesOf(s: FsState, key: string): string[] {
  const out: string[] = []
  for (const d of Object.values(s.inodes)) {
    if (d.type !== 'dir' || !d.entries) continue
    for (const [name, k] of Object.entries(d.entries)) {
      if (k !== key) continue
      const p = joinPath(dirPath(s, d.key), name)
      out.push(p.startsWith(CWD + '/') ? p.slice(CWD.length + 1) : p)
    }
  }
  return out
}

/** Where a symlink's stored path leads, from the directory holding (its first name of) the link. */
export function symlinkTarget(
  s: FsState,
  key: string,
): { dangling: boolean; key: string | null; dir: string | null; name: string | null } {
  const node = s.inodes[key]
  if (!node || node.type !== 'symlink') return { dangling: false, key: null, dir: null, name: null }
  const home = Object.values(s.inodes).find(
    (d) => d.type === 'dir' && Object.values(d.entries ?? {}).includes(key),
  )
  if (!home) return { dangling: true, key: null, dir: null, name: null }
  const entry = walkFrom(s, node.target!, home.key, false, 0)
  if (!entry.ok) return { dangling: true, key: null, dir: null, name: null }
  const final = walkFrom(s, node.target!, home.key, true, 0)
  return { dangling: !final.ok, key: final.ok ? final.key : null, dir: entry.dir, name: entry.name }
}

export function modeString(n: Inode): string {
  if (n.type === 'symlink') return 'lrwxrwxrwx'
  const t = n.type === 'dir' ? 'd' : '-'
  const tri = (b: number) => `${b & 4 ? 'r' : '-'}${b & 2 ? 'w' : '-'}${b & 1 ? 'x' : '-'}`
  return t + tri((n.mode >> 6) & 7) + tri((n.mode >> 3) & 7) + tri(n.mode & 7)
}

export interface ListRow {
  ino: number
  mode: string
  nlink: number
  size: number
  name: string
  target: string | null
  key: string
}

export function listRows(s: FsState, dirKey = CWD_KEY): ListRow[] {
  const d = s.inodes[dirKey]
  if (!d?.entries) return []
  return Object.entries(d.entries)
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    .map(([name, key]) => {
      const n = s.inodes[MOUNTS[key] ?? key]!
      return {
        ino: n.ino,
        mode: modeString(n),
        nlink: n.nlink,
        size: n.size,
        name,
        target: n.type === 'symlink' ? n.target : null,
        key: n.key,
      }
    })
}

/** ls -li lines for the working directory, columns aligned as GNU ls aligns them (no "total" line). */
export function lsLi(s: FsState, dirKey = CWD_KEY): string[] {
  const rows = listRows(s, dirKey)
  const w = (f: (r: ListRow) => string) => Math.max(0, ...rows.map((r) => f(r).length))
  const wi = w((r) => String(r.ino))
  const wl = w((r) => String(r.nlink))
  const ws = w((r) => String(r.size))
  return rows.map(
    (r) =>
      `${String(r.ino).padStart(wi)} ${r.mode} ${String(r.nlink).padStart(wl)} ${OWNER} ${OWNER} ${String(r.size).padStart(ws)} ${DATE} ${r.name}${r.target !== null ? ` -> ${r.target}` : ''}`,
  )
}

export interface DirView {
  key: string
  path: string
  fs: FsId
  entries: { name: string; key: string }[]
}

/** Directories to draw: the working directory, everything below it, and the second filesystem's root. */
export function visibleDirs(s: FsState): DirView[] {
  const out: DirView[] = []
  const visit = (key: string) => {
    const d = s.inodes[key]
    if (!d?.entries) return
    const entries = Object.entries(d.entries)
      .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
      .map(([name, k]) => ({ name, key: MOUNTS[k] ?? k }))
    out.push({ key, path: dirPath(s, key), fs: d.fs, entries })
    for (const e of entries) if (s.inodes[e.key]?.type === 'dir' && e.key !== key) visit(e.key)
  }
  visit(CWD_KEY)
  visit(DATA_ROOT_KEY)
  return out
}

/** Inodes referenced from the visible directories, plus open orphans. */
export function visibleInodes(s: FsState): Inode[] {
  const keys = new Set<string>()
  for (const d of visibleDirs(s)) for (const e of d.entries) keys.add(e.key)
  for (const k of s.open) if (s.inodes[k]) keys.add(k)
  return [...keys]
    .map((k) => s.inodes[k]!)
    .filter(Boolean)
    .sort((a, b) => (a.fs === b.fs ? a.ino - b.ino : a.fs === 'root' ? -1 : 1))
}

// ---------------------------------------------------------------------------------------------
// Presets

export interface Preset {
  id: string
  label: string
  history: HistoryEntry[]
  story: string
}

const cmds = (...c: string[]): HistoryEntry[] => c.map((cmd) => ({ cmd }))

export const PRESETS: Preset[] = [
  {
    id: 'tour',
    label: 'The lesson’s test',
    story:
      'Lesson 4.2, section 5: a file a.txt with a hard link hard.txt and a symlink soft.txt. Edit through one name, then remove the original name.',
    history: cmds(
      'echo hello > a.txt',
      'ln a.txt hard.txt',
      'ln -s a.txt soft.txt',
      'ls -li',
      'echo more >> hard.txt',
      'cat a.txt',
      'rm a.txt',
      'cat hard.txt',
      'cat soft.txt',
      'rm hard.txt',
    ),
  },
  {
    id: 'limits',
    label: 'Limits',
    story:
      'Hard links cannot point to directories or cross filesystems. Symlinks can do both, but a relative target is read from the link’s own directory.',
    history: cmds(
      'echo hello > a.txt',
      'mkdir d',
      'ln d dhard',
      'ln -s d dsoft',
      'ln a.txt /mnt/data/a.txt',
      'ln -s /home/asha/a.txt /mnt/data/abs.txt',
      'cat /mnt/data/abs.txt',
      'ln -s a.txt /mnt/data/rel.txt',
      'cat /mnt/data/rel.txt',
    ),
  },
  {
    id: 'relative',
    label: 'Moving a relative link',
    story:
      'Lesson 4.2’s gotcha: sub/rel.txt -> ../hard.txt works, but after mv sub/rel.txt . the same text points nowhere.',
    history: cmds(
      'echo hello > hard.txt',
      'mkdir sub',
      'ln -s ../hard.txt sub/rel.txt',
      'cat sub/rel.txt',
      'mv sub/rel.txt .',
      'cat rel.txt',
    ),
  },
  {
    id: 'open',
    label: 'Deleted but still open',
    story:
      'A file is freed only when its link count is 0 and no process has it open: the deleted log file that still fills the disk.',
    history: [
      ...cmds('echo hello > a.txt', 'ln a.txt hard.txt'),
      { proc: 'open', name: 'hard.txt' },
      ...cmds('rm a.txt', 'rm hard.txt'),
      { proc: 'close' },
    ],
  },
]
