// Permission bits and the "Permission denied" decision walk, as pure functions.
// Sources: Lesson 4.3 (users, groups, permissions, ACLs), Lesson 3.4 ("Permission denied" on a
// script) and case study 2 (Ana, Ben, Chen, Dev). Rules modelled:
//  - one class only: owner if you own it, else group if you are in it, else others (no fall-through)
//  - x on every directory on the way; r/w/x mean list/modify entries/traverse on directories
//  - deleting or creating depends on w + x on the directory; the sticky bit restricts deletion
//  - root skips read, write and search checks, but executes a regular file only if some x bit is set
//  - noexec mounts and security modules (AppArmor) refuse even when the bits allow
//  - a script needs r as well as x; CRLF line endings give "bad interpreter", not a permission error
//  - ACLs: a named-user entry and the owning group are capped by the mask (the group bits in ls -l)

// ---------------------------------------------------------------------------------------------
// Bits

export const SETUID = 0o4000
export const SETGID = 0o2000
export const STICKY = 0o1000
export const R = 4
export const W = 2
export const X = 1

export type FileType = 'file' | 'dir'
export type Who = 'u' | 'g' | 'o'
export const WHO: Who[] = ['u', 'g', 'o']
const SHIFT: Record<Who, number> = { u: 6, g: 3, o: 0 }

/** The rwx triad (0–7) of one class. */
export const triad = (mode: number, who: Who) => (mode >> SHIFT[who]) & 7
export const setTriad = (mode: number, who: Who, bits: number) =>
  (mode & ~(7 << SHIFT[who])) | ((bits & 7) << SHIFT[who])

export function triadString(bits: number): string {
  return `${bits & R ? 'r' : '-'}${bits & W ? 'w' : '-'}${bits & X ? 'x' : '-'}`
}

/** The 10-character mode string exactly as ls -l prints it, including s/S and t/T. */
export function toSymbolic(mode: number, type: FileType = 'file'): string {
  const u = triad(mode, 'u')
  const g = triad(mode, 'g')
  const o = triad(mode, 'o')
  const special = (bits: number, flag: boolean, set: string, unset: string) => {
    const base = triadString(bits)
    if (!flag) return base
    return base.slice(0, 2) + (bits & X ? set : unset)
  }
  return (
    (type === 'dir' ? 'd' : '-') +
    special(u, !!(mode & SETUID), 's', 'S') +
    special(g, !!(mode & SETGID), 's', 'S') +
    special(o, !!(mode & STICKY), 't', 'T')
  )
}

/** Octal as people write it: 3 digits (750), or 4 when a special bit is set (4755). */
export function toOctal(mode: number): string {
  const m = mode & 0o7777
  return m & 0o7000 ? m.toString(8).padStart(4, '0') : m.toString(8).padStart(3, '0')
}

/** Accepts 1 to 4 octal digits, as chmod does. Returns null for anything else. */
export function parseOctal(text: string): number | null {
  const t = text.trim()
  if (!/^[0-7]{1,4}$/.test(t)) return null
  return parseInt(t, 8)
}

/** Parse a 10-character ls -l mode string back to bits (round trip of toSymbolic). */
export function parseSymbolic(text: string): { mode: number; type: FileType } | null {
  if (!/^[-d]([r-][w-][xsS-])([r-][w-][xsS-])([r-][w-][xtT-])$/.test(text)) return null
  let mode = 0
  const type: FileType = text[0] === 'd' ? 'dir' : 'file'
  WHO.forEach((who, i) => {
    const t = text.slice(1 + i * 3, 4 + i * 3)
    let bits = 0
    if (t[0] === 'r') bits |= R
    if (t[1] === 'w') bits |= W
    if ('xst'.includes(t[2]!)) bits |= X
    mode = setTriad(mode, who, bits)
    if (who === 'u' && 'sS'.includes(t[2]!)) mode |= SETUID
    if (who === 'g' && 'sS'.includes(t[2]!)) mode |= SETGID
    if (who === 'o' && 'tT'.includes(t[2]!)) mode |= STICKY
  })
  return { mode, type }
}

