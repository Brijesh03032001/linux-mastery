import { describe, expect, it } from 'vitest'
import {
  applyUmask,
  evaluate,
  parseOctal,
  parseSymbolic,
  pickClass,
  PRESETS,
  toOctal,
  toSymbolic,
  type FsNode,
  type Scenario,
} from './model'

const preset = (id: string) => PRESETS.find((p) => p.id === id)!.scenario
const ROOT: FsNode = { name: '/', owner: 'root', group: 'root', mode: 0o755 }
const node = (name: string, owner: string, group: string, mode: number): FsNode => ({
  name,
  owner,
  group,
  mode,
})
const scenario = (p: Partial<Scenario>): Scenario => ({
  user: 'asha',
  devs: 'no',
  dirs: [ROOT, node('srv', 'root', 'root', 0o755)],
  file: node('fo.sh', 'asha', 'asha', 0o755),
  action: 'execute',
  noexec: false,
  lsmDeny: false,
  crlf: false,
  acl: null,
  ...p,
})

describe('mode strings as ls -l prints them (Lessons 3.4 and 4.3)', () => {
  it('converts the lesson examples', () => {
    expect(toSymbolic(0o750)).toBe('-rwxr-x---')
    expect(toSymbolic(0o755)).toBe('-rwxr-xr-x')
    expect(toSymbolic(0o644)).toBe('-rw-r--r--')
    expect(toSymbolic(0o640)).toBe('-rw-r-----')
    expect(toSymbolic(0o700)).toBe('-rwx------')
    expect(toSymbolic(0o600)).toBe('-rw-------')
    expect(toSymbolic(0o100)).toBe('---x------')
  })

  it('shows setuid, setgid and sticky with s/S and t/T', () => {
    expect(toSymbolic(0o4755)).toBe('-rwsr-xr-x')
    expect(toSymbolic(0o4644)).toBe('-rwSr--r--')
    expect(toSymbolic(0o2775, 'dir')).toBe('drwxrwsr-x')
    expect(toSymbolic(0o2770, 'dir')).toBe('drwxrws---')
    expect(toSymbolic(0o2760)).toBe('-rwxrwS---')
    expect(toSymbolic(0o1777, 'dir')).toBe('drwxrwxrwt')
    expect(toSymbolic(0o1776, 'dir')).toBe('drwxrwxrwT')
    expect(toSymbolic(0o7777)).toBe('-rwsrwsrwt')
    expect(toSymbolic(0o7000)).toBe('---S--S--T')
  })

  it('writes octal with three digits, or four when a special bit is set', () => {
    expect(toOctal(0o750)).toBe('750')
    expect(toOctal(0o644)).toBe('644')
    expect(toOctal(0o7)).toBe('007')
    expect(toOctal(0o4755)).toBe('4755')
    expect(toOctal(0o2775)).toBe('2775')
    expect(toOctal(0o1777)).toBe('1777')
  })

  it('parses octal like chmod and rejects anything else', () => {
    expect(parseOctal('755')).toBe(0o755)
    expect(parseOctal('4755')).toBe(0o4755)
    expect(parseOctal('0644')).toBe(0o644)
    expect(parseOctal('8')).toBeNull()
    expect(parseOctal('12345')).toBeNull()
    expect(parseOctal('rwx')).toBeNull()
  })

  it('round-trips every one of the 4096 modes through symbolic form', () => {
    for (let m = 0; m <= 0o7777; m++) {
      for (const type of ['file', 'dir'] as const) {
        expect(parseSymbolic(toSymbolic(m, type))).toEqual({ mode: m, type })
      }
    }
  })
})

describe('umask (Lesson 4.3)', () => {
  it('gives 644 and 755 with 022, 664 and 775 with 002', () => {
    expect(toOctal(applyUmask(0o022, 'file'))).toBe('644')
    expect(toOctal(applyUmask(0o022, 'dir'))).toBe('755')
    expect(toOctal(applyUmask(0o002, 'file'))).toBe('664')
    expect(toOctal(applyUmask(0o002, 'dir'))).toBe('775')
    expect(toOctal(applyUmask(0o027, 'file'))).toBe('640')
    expect(toOctal(applyUmask(0o077, 'dir'))).toBe('700')
  })

  it('removes bits rather than subtracting digits', () => {
    expect(toOctal(applyUmask(0o033, 'file'))).toBe('644') // 666 - 033 would be 633
    expect(toOctal(applyUmask(0o033, 'dir'))).toBe('744')
  })

  it('never makes a new file executable', () => {
    for (let u = 0; u <= 0o777; u++) expect(applyUmask(u, 'file') & 0o111).toBe(0)
  })
})

