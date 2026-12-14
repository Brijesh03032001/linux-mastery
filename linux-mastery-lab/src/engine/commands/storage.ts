// Storage and memory: df, du, free, swapon, swapoff, mkswap, fallocate, findmnt, mount, lsof, sysctl.
import { register, parseOpts, type Ctx } from './ctx'
import { badOption, msg, res, tryRes } from './common'
import { allocated } from './fs'
import type { Inode } from '../vfs'
import { ROOT } from '../vfs'
import {
  FsError,
  human,
  humanFree,
  parseSize,
  quoteaf,
  quotef,
  quoteLocale,
  simNote,
  uuidFrom,
} from '../util'

// ---------------- df ----------------

function df(c: Ctx): number {
  const o = parseOpts(c.argv.slice(1), {
    flags: 'hHTilaxt',
    long: { 'human-readable': 'h', 'print-type': 'T', inodes: 'i', local: 'l', all: 'a' },
  })
  if (o.bad) return badOption(c, 'df', o.bad)
  const f = o.flags
  const vfs = c.m.vfs
  let devs: number[]
  let status = 0
  if (o.rest.length) {
    devs = []
    for (const p of o.rest) {
      const id = tryRes(c, p)
      if (id === null) {
        let m = 'No such file or directory'
        try {
          res(c, p)
        } catch (e) {
          m = msg(e)
        }
        c.err(`df: ${quotef(p)}: ${m}\n`)
        status = 1
        continue
      }
      devs.push(vfs.get(id).dev)
    }
  } else
    devs = c.m.s.vfs.mountOrder.filter(
      (d) => f.has('a') || !['proc', 'sysfs', 'devpts', 'cgroup2', 'securityfs'].includes(vfs.fs(d).fstype),
    )
  if (!devs.length) return status
  const inodes = f.has('i')
  const rows = devs.map((dev) => {
    const fs = vfs.fs(dev)
    const u = vfs.usage(dev)
    const target = vfs.mountTarget(dev)
    if (inodes) {
      let used = 0
      for (const n of c.m.s.vfs.inodes.values()) if (n.dev === dev) used++
      const total = fs.sizeBytes ? Math.floor(fs.sizeBytes / 16384) : 0
      const iused = used + (fs.baseUsedBytes ? Math.floor(fs.baseUsedBytes / 60000) : 0)
      return [
        fs.source,
        fs.fstype,
        String(total),
        String(iused),
        String(Math.max(0, total - iused)),
        total ? `${Math.ceil((iused * 100) / total)}%` : '-',
        target,
      ]
    }
    const pct = u.used + u.avail ? `${Math.ceil((u.used * 100) / (u.used + u.avail))}%` : '-'
    const fmt = (b: number) => (f.has('h') ? (b === 0 ? '0' : human(b)) : String(Math.ceil(b / 1024)))
    return [fs.source, fs.fstype, fmt(u.size), fmt(u.used), fmt(u.avail), pct, target]
  })
  const heads = inodes
    ? ['Filesystem', 'Type', 'Inodes', 'IUsed', 'IFree', 'IUse%', 'Mounted on']
    : [
        'Filesystem',
        'Type',
        f.has('h') ? 'Size' : '1K-blocks',
        'Used',
        f.has('h') ? 'Avail' : 'Available',
        'Use%',
        'Mounted on',
      ]
  const mins = [14, 4, 5, 5, 5, 4, 0]
  const cols = [0, 1, 2, 3, 4, 5, 6].filter((i) => i !== 1 || f.has('T'))
  const widths = cols.map((i) =>
    Math.max(mins[i] as number, (heads[i] as string).length, ...rows.map((r) => (r[i] as string).length)),
  )
  const line = (vals: string[]) =>
    cols
      .map((i, k) => {
        const v = vals[i] as string
        const w = widths[k] as number
        if (i === 6) return v
        return i === 0 || i === 1 ? v.padEnd(w) : v.padStart(w)
      })
      .join(' ')
  c.out(line(heads) + '\n' + rows.map((r) => line(r) + '\n').join(''))
  return status
}

// ---------------- du ----------------

