// bash and sh as programs: `bash script.sh`, `bash -c '...'`, and interactive child shells.
import { register, type Ctx } from './ctx'
import type { Shell } from '../types'
import { simNote } from '../util'
import { ExitSignal } from '../machine'
import { cloneShell, setVar } from '../shell/interp'
import { Parser, ParseError } from '../shell/parser'
import { msg, readInput } from './common'
import { shellFrom } from './users'

function bash(c: Ctx): number {
  const args = c.argv.slice(1)
  const prog = c.argv[0]?.split('/').pop() ?? 'bash'
  let i = 0
  let login = false
  while (i < args.length && /^-[lixe]+$|^--login$|^--norc$|^--noprofile$/.test(args[i] as string)) {
    if ((args[i] as string).includes('l')) login = true
    i++
  }
  if (args[i] === '-c') {
    const text = args[i + 1]
    if (text === undefined) {
      c.err(`${prog}: -c: option requires an argument\n`)
      return 2
    }
    const name = args[i + 2] ?? prog
    const sh: Shell = {
      ...cloneShell(c.sh, 'script'),
      pid: c.pid || c.sh.pid,
      uid: c.cred.uid,
      gid: c.cred.gid,
      groups: c.cred.groups,
      vars: new Map(Object.entries(c.env).map(([k, v]) => [k, { value: v, exported: true }])),
      aliases: new Map(),
      hash: new Map(),
      positional: args.slice(i + 3),
      argv0: name,
      scriptName: name,
      line: 1,
      status: 0,
      login: false,
    }
    setVar(sh, 'SHLVL', String(Number(c.env.SHLVL ?? '1') + 1), true)
    c.m.setShellVars(sh)
    try {
      Parser.parse(text)
    } catch (e) {
      if (e instanceof ParseError) {
        if (e.incomplete && !e.message.startsWith('syntax error'))
          c.err(
            `${name}: -c: line 1: ${e.message}\n${name}: -c: line 2: syntax error: unexpected end of file\n`,
          )
        else c.err(`${name}: -c: line 1: ${e.message}\n`)
        return 2
      }
    }
    try {
      return c.m.interp.runText(sh, text, c.io)
    } catch (e) {
      if (e instanceof ExitSignal) return e.code
      throw e
    }
  }
  const file = args[i]
  if (file !== undefined && file !== '-s') {
    let text: string
    try {
      text = readInput(c, file)
    } catch (e) {
      c.err(`${prog}: ${file}: ${msg(e)}\n`)
      return e instanceof Error && msg(e) === 'No such file or directory' ? 127 : 126
    }
    return c.m.interp.runScript(c.sh, file, args.slice(i + 1), c.env, c.io, c.cred, text)
  }
  if (c.io.stdin !== null) {
    // commands piped into bash
    const sh = cloneShell(c.sh, 'script')
    sh.vars = new Map(Object.entries(c.env).map(([k, v]) => [k, { value: v, exported: true }]))
    sh.scriptName = prog
    try {
      return c.m.interp.runText(sh, c.io.stdin, { ...c.io, stdin: null })
    } catch (e) {
      if (e instanceof ExitSignal) return e.code
      throw e
    }
  }
  if (!c.top) {
    c.err(simNote('starting an interactive shell is only modelled at the prompt'))
    return 1
  }
  const user = c.m.uname(c.cred.uid)
  const pw = c.m.vfs
  void pw
  if (login) {
    c.m.pushShell(c.m.makeLoginShell(user, { kind: 'sub', ppid: c.pid || c.sh.pid, cwd: c.sh.cwd }))
    return 0
  }
  const home = c.env.HOME ?? c.sh.home
  const sh = shellFrom(c, c.sh, c.cred, user, home, c.env, 'sub')
  c.m.pushShell(sh)
  return 0
}

register(['bash', 'sh', 'dash', 'rbash'], bash)
