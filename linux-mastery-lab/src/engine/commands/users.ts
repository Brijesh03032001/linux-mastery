// sudo, su, newgrp and the shadow-utils account tools.
import { register, type Ctx } from './ctx'
import { SECURE_PATH } from '../machine'
import type { Shell } from '../types'
import type { Cred } from '../vfs'
import { ROOT } from '../vfs'
import { simNote } from '../util'
import {
  addGroupLine,
  addPasswdLine,
  dbGroups,
  groupByName,
  groups as allGroups,
  loginGroups,
  nextId,
  passwd,
  setGroupMembers,
  userByName,
} from '../users'
import { cloneShell, exportedEnv, setVar } from '../shell/interp'
import { BUILTINS } from '../shell/builtins'

const SUDO_GID = 27

function isSudoer(c: Ctx, uid: number): boolean {
  if (uid === 0) return true
  const pw = passwd(c.m.vfs).find((u) => u.uid === uid)
  if (!pw) return false
  return (
    dbGroups(c.m.vfs, pw).includes(SUDO_GID) ||
    dbGroups(c.m.vfs, pw).some((g) => allGroups(c.m.vfs).find((x) => x.gid === g)?.name === 'admin')
  )
}

function sudo(c: Ctx): number {
  const args = c.argv.slice(1)
  let target = 'root'
  let login = false
  let shell = false
  let preserveEnv = false
  let i = 0
  for (; i < args.length; i++) {
    const a = args[i] as string
    if (a === '-u' || a === '--user') target = args[++i] ?? 'root'
    else if (a.startsWith('-u') && a.length > 2) target = a.slice(2)
    else if (a === '-i' || a === '--login') login = true
    else if (a === '-s' || a === '--shell') shell = true
    else if (a === '-E' || a === '--preserve-env') preserveEnv = true
    else if (a === '-k' || a === '-K' || a === '-v') {
      if (args.length === 1) return 0
    } else if (a === '-l' || a === '--list') {
      c.err(simNote('sudo -l is not modelled. In this lab, members of the sudo group may run any command'))
      return 0
    } else if (a === '--') {
      i++
      break
    } else if (a.startsWith('-')) {
      c.err(`sudo: invalid option -- '${a.slice(1, 2)}'\n`)
      return 1
    } else break
  }
  const vfs = c.m.vfs
  const me = passwd(vfs).find((u) => u.uid === c.ruid)
  if (!isSudoer(c, c.ruid)) {
    c.err(`${me?.name ?? c.ruid} is not in the sudoers file.  This incident will be reported.\n`)
    return 1
  }
  const pw =
    userByName(vfs, target) ??
    (target.startsWith('#') ? (passwd(vfs).find((u) => u.uid === Number(target.slice(1))) ?? null) : null)
  if (!pw) {
    c.err(simNote(`sudo refuses: there is no user ${target}`))
    return 1
  }
  const cred: Cred = { uid: pw.uid, gid: pw.gid, groups: loginGroups(vfs, pw) }
  const cmd = args.slice(i)
  const caller = c.sh
  // sudo resets the environment (env_reset) and uses secure_path
  const env: Record<string, string> = preserveEnv ? { ...c.env } : {}
  if (c.env.TERM) env.TERM = c.env.TERM
  env.PATH = SECURE_PATH
  env.LANG = c.env.LANG ?? 'C.UTF-8'
  env.HOME = pw.home
  env.MAIL = `/var/mail/${pw.name}`
  env.LOGNAME = pw.name
  env.USER = pw.name
  env.SHELL = pw.shell
  env.SUDO_COMMAND = cmd.length ? cmd.join(' ') : pw.shell
  env.SUDO_USER = me?.name ?? String(c.ruid)
  env.SUDO_UID = String(c.ruid)
  env.SUDO_GID = String(me?.gid ?? c.ruid)
  if (login || shell || !cmd.length) {
    if (!cmd.length && !login && !shell) {
      c.err(
        'usage: sudo -h | -K | -k | -V\nusage: sudo -v [-AknS] [-g group] [-h host] [-p prompt] [-u user]\nusage: sudo -l [-AknS] [-g group] [-h host] [-p prompt] [-U user] [-u user] [command]\nusage: sudo [-AbEHknPS] [-r role] [-t type] [-C num] [-D directory] [-g group] [-h host] [-p prompt] [-R directory] [-T timeout] [-u user] [VAR=value] [-i|-s] [<command>]\nusage: sudo -e [-AknS] [-r role] [-t type] [-C num] [-D directory] [-g group] [-h host] [-p prompt] [-R directory] [-T timeout] [-u user] file ...\n',
      )
      return 1
    }
    if (cmd.length) {
      // sudo -i cmd / sudo -s cmd: run through the target's shell
      return c.m.interp.execExternal(
        asUser(c, cred, pw.home, login),
        ['bash', '-c', cmd.join(' ')],
        env,
        c.io,
        cred,
        { top: false },
      )
    }
    if (!c.top) {
      c.err(simNote('starting an interactive shell is only modelled at the prompt'))
      return 1
    }
    const sh = login
      ? c.m.makeLoginShell(pw.name, { kind: 'sudo', ppid: caller.pid })
      : shellFrom(c, caller, cred, pw.name, pw.home, env, 'sudo')
    c.m.pushShell(sh)
    return 0
  }
  const name = cmd[0] as string
  if (BUILTINS[name] && !c.m.interp.lookupPath(caller, name, SECURE_PATH, cred)) {
    c.err(`sudo: ${name}: command not found\n`)
    return 1
  }
  let path = name
  if (!name.includes('/')) {
    const found = c.m.interp.lookupPath(caller, name, SECURE_PATH, cred)
    if (!found) {
      c.err(`sudo: ${name}: command not found\n`)
      return 1
    }
    path = found.path
  }
  const runSh = asUser(c, cred, caller.cwd, false)
  return c.m.interp.execve(runSh, path, cmd, env, c.io, cred, { top: c.top }, name)
}

