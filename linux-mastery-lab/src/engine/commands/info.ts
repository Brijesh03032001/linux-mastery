// Identity, environment and system information programs, plus editors and unmodelled commands.
import { register, type Ctx } from './ctx'
import { tryRes } from './common'
import { dateLong, hms, simNote, quoteLocale, normalize, join } from '../util'
import {
  dbGroups,
  gname,
  groupByGid,
  groups as allGroups,
  passwd,
  userByName,
  uname as unameOf,
} from '../users'
import { getVar } from '../shell/interp'

function env(c: Ctx): number {
  const args = c.argv.slice(1)
  let e: Record<string, string> = { ...c.env }
  let i = 0
  for (; i < args.length; i++) {
    const a = args[i] as string
    if (a === '-i' || a === '-' || a === '--ignore-environment') e = {}
    else if (a === '-u') delete e[args[++i] ?? '']
    else if (a.startsWith('-u')) delete e[a.slice(2)]
    else if (/^[^=]+=/.test(a)) {
      const eq = a.indexOf('=')
      delete e[a.slice(0, eq)]
      e[a.slice(0, eq)] = a.slice(eq + 1)
    } else break
  }
  const cmd = args.slice(i)
  if (!cmd.length) {
    const list = Object.entries(e).filter(([k]) => k !== '_')
    c.out(
      list.map(([k, v]) => `${k}=${v}\n`).join('') +
        (Object.keys(c.env).length || Object.keys(e).length ? '_=/usr/bin/env\n' : ''),
    )
    return 0
  }
  const name = cmd[0] as string
  const found = name.includes('/')
    ? name
    : c.m.interp.lookupPath(c.sh, name, e.PATH ?? '/usr/local/bin:/usr/bin:/bin', c.cred)?.path
  if (!found) {
    c.err(`env: ${quoteLocale(name)}: No such file or directory\n`)
    return 127
  }
  return c.m.interp.execve(c.sh, found, cmd, e, c.io, c.cred, { top: false }, name)
}

function printenv(c: Ctx): number {
  const names = c.argv.slice(1)
  if (!names.length) {
    c.out(
      Object.entries(c.env)
        .map(([k, v]) => `${k}=${v}\n`)
        .join(''),
    )
    return 0
  }
  let status = 0
  for (const n of names) {
    const v = c.env[n]
    if (v === undefined) status = 1
    else c.out(`${v}\n`)
  }
  return status
}

function id(c: Ctx): number {
  const args = c.argv.slice(1)
  const flags = args.filter((a) => a.startsWith('-')).join('')
  const who = args.find((a) => !a.startsWith('-'))
  const vfs = c.m.vfs
  let uid: number
  let gid: number
  let gids: number[]
  if (who !== undefined) {
    const pw =
      userByName(vfs, who) ??
      (/^\d+$/.test(who) ? (passwd(vfs).find((u) => u.uid === Number(who)) ?? null) : null)
    if (!pw) {
      c.err(`id: ${quoteLocale(who)}: no such user\n`)
      return 1
    }
    uid = pw.uid
    gid = pw.gid
    gids = dbGroups(vfs, pw)
  } else {
    uid = c.cred.uid
    gid = c.cred.gid
    gids = [...c.cred.groups]
    if (!gids.includes(gid)) gids.unshift(gid)
  }
  const n = flags.includes('n')
  if (flags.includes('u')) {
    c.out(`${n ? unameOf(vfs, uid) : uid}\n`)
    return 0
  }
  if (flags.includes('G')) {
    c.out(gids.map((g) => (n ? gname(vfs, g) : String(g))).join(' ') + '\n')
    return 0
  }
  if (flags.includes('g')) {
    c.out(`${n ? gname(vfs, gid) : gid}\n`)
    return 0
  }
  const ordered = [gid, ...gids.filter((g) => g !== gid)]
  c.out(
    `uid=${uid}(${unameOf(vfs, uid)}) gid=${gid}(${gname(vfs, gid)}) groups=${ordered.map((g) => `${g}(${gname(vfs, g)})`).join(',')}\n`,
  )
  return 0
}

