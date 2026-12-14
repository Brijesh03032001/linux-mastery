import { describe, expect, it } from 'vitest'
import {
  clearHash,
  commandVOutput,
  CONTEXTS,
  DEFAULT_PATH,
  ENV_SCRIPTS,
  environmentOf,
  execute,
  expandWord,
  initialLookupShell,
  initialShell,
  moveFile,
  rawWords,
  resolve,
  runCommand,
  runScript,
  setPath,
  splitStatements,
  typeAllOutput,
  typeOutput,
  whichOutput,
} from './model'

const script = (id: string) => runScript(ENV_SCRIPTS.find((s) => s.id === id)!.lines)

describe('environment inheritance (Lesson 3.2 worked example)', () => {
  const steps = script('inherit')

  it('reproduces the lesson’s output line by line', () => {
    expect(steps.map((s) => s.output)).toEqual([[], [''], [], ['hello'], ['bye'], ['hello']])
  })

  it('keeps an unexported variable out of the child’s environment', () => {
    expect(steps[0]!.after.vars.GREETING).toEqual({ value: 'hello', exported: false })
    expect(steps[1]!.child!.received.GREETING).toBeUndefined()
  })

  it('copies exported variables into the child', () => {
    expect(steps[2]!.after.vars.GREETING!.exported).toBe(true)
    expect(steps[3]!.child!.received.GREETING).toBe('hello')
  })

  it('never lets a child’s change flow back to the parent', () => {
    const s = steps[4]!
    expect(s.child!.vars.GREETING!.value).toBe('bye')
    expect(s.child!.changed).toEqual(['GREETING'])
    expect(s.after.vars.GREETING!.value).toBe('hello')
    expect(s.changed).toEqual([])
  })

  it('passes only exported variables: PS1 is a shell variable', () => {
    const env = environmentOf(initialShell())
    expect(env.PS1).toBeUndefined()
    expect(env.HOME).toBe('/home/user')
    expect(env.PATH).toBe(DEFAULT_PATH)
  })

  it('keeps a variable exported when it is reassigned', () => {
    let sh = runCommand(initialShell(), 'export EDITOR=vim').after
    sh = runCommand(sh, 'EDITOR=nano').after
    expect(sh.vars.EDITOR).toEqual({ value: 'nano', exported: true })
  })
})

describe('script versus source', () => {
  const steps = script('source')

  it('runs a script in a child, so its export and cd are lost', () => {
    const run = steps[1]!
    expect(run.child!.kind).toBe('script')
    expect(run.child!.vars.STAGE!.value).toBe('dev')
    expect(run.child!.cwdEnd).toBe('/tmp')
    expect(run.after.vars.STAGE).toBeUndefined()
    expect(steps[2]!.output).toEqual([''])
    expect(steps[3]!.output).toEqual(['/home/user'])
  })

  it('runs a sourced file in the current shell', () => {
    expect(steps[4]!.child).toBeNull()
    expect(steps[4]!.changed).toEqual(expect.arrayContaining(['STAGE', 'cwd']))
    expect(steps[5]!.output).toEqual(['dev'])
    expect(steps[6]!.output).toEqual(['/tmp'])
  })
})

describe('the NAME=value prefix form, printenv and env -i', () => {
  const steps = script('prefix')

  it('shows that printenv only sees exported variables', () => {
    expect(steps[1]!.output).toEqual([])
    expect(steps[3]!.output).toEqual(['blue'])
  })

  it('sets a prefix variable for one command only', () => {
    expect(steps[4]!.output).toEqual(['UTC'])
    expect(steps[4]!.child!.prefix).toEqual({ TZ: 'UTC' })
    expect(steps[4]!.after.vars.TZ).toBeUndefined()
    expect(steps[5]!.output).toEqual([])
  })

  it('runs with an empty environment under env -i', () => {
    expect(steps[6]!.output).toEqual([])
    expect(steps[6]!.child!.received).toEqual({})
  })
})

