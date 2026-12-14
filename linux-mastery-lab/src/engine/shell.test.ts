// Shell behaviour: expansion, quoting, redirection, pipes, builtins, scripts and exec errors.
import { describe, expect, it } from 'vitest'
import { createBaseMachine } from './image'
import { LabBuilderImpl } from './builder'
import { stripAnsi } from './util'
import type { LabBuilder } from './lab-api'

function machine(extra?: (b: LabBuilder) => void) {
  const m = createBaseMachine('lab')
  const b = new LabBuilderImpl(m)
  b.user('learner', { groups: ['adm', 'sudo'] })
  extra?.(b)
  b.login('learner')
  const run = (line: string) => stripAnsi(m.run(line).output)
  return { m, run }
}

describe('expansion', () => {
  it('expands variables, braces, defaults and special parameters', () => {
    const { run, m } = machine()
    expect(run('X=world; echo hello $X ${X}s')).toBe('hello world worlds\n')
    expect(run('echo ${NOPE:-fallback} ${#X}')).toBe('fallback 5\n')
    expect(run('false; echo $?')).toBe('1\n')
    expect(run('echo $$')).toBe(`${m.top().pid}\n`)
    expect(run('echo {a,b}.txt pre{1..3}')).toBe('a.txt b.txt pre1 pre2 pre3\n')
  })

  it('keeps quoting rules: single quotes are literal, double quotes expand', () => {
    const { run } = machine()
    expect(run('X=1; echo \'$X\' "$X" \\$X')).toBe('$X 1 $X\n')
    expect(run('echo "a   b"   c')).toBe('a   b c\n')
  })

  it('splits unquoted expansions and drops empty ones', () => {
    const { run } = machine()
    expect(run('X="1   2"; printf "[%s]" $X; echo')).toBe('[1][2]\n')
    expect(run('printf "[%s]" "$EMPTY" $EMPTY; echo')).toBe('[]\n')
  })

  it('expands ~ and globs against the filesystem, leaving unmatched patterns as typed', () => {
    const { run } = machine()
    run('touch a.log b.log c.txt .hidden.log')
    expect(run('echo *.log')).toBe('a.log b.log\n')
    expect(run('echo ~/?.txt')).toBe('/home/learner/c.txt\n')
    expect(run('echo "*.log" *.none')).toBe('*.log *.none\n')
    expect(run('echo [ab].log')).toBe('a.log b.log\n')
  })

  it('runs command substitution in a subshell', () => {
    const { run } = machine()
    expect(run('echo "me: $(whoami)"')).toBe('me: learner\n')
    expect(run('cd /tmp; X=$(cd /; pwd); echo $X $PWD')).toBe('/ /tmp\n')
  })

  it('supports substrings, prefix/suffix removal and replacement', () => {
    const { run } = machine()
    expect(run('F=/var/log/app.tar.gz; echo ${F##*/} ${F%.*} ${F%%.*} ${F#*/}')).toBe(
      'app.tar.gz /var/log/app.tar /var/log/app var/log/app.tar.gz\n',
    )
    expect(run('F=/var/log/app.tar.gz; echo ${F/log/LOG} ${F//a/A} ${F:5} ${F:0:4} ${F: -6}')).toBe(
      '/var/LOG/app.tar.gz /vAr/log/App.tAr.gz log/app.tar.gz /var tar.gz\n',
    )
  })

  it('a glob ending in / matches directories only', () => {
    const { run } = machine()
    run('mkdir -p g/a g/b; touch g/f')
    expect(run('echo g/*/')).toBe('g/a/ g/b/\n')
  })

  it('reports ${VAR:?} errors like bash', () => {
    const { run } = machine()
    expect(run('rm -rf "${DIR:?}/"')).toBe('bash: DIR: parameter null or not set\n')
  })
})

