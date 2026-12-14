// Virtual filesystem: inodes, directories as name -> inode maps, hard links, symlinks with ELOOP,
// a mount table, and the kernel's permission rules. All state is plain data (structured-clone safe).
import { FsError, basename, blocks4k, utf8Len } from './util'

export type InodeType = 'file' | 'dir' | 'symlink' | 'char' | 'block' | 'fifo' | 'socket'

export interface Inode {
  id: number
  dev: number
  ino: number
  type: InodeType
  /** permission bits incl. setuid/setgid/sticky (07777) */
  mode: number
  uid: number
  gid: number
  nlink: number
  size: number
  content: string
  /** Large file: size is authoritative, content is only a sample */
  blob: boolean
  entries?: Map<string, number>
  parent?: number
  target?: string
  rdev?: [number, number]
  atime: number
  mtime: number
  ctime: number
  btime: number
  /** Virtual file (procfs): content generated on read */
  gen?: string
  /** Path of the last name removed while the file was still open (lsof shows it as deleted) */
  lastPath?: string
}

export interface FsInfo {
  dev: number
  /** major:minor, as stat shows it in hex+decimal */
  devNum: number
  rootId: number
  mountpointId: number | null
  fstype: string
  source: string
  options: string[]
  sizeBytes: number
  baseUsedBytes: number
  nextIno: number
  /** ext4 reserves 5% for root */
  reservedPct: number
}

export interface VfsState {
  inodes: Map<number, Inode>
  nextId: number
  fss: Map<number, FsInfo>
  /** mountpoint inode id -> mounted fs dev (top of stack) */
  covered: Map<number, number>
  /** dev ids in mount order */
  mountOrder: number[]
  rootDev: number
  nextDev: number
}

export interface Cred {
  uid: number
  gid: number
  /** all groups the process carries (primary included) */
  groups: number[]
}

export const ROOT: Cred = { uid: 0, gid: 0, groups: [0] }

export const R = 4
export const W = 2
export const X = 1

export interface VirtualHooks {
  /** Dynamic children of a virtual directory (procfs) */
  lookup(dir: Inode, name: string): number | undefined
  list(dir: Inode): string[]
  read(node: Inode): string
  write(node: Inode, data: string, cred: Cred): 'EACCES' | 'EINVAL' | null
}

export function newVfsState(): VfsState {
  return {
    inodes: new Map(),
    nextId: 1,
    fss: new Map(),
    covered: new Map(),
    mountOrder: [],
    rootDev: 0,
    nextDev: 1,
  }
}

export class Vfs {
  hooks: VirtualHooks | null = null
  /** Returns true if a process holds the inode open */
  isOpen: (id: number) => boolean = () => false
  now: () => number = () => 0

  constructor(public s: VfsState) {}

  // ---------- low level ----------

  get(id: number): Inode {
    const n = this.s.inodes.get(id)
    if (!n) throw new FsError('ENOENT')
    return n
  }

  fs(dev: number): FsInfo {
    const f = this.s.fss.get(dev)
    if (!f) throw new Error(`no fs ${dev}`)
    return f
  }

  rootId(): number {
    return this.fs(this.s.rootDev).rootId
  }

  newFs(opts: {
    fstype: string
    source: string
    options: string[]
    sizeBytes: number
    baseUsedBytes?: number
    devNum: number
    rootIno?: number
    firstIno?: number
    reservedPct?: number
  }): FsInfo {
    const dev = this.s.nextDev++
    const info: FsInfo = {
      dev,
      devNum: opts.devNum,
      rootId: 0,
      mountpointId: null,
      fstype: opts.fstype,
      source: opts.source,
      options: opts.options,
      sizeBytes: opts.sizeBytes,
      baseUsedBytes: opts.baseUsedBytes ?? 0,
      nextIno: opts.firstIno ?? 2,
      reservedPct: opts.reservedPct ?? 0,
    }
    this.s.fss.set(dev, info)
    const root = this.alloc(dev, 'dir', 0o755, 0, 0, opts.rootIno)
    root.entries = new Map()
    root.parent = root.id
    root.nlink = 2
    info.rootId = root.id
    return info
  }