function whoami(c: Ctx): number {
  c.out(`${unameOf(c.m.vfs, c.cred.uid)}\n`)
  return 0
}

function groupsCmd(c: Ctx): number {
  const vfs = c.m.vfs
  const users = c.argv.slice(1)
  if (!users.length) {
    const gids = [c.cred.gid, ...c.cred.groups.filter((g) => g !== c.cred.gid)]
    c.out(gids.map((g) => gname(vfs, g)).join(' ') + '\n')
    return 0
  }
  let status = 0
  for (const u of users) {
    const pw = userByName(vfs, u)
    if (!pw) {
      c.err(`groups: ${quoteLocale(u)}: no such user\n`)
      status = 1
      continue
    }
    c.out(
      `${u} : ${dbGroups(vfs, pw)
        .map((g) => gname(vfs, g))
        .join(' ')}\n`,
    )
  }
  return status
}

function unameCmd(c: Ctx): number {
  const k = c.m.s.kernel
  const flags = c.argv.slice(1).join('').replace(/-/g, '') || 's'
  const parts: string[] = []
  const all = flags.includes('a')
  if (all || flags.includes('s')) parts.push('Linux')
  if (all || flags.includes('n')) parts.push(c.m.s.hostname)
  if (all || flags.includes('r')) parts.push(k.release)
  if (all || flags.includes('v')) parts.push(k.version)
  if (all || flags.includes('m')) parts.push('x86_64')
  if (all || flags.includes('p')) parts.push('x86_64')
  if (all || flags.includes('i')) parts.push('x86_64')
  if (all || flags.includes('o')) parts.push('GNU/Linux')
  c.out(parts.join(' ') + '\n')
  return 0
}

function hostname(c: Ctx): number {
  const a = c.argv[1]
  if (a === '-I' || a === '-i') {
    c.out(a === '-I' ? '10.0.2.15 \n' : '127.0.1.1\n')
    return 0
  }
  if (a && !a.startsWith('-')) {
    if (c.cred.uid !== 0) {
      c.err('hostname: you must be root to change the host name\n')
      return 1
    }
    c.m.s.hostname = a
    return 0
  }
  c.out(`${c.m.s.hostname}\n`)
  return 0
}

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
]

function date(c: Ctx): number {
  const fmt = c.argv.slice(1).find((a) => a.startsWith('+'))
  const t = c.m.s.clock
  if (!fmt) {
    c.out(`${dateLong(t)}\n`)
    return 0
  }
  const d = new Date(t)
  const p2 = (n: number) => String(n).padStart(2, '0')
  const out = fmt.slice(1).replace(/%([a-zA-Z%])/g, (_m, k: string) => {
    switch (k) {
      case 'Y':
        return String(d.getUTCFullYear())
      case 'm':
        return p2(d.getUTCMonth() + 1)
      case 'd':
        return p2(d.getUTCDate())
      case 'e':
        return String(d.getUTCDate()).padStart(2)
      case 'H':
        return p2(d.getUTCHours())
      case 'M':
        return p2(d.getUTCMinutes())
      case 'S':
        return p2(d.getUTCSeconds())
      case 's':
        return String(Math.floor(t / 1000))
      case 'F':
        return `${d.getUTCFullYear()}-${p2(d.getUTCMonth() + 1)}-${p2(d.getUTCDate())}`
      case 'T':
        return hms(t)
      case 'a':
        return (DAYS[d.getUTCDay()] as string).slice(0, 3)
      case 'A':
        return DAYS[d.getUTCDay()] as string
      case 'b':
        return (MONTHS[d.getUTCMonth()] as string).slice(0, 3)
      case 'B':
        return MONTHS[d.getUTCMonth()] as string
      case 'Z':
        return 'UTC'
      case 'z':
        return '+0000'
      case '%':
        return '%'
    }
    return `%${k}`
  })
  c.out(out + '\n')
  return 0
}