/** New files start from 666, directories from 777; the umask removes bits (mode AND NOT umask). */
export function applyUmask(umask: number, type: FileType): number {
  return (type === 'dir' ? 0o777 : 0o666) & ~umask & 0o777
}

// ---------------------------------------------------------------------------------------------
// People and the filesystem

export interface User {
  name: string
  uid: number
  /** Primary group (Ubuntu style: a group with the user's own name) */
  primary: string
}

/** UIDs here are illustrative; regular users start at 1000 on Ubuntu (Lesson 4.3). */
export const USERS: User[] = [
  { name: 'root', uid: 0, primary: 'root' },
  { name: 'asha', uid: 1000, primary: 'asha' },
  { name: 'ana', uid: 1001, primary: 'ana' },
  { name: 'ben', uid: 1002, primary: 'ben' },
  { name: 'chen', uid: 1003, primary: 'chen' },
  { name: 'dev', uid: 1004, primary: 'dev' },
]
export const GROUPS = ['root', 'asha', 'ana', 'ben', 'chen', 'dev', 'devs']
export const userByName = (name: string) => USERS.find((u) => u.name === name) ?? USERS[1]!

export interface FsNode {
  /** Path component; '/' for the root directory */
  name: string
  owner: string
  group: string
  mode: number
}

/** POSIX ACL on the target: one named-user entry, the owning group entry; the mask is the
 * group bits of the mode (that is what ls -l shows when an ACL exists). */
export interface Acl {
  user: string
  userPerms: number
  groupPerms: number
}

export type Action = 'execute' | 'bash' | 'read' | 'write' | 'cd' | 'list' | 'create' | 'delete'
export const ACTIONS: { id: Action; label: string; on: 'file' | 'dir' }[] = [
  { id: 'execute', label: 'Run ./script', on: 'file' },
  { id: 'bash', label: 'bash script', on: 'file' },
  { id: 'read', label: 'Read', on: 'file' },
  { id: 'write', label: 'Write', on: 'file' },
  { id: 'delete', label: 'Delete', on: 'file' },
  { id: 'create', label: 'Create in dir', on: 'dir' },
  { id: 'list', label: 'List dir', on: 'dir' },
  { id: 'cd', label: 'cd into dir', on: 'dir' },
]

export type DevsMembership = 'no' | 'yes' | 'pending'

export interface Scenario {
  user: string
  /** Membership of the shared group devs: in this session, not at all, or added to /etc/group
   * after this session started (needs a new login). */
  devs: DevsMembership
  /** Directories from '/' down to the one that holds the file */
  dirs: FsNode[]
  file: FsNode
  action: Action
  /** The file's filesystem is mounted noexec */
  noexec: boolean
  /** A security module (AppArmor) profile denies the operation */
  lsmDeny: boolean
  /** The script was saved with Windows (CRLF) line endings */
  crlf: boolean
  acl: Acl | null
}

export function sessionGroups(s: Pick<Scenario, 'user' | 'devs'>): string[] {
  const u = userByName(s.user)
  return s.devs === 'yes' && u.primary !== 'devs' ? [u.primary, 'devs'] : [u.primary]
}

export function pathOf(dirs: FsNode[], upto = dirs.length): string {
  const parts = dirs.slice(1, upto).map((d) => d.name)
  return '/' + parts.join('/')
}
export const filePath = (s: Pick<Scenario, 'dirs' | 'file'>) => {
  const dir = pathOf(s.dirs)
  return (dir === '/' ? '/' : dir + '/') + s.file.name
}

// ---------------------------------------------------------------------------------------------
// Class selection

export type ClassName = 'root' | 'owner' | 'acl-user' | 'group' | 'other'

export interface ClassPick {
  cls: ClassName
  /** Effective rwx bits for the chosen class (after the ACL mask, if any) */
  bits: number
  why: string
}

