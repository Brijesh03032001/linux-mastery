// /proc: files generated from the machine state when read, and /proc/<pid> directories that
// appear for live processes.
import type { Machine } from './machine'
import type { Cred, Inode, VirtualHooks } from './vfs'

const STATE_NAME: Record<string, string> = {
  R: 'R (running)',
  S: 'S (sleeping)',
  D: 'D (disk sleep)',
  T: 'T (stopped)',
  Z: 'Z (zombie)',
  I: 'I (idle)',
}

const kb = (label: string, v: number) => `${label.padEnd(16)}${String(Math.round(v)).padStart(8)} kB\n`

export function meminfo(m: Machine): string {
  const mem = m.s.memory
  const swapTotal = m.s.swaps.reduce((a, s) => a + s.sizeBytes / 1024, 0)
  const swapUsed = m.s.swaps.reduce((a, s) => a + s.usedBytes / 1024, 0)
  const free = mem.totalKiB - mem.usedKiB - mem.buffCacheKiB
  const avail = mem.totalKiB - mem.usedKiB
  return (
    kb('MemTotal:', mem.totalKiB) +
    kb('MemFree:', free) +
    kb('MemAvailable:', avail) +
    kb('Buffers:', Math.round(mem.buffCacheKiB * 0.05)) +
    kb('Cached:', Math.round(mem.buffCacheKiB * 0.8)) +
    kb('SwapCached:', 0) +
    kb('Shmem:', mem.sharedKiB) +
    kb('SwapTotal:', swapTotal) +
    kb('SwapFree:', swapTotal - swapUsed) +
    kb('CommitLimit:', mem.totalKiB / 2 + swapTotal) +
    kb('Committed_AS:', mem.usedKiB * 1.4)
  )
}

export function procSwaps(m: Machine): string {
  let out = 'Filename\t\t\t\tType\t\tSize\t\tUsed\t\tPriority\n'
  for (const s of m.s.swaps) {
    const size = Math.floor(s.sizeBytes / 1024)
    const used = Math.floor(s.usedBytes / 1024)
    const pad = s.path.length < 40 ? 40 - s.path.length : 1
    out += `${s.path}${' '.repeat(pad)}${s.type === 'partition' ? 'partition' : 'file\t'}\t${size}\t${size < 10000000 ? '\t' : ''}${used}\t${used < 10000000 ? '\t' : ''}${s.prio}\n`
  }
  return out
}

function sysctlKey(gen: string) {
  return gen.slice('sysctl:'.length)
}