function uptime(c: Ctx): number {
  const secs = Math.floor((c.m.s.clock - c.m.s.bootTime) / 1000)
  const days = Math.floor(secs / 86400)
  const h = Math.floor((secs % 86400) / 3600)
  const min = Math.floor((secs % 3600) / 60)
  const up =
    (days ? `${days} day${days > 1 ? 's' : ''}, ` : '') +
    (h ? `${String(h).padStart(2)}:${String(min).padStart(2, '0')}` : `${min} min`)
  if (c.argv.includes('-p')) {
    c.out(
      `up ${days ? `${days} day${days > 1 ? 's' : ''}, ` : ''}${h ? `${h} hour${h > 1 ? 's' : ''}, ` : ''}${min} minute${min === 1 ? '' : 's'}\n`,
    )
    return 0
  }
  const users = new Set(c.m.s.sessions.map((s) => s.user)).size
  c.out(
    ` ${hms(c.m.s.clock)} up ${up},  ${users} user${users > 1 ? 's' : ''},  load average: 0.08, 0.03, 0.01\n`,
  )
  return 0
}

function which(c: Ctx): number {
  const args = c.argv.slice(1)
  const all = args.includes('-a')
  const names = args.filter((a) => !a.startsWith('-'))
  let status = 0
  const path = c.env.PATH ?? ''
  for (const n of names) {
    let found = false
    if (n.includes('/')) {
      const id = tryRes(c, n)
      if (id !== null && c.m.vfs.can(c.cred, c.m.vfs.get(id), 1)) {
        c.out(`${n}\n`)
        found = true
      }
    } else {
      for (const dir of path.split(':')) {
        const p = `${dir || '.'}/${n}`
        const id = tryRes(c, p)
        if (id === null) continue
        const node = c.m.vfs.get(id)
        if (node.type !== 'file' || !c.m.vfs.can(c.cred, node, 1)) continue
        c.out(`${p}\n`)
        found = true
        if (!all) break
      }
    }
    if (!found) status = 1
  }
  return status
}

function sleep(c: Ctx): number {
  const arg = c.argv[1]
  if (arg === undefined) {
    c.err('sleep: missing operand\n')
    c.err("Try 'sleep --help' for more information.\n")
    return 1
  }
  const m = /^(\d+(?:\.\d+)?)([smhd]?)$/.exec(arg)
  if (!m) {
    c.err(`sleep: invalid time interval ${quoteLocale(arg)}\n`)
    c.err("Try 'sleep --help' for more information.\n")
    return 1
  }
  const secs = Number(m[1]) * ({ '': 1, s: 1, m: 60, h: 3600, d: 86400 }[(m[2] ?? '') as ''] ?? 1)
  if (c.bg) {
    const p = c.m.s.procs.get(c.pid)
    if (p) {
      p.persist = true
      p.state = 'S'
      p.flags = ''
      p.endsAt = c.m.s.clock + secs * 1000
    }
    return 0
  }
  if (secs > 600) c.err(simNote(`the clock jumps ${secs}s ahead instead of waiting`))
  c.m.tick(Math.min(secs, 86400))
  return 0
}

function yes(c: Ctx): number {
  const word = c.argv.slice(1).join(' ') || 'y'
  if (c.bg || !c.tty) {
    if (c.bg) {
      const p = c.m.s.procs.get(c.pid)
      if (p) {
        p.persist = true
        p.state = 'R'
        p.flags = ''
        p.cpuPct = 99.6
        p.vszKiB = 8104
        p.rssKiB = 1844
      }
      return 0
    }
    c.out(`${word}\n`.repeat(200))
    return 0
  }
  c.out(`${word}\n`.repeat(12))
  c.err(simNote('yes prints forever until interrupted with Ctrl+C; the simulator stops after a few lines'))
  return 130
}