function du(c: Ctx): number {
  const o = parseOpts(c.argv.slice(1), {
    flags: 'shacxkmbd',
    withArg: 'd',
    long: { summarize: 's', 'human-readable': 'h', all: 'a', total: 'c', 'one-file-system': 'x' },
    longArg: ['max-depth'],
  })
  if (o.bad) return badOption(c, 'du', o.bad)
  const f = o.flags
  const maxDepth = Number(
    o.values.get('d')?.[0] ?? o.values.get('max-depth')?.[0] ?? (f.has('s') ? 0 : Infinity),
  )
  const vfs = c.m.vfs
  const seen = new Set<number>()
  let status = 0
  let total = 0
  const fmt = (bytes: number) =>
    f.has('h')
      ? bytes === 0
        ? '0'
        : human(bytes)
      : f.has('m')
        ? String(Math.ceil(bytes / 1048576))
        : String(Math.ceil(bytes / 1024))
  let out = ''
  const notes: string[] = []
  const walk = (path: string, n: Inode, depth: number, dev: number): number => {
    if (seen.has(n.id)) return 0
    seen.add(n.id)
    let size = allocated(n)
    if (n.type === 'dir') {
      if (!vfs.can(c.cred, n, 5)) {
        c.out(out)
        out = ''
        c.err(`du: cannot read directory ${quoteaf(path)}: Permission denied\n`)
        status = 1
      } else {
        for (const name of vfs.names(n)) {
          const cid = vfs.childId(n, name)
          if (cid === undefined) continue
          const covered = c.m.s.vfs.covered.has(cid)
          const child = vfs.get(vfs.cross(cid))
          if (f.has('x') && child.dev !== dev) continue
          if (covered && child.dev !== dev && f.has('x')) continue
          size += walk(path.endsWith('/') ? path + name : `${path}/${name}`, child, depth + 1, dev)
        }
      }
      if (depth <= maxDepth) out += `${fmt(size)}\t${path}\n`
    } else if (f.has('a') && depth <= maxDepth) out += `${fmt(size)}\t${path}\n`
    return size
  }
  for (const p of o.rest.length ? o.rest : ['.']) {
    let id: number
    try {
      id = res(c, p, true)
    } catch (e) {
      c.err(`du: cannot access ${quoteaf(p)}: ${msg(e)}\n`)
      status = 1
      continue
    }
    const n = vfs.get(id)
    const s = walk(p, n, 0, n.dev)
    if (n.type !== 'dir' && !f.has('a')) out += `${fmt(s)}\t${p}\n`
    total += s
    const fsInfo = vfs.fs(n.dev)
    if (
      n.type === 'dir' &&
      vfs.mountTarget(n.dev) === vfs.pathOf(id) &&
      fsInfo.baseUsedBytes >= 100 * 1024 * 1024
    )
      notes.push(
        simNote(
          `another ${human(fsInfo.baseUsedBytes)} on ${vfs.mountTarget(n.dev)} belongs to system files this model does not list one by one, so df shows more than du`,
        ),
      )
  }
  if (f.has('c')) out += `${fmt(total)}\ttotal\n`
  c.out(out)
  for (const n of notes) c.err(n)
  return status
}

// ---------------- free ----------------

function free(c: Ctx): number {
  const args = c.argv.slice(1).join('')
  const mem = c.m.s.memory
  const swapTotal = c.m.s.swaps.reduce((a, s) => a + s.sizeBytes / 1024, 0)
  const swapUsed = c.m.s.swaps.reduce((a, s) => a + s.usedBytes / 1024, 0)
  const freeKiB = mem.totalKiB - mem.usedKiB - mem.buffCacheKiB
  const avail = mem.totalKiB - mem.usedKiB
  const h = args.includes('h')
  const unit = args.includes('g') ? 1024 * 1024 : args.includes('m') ? 1024 : 1
  const fmt = (kib: number) => (h ? humanFree(Math.round(kib)) : String(Math.floor(kib / unit)))
  const row = (label: string, vals: number[]) =>
    label.padEnd(8) + vals.map((v) => fmt(v).padStart(12)).join('') + '\n'
  let out = '               total        used        free      shared  buff/cache   available\n'
  out += row('Mem:', [mem.totalKiB, mem.usedKiB, freeKiB, mem.sharedKiB, mem.buffCacheKiB, avail])
  out += row('Swap:', [swapTotal, swapUsed, swapTotal - swapUsed])
  if (args.includes('t'))
    out += row('Total:', [mem.totalKiB + swapTotal, mem.usedKiB + swapUsed, freeKiB + swapTotal - swapUsed])
  c.out(out)
  return 0
}

// ---------------- swap ----------------

