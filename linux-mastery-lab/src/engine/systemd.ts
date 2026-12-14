// A small model of systemd 249: unit files on disk, the loaded (in-memory) copy that only changes on
// daemon-reload, enable/disable as symlinks in *.wants, mask as a symlink to /dev/null, start/stop
// with daemon start checks, socket/path triggers, and journal entries.
import type { Machine } from './machine'
import type { JournalEntry, LoadedUnit, Unit } from './types'
import { ROOT } from './vfs'
import { basename } from './util'
import { userByName } from './users'

export const UNIT_DIRS = [
  '/etc/systemd/system',
  '/run/systemd/system',
  '/lib/systemd/system',
  '/usr/lib/systemd/system',
]

export function normalizeUnit(name: string): string {
  if (/\.(service|socket|target|path|timer|mount|slice|scope|device|swap|automount)$/.test(name)) return name
  return `${name}.service`
}

export function parseUnitFile(content: string): Record<string, Record<string, string[]>> {
  const out: Record<string, Record<string, string[]>> = {}
  let section = ''
  for (const raw of content.split('\n')) {
    const line = raw.trim()
    if (!line || line.startsWith('#') || line.startsWith(';')) continue
    const sm = /^\[(.+)\]$/.exec(line)
    if (sm) {
      section = sm[1] as string
      out[section] ??= {}
      continue
    }
    const eq = line.indexOf('=')
    if (eq < 0 || !section) continue
    const k = line.slice(0, eq).trim()
    const v = line.slice(eq + 1).trim()
    const sec = (out[section] ??= {})
    if (v === '') sec[k] = []
    else (sec[k] ??= []).push(v)
  }
  return out
}

function parseEnv(values: string[]): Record<string, string> {
  const env: Record<string, string> = {}
  for (const v of values) {
    const re = /"([^"]*)"|(\S+)/g
    let m: RegExpExecArray | null
    while ((m = re.exec(v))) {
      const item = m[1] ?? m[2] ?? ''
      const eq = item.indexOf('=')
      if (eq > 0) env[item.slice(0, eq)] = item.slice(eq + 1)
    }
  }
  return env
}

export interface UnitFileInfo {
  path: string | null
  masked: boolean
  maskPath?: string
  content: string
}

export class Systemd {
  constructor(private m: Machine) {}

  private get vfs() {
    return this.m.vfs
  }

  /** Where the unit file is on disk right now. */
  locate(name: string): UnitFileInfo {
    for (const dir of UNIT_DIRS) {
      const p = `${dir}/${name}`
      const lid = this.vfs.tryResolve(p, this.vfs.rootId(), ROOT, false)
      if (lid === null) continue
      const ln = this.vfs.get(lid)
      if (
        ln.type === 'symlink' &&
        (ln.target === '/dev/null' ||
          this.vfs.tryResolve(p, this.vfs.rootId(), ROOT, true) ===
            this.vfs.tryResolve('/dev/null', this.vfs.rootId(), ROOT))
      )
        return { path: p, masked: true, maskPath: p, content: '' }
      const id = this.vfs.tryResolve(p, this.vfs.rootId(), ROOT, true)
      if (id === null) continue
      const n = this.vfs.get(id)
      if (n.type !== 'file') continue
      // a unit reached through /lib is reported under /lib (Ubuntu lists /lib/systemd/system first)
      return { path: p, masked: false, content: this.vfs.readContent(n) }
    }
    return { path: null, masked: false, content: '' }
  }

