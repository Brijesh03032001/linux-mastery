// Happy paths and output formats of the modelled programs.
import { describe, expect, it } from 'vitest'
import { createBaseMachine } from './image'
import { LabBuilderImpl } from './builder'
import { createProbe } from './probe'
import { randomart } from './commands/services'
import { stripAnsi } from './util'
import type { LabBuilder } from './lab-api'

function machine(extra?: (b: LabBuilder) => void) {
  const m = createBaseMachine('web1')
  const b = new LabBuilderImpl(m)
  b.user('learner', { groups: ['adm', 'sudo'] })
  extra?.(b)
  b.login('learner')
  const run = (line: string) => stripAnsi(m.run(line).output)
  return { m, run, p: createProbe(m) }
}

describe('files and text', () => {
  it('ls -l lays out columns like GNU ls', () => {
    const { run, m } = machine()
    run('echo hello > f; mkdir d; ln -s f s')
    expect(run('ls -l')).toBe(
      'total 8\ndrwxr-xr-x 2 learner learner 4096 Dec 14 09:00 d\n-rw-r--r-- 1 learner learner    6 Dec 14 09:00 f\nlrwxrwxrwx 1 learner learner    1 Dec 14 09:00 s -> f\n',
    )
    expect(run('ls -ld d')).toBe('drwxr-xr-x 2 learner learner 4096 Dec 14 09:00 d\n')
    expect(run('ls -a')).toBe('.  ..  .bash_logout  .bashrc  .profile  d  f  s\n')
    m.s.cols = 30
    expect(run('ls -a')).toBe('.   .bash_logout  .profile  f\n..  .bashrc       d         s\n')
    expect(run('ls | cat')).toBe('d\nf\ns\n')
    expect(run('ls -F')).toBe('d/  f  s@\n')
  })

  it('stat prints the coreutils layout', () => {
    const { run, p } = machine()
    run('echo hello > f')
    const ino = p.stat('/home/learner/f')?.ino
    expect(run('stat f').split('\n').slice(0, 4)).toEqual([
      '  File: f',
      '  Size: 6         \tBlocks: 8          IO Block: 4096   regular file',
      `Device: 801h/2049d\tInode: ${String(ino).padEnd(11)} Links: 1`,
      'Access: (0644/-rw-r--r--)  Uid: ( 1000/ learner)   Gid: ( 1000/ learner)',
    ])
    expect(run("stat -c '%a %U:%G %n' f")).toBe('644 learner:learner f\n')
  })

  it('head, tail, wc, cut, sort, uniq, tr and grep', () => {
    const { run } = machine()
    run('printf "c 3\\na 1\\nb 2\\na 1\\n" > t')
    expect(run('head -n 2 t')).toBe('c 3\na 1\n')
    expect(run('tail -1 t')).toBe('a 1\n')
    expect(run('wc -l t')).toBe('4 t\n')
    expect(run('wc t')).toBe(' 4  8 16 t\n')
    expect(run('cut -d" " -f2 t | sort -n | uniq -c')).toBe('      2 1\n      1 2\n      1 3\n')
    expect(run('sort -u t')).toBe('a 1\nb 2\nc 3\n')
    expect(run('sort -k2 -rn t | head -1')).toBe('c 3\n')
    expect(run('echo Hello | tr a-z A-Z')).toBe('HELLO\n')
    expect(run('printf "a\\r\\n" | tr -d "\\r" | od -c')).toBe('0000000   a  \\n\n0000002\n')
    expect(run('grep -n a t')).toBe('2:a 1\n4:a 1\n')
    expect(run('grep -c A t; grep -ic A t')).toBe('0\n2\n')
    expect(run('grep -v a t')).toBe('c 3\nb 2\n')
    expect(run('grep -l a t /etc/hostname')).toBe('t\n')
    expect(run('echo a.c abc | grep -oF a.c')).toBe('a.c\n')
    expect(run('echo "a.b axb" | grep -oE "a.b"')).toBe('a.b\naxb\n')
  })

  it('sed substitutes, and sed -i replaces the file (and a symlink) with a new inode', () => {
    const { run, p } = machine()
    run('echo "listn 80;" > conf; ln -s conf link')
    expect(run('sed "s/listn/listen/" conf')).toBe('listen 80;\n')
    run('sed -i "s/listn/listen/" link')
    expect(p.lstat('/home/learner/link')?.type).toBe('file')
    expect(run('cat conf')).toBe('listn 80;\n')
    run("printf 'a\\r\\nb\\r\\n' > crlf; sed -i 's/\\r$//' crlf")
    expect(p.read('/home/learner/crlf')).toBe('a\nb\n')
  })

  it('awk prints fields', () => {
    const { run } = machine()
    expect(run("echo 'a b c' | awk '{print $2, $1}'")).toBe('b a\n')
    expect(run("awk -F: '$3 == 0 {print $1}' /etc/passwd")).toBe('root\n')
  })

  it('find selects by name, type, perm and size, and runs -exec', () => {
    const { run } = machine()
    run('mkdir -p d/e; touch d/a.log d/e/z.log d/b.txt; chmod 755 d/b.txt')
    // like GNU find, entries come in directory order (here: creation order), not sorted
    expect(run("find d -name '*.log' | sort")).toBe('d/a.log\nd/e/z.log\n')
    expect(run('find d -type d')).toBe('d\nd/e\n')
    expect(run('find d -perm -u+x -type f')).toBe('d/b.txt\n')
    expect(run("find d -name '*.log' -exec echo found {} \\; | sort")).toBe(
      'found d/a.log\nfound d/e/z.log\n',
    )
    expect(run('find /root 2>&1')).toBe('/root\nfind: \u2018/root\u2019: Permission denied\n')
  })

  it('file recognises scripts, text, links and directories', () => {
    const { run } = machine()
    run('printf "#!/bin/bash\\necho hi\\n" > s.sh; echo text > t.txt; ln -s t.txt l; mkdir d; touch e')
    expect(run('file s.sh t.txt l d e')).toBe(
      's.sh:  Bourne-Again shell script, ASCII text executable\nt.txt: ASCII text\nl:     symbolic link to t.txt\nd:     directory\ne:     empty\n',
    )
  })

  it('namei -l shows every component, findmnt -T the mount', () => {
    const { run } = machine()
    expect(run('namei -l /etc/hostname')).toBe(
      'f: /etc/hostname\ndrwxr-xr-x root root /\ndrwxr-xr-x root root etc\n-rw-r--r-- root root hostname\n',
    )
    expect(run('findmnt -T /run/lock')).toBe(
      'TARGET    SOURCE FSTYPE OPTIONS\n/run/lock tmpfs  tmpfs  rw,nosuid,nodev,noexec,relatime,size=5120k,inode64\n',
    )
  })
})