function utilHuman(bytes: number): string {
  if (bytes === 0) return '0B'
  const units = ['B', 'K', 'M', 'G', 'T']
  let v = bytes
  let i = 0
  while (v >= 1024 && i < units.length - 1) {
    v /= 1024
    i++
  }
  const r = Math.round(v * 10) / 10
  return `${Number.isInteger(r) ? r.toFixed(0) : r.toFixed(1)}${units[i]}`
}

function swapon(c: Ctx): number {
  const args = c.argv.slice(1)
  const vfs = c.m.vfs
  if (args.includes('--show') || args.some((a) => a.startsWith('--show='))) {
    const swaps = c.m.s.swaps
    if (!swaps.length) return 0
    const rows = swaps.map((s) => [
      s.path,
      s.type,
      utilHuman(s.sizeBytes),
      utilHuman(s.usedBytes),
      String(s.prio),
    ])
    const heads = ['NAME', 'TYPE', 'SIZE', 'USED', 'PRIO']
    const w = heads.map((h, i) => Math.max(h.length, ...rows.map((r) => (r[i] as string).length)))
    const line = (r: string[]) =>
      r.map((v, i) => (i < 2 ? v.padEnd(w[i] as number) : v.padStart(w[i] as number))).join(' ')
    c.out([heads, ...rows].map((r) => line(r).replace(/\s+$/, '') + '\n').join(''))
    return 0
  }
  if (args.includes('-s') || args.includes('--summary')) {
    c.out(c.m.vfs.readContent(c.m.vfs.get(vfs.resolve('/proc/swaps', vfs.rootId(), ROOT))))
    return 0
  }
  let files = args.filter((a) => !a.startsWith('-'))
  if (args.includes('-a') || args.includes('--all')) {
    const fstab = c.m.readAs(vfs.rootId(), '/etc/fstab', ROOT)
    files = fstab
      .split('\n')
      .map((l) => l.trim().split(/\s+/))
      .filter((f) => f[2] === 'swap' && f[0] && !f[0].startsWith('#'))
      .map((f) => f[0] as string)
      .filter((p) => !c.m.s.swaps.some((s) => s.path === p))
  }
  if (!files.length) {
    c.err(simNote('swapon with no arguments is not modelled; use `swapon --show`'))
    return 1
  }
  let status = 0
  for (const p of files) {
    let id: number
    try {
      id = res(c, p)
    } catch (e) {
      c.err(`swapon: cannot open ${p}: ${msg(e)}\n`)
      status = 1
      continue
    }
    const n = vfs.get(id)
    const abs = vfs.pathOf(id)
    if (c.cred.uid !== 0) {
      c.err(`swapon: ${abs}: swapon failed: Operation not permitted\n`)
      status = 1
      continue
    }
    if ((n.mode & 0o7077) !== 0)
      c.err(
        `swapon: ${abs}: insecure permissions ${(n.mode & 0o7777).toString(8).padStart(4, '0')}, 0600 suggested.\n`,
      )
    if (n.uid !== 0) c.err(`swapon: ${abs}: insecure file owner ${n.uid}, 0 (root) suggested.\n`)
    if (c.m.s.swaps.some((s) => s.path === abs)) {
      c.err(`swapon: ${abs}: swapon failed: Device or resource busy\n`)
      status = 1
      continue
    }
    if (!vfs.readContent(n).startsWith('\0SWAPSPACE2')) {
      c.err(simNote(`swapon refuses ${abs}: it has no swap signature yet (run mkswap first)`))
      status = 1
      continue
    }
    const prio = -2 - c.m.s.swaps.length
    c.m.s.swaps.push({
      path: abs,
      id: n.id,
      sizeBytes: Math.floor(n.size / 4096) * 4096 - 4096,
      usedBytes: 0,
      prio,
      type: 'file',
    })
    c.m.systemd.journal({
      ident: 'kernel',
      message: `Adding ${Math.floor(n.size / 1024) - 4}k swap on ${abs}.  Priority:${prio} extents:1 across:${Math.floor(n.size / 1024) - 4}k SSFS`,
      kernel: true,
    })
  }
  return status
}

function swapoff(c: Ctx): number {
  const files = c.argv.slice(1).filter((a) => !a.startsWith('-'))
  let status = 0
  for (const p of files) {
    const id = tryRes(c, p)
    const abs = id === null ? p : c.m.vfs.pathOf(id)
    if (c.cred.uid !== 0) {
      c.err(`swapoff: ${abs}: swapoff failed: Operation not permitted\n`)
      status = 1
      continue
    }
    const i = c.m.s.swaps.findIndex((s) => s.path === abs)
    if (i < 0) {
      c.err(`swapoff: ${abs}: swapoff failed: Invalid argument\n`)
      status = 1
      continue
    }
    c.m.s.swaps.splice(i, 1)
  }
  return status
}