describe('class selection: one class, first match wins', () => {
  const f = node('notes.txt', 'asha', 'devs', 0o474)
  it('uses the owner bits for the owner even when the group has more', () => {
    expect(pickClass('asha', ['asha', 'devs'], f)).toMatchObject({ cls: 'owner', bits: 0o4 })
  })
  it('uses the group bits for a group member who is not the owner', () => {
    expect(pickClass('ben', ['ben', 'devs'], f)).toMatchObject({ cls: 'group', bits: 0o7 })
  })
  it('uses the others bits for everyone else', () => {
    expect(pickClass('ben', ['ben'], f)).toMatchObject({ cls: 'other', bits: 0o4 })
  })
  it('caps a named ACL user and the owning group with the mask', () => {
    const acl = { user: 'asha', userPerms: 6, groupPerms: 6 }
    const plan = node('plan.txt', 'chen', 'devs', 0o640)
    expect(pickClass('asha', ['asha'], plan, acl)).toMatchObject({ cls: 'acl-user', bits: 0o4 })
    expect(pickClass('ben', ['ben', 'devs'], plan, acl)).toMatchObject({ cls: 'group', bits: 0o4 })
    // The owner entry is not limited by the mask
    expect(pickClass('chen', ['chen'], plan, acl)).toMatchObject({ cls: 'owner', bits: 0o6 })
  })
})

describe('root', () => {
  it('reads and writes regardless of the bits', () => {
    const file = node('secret', 'ana', 'ana', 0o000)
    expect(evaluate(scenario({ user: 'root', action: 'read', file })).ok).toBe(true)
    expect(evaluate(scenario({ user: 'root', action: 'write', file })).ok).toBe(true)
  })
  it('passes through directories without x', () => {
    const dirs = [ROOT, node('vault', 'ana', 'ana', 0o700)]
    expect(
      evaluate(scenario({ user: 'root', action: 'read', dirs, file: node('f', 'ana', 'ana', 0o600) })).ok,
    ).toBe(true)
  })
  it('executes a regular file only if at least one x bit is set', () => {
    expect(evaluate(scenario({ user: 'root', file: node('fo.sh', 'ana', 'ana', 0o644) })).ok).toBe(false)
    expect(evaluate(scenario({ user: 'root', file: node('fo.sh', 'ana', 'ana', 0o744) })).ok).toBe(true)
    expect(evaluate(scenario({ user: 'root', file: node('fo.sh', 'ana', 'ana', 0o001) })).ok).toBe(true)
    const v = evaluate(preset('root-no-x'))
    expect(v.checks[v.deciding!]!.id).toBe('file-x')
    expect(v.output).toEqual(['bash: ./fo.sh: Permission denied'])
  })
  it('is still stopped by noexec and by a security module', () => {
    expect(
      evaluate(scenario({ user: 'root', noexec: true })).checks.find((c) => c.status === 'fail')!.id,
    ).toBe('noexec')
    expect(
      evaluate(scenario({ user: 'root', lsmDeny: true })).checks.find((c) => c.status === 'fail')!.id,
    ).toBe('lsm')
  })
})

describe('traversal: x on every directory', () => {
  it('stops at the first directory without x for your class', () => {
    const dirs = [
      ROOT,
      node('data', 'root', 'root', 0o755),
      node('a', 'root', 'root', 0o750),
      node('b', 'asha', 'asha', 0o755),
    ]
    const v = evaluate(scenario({ dirs, action: 'read' }))
    expect(v.ok).toBe(false)
    expect(v.checks[v.deciding!]!.id).toBe('traverse-2')
    expect(v.checks.slice(v.deciding! + 1).every((c) => c.status === 'skip')).toBe(true)
    expect(v.output).toEqual(['cat: fo.sh: Permission denied'])
  })
  it('lets x without r open a file whose name you know, but not list', () => {
    const dirs = [ROOT, node('drop', 'root', 'root', 0o711)]
    const file = node('note.txt', 'ben', 'ben', 0o644)
    expect(evaluate(scenario({ dirs, file, action: 'read' })).ok).toBe(true)
    const list = evaluate(scenario({ dirs, file, action: 'list' }))
    expect(list.ok).toBe(false)
    expect(list.output).toEqual(["ls: cannot open directory '/drop': Permission denied"])
  })
  it('lets r without x list names, but not open files', () => {
    const dirs = [ROOT, node('names', 'root', 'root', 0o744)]
    const file = node('note.txt', 'ben', 'ben', 0o644)
    const list = evaluate(scenario({ dirs, file, action: 'list' }))
    expect(list.ok).toBe(true)
    expect(list.remark).toMatch(/question marks/)
    expect(evaluate(scenario({ dirs, file, action: 'read' })).ok).toBe(false)
    expect(evaluate(scenario({ dirs, file, action: 'cd' })).output).toEqual([
      'bash: cd: /names: Permission denied',
    ])
  })
  it('reports a blocked parent of a listed directory as "cannot access"', () => {
    const dirs = [ROOT, node('team', 'root', 'devs', 0o750), node('docs', 'root', 'devs', 0o755)]
    expect(evaluate(scenario({ dirs, action: 'list' })).output).toEqual([
      "ls: cannot access '/team/docs': Permission denied",
    ])
  })
})