  parse(info: UnitFileInfo, name: string): LoadedUnit {
    const u = parseUnitFile(info.content)
    const unit = u.Unit ?? {}
    const svc = u.Service ?? {}
    const inst = u.Install ?? {}
    const sock = u.Socket ?? {}
    const path = u.Path ?? {}
    const base = name.replace(/\.[a-z]+$/, '')
    return {
      path: info.path,
      content: info.content,
      masked: info.masked,
      description: unit.Description?.[0] ?? name,
      env: parseEnv(svc.Environment ?? []),
      execStart: svc.ExecStart?.[svc.ExecStart.length - 1] ?? '',
      execStartPre: svc.ExecStartPre ?? [],
      execReload: svc.ExecReload?.[0] ?? null,
      user: svc.User?.[0] ?? 'root',
      wantedBy: [
        ...(inst.WantedBy ?? []).flatMap((x) => x.split(/\s+/)),
        ...(inst.RequiredBy ?? []).flatMap((x) => x.split(/\s+/)),
      ],
      also: (inst.Also ?? []).flatMap((x) => x.split(/\s+/)).filter(Boolean),
      hasInstall: !!(
        inst.WantedBy?.length ||
        inst.RequiredBy?.length ||
        inst.Also?.length ||
        inst.Alias?.length
      ),
      docs: (unit.Documentation ?? []).flatMap((x) => x.split(/\s+/)),
      triggers:
        name.endsWith('.socket') || name.endsWith('.path')
          ? [(sock.Service ?? path.Unit ?? [])[0] ?? `${base}.service`]
          : [],
      listen: sock.ListenStream ?? [],
      pathWatch: [...(path.PathExists ?? []), ...(path.PathExistsGlob ?? []), ...(path.PathChanged ?? [])],
    }
  }

  /** Get (loading on demand) a unit. Returns null when no unit file exists. */
  get(nameRaw: string): Unit | null {
    const name = normalizeUnit(nameRaw)
    const cur = this.m.s.units.get(name)
    if (cur) return cur
    const info = this.locate(name)
    if (!info.path) return null
    const unit: Unit = {
      name,
      loaded: this.parse(info, name),
      active: 'inactive',
      sub: 'dead',
      result: 'success',
      since: 0,
      mainPid: null,
      pids: [],
      sysv: false,
    }
    this.m.s.units.set(name, unit)
    return unit
  }

  needsReload(u: Unit): boolean {
    const info = this.locate(u.name)
    if (!u.loaded) return info.path !== null
    return info.masked !== u.loaded.masked || info.content !== u.loaded.content || info.path !== u.loaded.path
  }

  /** daemon-reload: re-read every unit file. Running processes keep their old settings. */
  reloadAll() {
    for (const u of this.m.s.units.values()) {
      const info = this.locate(u.name)
      u.loaded = info.path ? this.parse(info, u.name) : null
    }
    this.journal({ ident: 'systemd', pid: 1, message: 'Reloading.' })
  }

  /** Is-enabled state computed from the files on disk, as systemctl does. */
  enabledState(nameRaw: string): string {
    const name = normalizeUnit(nameRaw)
    const info = this.locate(name)
    if (info.masked) return info.maskPath?.startsWith('/run/') ? 'masked-runtime' : 'masked'
    if (!info.path) return 'not-found'
    if (this.wantsLinks(name).length) return 'enabled'
    const parsed = this.parse(info, name)
    if (!parsed.hasInstall) return 'static'
    return 'disabled'
  }

  /** Symlinks named after the unit inside /etc/systemd/system/*.wants and *.requires. */
  wantsLinks(name: string): string[] {
    const out: string[] = []
    const base = '/etc/systemd/system'
    const id = this.vfs.tryResolve(base, this.vfs.rootId(), ROOT)
    if (id === null) return out
    const d = this.vfs.get(id)
    for (const dn of this.vfs.names(d)) {
      if (!/\.(wants|requires)$/.test(dn)) continue
      const sub = this.vfs.get(this.vfs.childId(d, dn) as number)
      if (sub.type !== 'dir') continue
      if (sub.entries?.has(name)) out.push(`${base}/${dn}/${name}`)
    }
    return out
  }

  journal(e: Omit<JournalEntry, 'time' | 'priority'> & { priority?: number; time?: number }) {
    this.m.s.journal.push({ priority: 6, time: this.m.s.clock, ...e })
  }

  /** Units (sockets, paths) that can start this unit again. */
  triggersOf(name: string): string[] {
    const out: string[] = []
    for (const u of this.m.s.units.values()) {
      if (!u.loaded || u.loaded.masked) continue
      if (u.loaded.triggers.includes(name) && u.active === 'active') out.push(u.name)
    }
    return out.sort()
  }