  alloc(dev: number, type: InodeType, mode: number, uid: number, gid: number, ino?: number): Inode {
    const f = this.fs(dev)
    const t = this.now()
    const node: Inode = {
      id: this.s.nextId++,
      dev,
      ino: ino ?? f.nextIno++,
      type,
      mode,
      uid,
      gid,
      nlink: 1,
      size: 0,
      content: '',
      blob: false,
      atime: t,
      mtime: t,
      ctime: t,
      btime: t,
    }
    if (type === 'dir') {
      node.entries = new Map()
      node.size = 4096
      node.nlink = 2
    }
    this.s.inodes.set(node.id, node)
    return node
  }

  /** Mount fs `dev` on the directory inode `mountpointId`. */
  mountOn(mountpointId: number, dev: number) {
    const f = this.fs(dev)
    f.mountpointId = mountpointId
    this.s.covered.set(mountpointId, dev)
    this.s.mountOrder.push(dev)
  }

  /** Follow mounts stacked on an inode. */
  cross(id: number): number {
    let cur = id
    for (let i = 0; i < 8; i++) {
      const dev = this.s.covered.get(cur)
      if (dev === undefined) return cur
      cur = this.fs(dev).rootId
    }
    return cur
  }

  parentOf(id: number): number {
    const n = this.get(id)
    const f = this.fs(n.dev)
    if (id === f.rootId) {
      if (f.mountpointId === null) return id
      const mp = this.get(f.mountpointId)
      return this.cross(mp.parent ?? mp.id)
    }
    return n.parent ?? id
  }

  can(cred: Cred, n: Inode, mask: number): boolean {
    if (cred.uid === 0) {
      if (mask & X) return n.type === 'dir' || (n.mode & 0o111) !== 0
      return true
    }
    let bits: number
    if (cred.uid === n.uid) bits = (n.mode >> 6) & 7
    else if (cred.groups.includes(n.gid)) bits = (n.mode >> 3) & 7
    else bits = n.mode & 7
    return (bits & mask) === mask
  }

  childId(dir: Inode, name: string): number | undefined {
    const id = dir.entries?.get(name)
    if (id !== undefined) return id
    if (dir.gen && this.hooks) return this.hooks.lookup(dir, name)
    return undefined
  }

  names(dir: Inode): string[] {
    const names = [...(dir.entries?.keys() ?? [])]
    if (dir.gen && this.hooks) for (const n of this.hooks.list(dir)) if (!names.includes(n)) names.push(n)
    return names
  }

  // ---------- path resolution ----------

  /**
   * Resolve a path to an inode id. Every directory crossed needs search (x) permission.
   * Symlinks are followed in the middle of the path, and at the end when `follow` is true or the
   * path ends with a slash. More than 40 links gives ELOOP, as in Linux.
   */
  resolve(path: string, cwd: number, cred: Cred, follow = true): number {
    if (path === '') throw new FsError('ENOENT')
    let cur = path.startsWith('/') ? this.rootId() : cwd
    const trailing = path.length > 1 && path.endsWith('/')
    const stack = path.split('/').filter(Boolean)
    let links = 0
    while (stack.length) {
      const name = stack.shift() as string
      const dir = this.get(cur)
      if (dir.type !== 'dir') throw new FsError('ENOTDIR')
      if (!this.can(cred, dir, X)) throw new FsError('EACCES')
      if (name === '.') continue
      if (name === '..') {
        cur = this.parentOf(cur)
        continue
      }
      const cid = this.childId(dir, name)
      if (cid === undefined) throw new FsError('ENOENT')
      const child = this.cross(cid)
      const node = this.get(child)
      const last = stack.length === 0
      if (node.type === 'symlink' && (!last || follow || trailing)) {
        if (++links > 40) throw new FsError('ELOOP')
        const t = node.target ?? ''
        if (t === '') throw new FsError('ENOENT')
        if (t.startsWith('/')) cur = this.rootId()
        stack.unshift(...t.split('/').filter(Boolean))
        continue
      }
      cur = child
    }
    if (trailing && this.get(cur).type !== 'dir') throw new FsError('ENOTDIR')
    return cur
  }

