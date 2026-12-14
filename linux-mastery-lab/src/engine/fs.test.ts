// Filesystem model: permissions, links, mounts, and coreutils behaviour and wording.
import { describe, expect, it } from 'vitest'
import { createBaseMachine } from './image'
import { LabBuilderImpl } from './builder'
import { createProbe } from './probe'
import { Vfs, newVfsState, ROOT, type Cred } from './vfs'
import { parseChmod } from './commands/fs'
import { stripAnsi } from './util'
import type { LabBuilder } from './lab-api'

function machine(extra?: (b: LabBuilder) => void) {
  const m = createBaseMachine('lab')
  const b = new LabBuilderImpl(m)
  b.user('learner', { groups: ['adm', 'sudo'] })
  b.user('ravi')
  extra?.(b)
  b.login('learner')
  const run = (line: string) => stripAnsi(m.run(line).output)
  return { m, run, p: createProbe(m) }
}

describe('permission checks (one class only)', () => {
  const vfs = new Vfs(newVfsState())
  vfs.newFs({ fstype: 'ext4', source: 'x', options: [], sizeBytes: 1e9, devNum: 1 })
  vfs.s.rootDev = 1
  const file = (mode: number, uid: number, gid: number) => {
    const n = vfs.alloc(1, 'file', mode, uid, gid)
    return n
  }
  const alice: Cred = { uid: 1000, gid: 1000, groups: [1000, 50] }

  it('uses the owner bits for the owner, even when group or other bits are more generous', () => {
    expect(vfs.can(alice, file(0o077, 1000, 50), 4)).toBe(false)
  })
  it('uses the group bits for members', () => {
    expect(vfs.can(alice, file(0o640, 0, 50), 4)).toBe(true)
    expect(vfs.can(alice, file(0o640, 0, 50), 2)).toBe(false)
  })
  it('falls to other for everyone else', () => {
    expect(vfs.can(alice, file(0o604, 0, 0), 4)).toBe(true)
    expect(vfs.can(alice, file(0o640, 0, 0), 4)).toBe(false)
  })
  it('lets root read and write anything but execute only with some x bit', () => {
    expect(vfs.can(ROOT, file(0o000, 1000, 1000), 6)).toBe(true)
    expect(vfs.can(ROOT, file(0o644, 1000, 1000), 1)).toBe(false)
    expect(vfs.can(ROOT, file(0o744, 1000, 1000), 1)).toBe(true)
  })
})

describe('chmod modes', () => {
  it('parses octal and symbolic modes, applying the umask when no "who" is given', () => {
    expect(parseChmod('755', 0o644, false, 0o022)).toBe(0o755)
    expect(parseChmod('u+x', 0o644, false, 0o022)).toBe(0o744)
    expect(parseChmod('+x', 0o644, false, 0o022)).toBe(0o755)
    expect(parseChmod('+w', 0o444, false, 0o022)).toBe(0o644)
    expect(parseChmod('g+s,o-rwx', 0o775, true, 0o022)).toBe(0o2770)
    expect(parseChmod('a=r', 0o777, false, 0o022)).toBe(0o444)
    expect(parseChmod('u=rwx,go=', 0o644, false, 0o022)).toBe(0o700)
    expect(parseChmod('bogus', 0o644, false, 0o022)).toBeNull()
  })
  it('keeps a directory’s setgid bit with short numeric modes, as coreutils does', () => {
    expect(parseChmod('770', 0o2770, true, 0o022)).toBe(0o2770)
    expect(parseChmod('00770', 0o2770, true, 0o022)).toBe(0o770)
    expect(parseChmod('2770', 0o755, true, 0o022)).toBe(0o2770)
  })
})