describe('redirection and pipes', () => {
  it('overwrites, appends, and separates stdout from stderr', () => {
    const { run } = machine()
    run('echo one > f; echo two >> f')
    expect(run('cat f')).toBe('one\ntwo\n')
    run('ls /nonexistent > out.txt 2> err.txt')
    expect(run('cat out.txt')).toBe('')
    expect(run('cat err.txt')).toBe("ls: cannot access '/nonexistent': No such file or directory\n")
    run('ls /nonexistent /etc/hostname > both.txt 2>&1')
    expect(run('cat both.txt')).toBe(
      "ls: cannot access '/nonexistent': No such file or directory\n/etc/hostname\n",
    )
  })

  it('reads stdin from files and here-strings, and pipes only stdout', () => {
    const { run } = machine()
    run('printf "b\\na\\nb\\n" > l')
    expect(run('sort < l | uniq -c')).toBe('      1 a\n      2 b\n')
    expect(run('tr a-z A-Z <<< hello')).toBe('HELLO\n')
    expect(run('ls /nope | wc -l')).toBe("ls: cannot access '/nope': No such file or directory\n0\n")
  })

  it('opens redirections as the calling user, even before sudo', () => {
    const { run } = machine()
    expect(run('sudo echo x > /root/file')).toBe('bash: /root/file: Permission denied\n')
    expect(run('echo x | sudo tee /root/file')).toBe('x\n')
  })

  it('reports redirection errors', () => {
    const { run } = machine()
    expect(run('echo x > /nodir/f')).toBe('bash: /nodir/f: No such file or directory\n')
    expect(run('echo x > /etc')).toBe('bash: /etc: Is a directory\n')
    expect(run('cat < missing')).toBe('bash: missing: No such file or directory\n')
  })
})

describe('builtins', () => {
  it('cd keeps PWD and OLDPWD and reports errors', () => {
    const { run } = machine()
    expect(run('cd /etc; pwd')).toBe('/etc\n')
    expect(run('cd -')).toBe('/home/learner\n')
    expect(run('cd nowhere')).toBe('bash: cd: nowhere: No such file or directory\n')
    expect(run('cd /etc/hostname')).toBe('bash: cd: /etc/hostname: Not a directory\n')
    expect(run('cd /root')).toBe('bash: cd: /root: Permission denied\n')
    expect(run('cd a b')).toBe('bash: cd: too many arguments\n')
  })

  it('cd follows symlinks logically', () => {
    const { run } = machine()
    run('ln -s /usr/share link')
    expect(run('cd link; pwd; pwd -P')).toBe('/home/learner/link\n/usr/share\n')
  })

  it('export passes variables to children, plain assignment does not', () => {
    const { run } = machine()
    expect(run("GREETING=hello; bash -c 'echo [$GREETING]'")).toBe('[]\n')
    expect(run("export GREETING; bash -c 'echo [$GREETING]'")).toBe('[hello]\n')
    expect(run("bash -c 'GREETING=bye; echo $GREETING'; echo $GREETING")).toBe('bye\nhello\n')
    expect(run('export 1x=3')).toBe("bash: export: `1x=3': not a valid identifier\n")
    expect(run('ONE=1 env | grep ^ONE=')).toBe('ONE=1\n')
  })

  it('type, command -v and which describe how names resolve', () => {
    const { run } = machine()
    expect(run('type cd')).toBe('cd is a shell builtin\n')
    expect(run('type ls')).toBe("ls is aliased to `ls --color=auto'\n")
    expect(run('type -a cat')).toBe('cat is /usr/bin/cat\ncat is /bin/cat\n')
    expect(run('command -v cat')).toBe('/usr/bin/cat\n')
    expect(run('which cat')).toBe('/usr/bin/cat\n')
    expect(run('type nosuch')).toBe('bash: type: nosuch: not found\n')
    run('cat /dev/null')
    expect(run('type cat')).toBe('cat is hashed (/usr/bin/cat)\n')
  })

  it('kill builtin errors and signal list', () => {
    const { run } = machine()
    expect(run('kill 123')).toBe('bash: kill: (123) - No such process\n')
    expect(run('kill 1')).toBe('bash: kill: (1) - Operation not permitted\n')
    expect(run('kill -FOO 1')).toBe('bash: kill: FOO: invalid signal specification\n')
    expect(run('kill abc')).toBe('bash: kill: abc: arguments must be process or job IDs\n')
    expect(run('kill -l 9')).toBe('KILL\n')
    expect(run('kill -l').split('\n')[0]).toBe(' 1) SIGHUP\t 2) SIGINT\t 3) SIGQUIT\t 4) SIGILL\t 5) SIGTRAP')
  })

  it('time runs the command and prints the timing summary on stderr', () => {
    const { run } = machine()
    expect(run('time echo hi')).toBe('hi\n\nreal\t0m0.003s\nuser\t0m0.001s\nsys\t0m0.002s\n')
    expect(run('type time')).toBe('time is a shell keyword\n')
  })

  it('init ignores signals it has no handler for', () => {
    const { run, m } = machine()
    run('sudo kill -9 1')
    expect(m.proc(1)?.alive).toBe(true)
  })

  it('history numbers lines like bash', () => {
    const { run } = machine()
    run('echo a')
    run(' echo hidden')
    expect(run('history')).toBe('    1  echo a\n    2  history\n')
  })

  it('test and [ evaluate files and strings', () => {
    const { run } = machine()
    expect(run('[ -d /etc ] && echo dir')).toBe('dir\n')
    expect(run('[ -f /etc ] || echo notfile')).toBe('notfile\n')
    expect(run('test a = a; echo $?')).toBe('0\n')
    expect(run('[ 1 -lt 2 ]; echo $?')).toBe('0\n')
    expect(run('[ -d /etc')).toBe("bash: [: missing `]'\n")
  })

  it('runs if and for compound commands', () => {
    const { run } = machine()
    expect(run('for f in a b; do echo item $f; done')).toBe('item a\nitem b\n')
    expect(run('if grep -q root /etc/passwd; then echo found; else echo missing; fi')).toBe('found\n')
  })

  it('background jobs report their job number and completion', () => {
    const { run } = machine()
    const start = run('sleep 30 &')
    expect(start).toMatch(/^\[1\] \d+\n$/)
    expect(run('jobs')).toBe('[1]+  Running                 sleep 30 &\n')
    expect(run('kill %1')).toBe('[1]+  Terminated              sleep 30\n')
  })
})

