// Users and groups live in /etc/passwd and /etc/group, exactly as on Linux: the files are the
// database. A session's groups are computed once at login (initgroups) and never refreshed.
import type { Vfs } from './vfs'
import { ROOT } from './vfs'

export interface PasswdEntry {
  name: string
  uid: number
  gid: number
  comment: string
  home: string
  shell: string
}

export interface GroupEntry {
  name: string
  gid: number
  members: string[]
}

function readEtc(vfs: Vfs, path: string): string {
  const id = vfs.tryResolve(path, vfs.rootId(), ROOT)
  if (id === null) return ''
  return vfs.readContent(vfs.get(id))
}

export function passwd(vfs: Vfs): PasswdEntry[] {
  const out: PasswdEntry[] = []
  for (const line of readEtc(vfs, '/etc/passwd').split('\n')) {
    const f = line.split(':')
    if (f.length < 7) continue
    out.push({
      name: f[0] as string,
      uid: Number(f[2]),
      gid: Number(f[3]),
      comment: f[4] as string,
      home: f[5] as string,
      shell: f[6] as string,
    })
  }
  return out
}

export function groups(vfs: Vfs): GroupEntry[] {
  const out: GroupEntry[] = []
  for (const line of readEtc(vfs, '/etc/group').split('\n')) {
    const f = line.split(':')
    if (f.length < 4) continue
    out.push({
      name: f[0] as string,
      gid: Number(f[2]),
      members: (f[3] as string).split(',').filter(Boolean),
    })
  }
  return out
}

export const userByName = (vfs: Vfs, name: string) => passwd(vfs).find((u) => u.name === name) ?? null
export const userByUid = (vfs: Vfs, uid: number) => passwd(vfs).find((u) => u.uid === uid) ?? null
export const groupByName = (vfs: Vfs, name: string) => groups(vfs).find((g) => g.name === name) ?? null
export const groupByGid = (vfs: Vfs, gid: number) => groups(vfs).find((g) => g.gid === gid) ?? null

export const uname = (vfs: Vfs, uid: number) => userByUid(vfs, uid)?.name ?? String(uid)
export const gname = (vfs: Vfs, gid: number) => groupByGid(vfs, gid)?.name ?? String(gid)

/** initgroups(): primary group plus every group listing the user, in /etc/group order. */
export function loginGroups(vfs: Vfs, user: PasswdEntry): number[] {
  const out = [user.gid]
  for (const g of groups(vfs)) if (g.members.includes(user.name) && !out.includes(g.gid)) out.push(g.gid)
  return out
}

/** Groups a user belongs to according to the database (what `id user` shows). */
export const dbGroups = loginGroups

export function writeEtc(vfs: Vfs, path: string, content: string) {
  const id = vfs.resolve(path, vfs.rootId(), ROOT)
  vfs.setContent(vfs.get(id), content, ROOT)
}

export function addGroupLine(vfs: Vfs, g: GroupEntry) {
  const cur = readEtc(vfs, '/etc/group')
  writeEtc(
    vfs,
    '/etc/group',
    `${cur}${cur.endsWith('\n') || !cur ? '' : '\n'}${g.name}:x:${g.gid}:${g.members.join(',')}\n`,
  )
  const gs = readEtc(vfs, '/etc/gshadow')
  if (gs !== '' || vfs.tryResolve('/etc/gshadow', vfs.rootId(), ROOT) !== null)
    writeEtc(vfs, '/etc/gshadow', `${gs}${g.name}:!::${g.members.join(',')}\n`)
}

export function setGroupMembers(vfs: Vfs, name: string, members: string[]) {
  const lines = readEtc(vfs, '/etc/group').split('\n')
  const next = lines.map((l) => {
    const f = l.split(':')
    if (f[0] !== name || f.length < 4) return l
    f[3] = members.join(',')
    return f.join(':')
  })
  writeEtc(vfs, '/etc/group', next.join('\n'))
  const gsId = vfs.tryResolve('/etc/gshadow', vfs.rootId(), ROOT)
  if (gsId !== null) {
    const gl = vfs.readContent(vfs.get(gsId)).split('\n')
    writeEtc(
      vfs,
      '/etc/gshadow',
      gl
        .map((l) => {
          const f = l.split(':')
          if (f[0] !== name || f.length < 4) return l
          f[3] = members.join(',')
          return f.join(':')
        })
        .join('\n'),
    )
  }
}

export function addPasswdLine(vfs: Vfs, u: PasswdEntry) {
  const cur = readEtc(vfs, '/etc/passwd')
  writeEtc(vfs, '/etc/passwd', `${cur}${u.name}:x:${u.uid}:${u.gid}:${u.comment}:${u.home}:${u.shell}\n`)
  const sh = readEtc(vfs, '/etc/shadow')
  writeEtc(vfs, '/etc/shadow', `${sh}${u.name}:!:20436:0:99999:7:::\n`)
}

export function nextId(used: number[], from = 1000) {
  let id = from
  while (used.includes(id)) id++
  return id
}