describe('coreutils messages', () => {
  it('cat, ls, rm, rmdir and mkdir errors', () => {
    const { run } = machine()
    run('mkdir d; touch d/x')
    expect(run('cat nope')).toBe('cat: nope: No such file or directory\n')
    expect(run('cat d')).toBe('cat: d: Is a directory\n')
    expect(run('cat /etc/shadow')).toBe('cat: /etc/shadow: Permission denied\n')
    expect(run('ls nope')).toBe("ls: cannot access 'nope': No such file or directory\n")
    expect(run('ls /root')).toBe("ls: cannot open directory '/root': Permission denied\n")
    expect(run('rm nope')).toBe("rm: cannot remove 'nope': No such file or directory\n")
    expect(run('rm d')).toBe("rm: cannot remove 'd': Is a directory\n")
    expect(run('rmdir d')).toBe("rmdir: failed to remove 'd': Directory not empty\n")
    expect(run('mkdir d')).toBe('mkdir: cannot create directory ‘d’: File exists\n')
    expect(run('mkdir a/b')).toBe('mkdir: cannot create directory ‘a/b’: No such file or directory\n')
    expect(run('mkdir -p a/b && ls a')).toBe('b\n')
    expect(run('rm -f nope; echo $?')).toBe('0\n')
    expect(run('rm -r d; ls')).toBe('a\n')
  })

  it('touch, chmod, chown and chgrp refusals', () => {
    const { run } = machine()
    expect(run('touch /etc/new')).toBe("touch: cannot touch '/etc/new': Permission denied\n")
    expect(run('chmod 777 /etc/hostname')).toBe(
      "chmod: changing permissions of '/etc/hostname': Operation not permitted\n",
    )
    expect(run('chmod abc x')).toBe("chmod: invalid mode: ‘abc’\nTry 'chmod --help' for more information.\n")
    expect(run('chmod 644 nope')).toBe("chmod: cannot access 'nope': No such file or directory\n")
    run('touch f')
    expect(run('chown ravi f')).toBe("chown: changing ownership of 'f': Operation not permitted\n")
    expect(run('chown nobodyhere f')).toBe('chown: invalid user: ‘nobodyhere’\n')
    expect(run('chgrp sudo f; ls -l f')).toMatch(/^-rw-r--r-- 1 learner sudo /)
    expect(run('chgrp ravi f')).toBe("chgrp: changing group of 'f': Operation not permitted\n")
  })

  it('ln errors: existing names and cross-device hard links', () => {
    const { run } = machine((b) =>
      b.mount('/mnt/usb', {
        source: '/dev/sdb1',
        fstype: 'ext4',
        options: 'rw,relatime',
        sizeBytes: 1024 ** 3,
      }),
    )
    run('touch a b; sudo chmod 777 /mnt/usb')
    expect(run('ln -s a b')).toBe("ln: failed to create symbolic link 'b': File exists\n")
    expect(run('ln a b')).toBe("ln: failed to create hard link 'b': File exists\n")
    expect(run('ln a /mnt/usb/b')).toBe(
      "ln: failed to create hard link '/mnt/usb/b' => 'a': Invalid cross-device link\n",
    )
    expect(run('ln -s ~/a /mnt/usb/b; cat /mnt/usb/b; echo $?')).toBe('0\n')
    expect(run('mkdir d; ln d dd')).toBe('ln: d: hard link not allowed for directory\n')
    expect(run('ln nope x')).toBe("ln: failed to access 'nope': No such file or directory\n")
  })

  it('cp and mv', () => {
    const { run, p } = machine()
    run('echo data > a')
    const ino = p.stat('/home/learner/a')?.id
    run('mv a b')
    expect(p.stat('/home/learner/b')?.id).toBe(ino)
    run('cp b c')
    expect(p.stat('/home/learner/c')?.id).not.toBe(ino)
    expect(run('cp nope x')).toBe("cp: cannot stat 'nope': No such file or directory\n")
    expect(run('mkdir d; cp d e')).toBe("cp: -r not specified; omitting directory 'd'\n")
    expect(run('mv nope x')).toBe("mv: cannot stat 'nope': No such file or directory\n")
  })

  it('head, tail, wc, grep, sort and stat errors', () => {
    const { run } = machine()
    expect(run('head nope')).toBe("head: cannot open 'nope' for reading: No such file or directory\n")
    expect(run('tail nope')).toBe("tail: cannot open 'nope' for reading: No such file or directory\n")
    expect(run('wc nope')).toBe('wc: nope: No such file or directory\n')
    expect(run('grep x nope')).toBe('grep: nope: No such file or directory\n')
    expect(run('grep x /etc')).toBe('grep: /etc: Is a directory\n')
    expect(run('sort nope')).toBe('sort: cannot read: nope: No such file or directory\n')
    expect(run('stat nope')).toBe("stat: cannot statx 'nope': No such file or directory\n")
    expect(run('find nope')).toBe('find: ‘nope’: No such file or directory\n')
  })
})