describe('identity and environment', () => {
  it('id, whoami and groups use the session’s groups; id USER reads the database', () => {
    const { run } = machine((b) => b.group('team'))
    expect(run('id')).toBe('uid=1000(learner) gid=1000(learner) groups=1000(learner),4(adm),27(sudo)\n')
    expect(run('whoami; groups')).toBe('learner\nlearner adm sudo\n')
    run('sudo usermod -aG team learner')
    expect(run('groups')).toBe('learner adm sudo\n')
    expect(run('id learner')).toBe(
      'uid=1000(learner) gid=1000(learner) groups=1000(learner),4(adm),27(sudo),1001(team)\n',
    )
    expect(run('groups learner')).toBe('learner : learner adm sudo team\n')
    expect(run('id ghost')).toBe('id: \u2018ghost\u2019: no such user\n')
  })

  it('useradd, groupadd and usermod need root and report existing names', () => {
    const { run, p } = machine()
    expect(run('groupadd x')).toBe(
      'groupadd: Permission denied.\ngroupadd: cannot lock /etc/group; try again later.\n',
    )
    expect(run('sudo groupadd devs; sudo groupadd devs')).toBe("groupadd: group 'devs' already exists\n")
    expect(run('sudo useradd -m -s /bin/bash -G devs mei; echo $?')).toBe('0\n')
    expect(p.user('mei')?.groups).toContain('devs')
    expect(p.stat('/home/mei')?.mode).toBe(0o750)
    expect(run('sudo usermod -aG nogroupx mei')).toBe("usermod: group 'nogroupx' does not exist\n")
    expect(run('sudo gpasswd -a learner devs')).toBe('Adding user learner to group devs\n')
  })

  it('env and printenv list the environment', () => {
    const { run } = machine()
    expect(run('printenv HOME USER')).toBe('/home/learner\nlearner\n')
    expect(run('env | tail -1')).toBe('_=/usr/bin/env\n')
    expect(run('env -i FOO=1 env')).toBe('FOO=1\n_=/usr/bin/env\n')
    expect(run('printenv NOPE; echo $?')).toBe('1\n')
  })

  it('uname, hostname and date', () => {
    const { run } = machine()
    expect(run('uname -r')).toBe('5.15.0-91-generic\n')
    expect(run('uname -a')).toBe(
      'Linux web1 5.15.0-91-generic #101-Ubuntu SMP Tue Nov 14 13:30:08 UTC 2023 x86_64 x86_64 x86_64 GNU/Linux\n',
    )
    expect(run('hostname')).toBe('web1\n')
    expect(run('hostname other')).toBe('hostname: you must be root to change the host name\n')
    expect(run('date +%F')).toBe('2026-12-14\n')
    expect(run('date')).toMatch(/^Mon Dec 14 09:00:\d\d UTC 2026\n$/)
  })
})