describe('executing files', () => {
  it('distinguishes command not found, missing x and missing files', () => {
    const { run } = machine((b) =>
      b.file('/home/learner/fo.sh', '#!/bin/bash\necho hello\n', { owner: 'learner', mode: 0o644 }),
    )
    expect(run('foo')).toBe('bash: foo: command not found\n')
    expect(run('fo.sh')).toBe('bash: fo.sh: command not found\n')
    expect(run('./fo.sh')).toBe('bash: ./fo.sh: Permission denied\n')
    expect(run('bash fo.sh')).toBe('hello\n')
    expect(run('chmod +x fo.sh; ./fo.sh')).toBe('hello\n')
    expect(run('./missing.sh')).toBe('bash: ./missing.sh: No such file or directory\n')
    expect(run('/etc')).toBe('bash: /etc: Is a directory\n')
  })

  it('reports CRLF shebangs as bad interpreters', () => {
    const { run } = machine((b) =>
      b.file('/home/learner/fo.sh', '#!/bin/bash\r\necho hello\r\n', { owner: 'learner', mode: 0o755 }),
    )
    expect(run('./fo.sh')).toBe('bash: ./fo.sh: /bin/bash^M: bad interpreter: No such file or directory\n')
    expect(run('file fo.sh')).toBe(
      'fo.sh: Bourne-Again shell script, ASCII text executable, with CRLF line terminators\n',
    )
  })

  it('refuses execution on a noexec mount whatever the mode', () => {
    const { run } = machine((b) => {
      b.mount('/tmp', {
        source: 'tmpfs',
        fstype: 'tmpfs',
        options: 'rw,nosuid,nodev,noexec,relatime',
        sizeBytes: 1024 ** 3,
      })
      b.file('/tmp/fo.sh', '#!/bin/bash\necho hello\n', { owner: 'learner', mode: 0o755 })
    })
    expect(run('/tmp/fo.sh')).toBe('bash: /tmp/fo.sh: Permission denied\n')
    expect(run('bash /tmp/fo.sh')).toBe('hello\n')
  })

  it('needs x on every parent directory', () => {
    const { run } = machine((b) => {
      b.group('devs')
      b.dir('/srv/team', { group: 'devs', mode: 0o750 })
      b.file('/srv/team/fo.sh', '#!/bin/bash\necho hello\n', { mode: 0o755 })
    })
    expect(run('/srv/team/fo.sh')).toBe('bash: /srv/team/fo.sh: Permission denied\n')
    run('sudo usermod -aG devs learner')
    expect(run('/srv/team/fo.sh')).toBe('bash: /srv/team/fo.sh: Permission denied\n')
    run('su - learner')
    expect(run('/srv/team/fo.sh')).toBe('hello\n')
  })

  it('runs scripts in a child shell with positional parameters and line-numbered errors', () => {
    const { run } = machine((b) =>
      b.file(
        '/home/learner/s.sh',
        '#!/bin/bash\necho "$1 and $2 ($#)"\ncd /tmp\nnosuchcmd\nexit 3\necho never\n',
        { owner: 'learner', mode: 0o755 },
      ),
    )
    expect(run('./s.sh a b; echo $?; pwd')).toBe(
      'a and b (2)\n./s.sh: line 4: nosuchcmd: command not found\n3\n/home/learner\n',
    )
  })

  it('sources files into the current shell', () => {
    const { run } = machine((b) =>
      b.file('/home/learner/env.sh', 'export APP=1\ncd /tmp\n', { owner: 'learner' }),
    )
    expect(run('bash env.sh; echo [$APP]')).toBe('[]\n')
    expect(run('source env.sh; echo [$APP]; pwd')).toBe('[1]\n/tmp\n')
  })

  it('looks up PATH left to right and reports a non-executable match as Permission denied', () => {
    const { run } = machine((b) =>
      b.file('/home/learner/bin/tool', '#!/bin/bash\necho tool\n', { owner: 'learner', mode: 0o644 }),
    )
    run('export PATH="$HOME/bin:$PATH"')
    expect(run('tool')).toBe('bash: /home/learner/bin/tool: Permission denied\n')
    run('chmod +x ~/bin/tool')
    expect(run('tool')).toBe('tool\n')
    run('export PATH=/nowhere')
    expect(run('ls')).toBe('bash: ls: command not found\n')
  })
})