function mkswap(c: Ctx): number {
  const file = c.argv.slice(1).find((a) => !a.startsWith('-'))
  if (!file) {
    c.err("mkswap: no device specified\nTry 'mkswap --help' for more information.\n")
    return 1
  }
  const vfs = c.m.vfs
  let n: Inode
  try {
    n = vfs.get(res(c, file))
  } catch (e) {
    c.err(`mkswap: cannot open ${file}: ${msg(e)}\n`)
    return 1
  }
  if (!vfs.can(c.cred, n, 6)) {
    c.err(`mkswap: cannot open ${file}: Permission denied\n`)
    return 1
  }
  if (c.m.s.swaps.some((s) => s.id === n.id)) {
    c.err(`mkswap: ${file}: error: ${file} is mounted; will not make swapspace\n`)
    return 1
  }
  if (n.size < 40960) {
    c.err(`mkswap: error: swap area needs to be at least 40 KiB\n`)
    return 1
  }
  const bytes = Math.floor(n.size / 4096) * 4096 - 4096
  const uuid = uuidFrom(`swap:${file}:${c.m.nextSeq()}`)
  n.content = `\0SWAPSPACE2:${uuid}`
  n.blob = true
  const sizeText = (() => {
    const units = ['B', 'KiB', 'MiB', 'GiB', 'TiB']
    let v = bytes
    let i = 0
    while (v >= 1024 && i < units.length - 1) {
      v /= 1024
      i++
    }
    const r = Math.round(v * 10) / 10
    return `${Number.isInteger(r) ? r.toFixed(0) : r.toFixed(1)} ${units[i]}`
  })()
  c.out(`Setting up swapspace version 1, size = ${sizeText} (${bytes} bytes)\nno label, UUID=${uuid}\n`)
  return 0
}

function fallocate(c: Ctx): number {
  const o = parseOpts(c.argv.slice(1), { flags: 'nv', withArg: 'lo', longArg: ['length'] })
  const len = o.values.get('l')?.[0] ?? o.values.get('length')?.[0]
  const file = o.rest[0]
  if (!len || !file) {
    c.err(len ? 'fallocate: no filename specified\n' : 'fallocate: no length argument specified\n')
    c.err("Try 'fallocate --help' for more information.\n")
    return 1
  }
  const size = parseSize(len)
  if (size === null || size <= 0) {
    c.err(`fallocate: invalid length value specified\n`)
    return 1
  }
  try {
    const id = c.m.openWrite(c.sh.cwdId, file, c.cred, c.sh.umask, true)
    const n = c.m.vfs.get(id)
    if (size > n.size) {
      c.m.vfs.checkSpace(n.dev, Math.ceil(size / 4096) * 4096 - Math.ceil(n.size / 4096) * 4096, c.cred)
      n.size = size
      n.blob = true
      if (!n.content.startsWith('\0')) n.content = ''
      n.mtime = n.ctime = c.m.s.clock
    }
  } catch (e) {
    if (e instanceof FsError && e.code === 'ENOSPC')
      c.err('fallocate: fallocate failed: No space left on device\n')
    else c.err(`fallocate: cannot open ${file}: ${msg(e)}\n`)
    return 1
  }
  return 0
}

// ---------------- mounts ----------------