/** Which class the kernel uses for this user on this node: first match wins, no fall-through. */
export function pickClass(user: string, groups: string[], node: FsNode, acl: Acl | null = null): ClassPick {
  if (user === 'root') return { cls: 'root', bits: 7, why: 'You are root (UID 0).' }
  const mask = triad(node.mode, 'g')
  if (node.owner === user) {
    return {
      cls: 'owner',
      bits: triad(node.mode, 'u'),
      why: `You own ${node.name}, so only the owner bits apply`,
    }
  }
  if (acl && acl.user === user) {
    return {
      cls: 'acl-user',
      bits: acl.userPerms & mask,
      why: `An ACL entry user:${user}:${triadString(acl.userPerms)} matches you; capped by mask::${triadString(mask)}`,
    }
  }
  if (groups.includes(node.group)) {
    const bits = acl ? acl.groupPerms & mask : mask
    return {
      cls: 'group',
      bits,
      why: acl
        ? `You are in group ${node.group}; the ACL entry group::${triadString(acl.groupPerms)} applies, capped by mask::${triadString(mask)}`
        : `You are not the owner (${node.owner}) but you are in group ${node.group}, so the group bits apply`,
    }
  }
  return {
    cls: 'other',
    bits: triad(node.mode, 'o'),
    why: `You are not the owner (${node.owner}) and not in group ${node.group}, so the others bits apply`,
  }
}

/** A short note when a class you did not get would have allowed it (the classic surprise). */
function noFallback(pick: ClassPick, node: FsNode, need: number, groups: string[]): string {
  if (pick.cls === 'root' || (pick.bits & need) === need) return ''
  const others: string[] = []
  if (pick.cls === 'owner' && groups.includes(node.group) && (triad(node.mode, 'g') & need) === need)
    others.push('group')
  if (pick.cls !== 'other' && (triad(node.mode, 'o') & need) === need) others.push('others')
  return others.length
    ? ` The ${others.join(' and ')} bits would allow it, but the kernel never falls back to another class.`
    : ''
}

// ---------------------------------------------------------------------------------------------
// The walk

export type CheckStatus = 'pass' | 'fail' | 'info' | 'skip'

export interface Check {
  id: string
  label: string
  /** The tool that shows this check (Lesson 3.4, case study 2) */
  tool?: string
  status: CheckStatus
  detail: string
  /** Index into [...dirs, file] that this check is about, for highlighting */
  node?: number
  fix?: string
  /** A failure that is not about permissions at all (CRLF) */
  notPermission?: boolean
}

export interface Verdict {
  checks: Check[]
  /** Index of the check that decided the outcome, or null when everything passed */
  deciding: number | null
  ok: boolean
  /** The command as typed */
  command: string
  /** Lines the terminal would show. */
  output: string[]
  /** False when the output is described in words because the exact text is not certain */
  outputExact: boolean
  /** Extra remark shown under the output */
  remark?: string
}

const need = (bits: number) => triadString(bits).replace(/-/g, '')

export function commandFor(s: Pick<Scenario, 'action' | 'dirs' | 'file'>): string {
  const f = s.file.name
  switch (s.action) {
    case 'execute':
      return `./${f}`
    case 'bash':
      return `bash ${f}`
    case 'read':
      return `cat ${f}`
    case 'write':
      return `echo hi >> ${f}`
    case 'delete':
      return `rm ${f}`
    case 'create':
      return 'touch new.txt'
    case 'list':
      return `ls ${pathOf(s.dirs)}`
    case 'cd':
      return `cd ${pathOf(s.dirs)}`
  }
}

/** The exact error each command prints for EACCES (bash and GNU coreutils wording). */
function deniedMessage(s: Scenario, opts: { traversal?: boolean } = {}): string {
  const f = s.file.name
  const dir = pathOf(s.dirs)
  switch (s.action) {
    case 'execute':
      return `bash: ./${f}: Permission denied`
    case 'bash':
      return `bash: ${f}: Permission denied`
    case 'read':
      return `cat: ${f}: Permission denied`
    case 'write':
      return `bash: ${f}: Permission denied`
    case 'delete':
      return `rm: cannot remove '${f}': Permission denied`
    case 'create':
      return "touch: cannot touch 'new.txt': Permission denied"
    case 'list':
      return opts.traversal
        ? `ls: cannot access '${dir}': Permission denied`
        : `ls: cannot open directory '${dir}': Permission denied`
    case 'cd':
      return `bash: cd: ${dir}: Permission denied`
  }
}