describe('sessions', () => {
  it('su - starts a login shell and exit returns', () => {
    const { run, m } = machine((b) => b.user('ravi'))
    run('su - ravi')
    expect(m.prompt()).toMatchObject({ user: 'ravi', cwd: '~' })
    expect(run('whoami')).toBe('ravi\n')
    expect(run('exit')).toBe('logout\n')
    expect(m.prompt().user).toBe('learner')
  })

  it('sudo runs as root with a reset environment and secure_path', () => {
    const { run } = machine()
    expect(run('sudo whoami')).toBe('root\n')
    expect(run('export FOO=1; sudo printenv FOO; echo $?')).toBe('1\n')
    expect(run('sudo printenv SUDO_USER')).toBe('learner\n')
    expect(run('sudo cd /')).toBe('sudo: cd: command not found\n')
    expect(run('sudo nosuch')).toBe('sudo: nosuch: command not found\n')
  })

  it('refuses sudo for users outside the sudo group', () => {
    const { run } = machine((b) => b.user('guest'))
    run('su - guest')
    expect(run('sudo ls')).toBe('guest is not in the sudoers file.  This incident will be reported.\n')
  })
})

describe('completion', () => {
  it('completes commands, paths and systemctl verbs', () => {
    const { m } = machine()
    expect(m.complete('systemc', 7).line).toBe('systemctl ')
    expect(m.complete('ls /et', 6).line).toBe('ls /etc/')
    expect(m.complete('cat /etc/host', 13).candidates).toEqual(['hostname', 'hosts'])
    expect(m.complete('systemctl sta', 13).candidates).toEqual(['start', 'status'])
    expect(m.complete('cd ~/', 5).line).toBe('cd ~/')
  })
})