  // ---------------- start / stop ----------------

  start(
    nameRaw: string,
    opts: { quietJournal?: boolean } = {},
  ): { ok: true } | { ok: false; error: string; kind: 'masked' | 'notfound' | 'failed' } {
    const name = normalizeUnit(nameRaw)
    const u = this.get(name)
    if (!u) return { ok: false, error: `Unit ${name} not found.`, kind: 'notfound' }
    if (!u.loaded || u.loaded.masked) return { ok: false, error: `Unit ${name} is masked.`, kind: 'masked' }
    if (u.active === 'active') return { ok: true }
    const L = u.loaded
    if (
      name.endsWith('.socket') ||
      name.endsWith('.path') ||
      name.endsWith('.target') ||
      name.endsWith('.timer')
    ) {
      u.active = 'active'
      u.sub = name.endsWith('.socket') ? 'listening' : name.endsWith('.path') ? 'waiting' : 'active'
      u.since = this.m.s.clock
      if (!opts.quietJournal)
        this.journal({ ident: 'systemd', pid: 1, unit: name, message: `Listening on ${L.description}.` })
      return { ok: true }
    }
    if (!opts.quietJournal)
      this.journal({ ident: 'systemd', pid: 1, unit: name, message: `Starting ${L.description}...` })
    const daemon = DAEMONS[basename(L.execStart.split(/\s+/)[0] ?? '')] ?? DAEMONS.generic
    const check = (daemon as Daemon).check(this.m, u)
    if (check) {
      const pid = this.m.spawn({ comm: check.ident, uid: 0, ppid: 1, state: 'S' })
      this.m.exitProc(pid, 0)
      this.m.reap(pid)
      for (const line of check.lines)
        this.journal({ ident: check.ident, pid, unit: name, message: line, priority: 3 })
      const status = `${check.code}/${check.code === 255 ? 'EXCEPTION' : 'FAILURE'}`
      this.journal({
        ident: 'systemd',
        pid: 1,
        unit: name,
        message: `${name}: Control process exited, code=exited, status=${status}`,
        priority: 5,
      })
      this.journal({
        ident: 'systemd',
        pid: 1,
        unit: name,
        message: `${name}: Failed with result 'exit-code'.`,
        priority: 4,
      })
      this.journal({
        ident: 'systemd',
        pid: 1,
        unit: name,
        message: `Failed to start ${L.description}.`,
        priority: 3,
      })
      u.active = 'failed'
      u.sub = 'failed'
      u.result = 'exit-code'
      u.since = this.m.s.clock
      u.mainPid = null
      u.pids = []
      u.lastProcess = { pid, line: check.processLine, status: `code=exited, status=${status}` }
      return { ok: false, error: 'control process', kind: 'failed' }
    }
    let prePid: number | null = null
    if (L.execStartPre.length) {
      prePid = this.m.spawn({ comm: 'pre', uid: 0 })
      this.m.reap(prePid)
    }
    const procs = (daemon as Daemon).spawn(this.m, u)
    u.pids = procs
    u.mainPid = procs[0] ?? null
    u.active = 'active'
    u.sub = 'running'
    u.result = 'success'
    u.since = this.m.s.clock
    if (prePid !== null)
      u.lastProcess = {
        pid: prePid,
        line: `ExecStartPre=${(L.execStartPre[0] ?? '').replace(/'/g, '')}`,
        status: 'code=exited, status=0/SUCCESS',
      }
    if (!opts.quietJournal)
      this.journal({ ident: 'systemd', pid: 1, unit: name, message: `Started ${L.description}.` })
    return { ok: true }
  }