function findmnt(c: Ctx): number {
  const args = c.argv.slice(1)
  const vfs = c.m.vfs
  let target: string | null = null
  let list = false
  let noHead = false
  let type: string | null = null
  let cols = ['TARGET', 'SOURCE', 'FSTYPE', 'OPTIONS']
  for (let i = 0; i < args.length; i++) {
    const a = args[i] as string
    if (a === '-T' || a === '--target') target = args[++i] ?? null
    else if (a === '-l' || a === '--list') list = true
    else if (a === '-n' || a === '--noheadings') noHead = true
    else if (a === '-t' || a === '--types') type = args[++i] ?? null
    else if (a === '-o' || a === '--output') cols = (args[++i] ?? '').toUpperCase().split(',')
    else if (/^-[a-zA-Z]+$/.test(a)) {
      if (a.includes('n')) noHead = true
      if (a.includes('l')) list = true
    } else target = a
  }
  let devs = [...c.m.s.vfs.mountOrder]
  if (type) devs = devs.filter((d) => vfs.fs(d).fstype === type)
  if (target !== null) {
    const id = tryRes(c, target)
    if (id === null) return 1
    const dev = vfs.get(id).dev
    // findmnt PATH without -T matches only mountpoints; -T finds the filesystem containing it
    const isPoint = vfs.mountTarget(dev) === vfs.pathOf(id)
    if (!args.includes('-T') && !args.includes('--target') && !isPoint) return 1
    devs = [dev]
    list = true
  }
  if (!devs.length) return 1
  const rows = devs.map((d) => {
    const f = vfs.fs(d)
    const vals: Record<string, string> = {
      TARGET: vfs.mountTarget(d),
      SOURCE: f.source,
      FSTYPE: f.fstype,
      OPTIONS: f.options.join(','),
    }
    return { dev: d, vals }
  })
  // tree prefixes
  const prefix = new Map<number, string>()
  if (!list) {
    const parentOf = (d: number) => {
      const f = vfs.fs(d)
      return f.mountpointId === null ? null : vfs.get(f.mountpointId).dev
    }
    const children = (p: number | null) => devs.filter((d) => parentOf(d) === p)
    const walk = (d: number, lead: string, last: boolean, depth: number) => {
      prefix.set(d, depth === 0 ? '' : `${lead}${last ? '└─' : '├─'}`)
      const kids = children(d)
      kids.forEach((k, i) =>
        walk(k, depth === 0 ? '' : lead + (last ? '  ' : '│ '), i === kids.length - 1, depth + 1),
      )
    }
    for (const r of children(null)) walk(r, '', true, 0)
    rows.sort((a, b) => [...prefix.keys()].indexOf(a.dev) - [...prefix.keys()].indexOf(b.dev))
  }
  const cell = (r: (typeof rows)[number], col: string) =>
    col === 'TARGET' ? (prefix.get(r.dev) ?? '') + (r.vals.TARGET ?? '') : (r.vals[col] ?? '')
  const w = cols.map((col) => Math.max(col.length, ...rows.map((r) => cell(r, col).length)))
  const line = (vals: string[]) =>
    vals.map((v, i) => (i === vals.length - 1 ? v : v.padEnd(w[i] as number))).join(' ')
  let out = noHead ? '' : line(cols) + '\n'
  for (const r of rows) out += line(cols.map((col) => cell(r, col))) + '\n'
  c.out(out)
  return 0
}

function mount(c: Ctx): number {
  const args = c.argv.slice(1)
  const vfs = c.m.vfs
  if (!args.length || (args.length === 2 && args[0] === '-t')) {
    let out = ''
    for (const d of c.m.s.vfs.mountOrder) {
      const f = vfs.fs(d)
      if (args[0] === '-t' && f.fstype !== args[1]) continue
      out += `${f.source} on ${vfs.mountTarget(d)} type ${f.fstype} (${f.options.join(',')})\n`
    }
    c.out(out)
    return 0
  }
  const oi = args.indexOf('-o')
  if (oi >= 0) {
    if (c.cred.uid !== 0) {
      c.err('mount: only root can use "--options" option\n')
      return 1
    }
    const opts = (args[oi + 1] ?? '').split(',')
    const target = args.filter((_, i) => i !== oi && i !== oi + 1).find((a) => !a.startsWith('-'))
    if (!opts.includes('remount') || !target) {
      c.err(simNote('only `mount -o remount,OPTIONS /mountpoint` is modelled'))
      return 1
    }
    const id = tryRes(c, target)
    const dev = id === null ? null : vfs.get(id).dev
    if (dev === null || vfs.mountTarget(dev) !== vfs.pathOf(id as number)) {
      c.err(`mount: ${target}: mount point not mounted or bad option.\n`)
      return 32
    }
    const f = vfs.fs(dev)
    for (const o of opts) {
      if (o === 'remount' || o === 'defaults') continue
      const opposite: Record<string, string> = {
        exec: 'noexec',
        noexec: 'exec',
        ro: 'rw',
        rw: 'ro',
        suid: 'nosuid',
        nosuid: 'suid',
        dev: 'nodev',
        nodev: 'dev',
      }
      const opp = opposite[o]
      f.options = f.options.filter((x) => x !== opp && x !== o)
      if (o === 'exec' || o === 'suid' || o === 'dev') continue
      if (o === 'ro' || o === 'rw') f.options.unshift(o)
      else f.options.push(o)
    }
    return 0
  }
  c.err(simNote('mounting new devices is not modelled; `mount -o remount,...` and listing are'))
  return 1
}

