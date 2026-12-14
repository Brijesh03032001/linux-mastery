// apt, apt-cache, dpkg and dpkg-query answering queries from the package database.
import { register, type Ctx } from './ctx'
import type { Pkg } from '../types'
import { simNote, fnmatch } from '../util'

const APT_WARNING = '\nWARNING: apt does not have a stable CLI interface. Use with caution in scripts.\n\n'
const MAINTAINER = 'Ubuntu Developers <ubuntu-devel-discuss@lists.ubuntu.com>'

function findPkg(c: Ctx, name: string): Pkg | undefined {
  return c.m.s.packages.find((p) => p.name === name)
}

function suites(p: Pkg): string {
  if (p.suite === 'jammy') return 'jammy,now'
  if (p.suite === 'jammy-updates') return 'jammy-updates,jammy-security,now'
  return `${p.suite},now`
}

function policy(c: Ctx, names: string[]): number {
  for (const n of names) {
    const p = findPkg(c, n)
    if (!p) {
      c.err(`N: Unable to locate package ${n}\n`)
      continue
    }
    const mirror = p.component === 'universe' ? 'universe' : p.component
    c.out(
      `${p.name}:\n  Installed: ${p.version}\n  Candidate: ${p.version}\n  Version table:\n *** ${p.version} 500\n        500 http://archive.ubuntu.com/ubuntu ${p.suite}/${mirror} amd64 Packages\n        100 /var/lib/dpkg/status\n`,
    )
  }
  return 0
}

function show(c: Ctx, names: string[]): number {
  let rc = 0
  for (const n of names) {
    const p = findPkg(c, n)
    if (!p) {
      c.err(`N: Unable to locate package ${n}\nE: No packages found\n`)
      rc = 100
      continue
    }
    c.out(
      `Package: ${p.name}\nVersion: ${p.version}\nPriority: ${p.priority}\nSection: ${p.section}\n${p.source ? `Source: ${p.source}\n` : ''}Origin: Ubuntu\nMaintainer: ${MAINTAINER}\nInstalled-Size: ${p.installedSizeKiB >= 1024 ? `${(p.installedSizeKiB / 1024).toFixed(1)} MB` : `${p.installedSizeKiB} kB`}\n${p.depends ? `Depends: ${p.depends}\n` : ''}${p.homepage ? `Homepage: ${p.homepage}\n` : ''}APT-Manual-Installed: yes\nAPT-Sources: http://archive.ubuntu.com/ubuntu ${p.suite}/${p.component} amd64 Packages\nDescription: ${p.description}\n\n`,
    )
  }
  return rc
}

function apt(c: Ctx): number {
  const args = c.argv.slice(1)
  const verb = args.find((a) => !a.startsWith('-'))
  const rest = args.filter((a) => a !== verb && !a.startsWith('-'))
  if (!c.tty && verb && ['list', 'show', 'search'].includes(verb)) c.err(APT_WARNING)
  switch (verb) {
    case 'list': {
      if (!args.includes('--installed') && !args.includes('--upgradable')) {
        c.err(simNote('only `apt list --installed` is modelled: the lab has no package index'))
      }
      if (args.includes('--upgradable')) {
        c.out('Listing... Done\n')
        return 0
      }
      const pats = rest
      c.out('Listing... Done\n')
      const pkgs = [...c.m.s.packages]
        .sort((a, b) => (a.name < b.name ? -1 : 1))
        .filter((p) => !pats.length || pats.some((pat) => fnmatch(pat, p.name)))
      for (const p of pkgs) {
        const name = c.tty ? `\x1b[32m${p.name}\x1b[0m` : p.name
        c.out(`${name}/${suites(p)} ${p.version} ${p.arch} [installed]\n`)
      }
      return 0
    }
    case 'show':
      return show(c, rest)
    case 'policy':
      return policy(c, rest)
    case 'install':
    case 'remove':
    case 'purge':
    case 'update':
    case 'upgrade':
    case 'full-upgrade':
    case 'autoremove':
    case 'clean':
    case 'autoclean':
      if (c.cred.uid !== 0) {
        c.err(
          'E: Could not open lock file /var/lib/dpkg/lock-frontend - open (13: Permission denied)\nE: Unable to acquire the dpkg frontend lock (/var/lib/dpkg/lock-frontend), are you root?\n',
        )
        return 100
      }
      if (verb === 'clean' || verb === 'autoclean') {
        const vfs = c.m.vfs
        const dir = vfs.tryResolve('/var/cache/apt/archives', vfs.rootId(), c.cred)
        if (dir !== null) {
          const d = vfs.get(dir)
          for (const name of vfs.names(d)) if (name.endsWith('.deb')) vfs.unlinkEntry(dir, name)
        }
        for (const bin of ['/var/cache/apt/pkgcache.bin', '/var/cache/apt/srcpkgcache.bin']) {
          const id = vfs.tryResolve(bin, vfs.rootId(), c.cred)
          if (id !== null) {
            const { dir: pd, name } = vfs.resolveParent(bin, vfs.rootId(), c.cred)
            vfs.unlinkEntry(pd, name)
          }
        }
        return 0
      }
      c.err(simNote(`apt ${verb} is not modelled: this lab has no network or package archive`))
      return 100
  }
  c.err(simNote(`apt ${verb ?? ''} is not modelled; try apt list --installed, apt show, apt policy`))
  return 1
}