  stop(nameRaw: string): boolean {
    const name = normalizeUnit(nameRaw)
    const u = this.get(name) ?? this.m.s.units.get(name) ?? null
    if (!u) return false
    if (u.active === 'failed') {
      u.active = 'inactive'
      u.sub = 'dead'
      return true
    }
    if (u.active !== 'active') return true
    const desc = u.loaded?.description ?? name
    if (name.endsWith('.service'))
      this.journal({ ident: 'systemd', pid: 1, unit: name, message: `Stopping ${desc}...` })
    for (const pid of u.pids) {
      const p = this.m.proc(pid)
      if (p) {
        p.signals.push(15)
        this.m.exitProc(pid, 15)
      }
    }
    u.pids = []
    u.mainPid = null
    u.active = 'inactive'
    u.sub = 'dead'
    u.since = this.m.s.clock
    if (name.endsWith('.service')) {
      this.journal({ ident: 'systemd', pid: 1, unit: name, message: `${name}: Deactivated successfully.` })
      this.journal({ ident: 'systemd', pid: 1, unit: name, message: `Stopped ${desc}.` })
    } else
      this.journal({
        ident: 'systemd',
        pid: 1,
        unit: name,
        message: `${desc} ${name.endsWith('.socket') ? 'socket closed' : 'stopped'}.`,
      })
    return true
  }

  /** A unit's main process died from a signal. */
  processExited(name: string, pid: number, sig: number) {
    const u = this.m.s.units.get(name)
    if (!u || !u.pids.includes(pid)) return
    u.pids = u.pids.filter((p) => p !== pid)
    if (pid !== u.mainPid) return
    for (const p of u.pids) this.m.exitProc(p, 15)
    u.pids = []
    u.mainPid = null
    u.since = this.m.s.clock
    if (sig === 15 || sig === 1 || sig === 2) {
      u.active = 'inactive'
      u.sub = 'dead'
      this.journal({ ident: 'systemd', pid: 1, unit: name, message: `${name}: Deactivated successfully.` })
    } else {
      u.active = 'failed'
      u.sub = 'failed'
      u.result = 'signal'
      this.journal({
        ident: 'systemd',
        pid: 1,
        unit: name,
        message: `${name}: Main process exited, code=killed, status=${sig}/${SIGNAL_NAMES[sig] ?? sig}`,
        priority: 5,
      })
      this.journal({
        ident: 'systemd',
        pid: 1,
        unit: name,
        message: `${name}: Failed with result 'signal'.`,
        priority: 4,
      })
    }
  }
}

const SIGNAL_NAMES: Record<number, string> = { 9: 'KILL', 6: 'ABRT', 11: 'SEGV', 3: 'QUIT' }

// ---------------- daemon behaviours ----------------

interface CheckFailure {
  ident: string
  lines: string[]
  code: number
  processLine: string
}

interface Daemon {
  check(m: Machine, u: Unit): CheckFailure | null
  spawn(m: Machine, u: Unit): number[]
}

function readRoot(m: Machine, path: string): string | null {
  const id = m.vfs.tryResolve(path, m.vfs.rootId(), ROOT)
  if (id === null) return null
  const n = m.vfs.get(id)
  return n.type === 'file' ? m.vfs.readContent(n) : null
}

function uidOf(m: Machine, user: string) {
  return userByName(m.vfs, user)?.uid ?? 0
}

function portHeldBy(m: Machine, port: number, except: string): string | null {
  for (const u of m.s.units.values()) {
    if (u.name === except || u.active !== 'active' || !u.loaded) continue
    const d = DAEMONS[basename(u.loaded.execStart.split(/\s+/)[0] ?? '')]
    if (d && (d as Daemon & { port?: number }).port === port) return u.name
  }
  return null
}

const NGINX_DIRECTIVES = new Set([
  'user',
  'worker_processes',
  'pid',
  'include',
  'events',
  'worker_connections',
  'multi_accept',
  'http',
  'sendfile',
  'tcp_nopush',
  'tcp_nodelay',
  'types_hash_max_size',
  'server_tokens',
  'server_names_hash_bucket_size',
  'default_type',
  'ssl_protocols',
  'ssl_prefer_server_ciphers',
  'access_log',
  'error_log',
  'gzip',
  'gzip_vary',
  'gzip_proxied',
  'gzip_types',
  'server',
  'listen',
  'root',
  'index',
  'server_name',
  'location',
  'try_files',
  'proxy_pass',
  'proxy_set_header',
  'return',
  'error_page',
  'keepalive_timeout',
  'client_max_body_size',
  'alias',
  'autoindex',
  'add_header',
  'types',
  'charset',
  'ssl_certificate',
  'ssl_certificate_key',
  'upstream',
  'fastcgi_pass',
  'expires',
  'rewrite',
  'allow',
  'deny',
  'load_module',
  'mail',
  'stream',
])