describe('processes', () => {
  it('ps aux and ps -ef headers match procps', () => {
    const { run } = machine()
    expect(run('ps aux').split('\n')[0]).toBe(
      'USER         PID %CPU %MEM    VSZ   RSS TTY      STAT START   TIME COMMAND',
    )
    expect(run('ps -ef').split('\n')[0]).toBe('UID          PID    PPID  C STIME TTY          TIME CMD')
    expect(run('ps -ef').split('\n')[1]).toBe(
      'root           1       0  0 08:13 ?        00:00:03 /sbin/init',
    )
    expect(run('ps').split('\n')[0]).toBe('    PID TTY          TIME CMD')
  })

  it('pgrep, kill and chrt', () => {
    const { run, p } = machine((b) => {
      b.process({ pid: 4242, command: 'loop', user: 'learner' })
    })
    expect(run('pgrep -l loop')).toBe('4242 loop\n')
    expect(run('chrt -p 4242')).toBe(
      "pid 4242's current scheduling policy: SCHED_OTHER\npid 4242's current scheduling priority: 0\n",
    )
    expect(run('chrt -f -p 50 4242')).toBe("chrt: failed to set pid 4242's policy: Operation not permitted\n")
    run('sudo chrt -f -p 50 4242')
    expect(run('chrt -p 4242')).toBe(
      "pid 4242's current scheduling policy: SCHED_FIFO\npid 4242's current scheduling priority: 50\n",
    )
    run('kill -STOP 4242')
    expect(p.processes().find((x) => x.pid === 4242)?.state).toBe('T')
    run('kill -CONT 4242; kill 4242')
    expect(p.processes({ includeDead: true }).find((x) => x.pid === 4242)).toMatchObject({
      alive: false,
      killedBy: 15,
    })
    expect(run('pgrep loop; echo $?')).toBe('1\n')
  })

  it('a program that catches SIGTERM survives it but not SIGKILL', () => {
    const { run, p } = machine((b) => {
      b.process({ pid: 5000, command: 'stubborn', user: 'learner', catches: ['TERM'] })
    })
    run('kill 5000')
    expect(p.processes().some((x) => x.pid === 5000)).toBe(true)
    run('kill -9 5000')
    expect(p.processes().some((x) => x.pid === 5000)).toBe(false)
  })

  it('renice changes priority and reports old and new values', () => {
    const { run } = machine((b) => {
      b.process({ pid: 6000, command: 'enc', user: 'learner' })
    })
    expect(run('renice -n 5 -p 6000')).toBe('6000 (process ID) old priority 0, new priority 5\n')
    expect(run('renice -n 0 -p 6000')).toBe(
      'renice: failed to set priority for 6000 (process ID): Permission denied\n',
    )
  })
})

