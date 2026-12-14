// Part A follows Lesson 3.2 (environment variables): only exported variables are copied into a
// child's environment at exec time; a child's changes never flow back; `source` runs a file in the
// current shell; `NAME=value cmd` sets a variable for one command only.
// Part B follows Lesson 3.3 (PATH and command lookup): for a bare name bash checks alias, function,
// builtin, then the hash table, then PATH left to right, and the first executable match wins. A name
// that contains a slash is used as given, with no search.
// Messages are bash's own wording: `bash: NAME: command not found` (exit 127) and, from Lesson 3.4,
// `bash: ./fo.sh: Permission denied` (exit 126).

// =============================================================================================
// Part A: environment inheritance

export interface ShellVar {
  value: string
  exported: boolean
  /** `export NAME` on a name that has no value yet: marked for export but not in the environment */
  unsetButExported?: boolean
}
export interface Shell {
  vars: Record<string, ShellVar>
  cwd: string
}

export const HOME = '/home/user'
export const DEFAULT_PATH = '/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin'

export function initialShell(): Shell {
  return {
    cwd: HOME,
    vars: {
      HOME: { value: HOME, exported: true },
      PATH: { value: DEFAULT_PATH, exported: true },
      LANG: { value: 'en_US.UTF-8', exported: true },
      PS1: { value: '\\u@\\h:\\w\\$ ', exported: false },
    },
  }
}

/** Files the demo shell can read: name → lines. */
export const FILES: Record<string, string[]> = {
  'setenv.sh': ['export STAGE=dev', 'cd /tmp'],
}

/** The environment a child would receive: exported variables only, as NAME → value. */
export function environmentOf(sh: Shell): Record<string, string> {
  const out: Record<string, string> = {}
  for (const [k, v] of Object.entries(sh.vars)) if (v.exported && !v.unsetButExported) out[k] = v.value
  return out
}

export interface ChildRun {
  /** what was started */
  label: string
  kind: 'bash -c' | 'script' | 'program'
  /** the copy it received at exec time */
  received: Record<string, string>
  /** its variables when it exits (for a shell child) */
  vars: Record<string, ShellVar>
  /** names it set or changed in its own copy */
  changed: string[]
  cwdStart: string
  cwdEnd: string
  /** set only for this command with the NAME=value prefix form */
  prefix: Record<string, string>
}

export interface EnvStep {
  command: string
  note: string
  output: string[]
  before: Shell
  after: Shell
  child: ChildRun | null
  /** parent variables changed by this command (and 'cwd' if the directory changed) */
  changed: string[]
}

const NAME_RE = /^[A-Za-z_][A-Za-z0-9_]*$/
const ASSIGN_RE = /^[A-Za-z_][A-Za-z0-9_]*=/

/** Split a line on `;` outside quotes. */
export function splitStatements(line: string): string[] {
  const out: string[] = []
  let cur = ''
  let q: '"' | "'" | null = null
  for (const ch of line) {
    if (q) {
      if (ch === q) q = null
      cur += ch
    } else if (ch === '"' || ch === "'") {
      q = ch
      cur += ch
    } else if (ch === ';') {
      if (cur.trim()) out.push(cur.trim())
      cur = ''
    } else cur += ch
  }
  if (cur.trim()) out.push(cur.trim())
  return out
}

/** Split into raw words (quotes kept) on whitespace outside quotes. */
export function rawWords(stmt: string): string[] {
  const out: string[] = []
  let cur = ''
  let q: '"' | "'" | null = null
  let has = false
  for (const ch of stmt) {
    if (q) {
      if (ch === q) q = null
      cur += ch
    } else if (ch === '"' || ch === "'") {
      q = ch
      cur += ch
      has = true
    } else if (/\s/.test(ch)) {
      if (has) out.push(cur)
      cur = ''
      has = false
    } else {
      cur += ch
      has = true
    }
  }
  if (has) out.push(cur)
  return out
}

/** Remove quotes and expand $NAME / ${NAME} outside single quotes. */
export function expandWord(raw: string, lookup: (name: string) => string): string {
  let out = ''
  let q: '"' | "'" | null = null
  for (let i = 0; i < raw.length; i++) {
    const ch = raw[i]!
    if (q === "'") {
      if (ch === "'") q = null
      else out += ch
      continue
    }
    if (ch === "'" && q === null) {
      q = "'"
      continue
    }
    if (ch === '"') {
      q = q === '"' ? null : '"'
      continue
    }
    if (ch === '$') {
      const braced = raw[i + 1] === '{'
      const rest = raw.slice(i + (braced ? 2 : 1))
      const m = /^[A-Za-z_][A-Za-z0-9_]*/.exec(rest)
      if (m) {
        out += lookup(m[0])
        i += m[0].length + (braced ? 2 : 0)
        continue
      }
    }
    out += ch
  }
  return out
}