  /** Resolve everything but the last component. Returns the directory id and the final name. */
  resolveParent(path: string, cwd: number, cred: Cred): { dir: number; name: string } {
    const clean = path.replace(/\/+$/, '') || '/'
    if (clean === '/') return { dir: this.rootId(), name: '.' }
    const i = clean.lastIndexOf('/')
    const parentPath = i < 0 ? '.' : i === 0 ? '/' : clean.slice(0, i)
    const name = i < 0 ? clean : clean.slice(i + 1)
    const dir = this.resolve(parentPath, cwd, cred, true)
    const d = this.get(dir)
    if (d.type !== 'dir') throw new FsError('ENOTDIR')
    if (!this.can(cred, d, X)) throw new FsError('EACCES')
    return { dir, name }
  }

  tryResolve(path: string, cwd: number, cred: Cred, follow = true): number | null {
    try {
      return this.resolve(path, cwd, cred, follow)
    } catch {
      return null
    }
  }

  /** Absolute physical path of an inode (walks parents; used for pwd -P and messages). */
  pathOf(id: number): string {
    const parts: string[] = []
    let cur = id
    for (let i = 0; i < 64; i++) {
      const n = this.get(cur)
      const f = this.fs(n.dev)
      if (cur === f.rootId) {
        if (f.mountpointId === null) break
        cur = f.mountpointId
        continue
      }
      const parent = this.get(n.parent ?? cur)
      let name = ''
      for (const [k, v] of parent.entries ?? []) if (v === cur) name = k
      if (!name) break
      parts.unshift(name)
      cur = parent.id
    }
    return '/' + parts.join('/')
  }

  // ---------- reading ----------

  readContent(n: Inode): string {
    if (n.gen && this.hooks) return this.hooks.read(n)
    if (n.type === 'char') return ''
    return n.content
  }

  // ---------- mutation helpers (callers check permissions first) ----------

  /** Create a node in `dir` with ownership derived from cred and setgid inheritance. */
  createIn(dirId: number, name: string, type: InodeType, mode: number, cred: Cred): Inode {
    const dir = this.get(dirId)
    if (!dir.entries) throw new FsError('ENOTDIR')
    if (dir.entries.has(name)) throw new FsError('EEXIST')
    const setgid = (dir.mode & 0o2000) !== 0
    const gid = setgid ? dir.gid : cred.gid
    let m = mode
    if (type === 'dir' && setgid) m |= 0o2000
    const node = this.alloc(dir.dev, type, m, cred.uid, gid)
    // parent is a hint for pathOf(); for files it is the directory the first name was made in
    node.parent = dirId
    if (type === 'dir') dir.nlink++
    dir.entries.set(name, node.id)
    dir.mtime = dir.ctime = this.now()
    return node
  }

  setContent(n: Inode, content: string, cred: Cred) {
    if (n.gen && this.hooks) {
      const e = this.hooks.write(n, content, cred)
      if (e) throw new FsError(e)
      return
    }
    if (n.type === 'char') return // /dev/null and friends swallow writes
    const newSize = utf8Len(content)
    this.checkSpace(n.dev, blocks4k(newSize) - blocks4k(n.size), cred)
    n.content = content
    n.size = newSize
    n.blob = false
    n.mtime = n.ctime = this.now()
  }

  appendContent(n: Inode, data: string, cred: Cred) {
    if (n.type === 'char') return
    if (n.gen && this.hooks) return this.setContent(n, data, cred)
    if (n.blob) {
      const add = utf8Len(data)
      this.checkSpace(n.dev, blocks4k(n.size + add) - blocks4k(n.size), cred)
      n.size += add
      n.content += data
      n.mtime = n.ctime = this.now()
      return
    }
    this.setContent(n, n.content + data, cred)
  }

  truncate(n: Inode, size: number) {
    if (n.type !== 'file') return
    if (size === 0) {
      n.content = ''
      n.size = 0
      n.blob = false
    } else if (size < n.size) {
      if (!n.blob) n.content = n.content.slice(0, size)
      n.size = size
    } else {
      n.size = size
      n.blob = true
    }
    n.mtime = n.ctime = this.now()
  }