function aptCache(c: Ctx): number {
  const [verb, ...rest] = c.argv.slice(1)
  if (verb === 'policy') return policy(c, rest)
  if (verb === 'show') return show(c, rest)
  c.err(simNote(`apt-cache ${verb ?? ''} is not modelled; try apt-cache policy`))
  return 1
}

function dpkgList(c: Ctx, pats: string[]): number {
  let pkgs = [...c.m.s.packages].sort((a, b) => (a.name < b.name ? -1 : 1))
  if (pats.length) {
    pkgs = pkgs.filter((p) => pats.some((pat) => fnmatch(pat, p.name)))
    if (!pkgs.length) {
      c.err(`dpkg-query: no packages found matching ${pats.join(' ')}\n`)
      return 1
    }
  }
  const wn = Math.max(14, ...pkgs.map((p) => p.name.length))
  const wv = Math.max(12, ...pkgs.map((p) => p.version.length))
  const wa = 12
  const desc = (p: Pkg) => p.description.split('\n')[0] ?? ''
  const wd = Math.max(11, Math.min(60, ...pkgs.map((p) => desc(p).length)))
  let out =
    'Desired=Unknown/Install/Remove/Purge/Hold\n| Status=Not/Inst/Conf-files/Unpacked/halF-conf/Half-inst/trig-aWait/Trig-pend\n|/ Err?=(none)/Reinst-required (Status,Err: uppercase=bad)\n'
  out += `||/ ${'Name'.padEnd(wn)} ${'Version'.padEnd(wv)} ${'Architecture'.padEnd(wa)} Description\n`
  out += `+++-${'='.repeat(wn)}-${'='.repeat(wv)}-${'='.repeat(wa)}-${'='.repeat(wd)}\n`
  for (const p of pkgs)
    out += `ii  ${p.name.padEnd(wn)} ${p.version.padEnd(wv)} ${p.arch.padEnd(wa)} ${desc(p)}\n`
  c.out(out)
  return 0
}

function dpkg(c: Ctx): number {
  const args = c.argv.slice(1)
  const flag = args[0]
  const rest = args.slice(1)
  switch (flag) {
    case '-l':
    case '--list':
      return dpkgList(c, rest)
    case '-L':
    case '--listfiles': {
      let rc = 0
      for (const n of rest) {
        const p = findPkg(c, n)
        if (!p) {
          c.err(
            `dpkg-query: package '${n}' is not installed\nUse dpkg --contents (= dpkg-deb --contents) to list archive files contents.\n`,
          )
          rc = 1
          continue
        }
        c.out(p.files.join('\n') + '\n')
      }
      return rc
    }
    case '-S':
    case '--search': {
      let rc = 0
      for (const pat of rest) {
        // dpkg-query(1): a pattern that does not start with one of * [ ? / is a substring match; one
        // that does is a glob if it contains * [ ? or \, otherwise a literal path (trailing / and .
        // removed). In these globs * and ? also match a slash.
        const glob = (g: string) =>
          new RegExp(
            '^' +
              g
                .split('')
                .map((ch) => (ch === '*' ? '.*' : ch === '?' ? '.' : ch.replace(/[.+^${}()|[\]\\]/g, '\\$&')))
                .join('') +
              '$',
          )
        const special = /^[*[?/]/.test(pat)
        const matches: (f: string) => boolean = !special
          ? (f) => f.includes(pat)
          : /[*[?\\]/.test(pat)
            ? (f) => glob(pat).test(f)
            : (f) => f === pat.replace(/[/.]+$/, '')
        const hits = c.m.s.packages.flatMap((p) => p.files.filter(matches).map((f) => ({ p, f })))
        if (!hits.length) {
          c.err(`dpkg-query: no path found matching pattern ${pat}\n`)
          rc = 1
          continue
        }
        const byPkg = new Map<string, string[]>()
        for (const h of hits) byPkg.set(h.f, [...new Set([...(byPkg.get(h.f) ?? []), h.p.name])])
        for (const [f, ps] of byPkg) c.out(`${ps.join(', ')}: ${f}\n`)
      }
      return rc
    }
    case '-s':
    case '--status': {
      let rc = 0
      for (const n of rest) {
        const p = findPkg(c, n)
        if (!p) {
          c.err(
            `dpkg-query: package '${n}' is not installed and no information is available\nUse dpkg --info (= dpkg-deb --info) to examine archive files.\n`,
          )
          rc = 1
          continue
        }
        c.out(
          `Package: ${p.name}\nStatus: install ok installed\nPriority: ${p.priority}\nSection: ${p.section}\nInstalled-Size: ${p.installedSizeKiB}\nMaintainer: ${MAINTAINER}\nArchitecture: ${p.arch}\n${p.source ? `Source: ${p.source}\n` : ''}Version: ${p.version}\n${p.depends ? `Depends: ${p.depends}\n` : ''}Description: ${p.description}\n${p.homepage ? `Homepage: ${p.homepage}\n` : ''}`,
        )
      }
      return rc
    }
    case '-i':
    case '--install':
    case '-r':
    case '-P':
      if (c.cred.uid !== 0) {
        c.err('dpkg: error: requested operation requires superuser privilege\n')
        return 2
      }
      c.err(simNote('installing and removing packages is not modelled'))
      return 2
  }
  c.err(simNote('this dpkg option is not modelled; try dpkg -l, -L, -S, -s'))
  return 2
}

register('apt', apt)
register('apt-get', apt)
register('apt-cache', aptCache)
register('dpkg', dpkg)
register('dpkg-query', dpkg)