describe('links', () => {
  it('a hard link shares the inode and survives deleting the original; a symlink dangles', () => {
    const { run, p } = machine()
    run('echo hello > a.txt; ln a.txt hard.txt; ln -s a.txt soft.txt')
    expect(p.lstat('/home/learner/hard.txt')?.nlink).toBe(2)
    expect(p.lstat('/home/learner/soft.txt')).toMatchObject({ type: 'symlink', size: 5 })
    run('rm a.txt')
    expect(run('cat hard.txt')).toBe('hello\n')
    expect(run('cat soft.txt')).toBe('cat: soft.txt: No such file or directory\n')
    expect(p.lstat('/home/learner/hard.txt')?.nlink).toBe(1)
  })

  it('relative symlinks resolve from the link’s directory', () => {
    const { run } = machine()
    run('mkdir sub; echo x > target; ln -s ../target sub/rel')
    expect(run('cat sub/rel')).toBe('x\n')
    run('mv sub/rel .')
    expect(run('cat rel')).toBe('cat: rel: No such file or directory\n')
  })

  it('readlink -f follows a dangling link to the path it names', () => {
    const { run } = machine()
    run('ln -s /nonexistent dangling')
    expect(run('readlink dangling; readlink -f dangling; realpath /bin/ls')).toBe(
      '/nonexistent\n/nonexistent\n/usr/bin/ls\n',
    )
  })

  it('symlink loops fail with ELOOP', () => {
    const { run } = machine()
    run('ln -s b a; ln -s a b')
    expect(run('cat a')).toBe('cat: a: Too many levels of symbolic links\n')
  })

  it('ls -li shows inode numbers, link counts and targets', () => {
    const { run } = machine()
    run('touch f; ln f g; ln -s f s')
    const lines = run('ls -li').trim().split('\n')
    expect(lines[0]).toBe('total 0')
    const [f, g] = [lines[1] as string, lines[2] as string]
    expect(f.split(' ')[0]).toBe(g.split(' ')[0])
    expect(lines[3]).toMatch(/ s -> f$/)
  })
})

describe('directories: deletion, sticky bit, setgid', () => {
  it('deleting needs write and execute on the directory, not on the file', () => {
    const { run } = machine((b) => b.file('/home/learner/ro.txt', 'x', { owner: 'learner', mode: 0o444 }))
    expect(run('rm -f ro.txt; ls ro.txt')).toBe("ls: cannot access 'ro.txt': No such file or directory\n")
    expect(run('rm /etc/hostname')).toBe("rm: cannot remove '/etc/hostname': Permission denied\n")
  })

  it('the sticky bit on /tmp stops users deleting each other’s files', () => {
    const { run } = machine((b) => b.file('/tmp/ravis.txt', 'r', { owner: 'ravi', mode: 0o666 }))
    expect(run('rm /tmp/ravis.txt')).toBe("rm: cannot remove '/tmp/ravis.txt': Operation not permitted\n")
    expect(run('echo more >> /tmp/ravis.txt; cat /tmp/ravis.txt')).toBe('rmore\n')
  })

  it('new files inherit the group of a setgid directory', () => {
    const { run, p } = machine((b) => b.group('team', { members: ['learner'] }))
    run(
      'sudo mkdir /srv/t; sudo chgrp team /srv/t; sudo chmod 2775 /srv/t; sudo touch /srv/t/f; sudo mkdir /srv/t/sub',
    )
    expect(p.stat('/srv/t/f')?.group).toBe('team')
    expect(p.stat('/srv/t/sub')).toMatchObject({ group: 'team', mode: 0o2755 })
  })
})

describe('disk usage', () => {
  it('df and du agree that truncating an open file frees space, but rm does not', () => {
    const { run, m, p } = machine((b) => {
      b.blob('/var/log/big.log', 2 * 1024 ** 3, { owner: 'learner' })
      b.process({ pid: 4000, command: 'app', user: 'learner', openFiles: ['/var/log/big.log'] })
    })
    const before = p.usage('/')?.usedBytes ?? 0
    run('sudo rm /var/log/big.log')
    expect(p.usage('/')?.usedBytes).toBe(before)
    expect(p.deletedOpenFiles()).toEqual(['/var/log/big.log'])
    expect(run('sudo lsof +L1')).toMatch(/\/var\/log\/big\.log \(deleted\)/)
    m.run('kill 4000')
    expect(p.usage('/')?.usedBytes).toBeLessThan(before - 2 * 1024 ** 3 + 1)
  })

  it('df -h and du -sh print GNU columns', () => {
    const { run } = machine()
    expect(run('df -h /').split('\n')[0]).toBe('Filesystem      Size  Used Avail Use% Mounted on')
    expect(run('df /').split('\n')[0]).toBe('Filesystem     1K-blocks    Used Available Use% Mounted on')
    expect(run('mkdir x; echo hi > x/f; du -sh x')).toBe('8.0K\tx\n')
  })
})