/** A transient shell context running as another user, keeping the caller's cwd. */
function asUser(c: Ctx, cred: Cred, _home: string, _login: boolean): Shell {
  const sh = cloneShell(c.sh, 'sub')
  sh.uid = cred.uid
  sh.gid = cred.gid
  sh.groups = cred.groups
  sh.user = c.m.uname(cred.uid)
  sh.pid = c.pid || c.sh.pid
  return sh
}

export function shellFrom(
  c: Ctx,
  caller: Shell,
  cred: Cred,
  user: string,
  home: string,
  env: Record<string, string>,
  kind: Shell['kind'],
): Shell {
  const pid = c.m.spawn({
    comm: 'bash',
    args: ['bash'],
    uid: cred.uid,
    ppid: c.pid || caller.pid,
    tty: 'pts/0',
    state: 'S',
    flags: '',
  })
  const sh: Shell = {
    ...cloneShell(caller, kind),
    pid,
    user,
    uid: cred.uid,
    gid: cred.gid,
    groups: cred.groups,
    home,
    vars: new Map(Object.entries(env).map(([k, v]) => [k, { value: v, exported: true }])),
    aliases: new Map(),
    hash: new Map(),
    interactive: true,
    login: false,
    kind,
    argv0: 'bash',
    status: 0,
  }
  setVar(sh, 'PWD', sh.cwd, true)
  setVar(sh, 'SHLVL', String(Number(env.SHLVL ?? '1') + 1), true)
  c.m.setShellVars(sh)
  sh.vars.set('UID', { value: String(cred.uid), exported: false })
  sh.vars.set('EUID', { value: String(cred.uid), exported: false })
  // an interactive non-login shell reads ~/.bashrc
  const rc = `${home}/.bashrc`
  const id = c.m.vfs.tryResolve(rc, c.m.vfs.rootId(), cred)
  if (id !== null && c.m.vfs.can(cred, c.m.vfs.get(id), 4))
    c.m.interp.sourceText(sh, c.m.vfs.readContent(c.m.vfs.get(id)), rc)
  sh.interactive = true
  return sh
}