  /** Remove a directory entry; frees the inode when no names and no open handles remain. */
  unlinkEntry(dirId: number, name: string) {
    const dir = this.get(dirId)
    const id = dir.entries?.get(name)
    if (id === undefined) throw new FsError('ENOENT')
    dir.entries?.delete(name)
    dir.mtime = dir.ctime = this.now()
    const n = this.get(id)
    if (n.type === 'dir') {
      dir.nlink--
      n.nlink = 0
    } else {
      n.nlink--
      n.ctime = this.now()
      if (n.nlink <= 0 && this.isOpen(id)) {
        const p = this.pathOf(dirId)
        n.lastPath = p === '/' ? `/${name}` : `${p}/${name}`
      }
    }
    if (n.nlink <= 0 && !this.isOpen(id)) this.s.inodes.delete(id)
  }

  /** Free inodes that have no names left once nothing holds them open. */
  collect() {
    for (const [id, n] of this.s.inodes) if (n.nlink <= 0 && !this.isOpen(id)) this.s.inodes.delete(id)
  }

  link(dirId: number, name: string, targetId: number) {
    const dir = this.get(dirId)
    if (dir.entries?.has(name)) throw new FsError('EEXIST')
    const t = this.get(targetId)
    if (t.dev !== dir.dev) throw new FsError('EXDEV')
    dir.entries?.set(name, targetId)
    t.nlink++
    t.ctime = this.now()
    dir.mtime = dir.ctime = this.now()
  }

  /** Used bytes on a filesystem: allocated 4 KiB blocks of every inode plus the base usage. */
  usage(dev: number): { size: number; used: number; avail: number } {
    const f = this.fs(dev)
    let used = f.baseUsedBytes
    const memfs = f.fstype === 'tmpfs' || f.fstype === 'devtmpfs'
    for (const n of this.s.inodes.values()) {
      if (n.dev !== dev) continue
      if (n.type === 'dir') used += memfs ? 0 : 4096
      else if (n.type === 'file') used += blocks4k(n.size)
      else if (n.type === 'symlink' && (n.target ?? '').length >= 60) used += 4096
    }
    const reserved = Math.floor((f.sizeBytes * f.reservedPct) / 100)
    const avail = Math.max(0, f.sizeBytes - used - reserved)
    return { size: f.sizeBytes, used: Math.min(used, f.sizeBytes), avail }
  }

  checkSpace(dev: number, deltaBytes: number, cred: Cred) {
    if (deltaBytes <= 0) return
    const f = this.fs(dev)
    if (f.sizeBytes === 0) return
    const u = this.usage(dev)
    const limit = cred.uid === 0 ? f.sizeBytes : f.sizeBytes - Math.floor((f.sizeBytes * f.reservedPct) / 100)
    if (u.used + deltaBytes > limit) throw new FsError('ENOSPC')
  }

  /** The fs (dev) a path lives on, following symlinks. */
  devOf(id: number) {
    return this.get(id).dev
  }

  /** Mount entry whose root contains `id` (deepest mount). */
  mountFor(id: number): FsInfo {
    return this.fs(this.get(id).dev)
  }

  mountTarget(dev: number): string {
    const f = this.fs(dev)
    return f.mountpointId === null ? '/' : this.pathOf(f.mountpointId)
  }

  // ---------- convenience for builders (root, no checks) ----------

  ensureDir(path: string, mode = 0o755, uid = 0, gid = 0): number {
    let cur = this.rootId()
    for (const part of path.split('/').filter(Boolean)) {
      const dir = this.get(cur)
      const existing = dir.entries?.get(part)
      if (existing !== undefined) {
        let id = this.cross(existing)
        const n = this.get(id)
        if (n.type === 'symlink') id = this.resolve(this.pathOf(cur) + '/' + part, this.rootId(), ROOT, true)
        cur = id
        continue
      }
      const node = this.createIn(cur, part, 'dir', mode, { uid, gid, groups: [gid] })
      node.uid = uid
      node.gid = gid
      cur = node.id
    }
    return cur
  }

  nameOf(path: string) {
    return basename(path)
  }
}