function cloneShell(sh: Shell): Shell {
  return { cwd: sh.cwd, vars: Object.fromEntries(Object.entries(sh.vars).map(([k, v]) => [k, { ...v }])) }
}

function assign(sh: Shell, name: string, value: string) {
  const prev = sh.vars[name]
  // Assigning to an exported variable keeps it exported.
  sh.vars[name] = { value, exported: prev?.exported ?? false }
}

interface Run {
  out: string[]
  child: ChildRun | null
}

function runStatement(sh: Shell, stmt: string, run: Run, top: boolean) {
  const raw = rawWords(stmt)
  const lookup = (n: string) => (sh.vars[n] && !sh.vars[n]!.unsetButExported ? sh.vars[n]!.value : '')
  let i = 0
  const assigns: [string, string][] = []
  while (i < raw.length && ASSIGN_RE.test(raw[i]!)) {
    const w = raw[i]!
    const eq = w.indexOf('=')
    assigns.push([w.slice(0, eq), expandWord(w.slice(eq + 1), lookup)])
    i++
  }
  if (i === raw.length) {
    for (const [n, v] of assigns) assign(sh, n, v)
    return
  }
  const argv = raw.slice(i).map((w) => expandWord(w, lookup))
  const prefix = Object.fromEntries(assigns)
  const cmd = argv[0]!
  const startChild = (
    label: string,
    kind: ChildRun['kind'],
    env: Record<string, string>,
    body: (c: Shell) => void,
  ) => {
    const childShell: Shell = {
      cwd: sh.cwd,
      vars: Object.fromEntries(Object.entries(env).map(([k, v]) => [k, { value: v, exported: true }])),
    }
    const start = cloneShell(childShell)
    body(childShell)
    const changed = Object.keys(childShell.vars).filter(
      (k) => start.vars[k]?.value !== childShell.vars[k]!.value,
    )
    if (top)
      run.child = {
        label,
        kind,
        received: env,
        vars: childShell.vars,
        changed,
        cwdStart: sh.cwd,
        cwdEnd: childShell.cwd,
        prefix,
      }
  }
  switch (cmd) {
    case 'export':
      for (const a of argv.slice(1)) {
        const eq = a.indexOf('=')
        if (eq > 0) sh.vars[a.slice(0, eq)] = { value: a.slice(eq + 1), exported: true }
        else if (NAME_RE.test(a)) {
          const v = sh.vars[a]
          sh.vars[a] = v ? { ...v, exported: true } : { value: '', exported: true, unsetButExported: true }
        }
      }
      return
    case 'unset':
      for (const a of argv.slice(1)) delete sh.vars[a]
      return
    case 'echo':
      run.out.push(argv.slice(1).join(' '))
      return
    case 'pwd':
      run.out.push(sh.cwd)
      return
    case 'cd':
      sh.cwd = argv[1] ?? (sh.vars.HOME?.value || HOME)
      return
    case 'source':
    case '.': {
      const lines = FILES[(argv[1] ?? '').replace(/^\.\//, '')]
      if (!lines) run.out.push(`bash: ${argv[1]}: No such file or directory`)
      else for (const l of lines) runStatement(sh, l, run, false)
      return
    }
    case 'cat': {
      const lines = FILES[(argv[1] ?? '').replace(/^\.\//, '')]
      run.out.push(...(lines ?? [`cat: ${argv[1]}: No such file or directory`]))
      return
    }
    case 'bash':
      if (argv[1] === '-c') {
        const script = argv[2] ?? ''
        startChild(`bash -c '${script}'`, 'bash -c', { ...environmentOf(sh), ...prefix }, (c) => {
          for (const s of splitStatements(script)) runStatement(c, s, run, false)
        })
      }
      return
    case 'printenv':
    case 'env': {
      let env = { ...environmentOf(sh), ...prefix }
      let args = argv.slice(1)
      if (cmd === 'env' && args[0] === '-i') {
        env = {}
        args = args.slice(1)
        if (args[0] === 'printenv') args = args.slice(1)
      }
      startChild(argv.join(' '), 'program', env, () => {})
      if (args.length) {
        for (const a of args) if (env[a] != null) run.out.push(env[a]!)
      } else for (const [k, v] of Object.entries(env)) run.out.push(`${k}=${v}`)
      return
    }
    default: {
      const file = cmd.startsWith('./') ? FILES[cmd.slice(2)] : undefined
      if (file) {
        startChild(cmd, 'script', { ...environmentOf(sh), ...prefix }, (c) => {
          for (const l of file) runStatement(c, l, run, false)
        })
        return
      }
      run.out.push(`bash: ${cmd}: command not found`)
    }
  }
}

export function runCommand(sh: Shell, command: string, note = ''): EnvStep {
  const before = cloneShell(sh)
  const after = cloneShell(sh)
  const run: Run = { out: [], child: null }
  for (const s of splitStatements(command)) runStatement(after, s, run, true)
  const names = new Set([...Object.keys(before.vars), ...Object.keys(after.vars)])
  const changed = [...names].filter((n) => {
    const a = before.vars[n]
    const b = after.vars[n]
    return a?.value !== b?.value || a?.exported !== b?.exported || a?.unsetButExported !== b?.unsetButExported
  })
  if (before.cwd !== after.cwd) changed.push('cwd')
  return { command, note, output: run.out, before, after, child: run.child, changed }
}

export function runScript(lines: { cmd: string; note: string }[], start: Shell = initialShell()): EnvStep[] {
  const out: EnvStep[] = []
  let sh = start
  for (const l of lines) {
    const step = runCommand(sh, l.cmd, l.note)
    out.push(step)
    sh = step.after
  }
  return out
}

export const ENV_SCRIPTS: { id: string; label: string; lines: { cmd: string; note: string }[] }[] = [
  {
    id: 'inherit',
    label: 'Down, never up',
    lines: [
      {
        cmd: 'GREETING=hello',
        note: 'A shell variable only. It is not exported, so it is not in the environment.',
      },
      {
        cmd: "bash -c 'echo $GREETING'",
        note: 'The single quotes stop the parent expanding $GREETING, so the child expands it. The child never received it: an empty line.',
      },
      {
        cmd: 'export GREETING',
        note: 'Now GREETING is exported: it will be copied into every child’s environment.',
      },
      { cmd: "bash -c 'echo $GREETING'", note: 'The child got a copy and prints hello.' },
      {
        cmd: "bash -c 'GREETING=bye; echo $GREETING'",
        note: 'The child changes its own copy to bye. Watch the parent’s value.',
      },
      { cmd: 'echo $GREETING', note: 'The parent is unchanged: changes flow down, never up.' },
    ],
  },
  {
    id: 'source',
    label: 'Script versus source',
    lines: [
      { cmd: 'cat setenv.sh', note: 'A small script that exports a variable and changes directory.' },
      {
        cmd: './setenv.sh',
        note: 'Running it starts a child process. The export and the cd happen in the child, which then exits.',
      },
      {
        cmd: 'echo $STAGE',
        note: 'Nothing: the child’s copy is gone. A script cannot change the shell that launched it.',
      },
      { cmd: 'pwd', note: 'Still in the home directory, for the same reason.' },
      {
        cmd: 'source ./setenv.sh',
        note: 'source (or .) runs the same lines inside the current shell, with no child.',
      },
      { cmd: 'echo $STAGE', note: 'Now the current shell has STAGE.' },
      { cmd: 'pwd', note: 'And its directory changed too.' },
    ],
  },
  {
    id: 'prefix',
    label: 'One command only',
    lines: [
      { cmd: 'COLOR=blue', note: 'A shell variable, not exported.' },
      {
        cmd: 'printenv COLOR',
        note: 'printenv is a separate program, so it only sees the environment. COLOR is not there, so it prints nothing.',
      },
      { cmd: 'export COLOR', note: 'Mark it for export.' },
      { cmd: 'printenv COLOR', note: 'Now the child receives it.' },
      {
        cmd: 'TZ=UTC printenv TZ',
        note: 'The prefix form puts TZ=UTC into the environment of this one command only.',
      },
      { cmd: 'printenv TZ', note: 'The shell itself never had TZ, so the next command does not see it.' },
      {
        cmd: 'env -i printenv',
        note: 'env -i runs a command with an empty environment, so printenv lists nothing.',
      },
    ],
  },
]

// Where non-interactive programs get their environment (Lesson 3.2, sections 5.1 and 5.2).
export interface EnvContext {
  id: string
  label: string
  reads: string
  gets: string
  howToSet: string
  /** Is a variable exported in ~/.bashrc visible here? */
  seesBashrcExport: 'yes' | 'no' | 'depends'
  why: string
}

export const CONTEXTS: EnvContext[] = [
  {
    id: 'terminal',
    label: 'A new terminal window',
    reads: '/etc/bash.bashrc and ~/.bashrc (interactive non-login shell)',
    gets: 'What the desktop session passed down, plus what ~/.bashrc sets.',
    howToSet: '~/.bashrc',
    seesBashrcExport: 'yes',
    why: 'Interactive non-login shells read ~/.bashrc.',
  },
  {
    id: 'login',
    label: 'A login shell (SSH, console, bash -l, su -)',
    reads:
      '/etc/profile and /etc/profile.d/*.sh, then ~/.profile (or ~/.bash_profile); PAM reads /etc/environment at login',
    gets: 'Everything those files export.',
    howToSet: '~/.profile for you, /etc/environment or /etc/profile.d/*.sh for everyone',
    seesBashrcExport: 'yes',
    why: 'On Ubuntu the default ~/.profile loads ~/.bashrc for Bash.',
  },
  {
    id: 'script',
    label: 'A script you start from that terminal',
    reads: 'No startup files',
    gets: 'The environment inherited from whoever started it.',
    howToSet: 'export it before running the script, or set it inside the script',
    seesBashrcExport: 'yes',
    why: 'It inherits a copy of the exported variables of the shell that started it. It does not read ~/.bashrc itself.',
  },
  {
    id: 'cron',
    label: 'A cron job',
    reads: 'No shell startup files',
    gets: 'A very small environment, with a minimal PATH.',
    howToSet: 'In the crontab or in the script',
    seesBashrcExport: 'no',
    why: 'cron never ran your shell startup files, so it never got your variables.',
  },
  {
    id: 'systemd',
    label: 'A systemd service',
    reads: 'No shell startup files',
    gets: 'Its own clean environment.',
    howToSet: 'Environment=NAME=value or EnvironmentFile=/path in the unit file',
    seesBashrcExport: 'no',
    why: 'systemd starts services itself; your shell is not their parent.',
  },
  {
    id: 'sudo',
    label: 'sudo command',
    reads: 'No shell startup files',
    gets: 'A sanitised environment: sudo resets it (env_reset) and passes only an allowed list.',
    howToSet: 'sudo -E asks to keep it, if the policy permits',
    seesBashrcExport: 'no',
    why: 'env_reset drops variables that are not on the allowed list.',
  },
  {
    id: 'ssh',
    label: 'SSH to a remote host',
    reads: 'The remote host’s own login files',
    gets: 'The remote login environment.',
    howToSet: 'On the remote host, or send it with SendEnv where the server’s AcceptEnv allows it',
    seesBashrcExport: 'depends',
    why: 'Your local variables are not sent unless SendEnv and AcceptEnv allow them. The remote host’s own ~/.bashrc applies there.',
  },
  {
    id: 'docker',
    label: 'A Docker container',
    reads: 'Nothing from your shell',
    gets: 'Only what the image sets (ENV in the Dockerfile) and what -e or --env-file adds.',
    howToSet: 'docker run -e NAME=value, --env-file, or ENV in the Dockerfile',
    seesBashrcExport: 'no',
    why: 'The container’s processes do not inherit your shell’s environment.',
  },
]

// =============================================================================================
// Part B: command lookup

export interface FileEntry {
  exec: boolean
  note?: string
}
export type Dirs = Record<string, Record<string, FileEntry>>

/** Ubuntu's merged /usr: /bin and /sbin are symlinks to /usr/bin and /usr/sbin. */
export const DIR_LINKS: Record<string, string> = { '/bin': '/usr/bin', '/sbin': '/usr/sbin' }

export const BUILTINS = [
  'alias',
  'bg',
  'cd',
  'command',
  'echo',
  'exit',
  'export',
  'fg',
  'hash',
  'jobs',
  'kill',
  'printf',
  'pwd',
  'read',
  'set',
  'source',
  'test',
  'type',
  'unalias',
  'unset',
  'wait',
]

export const PROJECT = `${HOME}/project`

export interface LookupShell {
  aliases: Record<string, string>
  functions: Record<string, string>
  builtins: string[]
  /** bash's hash table: name → remembered full path */
  hash: Record<string, string>
  path: string
  dirs: Dirs
  cwd: string
}

const x = (note?: string): FileEntry => (note ? { exec: true, note } : { exec: true })

export function initialLookupShell(): LookupShell {
  return {
    // Ubuntu's default ~/.bashrc defines these aliases.
    aliases: { ls: 'ls --color=auto', ll: 'ls -alF', la: 'ls -A', grep: 'grep --color=auto' },
    functions: { greet: 'echo "hello, $1"' },
    builtins: BUILTINS,
    hash: {},
    path: DEFAULT_PATH,
    cwd: PROJECT,
    dirs: {
      '/usr/local/sbin': {},
      '/usr/local/bin': { tool: { exec: false, note: 'copied in without the execute bit' }, mytool: x() },
      '/usr/sbin': { sshd: x(), useradd: x() },
      '/usr/bin': {
        bash: x(),
        cat: x(),
        echo: x(),
        env: x(),
        grep: x(),
        kill: x(),
        ls: x(),
        printenv: x(),
        printf: x(),
        pwd: x(),
        python3: x(),
        tool: x(),
        which: x(),
      },
      [`${HOME}/bin`]: { deploy: x('your own script') },
      [PROJECT]: {
        'fo.sh': x('your script, with the execute bit'),
        'build.sh': { exec: false, note: 'a script without the execute bit' },
        ls: x('a file someone planted here'),
      },
    },
  }
}

export type PathPreset = 'default' | 'front' | 'end' | 'replaced'
export const PATH_PRESETS: Record<PathPreset, { value: string; command: string; label: string }> = {
  default: { value: DEFAULT_PATH, command: '(Ubuntu default)', label: 'Default' },
  front: {
    value: `${HOME}/bin:${DEFAULT_PATH}`,
    command: 'export PATH="$HOME/bin:$PATH"',
    label: '~/bin first',
  },
  end: {
    value: `${DEFAULT_PATH}:${HOME}/bin`,
    command: 'export PATH="$PATH:$HOME/bin"',
    label: '~/bin last',
  },
  replaced: { value: `${HOME}/bin`, command: 'export PATH="$HOME/bin"', label: 'Replaced (mistake)' },
}

/** Assigning PATH resets bash's hash table. */
export function setPath(sh: LookupShell, preset: PathPreset): LookupShell {
  return { ...sh, path: PATH_PRESETS[preset].value, hash: {} }
}

export function clearHash(sh: LookupShell): LookupShell {
  return { ...sh, hash: {} }
}

/** Move a program, as a reinstall to another directory would. */
export function moveFile(sh: LookupShell, from: string, toDir: string): LookupShell {
  const slash = from.lastIndexOf('/')
  const dir = from.slice(0, slash)
  const name = from.slice(slash + 1)
  const entry = sh.dirs[dir]?.[name]
  if (!entry) return sh
  const dirs: Dirs = Object.fromEntries(Object.entries(sh.dirs).map(([d, f]) => [d, { ...f }]))
  delete dirs[dir]![name]
  dirs[toDir] = { ...(dirs[toDir] ?? {}), [name]: entry }
  return { ...sh, dirs }
}

export const realDir = (d: string) => DIR_LINKS[d] ?? d

export function fileAt(sh: LookupShell, fullPath: string): FileEntry | undefined {
  const slash = fullPath.lastIndexOf('/')
  const dir = slash === 0 ? '/' : fullPath.slice(0, slash)
  return sh.dirs[realDir(dir)]?.[fullPath.slice(slash + 1)]
}

export const pathDirs = (sh: LookupShell) => sh.path.split(':').map((d) => (d === '' ? '.' : d))

function resolveSlash(sh: LookupShell, word: string): string {
  if (word.startsWith('/')) return word
  return `${sh.cwd}/${word.replace(/^\.\//, '')}`
}

export type CheckStage = 'slash' | 'alias' | 'function' | 'builtin' | 'hash' | 'path'
export interface Check {
  stage: CheckStage
  outcome: 'match' | 'miss' | 'skipped' | 'no-exec'
  /** PATH directory, for path checks */
  dir?: string
  text: string
}

export interface Resolution {
  input: string
  /** the command word bash finally looks up (after alias expansion) */
  word: string
  aliasChain: { name: string; value: string }[]
  /** the command line after alias expansion */
  expanded: string
  checks: Check[]
  kind: 'function' | 'builtin' | 'file' | 'not-found' | 'permission-denied' | 'no-such-file'
  path?: string
  viaHash?: boolean
  exitStatus: 0 | 126 | 127
  /** bash's error line, when it fails */
  error?: string
  summary: string
  /** a path that a successful PATH search adds to the hash table */
  remember?: string
}

const STAGES: CheckStage[] = ['alias', 'function', 'builtin', 'hash', 'path']

export function resolve(sh: LookupShell, input: string): Resolution {
  const checks: Check[] = []
  const word0 = input.trim()
  const base = { input: word0, aliasChain: [] as { name: string; value: string }[], expanded: word0 }

  if (word0.includes('/')) {
    for (const s of STAGES)
      checks.push({ stage: s, outcome: 'skipped', text: s === 'path' ? 'No PATH search.' : 'Not checked.' })
    return { ...base, word: word0, ...direct(sh, word0, checks) }
  }

  // Alias expansion (interactive shells). The first word of the replacement is checked again,
  // but a word identical to an alias being expanded is not expanded a second time.
  const chain: { name: string; value: string }[] = []
  let word = word0
  let expanded = word0
  const seen = new Set<string>()
  while (sh.aliases[word] != null && !seen.has(word)) {
    seen.add(word)
    const value = sh.aliases[word]!
    chain.push({ name: word, value })
    expanded = value + expanded.slice(word.length)
    word = value.split(/\s+/)[0] ?? ''
  }
  checks.push(
    chain.length
      ? {
          stage: 'alias',
          outcome: 'match',
          text: `Alias: ${chain.map((c) => `${c.name} → ${c.value}`).join(', then ')}. bash now runs “${expanded}” and looks up “${word}” without aliases.`,
        }
      : { stage: 'alias', outcome: 'miss', text: `No alias named ${word0}.` },
  )
  const withChain = { ...base, aliasChain: chain, expanded }
  if (word.includes('/')) {
    for (const s of STAGES.slice(1)) checks.push({ stage: s, outcome: 'skipped', text: 'Not checked.' })
    return { ...withChain, word, ...direct(sh, word, checks) }
  }

  if (sh.functions[word] != null) {
    checks.push({ stage: 'function', outcome: 'match', text: `${word} is a shell function.` })
    for (const s of STAGES.slice(2)) checks.push({ stage: s, outcome: 'skipped', text: 'Not needed.' })
    return {
      ...withChain,
      word,
      checks,
      kind: 'function',
      exitStatus: 0,
      summary: `bash runs the function ${word}, inside the current shell. No new process.`,
    }
  }
  checks.push({ stage: 'function', outcome: 'miss', text: `No function named ${word}.` })

  if (sh.builtins.includes(word)) {
    checks.push({ stage: 'builtin', outcome: 'match', text: `${word} is a shell builtin.` })
    for (const s of STAGES.slice(3)) checks.push({ stage: s, outcome: 'skipped', text: 'Not needed.' })
    return {
      ...withChain,
      word,
      checks,
      kind: 'builtin',
      exitStatus: 0,
      summary: `bash runs its builtin ${word} itself. No PATH search and no new process${anyInPath(sh, word) ? `, even though a file named ${word} exists in PATH` : ''}.`,
    }
  }
  checks.push({ stage: 'builtin', outcome: 'miss', text: `${word} is not a builtin.` })

  const hashed = sh.hash[word]
  if (hashed) {
    checks.push({
      stage: 'hash',
      outcome: 'match',
      text: `The hash table remembers ${word} at ${hashed}, so bash skips the PATH search.`,
    })
    checks.push({ stage: 'path', outcome: 'skipped', text: 'Not searched: the hash table answered.' })
    const f = fileAt(sh, hashed)
    if (!f)
      return {
        ...withChain,
        word,
        checks,
        kind: 'no-such-file',
        path: hashed,
        viaHash: true,
        exitStatus: 127,
        error: `bash: ${hashed}: No such file or directory`,
        summary: `bash used the remembered path without searching again, and the file is no longer there. Run hash -r so bash searches PATH again.`,
      }
    if (!f.exec)
      return {
        ...withChain,
        word,
        checks,
        kind: 'permission-denied',
        path: hashed,
        viaHash: true,
        exitStatus: 126,
        error: `bash: ${hashed}: Permission denied`,
        summary: 'The remembered file is not executable.',
      }
    return {
      ...withChain,
      word,
      checks,
      kind: 'file',
      path: hashed,
      viaHash: true,
      exitStatus: 0,
      summary: `bash runs ${hashed}, remembered from an earlier search.`,
    }
  }
  checks.push({ stage: 'hash', outcome: 'miss', text: `${word} is not in the hash table.` })

  let firstNoExec: string | undefined
  for (const d of pathDirs(sh)) {
    const dir = d === '.' ? sh.cwd : d
    const f = sh.dirs[realDir(dir)]?.[word]
    const full = `${d === '.' ? '.' : d}/${word}`
    const link = DIR_LINKS[d] ? ` (${d} is a link to ${DIR_LINKS[d]})` : ''
    if (!f) {
      checks.push({ stage: 'path', dir: d, outcome: 'miss', text: `No ${word} in ${d}${link}.` })
      continue
    }
    if (!f.exec) {
      firstNoExec ??= full
      checks.push({
        stage: 'path',
        dir: d,
        outcome: 'no-exec',
        text: `${full} exists but is not executable, so the search goes on.`,
      })
      continue
    }
    checks.push({
      stage: 'path',
      dir: d,
      outcome: 'match',
      text: `${full} exists and is executable${link}. First match wins.`,
    })
    return {
      ...withChain,
      word,
      checks,
      kind: 'file',
      path: full,
      exitStatus: 0,
      remember: full,
      summary: `bash runs ${full} (fork, then exec) and remembers the location in its hash table.`,
    }
  }
  if (firstNoExec)
    return {
      ...withChain,
      word,
      checks,
      kind: 'permission-denied',
      path: firstNoExec,
      exitStatus: 126,
      error: `bash: ${firstNoExec}: Permission denied`,
      summary: `No executable ${word} anywhere in PATH. bash falls back to the first file it found, which is not executable.`,
    }
  return {
    ...withChain,
    word,
    checks,
    kind: 'not-found',
    exitStatus: 127,
    error: `bash: ${word}: command not found`,
    summary: `No directory in PATH holds an executable ${word}${anyInDir(sh, sh.cwd, word) ? `. There is one in the current directory, but . is not in PATH: run it as ./${word}` : ''}.`,
  }
}

function direct(
  sh: LookupShell,
  word: string,
  checks: Check[],
): Omit<Resolution, 'input' | 'word' | 'aliasChain' | 'expanded'> {
  const full = resolveSlash(sh, word)
  const f = fileAt(sh, full)
  checks.unshift({
    stage: 'slash',
    outcome: 'match',
    text: `“${word}” contains a slash, so bash uses it as a path (${full}) with no search.`,
  })
  if (!f)
    return {
      checks,
      kind: 'no-such-file',
      path: full,
      exitStatus: 127,
      error: `bash: ${word}: No such file or directory`,
      summary: 'There is no file at that path.',
    }
  if (!f.exec)
    return {
      checks,
      kind: 'permission-denied',
      path: full,
      exitStatus: 126,
      error: `bash: ${word}: Permission denied`,
      summary: 'The file exists but has no execute bit for you. chmod +x fixes it (Lesson 3.4).',
    }
  return { checks, kind: 'file', path: full, exitStatus: 0, summary: `bash runs ${full} directly.` }
}

const anyInDir = (sh: LookupShell, dir: string, name: string) => sh.dirs[realDir(dir)]?.[name] != null
const anyInPath = (sh: LookupShell, name: string) =>
  pathDirs(sh).some((d) => anyInDir(sh, d === '.' ? sh.cwd : d, name))

/** Press Enter: resolve, and remember the path in the hash table after a PATH search. */
export function execute(sh: LookupShell, input: string): { shell: LookupShell; result: Resolution } {
  const result = resolve(sh, input)
  const shell = result.remember ? { ...sh, hash: { ...sh.hash, [result.word]: result.remember } } : sh
  return { shell, result }
}

/** Executable matches in PATH order (what `type -a` and `which` see). */
function execMatches(sh: LookupShell, name: string): string[] {
  const out: string[] = []
  for (const d of pathDirs(sh)) {
    const f = sh.dirs[realDir(d === '.' ? sh.cwd : d)]?.[name]
    if (f?.exec) out.push(`${d}/${name}`)
  }
  return out
}
/** First executable match, else the first non-executable file (bash's own fallback). */
function firstMatch(sh: LookupShell, name: string): string | undefined {
  let fallback: string | undefined
  for (const d of pathDirs(sh)) {
    const f = sh.dirs[realDir(d === '.' ? sh.cwd : d)]?.[name]
    if (f?.exec) return `${d}/${name}`
    if (f) fallback ??= `${d}/${name}`
  }
  return fallback
}

function functionLines(name: string, body: string): string[] {
  return [`${name} is a function`, `${name} () `, '{ ', `    ${body}`, '}']
}

/** `type NAME` as bash prints it. */
export function typeOutput(sh: LookupShell, name: string): string[] {
  if (sh.aliases[name] != null) return [`${name} is aliased to \`${sh.aliases[name]}'`]
  if (sh.functions[name] != null) return functionLines(name, sh.functions[name]!)
  if (sh.builtins.includes(name)) return [`${name} is a shell builtin`]
  if (sh.hash[name]) return [`${name} is hashed (${sh.hash[name]})`]
  const p = firstMatch(sh, name)
  return p ? [`${name} is ${p}`] : [`bash: type: ${name}: not found`]
}

/** `type -a NAME`: every alias, function, builtin and executable file, in lookup order. */
export function typeAllOutput(sh: LookupShell, name: string): string[] {
  const out: string[] = []
  if (sh.aliases[name] != null) out.push(`${name} is aliased to \`${sh.aliases[name]}'`)
  if (sh.functions[name] != null) out.push(...functionLines(name, sh.functions[name]!))
  if (sh.builtins.includes(name)) out.push(`${name} is a shell builtin`)
  for (const p of execMatches(sh, name)) out.push(`${name} is ${p}`)
  return out.length ? out : [`bash: type: ${name}: not found`]
}

/** `command -v NAME`: what would run. Prints nothing (exit status 1) when nothing matches. */
export function commandVOutput(sh: LookupShell, name: string): string[] {
  if (sh.aliases[name] != null) return [`alias ${name}='${sh.aliases[name]}'`]
  if (sh.functions[name] != null || sh.builtins.includes(name)) return [name]
  if (sh.hash[name]) return [sh.hash[name]!]
  const p = firstMatch(sh, name)
  return p ? [p] : []
}

/** `which NAME` (Debian's which): the first executable file in PATH. It knows nothing of aliases or builtins. */
export function whichOutput(sh: LookupShell, name: string): string[] {
  const p = execMatches(sh, name)[0]
  return p ? [p] : []
}

export interface LookupPreset {
  id: string
  label: string
  input: string
  path: PathPreset
  note: string
}

export const LOOKUP_PRESETS: LookupPreset[] = [
  {
    id: 'ls',
    label: 'ls',
    input: 'ls',
    path: 'default',
    note: 'An alias that expands to ls --color=auto, then a PATH search for the program.',
  },
  {
    id: 'cd',
    label: 'cd',
    input: 'cd',
    path: 'default',
    note: 'A builtin. It has to be: a child process cannot change its parent’s directory.',
  },
  {
    id: 'echo',
    label: 'echo',
    input: 'echo',
    path: 'default',
    note: 'Both a builtin and a file in /usr/bin. The builtin wins; type -a shows both.',
  },
  {
    id: 'greet',
    label: 'greet',
    input: 'greet',
    path: 'default',
    note: 'A function defined in ~/.bashrc. Functions come before builtins and files.',
  },
  {
    id: 'fo',
    label: 'fo.sh',
    input: 'fo.sh',
    path: 'default',
    note: 'The script is in the current directory, but . is not in PATH: command not found.',
  },
  {
    id: 'dotfo',
    label: './fo.sh',
    input: './fo.sh',
    path: 'default',
    note: 'A slash in the name: no search, the path is used as given, and the script runs.',
  },
  {
    id: 'build',
    label: './build.sh',
    input: './build.sh',
    path: 'default',
    note: 'Found, but no execute bit: Permission denied (Lesson 3.4).',
  },
  {
    id: 'tool',
    label: 'tool',
    input: 'tool',
    path: 'default',
    note: 'The first tool in PATH is not executable, so the search continues to the next directory.',
  },
  {
    id: 'deploy',
    label: 'deploy',
    input: 'deploy',
    path: 'default',
    note: 'Your script in ~/bin. Not found until ~/bin is in PATH. Try the PATH options.',
  },
  {
    id: 'broken',
    label: 'ls, PATH replaced',
    input: 'ls',
    path: 'replaced',
    note: 'export PATH="$HOME/bin" threw away the system directories, so ls is not found.',
  },
  {
    id: 'typo',
    label: 'sl (typo)',
    input: 'sl',
    path: 'default',
    note: 'Nothing matches anywhere: command not found, exit status 127.',
  },
  {
    id: 'stale',
    label: 'mytool (moved)',
    input: 'mytool',
    path: 'default',
    note: 'Run it, move it to /usr/bin, run it again: bash uses the stale remembered path until hash -r.',
  },
]