/** Parse an nginx configuration the way `nginx -t` reports problems. */
export function nginxTest(m: Machine): string[] | null {
  const errors: string[] = []
  const visit = (file: string): boolean => {
    const text = readRoot(m, file)
    if (text === null) {
      errors.push(`nginx: [emerg] open() "${file}" failed (2: No such file or directory)`)
      return false
    }
    let depth = 0
    let line = 1
    let i = 0
    let tokens: string[] = []
    let tokLine = 1
    const flushStatement = (term: string): boolean => {
      const name = tokens[0]
      if (name === undefined) {
        if (term === '}') {
          if (depth === 0) {
            errors.push(`nginx: [emerg] unexpected "}" in ${file}:${line}`)
            return false
          }
          depth--
        }
        return true
      }
      if (
        !NGINX_DIRECTIVES.has(name) &&
        !/^[a-z_]+_by_lua|^[a-z]+\/[a-z]/.test(name) &&
        !(depth > 0 && /^(text|application|image|font|audio|video)\//.test(name))
      ) {
        errors.push(`nginx: [emerg] unknown directive "${name}" in ${file}:${tokLine}`)
        return false
      }
      if (term === '}') {
        errors.push(`nginx: [emerg] unexpected "}" in ${file}:${line}`)
        return false
      }
      if (name === 'include' && term === ';') {
        const pat = tokens[1] ?? ''
        const abs = pat.startsWith('/') ? pat : `/etc/nginx/${pat}`
        const dir = abs.slice(0, abs.lastIndexOf('/')) || '/'
        const glob = abs.slice(abs.lastIndexOf('/') + 1)
        if (/[*?]/.test(glob)) {
          const did = m.vfs.tryResolve(dir, m.vfs.rootId(), ROOT)
          if (did !== null) {
            const d = m.vfs.get(did)
            const re = new RegExp(
              '^' + glob.replace(/\./g, '\\.').replace(/\*/g, '.*').replace(/\?/g, '.') + '$',
            )
            for (const n of m.vfs.names(d).sort()) if (re.test(n) && !visit(`${dir}/${n}`)) return false
          }
        } else if (!visit(abs)) return false
      }
      if (term === '{') depth++
      tokens = []
      return true
    }
    while (i < text.length) {
      const ch = text[i] as string
      if (ch === '\n') {
        line++
        i++
        continue
      }
      if (ch === '#') {
        while (i < text.length && text[i] !== '\n') i++
        continue
      }
      if (/\s/.test(ch)) {
        i++
        continue
      }
      if (ch === ';' || ch === '{' || ch === '}') {
        if (!flushStatement(ch)) return false
        if (ch === '}' && tokens.length === 0) {
          /* handled */
        }
        i++
        continue
      }
      if (!tokens.length) tokLine = line
      let tok = ''
      if (ch === '"' || ch === "'") {
        const end = text.indexOf(ch, i + 1)
        tok = text.slice(i + 1, end < 0 ? text.length : end)
        i = end < 0 ? text.length : end + 1
      } else {
        while (i < text.length && !/[\s;{}]/.test(text[i] as string)) tok += text[i++]
      }
      tokens.push(tok)
    }
    if (tokens.length) {
      errors.push(`nginx: [emerg] unexpected end of file, expecting ";" or "}" in ${file}:${line}`)
      return false
    }
    if (depth > 0) {
      errors.push(`nginx: [emerg] unexpected end of file, expecting "}" in ${file}:${line}`)
      return false
    }
    return true
  }
  visit('/etc/nginx/nginx.conf')
  return errors.length ? errors : null
}

const SSHD_OPTIONS = new Set(
  [
    'Include',
    'Port',
    'AddressFamily',
    'ListenAddress',
    'HostKey',
    'RekeyLimit',
    'SyslogFacility',
    'LogLevel',
    'LoginGraceTime',
    'PermitRootLogin',
    'StrictModes',
    'MaxAuthTries',
    'MaxSessions',
    'PubkeyAuthentication',
    'AuthorizedKeysFile',
    'AuthorizedPrincipalsFile',
    'AuthorizedKeysCommand',
    'AuthorizedKeysCommandUser',
    'HostbasedAuthentication',
    'IgnoreUserKnownHosts',
    'IgnoreRhosts',
    'PasswordAuthentication',
    'PermitEmptyPasswords',
    'KbdInteractiveAuthentication',
    'ChallengeResponseAuthentication',
    'KerberosAuthentication',
    'GSSAPIAuthentication',
    'UsePAM',
    'AllowAgentForwarding',
    'AllowTcpForwarding',
    'GatewayPorts',
    'X11Forwarding',
    'X11DisplayOffset',
    'X11UseLocalhost',
    'PermitTTY',
    'PrintMotd',
    'PrintLastLog',
    'TCPKeepAlive',
    'PermitUserEnvironment',
    'Compression',
    'ClientAliveInterval',
    'ClientAliveCountMax',
    'UseDNS',
    'PidFile',
    'MaxStartups',
    'PermitTunnel',
    'ChrootDirectory',
    'VersionAddendum',
    'Banner',
    'AcceptEnv',
    'Subsystem',
    'Match',
    'AllowUsers',
    'DenyUsers',
    'AllowGroups',
    'DenyGroups',
    'ForceCommand',
    'KexAlgorithms',
    'Ciphers',
    'MACs',
    'HostKeyAlgorithms',
    'PubkeyAcceptedKeyTypes',
    'PubkeyAcceptedAlgorithms',
    'AuthenticationMethods',
  ].map((s) => s.toLowerCase()),
)

/** sshd -t: returns the error lines, or null when the configuration is valid. */
export function sshdTest(m: Machine): string[] | null {
  const text = readRoot(m, '/etc/ssh/sshd_config')
  if (text === null) return ['/etc/ssh/sshd_config: No such file or directory']
  const errs: string[] = []
  text.split('\n').forEach((l, i) => {
    const t = l.trim()
    if (!t || t.startsWith('#')) return
    const kw = t.split(/\s+/)[0] as string
    if (!SSHD_OPTIONS.has(kw.toLowerCase()))
      errs.push(`/etc/ssh/sshd_config: line ${i + 1}: Bad configuration option: ${kw}`)
  })
  if (!errs.length) return null
  return [...errs, `/etc/ssh/sshd_config: terminating, ${errs.length} bad configuration options`]
}

const DAEMONS: Record<string, Daemon & { port?: number }> = {
  nginx: {
    port: 80,
    check(m, u) {
      const errs = nginxTest(m)
      const pre = `ExecStartPre=${(u.loaded?.execStartPre[0] ?? '/usr/sbin/nginx -t -q -g daemon on; master_process on;').replace(/'/g, '')}`
      if (errs)
        return {
          ident: 'nginx',
          lines: [...errs, 'nginx: configuration file /etc/nginx/nginx.conf test failed'],
          code: 1,
          processLine: pre,
        }
      const holder = portHeldBy(m, 80, u.name)
      if (holder)
        return {
          ident: 'nginx',
          lines: Array(5)
            .fill('nginx: [emerg] bind() to 0.0.0.0:80 failed (98: Address already in use)')
            .concat(['nginx: [emerg] still could not bind()']),
          code: 1,
          processLine: `ExecStart=${(u.loaded?.execStart ?? '/usr/sbin/nginx -g daemon on; master_process on;').replace(/'/g, '')}`,
        }
      return null
    },
    spawn(m, u) {
      const master = m.spawn({
        comm: 'nginx',
        args: ['nginx: master process /usr/sbin/nginx -g daemon on; master_process on;'],
        uid: 0,
        ppid: 1,
        state: 'S',
        flags: 's',
        vszKiB: 55228,
        rssKiB: 1676,
        unit: u.name,
        persist: true,
      })
      const www = uidOf(m, 'www-data')
      const w1 = m.spawn({
        comm: 'nginx',
        args: ['nginx: worker process'],
        uid: www,
        ppid: master,
        state: 'S',
        vszKiB: 55864,
        rssKiB: 5536,
        unit: u.name,
        persist: true,
      })
      const w2 = m.spawn({
        comm: 'nginx',
        args: ['nginx: worker process'],
        uid: www,
        ppid: master,
        state: 'S',
        vszKiB: 55864,
        rssKiB: 5536,
        unit: u.name,
        persist: true,
      })
      return [master, w1, w2]
    },
  },
  apachectl: {
    port: 80,
    check(m, u) {
      const holder = portHeldBy(m, 80, u.name)
      if (holder)
        return {
          ident: 'apachectl',
          lines: [
            '(98)Address already in use: AH00072: make_sock: could not bind to address 0.0.0.0:80',
            'no listening sockets available, shutting down',
            'AH00015: Unable to open logs',
            "Action 'start' failed.",
            'The Apache error log may have more information.',
          ],
          code: 1,
          processLine: `ExecStart=${u.loaded?.execStart ?? '/usr/sbin/apachectl start'}`,
        }
      return null
    },
    spawn(m, u) {
      const master = m.spawn({
        comm: 'apache2',
        args: ['/usr/sbin/apache2', '-k', 'start'],
        uid: 0,
        ppid: 1,
        state: 'S',
        flags: 's',
        vszKiB: 6532,
        rssKiB: 4620,
        unit: u.name,
        persist: true,
      })
      const www = uidOf(m, 'www-data')
      const w = m.spawn({
        comm: 'apache2',
        args: ['/usr/sbin/apache2', '-k', 'start'],
        uid: www,
        ppid: master,
        state: 'S',
        vszKiB: 752180,
        rssKiB: 4488,
        unit: u.name,
        persist: true,
      })
      return [master, w]
    },
  },
  sshd: {
    port: 22,
    check(m) {
      const errs = sshdTest(m)
      if (errs)
        return { ident: 'sshd', lines: errs, code: 255, processLine: 'ExecStartPre=/usr/sbin/sshd -t' }
      return null
    },
    spawn(m, u) {
      return [
        m.spawn({
          comm: 'sshd',
          args: ['sshd: /usr/sbin/sshd -D [listener] 0 of 10-100 startups'],
          uid: 0,
          ppid: 1,
          state: 'S',
          flags: 's',
          vszKiB: 15432,
          rssKiB: 9032,
          unit: u.name,
          persist: true,
        }),
      ]
    },
  },
  generic: {
    check() {
      return null
    },
    spawn(m, u) {
      const L = u.loaded
      const exec = (L?.execStart ?? '').replace(/^[-@!+]+/, '')
      const argv = exec.split(/\s+/).filter((a) => a && !a.startsWith('$'))
      const comm = basename(argv[0] ?? u.name).slice(0, 15)
      const uid = uidOf(m, L?.user ?? 'root')
      const open: number[] = []
      for (const path of m.s.unitOpen.get(u.name) ?? []) {
        try {
          open.push(m.openWrite(m.vfs.rootId(), path, { uid, gid: uid, groups: [uid] }, 0o027, true))
        } catch {
          /* the daemon would log an error and carry on */
        }
      }
      return [
        m.spawn({
          comm,
          args: argv.length ? argv : [comm],
          uid,
          ppid: 1,
          state: 'S',
          flags: 's',
          vszKiB: 24812,
          rssKiB: 9216,
          env: {
            LANG: 'C.UTF-8',
            PATH: '/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin:/snap/bin',
            ...(L?.env ?? {}),
          },
          unit: u.name,
          persist: true,
          openFiles: open,
        }),
      ]
    },
  },
}