function tty(c: Ctx): number {
  if (c.io.stdin !== null) {
    c.out('not a tty\n')
    return 1
  }
  c.out('/dev/pts/0\n')
  return 0
}

function getent(c: Ctx): number {
  const db = c.argv[1]
  const keys = c.argv.slice(2)
  const vfs = c.m.vfs
  if (db === 'passwd') {
    const list = passwd(vfs).filter(
      (u) => !keys.length || keys.includes(u.name) || keys.includes(String(u.uid)),
    )
    c.out(list.map((u) => `${u.name}:x:${u.uid}:${u.gid}:${u.comment}:${u.home}:${u.shell}\n`).join(''))
    return keys.length && !list.length ? 2 : 0
  }
  if (db === 'group') {
    const list = allGroups(vfs).filter(
      (g) => !keys.length || keys.includes(g.name) || keys.includes(String(g.gid)),
    )
    c.out(list.map((g) => `${g.name}:x:${g.gid}:${g.members.join(',')}\n`).join(''))
    return keys.length && !list.length ? 2 : 0
  }
  if (db === 'hosts') {
    c.out('127.0.0.1       localhost\n')
    return 0
  }
  c.err(`Unknown database: ${db ?? ''}\nTry \`getent --help' or \`getent --usage' for more information.\n`)
  return 1
}

function editor(c: Ctx): number {
  const name = c.argv[0]?.split('/').pop() ?? 'nano'
  const file = c.argv.slice(1).find((a) => !a.startsWith('-') && !a.startsWith('+'))
  if (!file) {
    c.err(simNote(`${name} would open an empty buffer; give a file name, or use the Files panel`))
    return 1
  }
  const abs = normalize(file.startsWith('/') ? file : join(c.sh.cwd, file))
  if (c.io.out.k !== 'term') {
    c.err(simNote(`${name} needs the terminal`))
    return 1
  }
  if (tryRes(c, file) === null) {
    try {
      const id = c.m.openWrite(c.sh.cwdId, file, c.cred, c.sh.umask, true)
      void id
    } catch {
      c.err(simNote(`${name} cannot create ${file} here (Permission denied); try sudoedit ${file}`))
      return 1
    }
  }
  c.m.actions.push({ type: 'open', path: abs })
  c.out(simNote(`${name} is not modelled in the terminal: ${abs} opened in the Files panel instead`))
  return 0
}

function unmodelled(c: Ctx): number {
  const name = c.argv[0]?.split('/').pop() ?? ''
  const hints: Record<string, string> = {
    top: 'top is interactive and not modelled; `ps aux --sort=-%cpu | head` gives a similar snapshot',
    htop: 'htop is interactive and not modelled; try `ps aux --sort=-%cpu | head`',
    watch: 'watch re-runs a command forever and is not modelled; run the command yourself',
    ping: 'there is no network in this lab',
    curl: 'there is no network in this lab',
    wget: 'there is no network in this lab',
    ssh: 'there is no network in this lab: the SSH labs work on the server-side files and services',
    scp: 'there is no network in this lab',
    'ssh-copy-id':
      'there is no network in this lab: append the public key to ~/.ssh/authorized_keys yourself (cat, tee -a)',
    man: 'manual pages are not installed in this lab; try `help` or `cmd --help` in a real shell',
    dd: 'dd is not modelled; use `fallocate -l SIZE FILE` to create a large file',
    passwd: 'passwords are not modelled in this simulation',
    setfacl: 'ACLs are not modelled in this simulation',
    getfacl: 'ACLs are not modelled in this simulation',
    pstree: 'pstree is not modelled; `ps -ef` shows each PPID',
    lsblk: 'block devices are not modelled; `df -h` and `findmnt` show the mounted filesystems',
    vmstat: 'vmstat is not modelled; use `free -h` and `swapon --show`',
    ss: 'sockets are not modelled; `systemctl status` shows whether a service is running',
    ip: 'network interfaces are not modelled in this lab',
    nohup: 'nohup is not modelled; use `cmd &` to start a background job',
    tar: 'archives are not modelled in this simulation',
    gzip: 'compression is not modelled in this simulation',
    diff: 'diff is not modelled in this simulation',
    cyclictest: 'cyclictest needs a real kernel; this lab is about the decision and scheduling policy',
    pro: 'the Ubuntu Pro client is not modelled; /proc/sys/crypto/fips_enabled shows whether the kernel runs in FIPS mode',
    reboot: 'this simulated machine does not reboot; the Reset button starts it over',
    shutdown: 'this simulated machine does not shut down; the Reset button starts it over',
    poweroff: 'the lab machine does not power off; Reset lab starts it over',
    python3: 'python3 is installed on real Ubuntu but not modelled here',
    perl: 'perl is installed on real Ubuntu but not modelled here',
    crontab: 'cron jobs are not modelled in this lab',
    visudo: 'sudoers editing is not modelled; in this lab members of the sudo group may run any command',
    timedatectl: 'timedatectl is not modelled; `date` shows the simulated clock',
    hostnamectl: 'hostnamectl is not modelled; `hostname` and `uname -a` are',
    lscpu: 'lscpu is not modelled; `nproc` shows the CPU count',
    'openssl-fips': 'not modelled',
  }
  c.err(simNote(hints[name] ?? `${name} is a real command that this simulator does not model`))
  return 1
}