describe('the tiny shell parser', () => {
  it('splits on ; outside quotes and keeps quoted words whole', () => {
    expect(splitStatements("bash -c 'A=1; echo $A'; echo x")).toEqual(["bash -c 'A=1; echo $A'", 'echo x'])
    expect(rawWords("bash -c 'echo $GREETING'")).toEqual(['bash', '-c', "'echo $GREETING'"])
  })

  it('expands variables outside single quotes only', () => {
    const look = (n: string) => ({ HOME: '/home/user', PATH: '/usr/bin' })[n] ?? ''
    expect(expandWord('"$HOME/bin:$PATH"', look)).toBe('/home/user/bin:/usr/bin')
    expect(expandWord("'$HOME'", look)).toBe('$HOME')
    expect(expandWord('${HOME}', look)).toBe('/home/user')
  })
})

describe('where programs get their environment', () => {
  const ctx = (id: string) => CONTEXTS.find((c) => c.id === id)!
  it('says cron, systemd and sudo do not see a variable exported in ~/.bashrc', () => {
    expect(ctx('cron').seesBashrcExport).toBe('no')
    expect(ctx('systemd').seesBashrcExport).toBe('no')
    expect(ctx('sudo').seesBashrcExport).toBe('no')
    expect(ctx('systemd').howToSet).toContain('Environment=')
    expect(ctx('systemd').howToSet).toContain('EnvironmentFile=')
  })
  it('says a terminal and a script started from it do', () => {
    expect(ctx('terminal').seesBashrcExport).toBe('yes')
    expect(ctx('script').seesBashrcExport).toBe('yes')
  })
})

describe('command lookup order (Lesson 3.3)', () => {
  const sh = initialLookupShell()

  it('expands an alias, then finds the program in PATH, left to right', () => {
    const r = resolve(sh, 'ls')
    expect(r.aliasChain).toEqual([{ name: 'ls', value: 'ls --color=auto' }])
    expect(r.kind).toBe('file')
    expect(r.path).toBe('/usr/bin/ls')
    const path = r.checks.filter((c) => c.stage === 'path').map((c) => c.dir)
    expect(path).toEqual(['/usr/local/sbin', '/usr/local/bin', '/usr/sbin', '/usr/bin'])
  })

  it('re-checks the first word of an alias but never expands the same alias twice', () => {
    const r = resolve(sh, 'll')
    expect(r.aliasChain.map((a) => a.name)).toEqual(['ll', 'ls'])
    expect(r.expanded).toBe('ls --color=auto -alF')
  })

  it('prefers a function, then a builtin, before any file', () => {
    expect(resolve(sh, 'greet').kind).toBe('function')
    const echo = resolve(sh, 'echo')
    expect(echo.kind).toBe('builtin')
    expect(echo.checks.find((c) => c.stage === 'path')!.outcome).toBe('skipped')
    expect(resolve(sh, 'cd').kind).toBe('builtin')
  })

  it('skips a file without the execute bit and keeps searching', () => {
    const r = resolve(sh, 'tool')
    expect(r.checks.find((c) => c.dir === '/usr/local/bin')!.outcome).toBe('no-exec')
    expect(r.path).toBe('/usr/bin/tool')
  })

  it('does not search the current directory: command not found', () => {
    const r = resolve(sh, 'fo.sh')
    expect(r.kind).toBe('not-found')
    expect(r.error).toBe('bash: fo.sh: command not found')
    expect(r.exitStatus).toBe(127)
  })

  it('uses a name with a slash as given, with no search', () => {
    const r = resolve(sh, './fo.sh')
    expect(r.kind).toBe('file')
    expect(r.path).toBe('/home/user/project/fo.sh')
    expect(r.checks[0]!.stage).toBe('slash')
    expect(r.checks.filter((c) => c.stage === 'path').every((c) => c.outcome === 'skipped')).toBe(true)
  })

  it('reports Permission denied for a path without the execute bit (Lesson 3.4 wording)', () => {
    const r = resolve(sh, './build.sh')
    expect(r.error).toBe('bash: ./build.sh: Permission denied')
    expect(r.exitStatus).toBe(126)
  })

  it('never runs a planted ls from the current directory', () => {
    expect(resolve(sh, 'ls').path).toBe('/usr/bin/ls')
  })

  it('finds ~/bin only when it is in PATH, and the front of PATH wins', () => {
    expect(resolve(sh, 'deploy').kind).toBe('not-found')
    expect(resolve(setPath(sh, 'front'), 'deploy').path).toBe('/home/user/bin/deploy')
    const end = resolve(setPath(sh, 'end'), 'deploy')
    expect(end.path).toBe('/home/user/bin/deploy')
    expect(end.checks.filter((c) => c.stage === 'path').length).toBe(7)
  })

  it('loses ls when PATH is replaced instead of extended', () => {
    const r = resolve(setPath(sh, 'replaced'), 'ls')
    expect(r.error).toBe('bash: ls: command not found')
  })
})