function su(c: Ctx): number {
  const args = c.argv.slice(1)
  let login = false
  let command: string | null = null
  let user = 'root'
  let userSet = false
  for (let i = 0; i < args.length; i++) {
    const a = args[i] as string
    if (a === '-' || a === '-l' || a === '--login') login = true
    else if (a === '-c' || a === '--command') command = args[++i] ?? ''
    else if (a.startsWith('-')) {
      c.err(`su: invalid option -- '${a.slice(1, 2)}'\nTry 'su --help' for more information.\n`)
      return 1
    } else if (!userSet) {
      user = a
      userSet = true
    }
  }
  const vfs = c.m.vfs
  const pw = userByName(vfs, user)
  if (!pw) {
    c.err(`su: user ${user} does not exist or the user entry does not contain all the required fields\n`)
    return 1
  }
  if (/nologin|false$/.test(pw.shell)) {
    c.err('This account is currently not available.\n')
    return 1
  }
  const cred: Cred = { uid: pw.uid, gid: pw.gid, groups: loginGroups(vfs, pw) }
  if (command !== null) {
    const env: Record<string, string> = login
      ? {
          HOME: pw.home,
          USER: pw.name,
          LOGNAME: pw.name,
          SHELL: pw.shell,
          PATH: '/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin:/usr/games:/usr/local/games:/snap/bin',
          TERM: c.env.TERM ?? 'xterm-256color',
          LANG: 'C.UTF-8',
        }
      : { ...c.env, HOME: pw.home, USER: pw.name, LOGNAME: pw.name, SHELL: pw.shell }
    const sh = cloneShell(c.sh, 'sub')
    sh.uid = cred.uid
    sh.gid = cred.gid
    sh.groups = cred.groups
    sh.user = pw.name
    if (login) {
      const hid = vfs.tryResolve(pw.home, vfs.rootId(), cred)
      if (hid !== null) {
        sh.cwd = pw.home
        sh.cwdId = hid
      }
    }
    return c.m.interp.execExternal(sh, ['bash', '-c', command], env, c.io, cred, { top: false })
  }
  if (!c.top) {
    c.err(simNote('starting an interactive shell is only modelled at the prompt'))
    return 1
  }
  if (login) c.m.pushShell(c.m.makeLoginShell(pw.name, { kind: 'su', ppid: c.pid || c.sh.pid }))
  else {
    const env: Record<string, string> = { ...exportedEnv(c.sh), HOME: pw.home, SHELL: pw.shell }
    if (pw.uid !== 0) {
      env.USER = pw.name
      env.LOGNAME = pw.name
    }
    c.m.pushShell(shellFrom(c, c.sh, cred, pw.name, pw.home, env, 'su'))
  }
  return 0
}

function newgrp(c: Ctx): number {
  const vfs = c.m.vfs
  const me = passwd(vfs).find((u) => u.uid === c.ruid)
  if (!me) return 1
  const gname = c.argv.slice(1).find((a) => a !== '-')
  const g = gname ? groupByName(vfs, gname) : null
  if (gname && !g) {
    c.err(`newgrp: group '${gname}' does not exist\n`)
    return 1
  }
  const gid = g ? g.gid : me.gid
  const groupsNow = loginGroups(vfs, me)
  if (!groupsNow.includes(gid) && c.ruid !== 0) {
    c.err(simNote(`newgrp would ask for the group password of ${gname}; ${me.name} is not a member of it`))
    return 1
  }
  if (!c.top) {
    c.err(simNote('starting an interactive shell is only modelled at the prompt'))
    return 1
  }
  const cred: Cred = { uid: c.ruid, gid, groups: groupsNow.includes(gid) ? groupsNow : [...groupsNow, gid] }
  c.m.pushShell(shellFrom(c, c.sh, cred, me.name, me.home, exportedEnv(c.sh), 'newgrp'))
  return 0
}

function needRoot(c: Ctx, tool: string, file: '/etc/passwd' | '/etc/group'): boolean {
  if (c.cred.uid === 0) return true
  c.err(`${tool}: Permission denied.\n${tool}: cannot lock ${file}; try again later.\n`)
  return false
}

function groupadd(c: Ctx): number {
  const args = c.argv.slice(1)
  let gid: number | null = null
  let system = false
  const names: string[] = []
  for (let i = 0; i < args.length; i++) {
    const a = args[i] as string
    if (a === '-g') gid = Number(args[++i])
    else if (a === '-r' || a === '--system') system = true
    else if (!a.startsWith('-')) names.push(a)
  }
  const name = names[0]
  if (!name) {
    c.err('Usage: groupadd [options] GROUP\n')
    return 2
  }
  if (!needRoot(c, 'groupadd', '/etc/group')) return 10
  const vfs = c.m.vfs
  if (groupByName(vfs, name)) {
    c.err(`groupadd: group '${name}' already exists\n`)
    return 9
  }
  const used = allGroups(vfs).map((g) => g.gid)
  if (gid !== null && used.includes(gid)) {
    c.err(`groupadd: GID '${gid}' already exists\n`)
    return 4
  }
  addGroupLine(vfs, { name, gid: gid ?? nextId(used, system ? 100 : 1000), members: [] })
  return 0
}