describe('memory and swap', () => {
  it('free -h, swap creation and /proc/swaps', () => {
    const { run, p } = machine()
    expect(run('free -h').split('\n')[0]).toBe(
      '               total        used        free      shared  buff/cache   available',
    )
    expect(run('free -h').split('\n')[2]).toBe('Swap:             0B          0B          0B')
    expect(
      run('sudo fallocate -l 2G /swapfile; sudo chmod 600 /swapfile; sudo mkswap /swapfile').split('\n')[0],
    ).toBe('Setting up swapspace version 1, size = 2 GiB (2147479552 bytes)')
    expect(run('sudo swapon /swapfile; swapon --show')).toBe(
      'NAME      TYPE SIZE USED PRIO\n/swapfile file   2G   0B   -2\n',
    )
    expect(run('cat /proc/swaps')).toBe(
      'Filename\t\t\t\tType\t\tSize\t\tUsed\t\tPriority\n/swapfile                               file\t\t2097148\t\t0\t\t-2\n',
    )
    expect(p.swaps()).toHaveLength(1)
    expect(run('sudo swapon /swapfile')).toBe('swapon: /swapfile: swapon failed: Device or resource busy\n')
  })

  it('swapon warns about insecure permissions', () => {
    const { run } = machine()
    run('sudo fallocate -l 1G /sw; sudo mkswap /sw')
    expect(run('sudo swapon /sw')).toBe('swapon: /sw: insecure permissions 0644, 0600 suggested.\n')
  })

  it('sysctl and /proc/sys agree', () => {
    const { run } = machine()
    expect(run('sysctl vm.overcommit_memory')).toBe('vm.overcommit_memory = 0\n')
    expect(run('cat /proc/sys/vm/overcommit_memory')).toBe('0\n')
    expect(run('sudo sysctl -w vm.overcommit_memory=2; cat /proc/sys/vm/overcommit_memory')).toBe(
      'vm.overcommit_memory = 2\n2\n',
    )
  })
})

describe('packages', () => {
  it('dpkg and apt answer queries', () => {
    const { run } = machine((b) => b.install('nginx'))
    expect(run('dpkg -S /usr/sbin/nginx')).toBe('nginx-core: /usr/sbin/nginx\n')
    expect(run('dpkg -S /nonexistent')).toBe('dpkg-query: no path found matching pattern /nonexistent\n')
    expect(run('dpkg -l nope')).toBe('dpkg-query: no packages found matching nope\n')
    expect(run('dpkg -l nginx').split('\n')[5]).toMatch(
      /^ii {2}nginx +1\.18\.0-6ubuntu14\.4 +amd64 +small, powerful/,
    )
    expect(run('apt list --installed nginx')).toBe(
      'Listing... Done\nnginx/jammy-updates,jammy-security,now 1.18.0-6ubuntu14.4 amd64 [installed]\n',
    )
    expect(run('apt policy nginx').split('\n').slice(0, 3)).toEqual([
      'nginx:',
      '  Installed: 1.18.0-6ubuntu14.4',
      '  Candidate: 1.18.0-6ubuntu14.4',
    ])
    expect(run('apt install htop').split('\n')[0]).toBe(
      'E: Could not open lock file /var/lib/dpkg/lock-frontend - open (13: Permission denied)',
    )
  })
})