export function procfsHooks(m: Machine): VirtualHooks {
  const pidDir = (pid: number): number | undefined => {
    const p = m.proc(pid)
    if (!p) return undefined
    const cached = m.s.procDirs.get(pid)
    if (cached !== undefined && m.s.vfs.inodes.has(cached)) return cached
    const procRoot = m.vfs.get(findProcRoot(m))
    const dir = m.vfs.alloc(procRoot.dev, 'dir', 0o555, p.uid, p.uid === 0 ? 0 : p.uid)
    dir.parent = procRoot.id
    const files: [string, number][] = [
      ['status', 0o444],
      ['cmdline', 0o444],
      ['comm', 0o644],
      ['environ', 0o400],
      ['oom_score', 0o444],
      ['oom_score_adj', 0o644],
    ]
    for (const [name, mode] of files) {
      const f = m.vfs.alloc(procRoot.dev, 'file', mode, p.uid, p.uid === 0 ? 0 : p.uid)
      f.gen = `pid:${pid}:${name}`
      dir.entries?.set(name, f.id)
    }
    m.s.procDirs.set(pid, dir.id)
    return dir.id
  }

  return {
    lookup(dir: Inode, name: string) {
      if (dir.gen !== 'proc-root') return undefined
      if (/^\d+$/.test(name)) return pidDir(Number(name))
      return undefined
    },
    list(dir: Inode) {
      if (dir.gen !== 'proc-root') return []
      return m.liveProcs().map((p) => String(p.pid))
    },
    read(n: Inode): string {
      const g = n.gen ?? ''
      if (g.startsWith('sysctl:')) return `${m.s.sysctl.get(sysctlKey(g)) ?? '0'}\n`
      if (g.startsWith('pid:')) {
        const [, pidS, what] = g.split(':')
        const p = m.s.procs.get(Number(pidS))
        if (!p || !p.alive) return ''
        switch (what) {
          case 'status':
            return (
              `Name:\t${p.comm.slice(0, 15)}\n` +
              `State:\t${STATE_NAME[p.state] ?? p.state}\n` +
              `Tgid:\t${p.pid}\nPid:\t${p.pid}\nPPid:\t${p.ppid}\n` +
              `Uid:\t${p.uid}\t${p.uid}\t${p.uid}\t${p.uid}\n` +
              `VmSize:\t${String(p.vszKiB).padStart(8)} kB\nVmRSS:\t${String(p.rssKiB).padStart(8)} kB\n` +
              `Threads:\t1\n`
            )
          case 'cmdline':
            return p.args.join('\0') + '\0'
          case 'comm':
            return `${p.comm.slice(0, 15)}\n`
          case 'environ':
            return Object.entries(p.env)
              .map(([k, v]) => `${k}=${v}\0`)
              .join('')
          case 'oom_score':
            return `${Math.min(1000, Math.round(p.memPct * 10))}\n`
          case 'oom_score_adj':
            return '0\n'
        }
        return ''
      }
      switch (g) {
        case 'meminfo':
          return meminfo(m)
        case 'swaps':
          return procSwaps(m)
        case 'version':
          return `Linux version ${m.s.kernel.release} (buildd@lcy02-amd64-045) (gcc (Ubuntu 11.4.0-1ubuntu1~22.04) 11.4.0, GNU ld (GNU Binutils for Ubuntu) 2.38) ${m.s.kernel.version}\n`
        case 'cmdline':
          return `BOOT_IMAGE=/vmlinuz-${m.s.kernel.release} root=UUID=2f9c51d4-7b0e-4c55-9a43-1f6f0a3b8d21 ro console=tty1 console=ttyS0\n`
        case 'mounts': {
          let out = ''
          for (const dev of m.s.vfs.mountOrder) {
            const f = m.vfs.fs(dev)
            out += `${f.source} ${m.vfs.mountTarget(dev)} ${f.fstype} ${f.options.join(',')} 0 0\n`
          }
          return out
        }
        case 'uptime': {
          const up = (m.s.clock - m.s.bootTime) / 1000
          return `${up.toFixed(2)} ${(up * 3.7).toFixed(2)}\n`
        }
        case 'loadavg':
          return '0.08 0.03 0.01 1/112 ' + (m.s.nextPid - 1) + '\n'
        case 'hostname':
          return `${m.s.hostname}\n`
      }
      return ''
    },
    write(n: Inode, data: string, cred: Cred) {
      const g = n.gen ?? ''
      if (cred.uid !== 0) return 'EACCES'
      if (g.startsWith('sysctl:')) {
        const key = sysctlKey(g)
        const v = data.trim()
        if (key === 'crypto.fips_enabled') return 'EACCES'
        if (key === 'vm.overcommit_memory' && !['0', '1', '2'].includes(v)) return 'EINVAL'
        if (!/^-?\d+$/.test(v) && key !== 'kernel.hostname') return 'EINVAL'
        m.s.sysctl.set(key, v)
        if (key === 'kernel.hostname') m.s.hostname = v
        return null
      }
      if (g.endsWith(':oom_score_adj') || g.endsWith(':comm')) return null
      return 'EACCES'
    },
  }
}

export function findProcRoot(m: Machine): number {
  for (const dev of m.s.vfs.mountOrder) {
    const f = m.vfs.fs(dev)
    if (f.fstype === 'proc') return f.rootId
  }
  return 0
}

/** Keep /proc/self pointing at the learner's current shell. */
export function refreshProcSelf(m: Machine) {
  const root = findProcRoot(m)
  if (!root) return
  const dir = m.vfs.get(root)
  const id = dir.entries?.get('self')
  if (id === undefined) return
  const n = m.vfs.get(id)
  n.target = String(m.top().pid)
}