describe('the hash table', () => {
  it('remembers a location after a PATH search and skips the search next time', () => {
    const first = execute(initialLookupShell(), 'mytool')
    expect(first.result.path).toBe('/usr/local/bin/mytool')
    expect(first.shell.hash).toEqual({ mytool: '/usr/local/bin/mytool' })
    const second = execute(first.shell, 'mytool')
    expect(second.result.viaHash).toBe(true)
  })

  it('uses a stale path after the program moves, until hash -r', () => {
    const first = execute(initialLookupShell(), 'mytool').shell
    const moved = moveFile(first, '/usr/local/bin/mytool', '/usr/bin')
    const stale = execute(moved, 'mytool').result
    expect(stale.kind).toBe('no-such-file')
    expect(stale.error).toBe('bash: /usr/local/bin/mytool: No such file or directory')
    const fresh = execute(clearHash(moved), 'mytool').result
    expect(fresh.path).toBe('/usr/bin/mytool')
  })

  it('is reset when PATH is assigned', () => {
    const sh = execute(initialLookupShell(), 'cat').shell
    expect(Object.keys(sh.hash)).toEqual(['cat'])
    expect(setPath(sh, 'front').hash).toEqual({})
  })
})

describe('type, command -v and which', () => {
  const sh = initialLookupShell()

  it('prints bash’s type wording', () => {
    expect(typeOutput(sh, 'cd')).toEqual(['cd is a shell builtin'])
    expect(typeOutput(sh, 'ls')).toEqual(["ls is aliased to `ls --color=auto'"])
    expect(typeOutput(sh, 'cat')).toEqual(['cat is /usr/bin/cat'])
    expect(typeOutput(sh, 'greet')[0]).toBe('greet is a function')
    expect(typeOutput(sh, 'sl')).toEqual(['bash: type: sl: not found'])
    const hashed = execute(sh, 'cat').shell
    expect(typeOutput(hashed, 'cat')).toEqual(['cat is hashed (/usr/bin/cat)'])
  })

  it('lists every match with type -a, including /bin through the merged-/usr link', () => {
    expect(typeAllOutput(sh, 'echo')).toEqual([
      'echo is a shell builtin',
      'echo is /usr/bin/echo',
      'echo is /bin/echo',
    ])
    expect(typeAllOutput(sh, 'ls')).toEqual([
      "ls is aliased to `ls --color=auto'",
      'ls is /usr/bin/ls',
      'ls is /bin/ls',
    ])
    expect(typeAllOutput(sh, 'tool')).toEqual(['tool is /usr/bin/tool', 'tool is /bin/tool'])
  })

  it('prints what would run with command -v, and nothing when nothing matches', () => {
    expect(commandVOutput(sh, 'll')).toEqual(["alias ll='ls -alF'"])
    expect(commandVOutput(sh, 'cd')).toEqual(['cd'])
    expect(commandVOutput(sh, 'cat')).toEqual(['/usr/bin/cat'])
    expect(commandVOutput(sh, 'sl')).toEqual([])
  })

  it('shows which knows only files in PATH', () => {
    expect(whichOutput(sh, 'echo')).toEqual(['/usr/bin/echo'])
    expect(whichOutput(sh, 'cd')).toEqual([])
  })
})