function nproc(c: Ctx): number {
  c.out('2\n')
  return 0
}

register('env', env)
register('printenv', printenv)
register('id', id)
register('whoami', whoami)
register('groups', groupsCmd)
register('uname', unameCmd)
register('hostname', hostname)
register('date', date)
register('uptime', uptime)
register('which', which)
register('sleep', sleep)
register('yes', yes)
register('tty', tty)
register('getent', getent)
register('nproc', nproc)
register('true', () => 0)
register('false', () => 1)
register('mesg', () => 0)
register('clear', (c) => {
  c.m.actions.push({ type: 'clear' })
  return 0
})
register(
  ['nano', 'vim', 'vi', 'vim.tiny', 'view', 'editor', 'sensible-editor', 'sudoedit', 'rnano', 'emacs'],
  editor,
)
register(
  [
    'top',
    'htop',
    'watch',
    'ping',
    'curl',
    'wget',
    'ssh',
    'scp',
    'ssh-copy-id',
    'man',
    'dd',
    'passwd',
    'setfacl',
    'getfacl',
    'pstree',
    'lsblk',
    'vmstat',
    'ss',
    'ip',
    'nohup',
    'tar',
    'gzip',
    'diff',
    'cyclictest',
    'pro',
    'reboot',
    'shutdown',
    'poweroff',
    'python3',
    'perl',
    'crontab',
    'visudo',
    'timedatectl',
    'hostnamectl',
    'lscpu',
    'w',
    'who',
    'last',
    'users',
    'chage',
    'userdel',
    'groupdel',
    'deluser',
    'chpasswd',
    'lsattr',
    'chattr',
    'blkid',
    'mkfs',
    'fdisk',
    'parted',
    'loginctl',
    'systemd-analyze',
    'md5sum',
    'sha256sum',
    'base64',
    'cmp',
    'comm',
    'paste',
    'join',
    'column',
    'rev',
    'tac',
    'split',
    'fold',
    'shuf',
    'mktemp',
    'install',
    'mkfifo',
    'shred',
    'sync',
    'expr',
    'timeout',
    'zip',
    'unzip',
    'bzip2',
    'xz',
    'git',
    'iostat',
    'nc',
    'ufw',
    'iptables',
    'tcpdump',
    'strace',
    'lsmod',
    'modprobe',
    'snap',
    'cloud-init',
    'update-alternatives',
    'locale',
    'pkexec',
    'dig',
    'host',
    'nslookup',
  ],
  unmodelled,
)
void getVar
void groupByGid