function useradd(c: Ctx): number {
  const args = c.argv.slice(1)
  let makeHome = false
  let shell = '/bin/sh'
  let groupsArg: string[] = []
  let uid: number | null = null
  let home: string | null = null
  let comment = ''
  let primary: string | null = null
  let name: string | null = null
  for (let i = 0; i < args.length; i++) {
    const a = args[i] as string
    if (a === '-m' || a === '--create-home') makeHome = true
    else if (a === '-s' || a === '--shell') shell = args[++i] ?? shell
    else if (a === '-G' || a === '--groups') groupsArg = (args[++i] ?? '').split(',').filter(Boolean)
    else if (a === '-g' || a === '--gid') primary = args[++i] ?? null
    else if (a === '-u' || a === '--uid') uid = Number(args[++i])
    else if (a === '-d' || a === '--home-dir') home = args[++i] ?? null
    else if (a === '-c' || a === '--comment') comment = args[++i] ?? ''
    else if (a === '-r' || a === '-M' || a === '-N' || a === '-U') continue
    else if (!a.startsWith('-')) name = a
  }
  if (!name) {
    c.err('Usage: useradd [options] LOGIN\n')
    return 2
  }
  if (!needRoot(c, 'useradd', '/etc/passwd')) return 1
  const vfs = c.m.vfs
  if (userByName(vfs, name)) {
    c.err(`useradd: user '${name}' already exists\n`)
    return 9
  }
  for (const g of groupsArg) {
    if (!groupByName(vfs, g)) {
      c.err(`useradd: group '${g}' does not exist\n`)
      return 6
    }
  }
  const usedU = passwd(vfs).map((u) => u.uid)
  const theUid = uid ?? nextId(usedU, 1000)
  let gid: number
  if (primary) {
    const g = groupByName(vfs, primary) ?? (/^\d+$/.test(primary) ? { gid: Number(primary) } : null)
    if (!g) {
      c.err(`useradd: group '${primary}' does not exist\n`)
      return 6
    }
    gid = g.gid
  } else {
    const usedG = allGroups(vfs).map((g) => g.gid)
    gid = usedG.includes(theUid) ? nextId(usedG, 1000) : theUid
    addGroupLine(vfs, { name, gid, members: [] })
  }
  const h = home ?? `/home/${name}`
  addPasswdLine(vfs, { name, uid: theUid, gid, comment, home: h, shell })
  for (const g of groupsArg) {
    const gr = groupByName(vfs, g)
    if (gr) setGroupMembers(vfs, g, [...gr.members, name])
  }
  if (makeHome) createHome(c, h, theUid, gid)
  return 0
}

export function createHome(c: Ctx | { m: Ctx['m'] }, home: string, uid: number, gid: number) {
  const vfs = c.m.vfs
  if (vfs.tryResolve(home, vfs.rootId(), ROOT) !== null) return
  const id = vfs.ensureDir(home, 0o750, uid, gid)
  const skel = vfs.tryResolve('/etc/skel', vfs.rootId(), ROOT)
  if (skel === null) return
  const s = vfs.get(skel)
  for (const name of vfs.names(s)) {
    const src = vfs.get(vfs.childId(s, name) as number)
    if (src.type !== 'file') continue
    const n = vfs.createIn(id, name, 'file', src.mode, { uid, gid, groups: [gid] })
    vfs.setContent(n, src.content, ROOT)
  }
}