export const SCRIPT_TEXT = ['#!/bin/bash', 'echo hello']
export const BAD_INTERPRETER = (f: string) =>
  `bash: ./${f}: /bin/bash^M: bad interpreter: No such file or directory`

export function evaluate(s: Scenario): Verdict {
  const groups = sessionGroups(s)
  const u = userByName(s.user)
  const root = s.user === 'root'
  const checks: Check[] = []
  const isDirAction = s.action === 'list' || s.action === 'cd'
  const dirIdx = s.dirs.length - 1
  const fileIdx = s.dirs.length
  const command = commandFor(s)
  const dirPath = pathOf(s.dirs)

  // 1. Who you are
  const pendingNote =
    s.devs === 'pending'
      ? ' devs is listed for you in /etc/group, but this session started before that, so it does not carry the group (check with id; log in again or use newgrp devs).'
      : ''
  checks.push({
    id: 'who',
    label: 'Who is asking',
    tool: 'id',
    status: 'info',
    detail: root
      ? 'root (UID 0). The kernel skips read, write and directory search checks for root, but not noexec, security modules, or the rule that a regular file needs at least one x bit to execute.'
      : `${u.name} (UID ${u.uid}), groups in this session: ${groups.join(', ')}.${pendingNote}`,
  })

  let failed = false
  const add = (c: Omit<Check, 'status'> & { ok: boolean; status?: CheckStatus }) => {
    const status: CheckStatus = failed ? 'skip' : (c.status ?? (c.ok ? 'pass' : 'fail'))
    checks.push({ ...c, status })
    if (status === 'fail') failed = true
  }

  // 2. Traversal: x on every directory on the way
  const traverseUpto = isDirAction || s.action === 'create' || s.action === 'delete' ? dirIdx : dirIdx + 1
  for (let i = 0; i < traverseUpto; i++) {
    const d = s.dirs[i]!
    const pick = pickClass(s.user, groups, d)
    const ok = root || (pick.bits & X) !== 0
    const path = pathOf(s.dirs, i + 1)
    add({
      id: `traverse-${i}`,
      label: `Pass through ${path}`,
      tool: `namei -l ${isDirAction ? dirPath : filePath(s)}`,
      node: i,
      ok,
      detail: root
        ? `${path}: root may search any directory.`
        : `${pick.why} on ${path}: ${triadString(pick.bits)}. ${ok ? 'x is set: you may pass through.' : 'No x: you cannot pass through, so nothing below it can be reached.'}${ok ? '' : noFallback(pick, d, X, groups)}`,
      fix: ok
        ? undefined
        : s.devs === 'pending' && d.group === 'devs' && triad(d.mode, 'g') & X
          ? 'Start a new login session (or run newgrp devs) so the shell carries the devs group; confirm with id.'
          : `Give your class x on ${path} (for example chmod o+x ${path}), add the user to its group ${d.group} and log in again, or add an ACL entry.`,
    })
  }

  const dir = s.dirs[dirIdx]!
  const file = s.file
  const filePick = pickClass(s.user, groups, file, s.acl)
  const aclTool = s.acl ? `getfacl ${file.name}` : `ls -l ${file.name}`

  // 3. The target itself
  const lsmCheck = () =>
    add({
      id: 'lsm',
      label: 'Security module (AppArmor)',
      tool: 'journalctl -k (or dmesg)',
      ok: !s.lsmDeny,
      detail: s.lsmDeny
        ? 'The mode bits allow it, but an AppArmor profile denies the operation. The kernel log records the denial.'
        : 'No AppArmor denial for this operation.',
      fix: s.lsmDeny
        ? 'Read the denial in journalctl -k or dmesg, then adjust the profile or policy.'
        : undefined,
    })

  switch (s.action) {
    case 'execute': {
      const anyX = (file.mode & 0o111) !== 0
      const ok = root ? anyX : (filePick.bits & X) !== 0
      add({
        id: 'file-x',
        label: `Execute bit on ${file.name}`,
        tool: aclTool,
        node: fileIdx,
        ok,
        detail: root
          ? anyX
            ? 'root may execute a regular file when at least one x bit is set, and one is.'
            : `No x bit is set anywhere (${toSymbolic(file.mode)}), so even root cannot execute it.`
          : `${filePick.why}: ${triadString(filePick.bits)}. ${ok ? 'x is set.' : 'No x for your class.'}${ok ? '' : noFallback(filePick, file, X, groups)}`,
        fix: ok
          ? undefined
          : filePick.cls === 'acl-user'
            ? `Raise the mask: setfacl -m m::rx ${file.name} (and make sure the entry has x).`
            : `chmod +x ${file.name}${filePick.cls === 'owner' ? ` (or chmod u+x ${file.name})` : ''}, then ./${file.name}. Or run bash ${file.name}, which needs only read.`,
      })
      add({
        id: 'noexec',
        label: 'Mount options',
        tool: `findmnt -T ${file.name}`,
        ok: !s.noexec,
        detail: s.noexec
          ? 'The filesystem is mounted noexec: the kernel refuses to execute anything on it, whatever the mode bits say (common for /tmp).'
          : 'The filesystem allows execution (no noexec).',
        fix: s.noexec
          ? `Run bash ${file.name} (needs only read), copy it to a filesystem that allows execution, or have an administrator change the mount options.`
          : undefined,
      })
      lsmCheck()
      add({
        id: 'shebang',
        label: 'Shebang line',
        tool: `head -1 ${file.name} | od -c`,
        ok: !s.crlf,
        notPermission: s.crlf,
        detail: s.crlf
          ? 'The first line is #!/bin/bash followed by a carriage return (CRLF line endings), so the kernel looks for an interpreter literally named "/bin/bash\\r", which does not exist. This is not a permission problem.'
          : 'The kernel reads #!/bin/bash and starts /bin/bash with the script’s path.',
        fix: s.crlf
          ? `dos2unix ${file.name} (or sed -i 's/\\r$//' ${file.name}), and set the editor or Git to LF for shell scripts.`
          : undefined,
      })
      const canRead = root || (filePick.bits & R) !== 0
      add({
        id: 'script-r',
        label: `Read bit on ${file.name} (the interpreter reads it)`,
        tool: aclTool,
        node: fileIdx,
        ok: canRead,
        detail: root
          ? 'root may read any file.'
          : `bash has to open and read the script, so a script needs r as well as x. ${filePick.why}: ${triadString(filePick.bits)}. ${canRead ? 'r is set.' : 'No r.'}`,
        fix: canRead ? undefined : `chmod u+r ${file.name}`,
      })
      break
    }
    case 'bash':
    case 'read':
    case 'write': {
      const bit = s.action === 'write' ? W : R
      const ok = root || (filePick.bits & bit) !== 0
      add({
        id: `file-${need(bit)}`,
        label: `${bit === W ? 'Write' : 'Read'} bit on ${file.name}`,
        tool: aclTool,
        node: fileIdx,
        ok,
        detail: root
          ? `root may ${bit === W ? 'write' : 'read'} any file.`
          : `${s.action === 'bash' ? `bash is the program being executed and it only needs to read ${file.name}: no x needed, and noexec does not matter. ` : ''}${filePick.why}: ${triadString(filePick.bits)}. ${ok ? `${need(bit)} is set.` : `No ${need(bit)} for your class.`}${ok ? '' : noFallback(filePick, file, bit, groups)}`,
        fix: ok
          ? undefined
          : filePick.cls === 'acl-user' || (s.acl && filePick.cls === 'group')
            ? `Check getfacl: the mask probably limits you. setfacl -m m::rw ${file.name}`
            : filePick.cls === 'owner'
              ? `chmod u+${need(bit)} ${file.name}`
              : `Ask the owner (${file.owner}) to grant your class ${need(bit)}, or add an ACL entry for you.`,
      })
      lsmCheck()
      break
    }
    case 'delete':
    case 'create': {
      const pick = pickClass(s.user, groups, dir)
      const ok = root || ((pick.bits & W) !== 0 && (pick.bits & X) !== 0)
      add({
        id: 'dir-wx',
        label: `Write and execute on ${dirPath}`,
        tool: `ls -ld ${dirPath}`,
        node: dirIdx,
        ok,
        detail: root
          ? 'root may change any directory.'
          : `${s.action === 'delete' ? 'Deleting a file is a change to its directory, so the file’s own bits do not matter. ' : 'Creating a file adds an entry to the directory. '}${pick.why} on ${dirPath}: ${triadString(pick.bits)}. ${ok ? 'w and x are set.' : 'You need both w and x on the directory.'}${ok ? '' : noFallback(pick, dir, W | X, groups)}`,
        fix: ok
          ? undefined
          : `Give your class w and x on ${dirPath}, or use a shared group directory (chgrp devs; chmod 2770).`,
      })
      if (s.action === 'delete') {
        const sticky = (dir.mode & STICKY) !== 0
        const allowed = root || !sticky || file.owner === s.user || dir.owner === s.user
        add({
          id: 'sticky',
          label: 'Sticky bit on the directory',
          tool: `ls -ld ${dirPath}`,
          node: dirIdx,
          ok: allowed,
          detail: !sticky
            ? 'No sticky bit: anyone with w and x on the directory may delete entries.'
            : allowed
              ? `The sticky bit (t) is set, and you are ${root ? 'root' : file.owner === s.user ? 'the file’s owner' : 'the directory’s owner'}, so you may delete it.`
              : `The sticky bit (t) is set, as on /tmp: only the file’s owner (${file.owner}), the directory’s owner (${dir.owner}) or root may delete or rename it.`,
          fix: allowed ? undefined : `Ask ${file.owner} (the file’s owner) or root to delete it.`,
        })
      }
      lsmCheck()
      break
    }
    case 'list': {
      const pick = pickClass(s.user, groups, dir)
      const ok = root || (pick.bits & R) !== 0
      add({
        id: 'dir-r',
        label: `Read bit on ${dirPath}`,
        tool: `ls -ld ${dirPath}`,
        node: dirIdx,
        ok,
        detail: root
          ? 'root may list any directory.'
          : `r on a directory means listing the names inside. ${pick.why} on ${dirPath}: ${triadString(pick.bits)}. ${ok ? 'r is set.' : 'No r: you cannot list it (x alone lets you open a file only if you know its name).'}${ok ? '' : noFallback(pick, dir, R, groups)}`,
        fix: ok ? undefined : `Give your class r on ${dirPath} (chmod o+r for others).`,
      })
      lsmCheck()
      break
    }
    case 'cd': {
      const pick = pickClass(s.user, groups, dir)
      const ok = root || (pick.bits & X) !== 0
      add({
        id: 'dir-x',
        label: `Execute (search) bit on ${dirPath}`,
        tool: `ls -ld ${dirPath}`,
        node: dirIdx,
        ok,
        detail: root
          ? 'root may enter any directory.'
          : `x on a directory means entering it and reaching things inside by name. ${pick.why} on ${dirPath}: ${triadString(pick.bits)}. ${ok ? 'x is set.' : 'No x.'}${ok ? '' : noFallback(pick, dir, X, groups)}`,
        fix: ok ? undefined : `Give your class x on ${dirPath}.`,
      })
      lsmCheck()
      break
    }
  }

  const deciding = checks.findIndex((c) => c.status === 'fail')
  const ok = deciding === -1
  const decidingCheck = ok ? null : checks[deciding]!
  const v: Verdict = { checks, deciding: ok ? null : deciding, ok, command, output: [], outputExact: true }

  if (!ok) {
    if (decidingCheck!.id === 'shebang') v.output = [BAD_INTERPRETER(file.name)]
    else if (decidingCheck!.id === 'sticky')
      v.output = [`rm: cannot remove '${file.name}': Operation not permitted`]
    else if (decidingCheck!.id === 'script-r') {
      v.output = ['Permission denied']
      v.outputExact = false
      v.remark =
        'The kernel did start /bin/bash for the script; that new bash then cannot open the script to read it and reports "Permission denied" (the exact prefix of its message is not shown here).'
    } else v.output = [deniedMessage(s, { traversal: decidingCheck!.id.startsWith('traverse') })]
    return v
  }

  // Success
  switch (s.action) {
    case 'execute':
      v.output = ['hello']
      break
    case 'bash':
      v.output = ['hello']
      if (s.crlf) {
        v.outputExact = false
        v.remark =
          'bash reads the file itself, so the shebang line is only a comment. The carriage returns are still there: echo prints hello followed by an invisible \\r. Fix the line endings anyway.'
      }
      break
    case 'read':
      v.output = [...SCRIPT_TEXT]
      if (file.name !== 'fo.sh') v.output = ['(the file’s contents)']
      v.outputExact = file.name === 'fo.sh'
      break
    case 'list': {
      const pick = pickClass(s.user, groups, dir)
      v.output = [file.name]
      if (!root && !(pick.bits & X)) {
        v.outputExact = false
        v.remark =
          'r without x: the names can be listed, but the files cannot be opened and their details cannot be read (ls -l shows question marks).'
      }
      break
    }
    case 'delete':
      if (!root && !(filePick.bits & W)) {
        v.output = [`rm: remove write-protected regular file '${file.name}'? y`]
        v.remark =
          'rm asks first because you cannot write the file. Answering y deletes it: the directory decides, not the file.'
      }
      break
    default:
      v.output = []
  }
  return v
}