function umount(c: Ctx): number {
  if (c.cred.uid !== 0) {
    c.err(`umount: ${c.argv[1] ?? ''}: must be superuser to unmount.\n`)
    return 32
  }
  c.err(simNote('unmounting is not modelled in this lab'))
  return 1
}

function lsof(c: Ctx): number {
  const args = c.argv.slice(1)
  const vfs = c.m.vfs
  let procs = c.m.liveProcs().filter((p) => p.openFiles.length)
  const deletedOnly = args.includes('+L1')
  const pidI = args.indexOf('-p')
  if (pidI >= 0) procs = procs.filter((p) => String(p.pid) === args[pidI + 1])
  const fileArg = args.find((a, i) => !a.startsWith('-') && !a.startsWith('+') && args[i - 1] !== '-p')
  if (c.cred.uid !== 0) procs = procs.filter((p) => p.uid === c.cred.uid)
  const rows: string[][] = []
  for (const p of procs) {
    p.openFiles.forEach((id, i) => {
      const n = c.m.s.vfs.inodes.get(id)
      if (!n) return
      const deleted = n.nlink === 0
      if (deletedOnly && !deleted) return
      let name = deleted ? '' : vfs.pathOf(id)
      if (deleted) name = `${n.lastPath ?? '(unknown)'} (deleted)`
      if (fileArg && !name.startsWith(fileArg)) return
      const f = vfs.fs(n.dev)
      rows.push([
        p.comm.slice(0, 9),
        String(p.pid),
        c.m.uname(p.uid),
        `${3 + i}w`,
        'REG',
        `${f.devNum >> 8},${f.devNum & 255}`,
        String(n.size),
        String(n.nlink),
        String(n.ino),
        name,
      ])
    })
  }
  if (!rows.length) return 1
  const heads = ['COMMAND', 'PID', 'USER', 'FD', 'TYPE', 'DEVICE', 'SIZE/OFF', 'NLINK', 'NODE', 'NAME']
  const right = new Set([1, 3, 6, 7, 8])
  const w = heads.map((h, i) => Math.max(h.length, ...rows.map((r) => (r[i] as string).length)))
  const line = (r: string[]) =>
    r
      .map((v, i) =>
        i === r.length - 1 ? v : right.has(i) ? v.padStart(w[i] as number) : v.padEnd(w[i] as number),
      )
      .join(' ')
  c.out([heads, ...rows].map((r) => line(r) + '\n').join(''))
  return 0
}

function sysctl(c: Ctx): number {
  const args = c.argv.slice(1)
  const n = args.includes('-n')
  const write = args.includes('-w')
  const keys = args.filter((a) => !a.startsWith('-'))
  if (args.includes('-a')) {
    for (const [k, v] of [...c.m.s.sysctl].sort()) c.out(`${k} = ${v}\n`)
    return 0
  }
  let status = 0
  for (const k of keys) {
    const eq = k.indexOf('=')
    const key = (eq < 0 ? k : k.slice(0, eq)).replace(/\//g, '.')
    if (!c.m.s.sysctl.has(key)) {
      c.err(`sysctl: cannot stat /proc/sys/${key.replace(/\./g, '/')}: No such file or directory\n`)
      status = 255
      continue
    }
    if (eq >= 0 || write) {
      const v = k.slice(eq + 1)
      if (c.cred.uid !== 0) {
        c.err(simNote(`sysctl: writing ${key} needs root (permission denied)`))
        status = 255
        continue
      }
      const id = c.m.vfs.resolve(`/proc/sys/${key.replace(/\./g, '/')}`, c.m.vfs.rootId(), ROOT)
      try {
        c.m.vfs.setContent(c.m.vfs.get(id), v, c.cred)
      } catch (e) {
        c.err(`sysctl: setting key "${key}": ${msg(e)}\n`)
        status = 255
        continue
      }
      c.out(`${key} = ${v}\n`)
      continue
    }
    const v = c.m.s.sysctl.get(key) ?? ''
    c.out(n ? `${v}\n` : `${key} = ${v}\n`)
  }
  return status
}

register('df', df)
register('du', du)
register('free', free)
register('swapon', swapon, '/usr/sbin')
register('swapoff', swapoff, '/usr/sbin')
register('mkswap', mkswap, '/usr/sbin')
register('fallocate', fallocate)
register('findmnt', findmnt)
register('mount', mount)
register('umount', umount)
register('lsof', lsof)
register('sysctl', sysctl, '/usr/sbin')
void quoteLocale