function usermod(c: Ctx): number {
  const args = c.argv.slice(1)
  let append = false
  let groupsArg: string[] | null = null
  let shell: string | null = null
  let lock = false
  let name: string | null = null
  for (let i = 0; i < args.length; i++) {
    const a = args[i] as string
    if (a === '-a' || a === '--append') append = true
    else if (a === '-G' || a === '--groups') groupsArg = (args[++i] ?? '').split(',').filter(Boolean)
    else if (a === '-aG') {
      append = true
      groupsArg = (args[++i] ?? '').split(',').filter(Boolean)
    } else if (a === '-s' || a === '--shell') shell = args[++i] ?? null
    else if (a === '-L' || a === '-U') lock = true
    else if (!a.startsWith('-')) name = a
  }
  if (!name) {
    c.err('Usage: usermod [options] LOGIN\n')
    return 2
  }
  if (!needRoot(c, 'usermod', '/etc/passwd')) return 1
  const vfs = c.m.vfs
  const pw = userByName(vfs, name)
  if (!pw) {
    c.err(`usermod: user '${name}' does not exist\n`)
    return 6
  }
  if (append && groupsArg === null) {
    c.err('usermod: -a flag is only allowed with the -G flag\n')
    c.err('Usage: usermod [options] LOGIN\n')
    return 2
  }
  if (groupsArg) {
    for (const g of groupsArg) {
      if (!groupByName(vfs, g)) {
        c.err(`usermod: group '${g}' does not exist\n`)
        return 6
      }
    }
    for (const g of allGroups(vfs)) {
      const isMember = g.members.includes(name)
      const want = groupsArg.includes(g.name)
      if (want && !isMember) setGroupMembers(vfs, g.name, [...g.members, name])
      else if (!want && isMember && !append)
        setGroupMembers(
          vfs,
          g.name,
          g.members.filter((m) => m !== name),
        )
    }
  }
  if (shell) {
    const lines = c.m.readAs(c.m.vfs.rootId(), '/etc/passwd', ROOT).split('\n')
    const next = lines
      .map((l) => (l.startsWith(`${name}:`) ? l.replace(/:[^:]*$/, `:${shell}`) : l))
      .join('\n')
    const id = vfs.resolve('/etc/passwd', vfs.rootId(), ROOT)
    vfs.setContent(vfs.get(id), next, ROOT)
  }
  void lock
  return 0
}

function gpasswd(c: Ctx): number {
  const args = c.argv.slice(1)
  const mode = args[0]
  const user = args[1]
  const group = args[2]
  if ((mode !== '-a' && mode !== '-d') || !user || !group) {
    c.err('Usage: gpasswd [option] GROUP\n')
    return 2
  }
  if (c.cred.uid !== 0) {
    c.err('gpasswd: Permission denied.\n')
    return 3
  }
  const vfs = c.m.vfs
  const g = groupByName(vfs, group)
  if (!g) {
    c.err(`gpasswd: group '${group}' does not exist in /etc/group\n`)
    return 3
  }
  if (!userByName(vfs, user)) {
    c.err(`gpasswd: user '${user}' does not exist\n`)
    return 3
  }
  if (mode === '-a') {
    c.out(`Adding user ${user} to group ${group}\n`)
    if (!g.members.includes(user)) setGroupMembers(vfs, group, [...g.members, user])
  } else {
    if (!g.members.includes(user)) {
      c.err(`gpasswd: user '${user}' is not a member of '${group}'\n`)
      return 3
    }
    c.out(`Removing user ${user} from group ${group}\n`)
    setGroupMembers(
      vfs,
      group,
      g.members.filter((m) => m !== user),
    )
  }
  return 0
}

function adduser(c: Ctx): number {
  const args = c.argv.slice(1).filter((a) => !a.startsWith('-'))
  if (args.length === 2) {
    const [user, group] = args as [string, string]
    if (c.cred.uid !== 0) {
      c.err('adduser: Only root may add a user or group to the system.\n')
      return 1
    }
    const vfs = c.m.vfs
    const g = groupByName(vfs, group)
    if (!userByName(vfs, user)) {
      c.err(`adduser: The user \`${user}' does not exist.\n`)
      return 1
    }
    if (!g) {
      c.err(`adduser: The group \`${group}' does not exist.\n`)
      return 1
    }
    c.out(`Adding user \`${user}' to group \`${group}' ...\nAdding user ${user} to group ${group}\nDone.\n`)
    if (!g.members.includes(user)) setGroupMembers(vfs, group, [...g.members, user])
    return 0
  }
  c.err(simNote('adduser asks questions interactively; use `useradd -m -s /bin/bash NAME` here'))
  return 1
}

register('sudo', sudo)
register('su', su)
register('newgrp', newgrp)
register('groupadd', groupadd, '/usr/sbin')
register('useradd', useradd, '/usr/sbin')
register('usermod', usermod, '/usr/sbin')
register('gpasswd', gpasswd)
register(['adduser', 'addgroup'], adduser, '/usr/sbin')