describe('scripts need r and x (Lesson 3.4)', () => {
  it('denies a --x------ script when the interpreter tries to read it', () => {
    const v = evaluate(scenario({ file: node('fo.sh', 'asha', 'asha', 0o100) }))
    expect(v.checks[v.deciding!]!.id).toBe('script-r')
    expect(v.outputExact).toBe(false)
  })
  it('runs with bash fo.sh when only r is set, even on noexec', () => {
    const v = evaluate(scenario({ action: 'bash', file: node('fo.sh', 'asha', 'asha', 0o644), noexec: true }))
    expect(v.ok).toBe(true)
    expect(v.output).toEqual(['hello'])
  })
  it('runs ./fo.sh when everything is in order', () => {
    expect(evaluate(scenario({})).output).toEqual(['hello'])
  })
})

describe('deleting depends on the directory', () => {
  it('lets a user delete a read-only file in a directory they can write (rm asks first)', () => {
    const v = evaluate(preset('delete-readonly'))
    expect(v.ok).toBe(true)
    expect(v.output).toEqual(["rm: remove write-protected regular file 'report.txt'? y"])
  })
  it('refuses to delete a writable file in a directory you cannot write', () => {
    const dirs = [ROOT, node('srv', 'root', 'root', 0o755)]
    const v = evaluate(scenario({ dirs, action: 'delete', file: node('fo.sh', 'asha', 'asha', 0o666) }))
    expect(v.checks[v.deciding!]!.id).toBe('dir-wx')
    expect(v.output).toEqual(["rm: cannot remove 'fo.sh': Permission denied"])
  })
  it('enforces the sticky bit with "Operation not permitted"', () => {
    const v = evaluate(preset('sticky'))
    expect(v.checks[v.deciding!]!.id).toBe('sticky')
    expect(v.output).toEqual(["rm: cannot remove 'report.txt': Operation not permitted"])
    // The file's owner may delete it
    expect(evaluate({ ...preset('sticky'), user: 'ben' }).ok).toBe(true)
    // So may root
    expect(evaluate({ ...preset('sticky'), user: 'root' }).ok).toBe(true)
  })
  it('needs w and x on the directory to create a file', () => {
    const dirs = [ROOT, node('srv', 'root', 'root', 0o755)]
    expect(evaluate(scenario({ dirs, action: 'create' })).output).toEqual([
      "touch: cannot touch 'new.txt': Permission denied",
    ])
  })
})

describe('Lesson 4.3 scenarios', () => {
  it('scenario 5: the owner with r-- cannot write even though the group has rwx', () => {
    const v = evaluate(preset('owner-no-fallback'))
    expect(v.ok).toBe(false)
    expect(v.checks[v.deciding!]!.detail).toMatch(/never falls back/)
    expect(v.output).toEqual(['bash: notes.txt: Permission denied'])
  })
  it('scenario 4: the ACL mask limits a named user; raising it fixes the write', () => {
    const v = evaluate(preset('acl-mask'))
    expect(v.ok).toBe(false)
    expect(v.checks[v.deciding!]!.fix).toMatch(/setfacl -m m::rw/)
    const fixed = { ...preset('acl-mask'), file: { ...preset('acl-mask').file, mode: 0o660 } }
    expect(evaluate(fixed).ok).toBe(true)
  })
})

describe('case study 2: four engineers, four causes', () => {
  it('Ana: no execute bit', () => {
    const v = evaluate(preset('ana'))
    expect(v.checks[v.deciding!]!.id).toBe('file-x')
    expect(v.output).toEqual(['bash: ./fo.sh: Permission denied'])
    expect(evaluate({ ...preset('ana'), action: 'bash' }).ok).toBe(true)
    expect(evaluate({ ...preset('ana'), file: { ...preset('ana').file, mode: 0o744 } }).ok).toBe(true)
  })

  it('Ben: /tmp mounted noexec', () => {
    const v = evaluate(preset('ben'))
    expect(v.checks[v.deciding!]!.id).toBe('noexec')
    expect(v.output).toEqual(['bash: ./fo.sh: Permission denied'])
    expect(evaluate({ ...preset('ben'), action: 'bash' }).ok).toBe(true)
  })

  it('Chen: no x on /srv/team, because the session lacks the devs group', () => {
    const v = evaluate(preset('chen'))
    expect(v.checks[v.deciding!]!.id).toBe('traverse-2')
    expect(v.checks[v.deciding!]!.fix).toMatch(/newgrp devs/)
    expect(v.output).toEqual(['bash: ./fo.sh: Permission denied'])
    expect(evaluate({ ...preset('chen'), devs: 'yes' }).ok).toBe(true)
  })

  it('Dev: CRLF line endings give "bad interpreter", not a permission error', () => {
    const v = evaluate(preset('dev'))
    expect(v.checks[v.deciding!]!).toMatchObject({ id: 'shebang', notPermission: true })
    expect(v.output).toEqual(['bash: ./fo.sh: /bin/bash^M: bad interpreter: No such file or directory'])
  })
})