// ---------------------------------------------------------------------------------------------
// Presets: the four engineers of case study 2, then scenarios from Lesson 4.3

export interface Preset {
  id: string
  label: string
  group: 'case' | 'lesson'
  scenario: Scenario
  story: string
}

const ROOT_DIR: FsNode = { name: '/', owner: 'root', group: 'root', mode: 0o755 }
const HOME: FsNode = { name: 'home', owner: 'root', group: 'root', mode: 0o755 }
const base = (p: Partial<Scenario> & Pick<Scenario, 'user' | 'dirs' | 'file'>): Scenario => ({
  devs: 'no',
  action: 'execute',
  noexec: false,
  lsmDeny: false,
  crlf: false,
  acl: null,
  ...p,
})

export const PRESETS: Preset[] = [
  {
    id: 'ana',
    label: 'Ana',
    group: 'case',
    story:
      'Ana: -rw-r--r-- in /home/ana. New files are 666 minus the umask, so 644: no execute bit anywhere.',
    scenario: base({
      user: 'ana',
      dirs: [ROOT_DIR, HOME, { name: 'ana', owner: 'ana', group: 'ana', mode: 0o750 }],
      file: { name: 'fo.sh', owner: 'ana', group: 'ana', mode: 0o644 },
    }),
  },
  {
    id: 'ben',
    label: 'Ben',
    group: 'case',
    story: 'Ben: -rwxr-xr-x, but in /tmp, which is often mounted noexec as a hardening step.',
    scenario: base({
      user: 'ben',
      dirs: [ROOT_DIR, { name: 'tmp', owner: 'root', group: 'root', mode: 0o1777 }],
      file: { name: 'fo.sh', owner: 'ben', group: 'ben', mode: 0o755 },
      noexec: true,
    }),
  },
  {
    id: 'chen',
    label: 'Chen',
    group: 'case',
    story:
      'Chen: -rwxr-xr-x in /srv/team/scripts. /srv/team is drwxr-x--- for group devs, and Chen was added to devs but has not logged in again.',
    scenario: base({
      user: 'chen',
      devs: 'pending',
      dirs: [
        ROOT_DIR,
        { name: 'srv', owner: 'root', group: 'root', mode: 0o755 },
        { name: 'team', owner: 'root', group: 'devs', mode: 0o750 },
        { name: 'scripts', owner: 'chen', group: 'devs', mode: 0o2775 },
      ],
      file: { name: 'fo.sh', owner: 'chen', group: 'chen', mode: 0o755 },
    }),
  },
  {
    id: 'dev',
    label: 'Dev',
    group: 'case',
    story: 'Dev: -rwxr-xr-x in /home/dev, but the script was edited on Windows and has CRLF line endings.',
    scenario: base({
      user: 'dev',
      dirs: [ROOT_DIR, HOME, { name: 'dev', owner: 'dev', group: 'dev', mode: 0o750 }],
      file: { name: 'fo.sh', owner: 'dev', group: 'dev', mode: 0o755 },
      crlf: true,
    }),
  },
  {
    id: 'owner-no-fallback',
    label: 'Owner has r--',
    group: 'lesson',
    story:
      'Lesson 4.3, scenario 5: the owner has r--, the group has rwx, and the owner (a group member) cannot write. Only the owner class is used.',
    scenario: base({
      user: 'asha',
      devs: 'yes',
      action: 'write',
      dirs: [
        ROOT_DIR,
        { name: 'srv', owner: 'root', group: 'root', mode: 0o755 },
        { name: 'team', owner: 'root', group: 'devs', mode: 0o2775 },
      ],
      file: { name: 'notes.txt', owner: 'asha', group: 'devs', mode: 0o474 },
    }),
  },
  {
    id: 'delete-readonly',
    label: 'Delete a read-only file',
    group: 'lesson',
    story:
      'Lesson 4.3: deleting depends on the directory. Asha cannot write report.txt, but she has w and x on the shared directory, so she can delete it.',
    scenario: base({
      user: 'asha',
      devs: 'yes',
      action: 'delete',
      dirs: [
        ROOT_DIR,
        { name: 'srv', owner: 'root', group: 'root', mode: 0o755 },
        { name: 'team', owner: 'root', group: 'devs', mode: 0o2775 },
      ],
      file: { name: 'report.txt', owner: 'ben', group: 'devs', mode: 0o444 },
    }),
  },
  {
    id: 'sticky',
    label: 'Sticky /tmp',
    group: 'lesson',
    story:
      'Lesson 4.3, scenario 2: /tmp is writable by everyone, but its sticky bit (t) means only the file’s owner, the directory’s owner or root may delete an entry.',
    scenario: base({
      user: 'asha',
      action: 'delete',
      dirs: [ROOT_DIR, { name: 'tmp', owner: 'root', group: 'root', mode: 0o1777 }],
      file: { name: 'report.txt', owner: 'ben', group: 'ben', mode: 0o644 },
    }),
  },
  {
    id: 'acl-mask',
    label: 'ACL mask',
    group: 'lesson',
    story:
      'Lesson 4.3, scenario 4: an ACL gives asha rw-, but a later chmod 640 set the mask to r--, so her effective permission is r--.',
    scenario: base({
      user: 'asha',
      action: 'write',
      dirs: [
        ROOT_DIR,
        { name: 'srv', owner: 'root', group: 'root', mode: 0o755 },
        { name: 'team', owner: 'root', group: 'devs', mode: 0o755 },
      ],
      file: { name: 'plan.txt', owner: 'chen', group: 'devs', mode: 0o640 },
      acl: { user: 'asha', userPerms: R | W, groupPerms: R },
    }),
  },
  {
    id: 'root-no-x',
    label: 'root, no x bit',
    group: 'lesson',
    story:
      'root skips read and write checks, but a regular file still needs at least one x bit before even root can execute it.',
    scenario: base({
      user: 'root',
      dirs: [ROOT_DIR, HOME, { name: 'ana', owner: 'ana', group: 'ana', mode: 0o750 }],
      file: { name: 'fo.sh', owner: 'ana', group: 'ana', mode: 0o644 },
    }),
  },
]