describe('ssh', () => {
  it('ssh-keygen creates keys with the right modes and -R removes one host', () => {
    const { run, p } = machine((b) =>
      b.file('/home/learner/.ssh/known_hosts', 'a.example ssh-ed25519 AAAA1\nb.example ssh-ed25519 AAAA2\n', {
        owner: 'learner',
        mode: 0o644,
      }),
    )
    const out = run('ssh-keygen -t ed25519 -f ~/.ssh/id_ed25519 -N ""')
    expect(out.split('\n').slice(0, 4)).toEqual([
      'Generating public/private ed25519 key pair.',
      'Your identification has been saved in /home/learner/.ssh/id_ed25519',
      'Your public key has been saved in /home/learner/.ssh/id_ed25519.pub',
      'The key fingerprint is:',
    ])
    expect(p.stat('/home/learner/.ssh/id_ed25519')?.mode).toBe(0o600)
    expect(p.read('/home/learner/.ssh/id_ed25519.pub')).toMatch(
      /^ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAI[A-P][A-Za-z0-9+/]{42} learner@web1\n$/,
    )
    expect(run('ssh-keygen -R a.example')).toBe(
      '# Host a.example found: line 1\n/home/learner/.ssh/known_hosts updated.\nOriginal contents retained as /home/learner/.ssh/known_hosts.old\n',
    )
    expect(p.read('/home/learner/.ssh/known_hosts')).toBe('b.example ssh-ed25519 AAAA2\n')
  })

  it('randomart is a 17x9 box with S and E', () => {
    const art = randomart([1, 2, 3, 4, 250, 99], 'ED25519 256').split('\n')
    expect(art[0]).toBe('+--[ED25519 256]--+')
    expect(art[10]).toBe('+----[SHA256]-----+')
    expect(art.slice(1, 10).every((l) => l.length === 19)).toBe(true)
  })
})

describe('fixes from the command-page review', () => {
  it('xargs supports -n, -I, -r and -t like GNU findutils', () => {
    const { run } = machine()
    expect(run("printf 'a b c d\\n' | xargs -n 2 echo")).toBe('a b\nc d\n')
    expect(run("printf 'x\\ny\\n' | xargs -I {} echo item {}")).toBe('item x\nitem y\n')
    expect(run("printf '' | xargs -r echo ran")).toBe('')
    expect(run("printf '' | xargs echo ran")).toBe('ran\n')
    expect(run("printf 'a\\n' | xargs -t echo")).toBe('echo a\na\n')
  })

  it('nice applies the niceness, and only root may lower it', () => {
    const { run } = machine()
    run('nice -n 5 sleep 300 &')
    expect(run('ps -o ni= -C sleep').trim()).toBe('5')
    expect(run('nice -n -5 true')).toBe('nice: cannot set niceness: Permission denied\n')
    expect(run('nice')).toBe('0\n')
  })

  it('dpkg -S matches an absolute path exactly and a bare name as a substring', () => {
    const { run } = machine()
    const exact = run('dpkg -S /usr/bin/ssh')
    expect(exact.trim().split('\n')).toHaveLength(1)
    expect(exact).toMatch(/^[a-z0-9.+-]+: \/usr\/bin\/ssh\n$/)
    expect(run('dpkg -S bin/ssh').split('\n').filter(Boolean).length).toBeGreaterThan(1)
    expect(run('dpkg -S /no/such/file')).toBe('dpkg-query: no path found matching pattern /no/such/file\n')
  })

  it('the log follows the machine hostname', () => {
    const { run } = machine((b) => b.hostname('playground'))
    expect(run('sudo head -n 1 /var/log/syslog')).toMatch(/ playground systemd\[1\]/)
  })
})
