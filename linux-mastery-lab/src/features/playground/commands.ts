// Reading commands out of code blocks, deciding whether the playground can run them, and the
// /playground?cmd= hand-off between command pages and the playground. Pure functions, no React.
import { isSimulated } from './supported'

const SHELL_LANGS = new Set(['', 'bash', 'sh', 'shell', 'console', 'zsh'])

/** Most commands a link may queue, and the longest command line accepted. */
export const MAX_QUEUED = 12
export const MAX_LINE = 500

/**
 * The commands typed in a code block: the "$ " prompt lines, with "\" continuation lines joined. A
 * shell block with no prompt at all is read as one command per line (comment lines skipped). Output
 * lines and non-shell blocks give nothing.
 */
export function extractCommands(code: string, lang = 'bash'): string[] {
  if (!SHELL_LANGS.has(lang.trim().toLowerCase())) return []
  const lines = code.replace(/\r/g, '').split('\n')
  const prompted = lines.some((l) => /^\$ \S/.test(l))
  const out: string[] = []
  let cur: string | null = null
  for (const raw of lines) {
    if (cur !== null) {
      // continuation of the previous command (bash's PS2 is "> ")
      cur = cur.slice(0, -1) + raw.replace(/^>\s?/, '').trimStart()
    } else if (prompted) {
      if (!/^\$ \S/.test(raw)) continue
      cur = raw.slice(2).trim()
    } else {
      const l = raw.trim()
      if (!l || l.startsWith('#')) continue
      cur = l
    }
    if (!cur.endsWith('\\')) {
      if (cur.trim()) out.push(cur.trim())
      cur = null
    }
  }
  if (cur !== null && cur.trim()) out.push(cur.replace(/\\$/, '').trim())
  return out
}

/** Shell syntax the simulated shell does not run (it prints a note instead). */
const UNSUPPORTED_WORDS = new Set([
  'while',
  'until',
  'case',
  'function',
  'select',
  '[[',
  '((',
  '{',
  '}',
  'coproc',
])
/** Words that start a compound command whose body follows on the same line */
const LEADING_KEYWORDS = new Set(['if', 'then', 'else', 'elif', 'do', '!'])
const CLOSING_KEYWORDS = new Set(['fi', 'done'])
/** Programs that run another command given in their arguments, with their options that take a value */
const WRAPPERS: Record<string, Set<string>> = {
  sudo: new Set(['-u', '-g', '-C', '-D', '-h', '-p', '-r', '-t', '-U', '-T']),
  time: new Set(),
  nice: new Set(['-n']),
  env: new Set(['-u', '-C', '-S']),
  xargs: new Set(['-n', '-I', '-d', '-P', '-L', '-a', '-E', '-s']),
  exec: new Set(['-a']),
  command: new Set(),
}

/** Wrappers whose simulated version accepts only these options (the engine's xargs knows only -0) */
const WRAPPER_OPTIONS_MODELLED: Record<string, Set<string>> = {
  xargs: new Set(['-0']),
}

export interface CommandAnalysis {
  /** Program, builtin or script names the line invokes, in order */
  names: string[]
  /** The line uses shell syntax the simulated shell does not model */
  unsupportedSyntax: boolean
}

interface Lexed {
  segments: string[][]
  subs: string[]
  unsupported: boolean
}

/** Split a command line into simple commands (words), collecting $( ) and ` ` substitutions. */
function lex(line: string): Lexed {
  const segments: string[][] = [[]]
  const subs: string[] = []
  let unsupported = false
  let word = ''
  let inWord = false
  let skipNext = false
  const last = () => segments[segments.length - 1] as string[]
  const pushWord = () => {
    if (!inWord) return
    if (skipNext) skipNext = false
    else last().push(word)
    word = ''
    inWord = false
  }
  const newSegment = () => {
    pushWord()
    if (last().length) segments.push([])
  }
  const closing = (from: number, open: string, close: string): number => {
    let depth = 0
    for (let j = from; j < line.length; j++) {
      if (line[j] === open) depth++
      else if (line[j] === close && --depth === 0) return j
    }
    return line.length
  }
  let i = 0
  while (i < line.length) {
    const ch = line[i] as string
    const next = line[i + 1]
    if (ch === "'") {
      const j = line.indexOf("'", i + 1)
      word += line.slice(i + 1, j < 0 ? undefined : j)
      inWord = true
      i = j < 0 ? line.length : j + 1
      continue
    }
    if (ch === '"') {
      let j = i + 1
      while (j < line.length && line[j] !== '"') {
        if (line[j] === '\\') {
          word += line[j + 1] ?? ''
          j += 2
          continue
        }
        if (line[j] === '$' && line[j + 1] === '(') {
          if (line[j + 2] === '(') unsupported = true
          const end = closing(j + 1, '(', ')')
          subs.push(line.slice(j + 2, end))
          j = end + 1
          continue
        }
        word += line[j]
        j++
      }
      inWord = true
      i = j + 1
      continue
    }
    if (ch === '\\') {
      word += next ?? ''
      inWord = true
      i += 2
      continue
    }
    if (ch === '$' && next === '(') {
      if (line[i + 2] === '(') unsupported = true
      const end = closing(i + 1, '(', ')')
      subs.push(line.slice(i + 2, end))
      word += '$()'
      inWord = true
      i = end + 1
      continue
    }
    if (ch === '`') {
      const j = line.indexOf('`', i + 1)
      subs.push(line.slice(i + 1, j < 0 ? undefined : j))
      word += '``'
      inWord = true
      i = j < 0 ? line.length : j + 1
      continue
    }
    if (ch === '#' && !inWord) break
    if (/\s/.test(ch)) {
      pushWord()
      i++
      continue
    }
    if (ch === '|' || ch === ';' || ch === '&') {
      if (ch === '&' && next === '>') {
        // &> file: redirect both streams
        pushWord()
        i += line[i + 2] === '>' ? 3 : 2
        skipNext = true
        continue
      }
      newSegment()
      i += next === ch ? 2 : 1
      continue
    }
    if (ch === '(' || ch === ')') {
      if (!inWord) unsupported = true
      newSegment()
      i++
      continue
    }
    if (ch === '<' || ch === '>') {
      if (ch === '<' && next === '<' && line[i + 2] !== '<') unsupported = true // here-document
      if (inWord && /^\d+$/.test(word)) {
        word = ''
        inWord = false
      } else pushWord()
      let j = i
      while (j < line.length && /[<>]/.test(line[j] as string)) j++
      if (line[j] === '&') {
        // >&2, 2>&1: duplicate a descriptor, no file name follows
        j++
        while (j < line.length && /[\d-]/.test(line[j] as string)) j++
      } else skipNext = true
      i = j
      continue
    }
    word += ch
    inWord = true
    i++
  }
  pushWord()
  return { segments: segments.filter((s) => s.length), subs, unsupported }
}

function segmentNames(words: string[], out: string[]): boolean {
  let i = 0
  while (i < words.length && /^[A-Za-z_][A-Za-z0-9_]*=/.test(words[i] as string)) i++
  while (i < words.length && LEADING_KEYWORDS.has(words[i] as string)) i++
  const w = words[i]
  if (w === undefined) return false
  if (CLOSING_KEYWORDS.has(w)) return false
  if (w === 'for') return false // loop header: "for x in a b c"
  if (UNSUPPORTED_WORDS.has(w) || w.startsWith('$')) return true
  out.push(w)
  const wrapper = WRAPPERS[w]
  if (!wrapper) return false
  // the command a wrapper runs: skip its options (and their values) and env's VAR=value words
  const modelled = WRAPPER_OPTIONS_MODELLED[w]
  let unsupported = false
  let j = i + 1
  while (j < words.length) {
    const a = words[j] as string
    if (a === '--') {
      j++
      break
    }
    if (a.startsWith('-')) {
      if (modelled && !modelled.has(a)) unsupported = true
      j += wrapper.has(a) ? 2 : 1
      continue
    }
    if (w === 'env' && /^[A-Za-z_][A-Za-z0-9_]*=/.test(a)) {
      j++
      continue
    }
    break
  }
  const inner = j < words.length ? segmentNames(words.slice(j), out) : false
  return unsupported || inner
}

/** The names a command line runs and whether it uses syntax the simulated shell lacks. */
export function analyzeCommand(line: string, depth = 0): CommandAnalysis {
  const lexed = lex(line)
  const names: string[] = []
  let unsupported = lexed.unsupported
  for (const seg of lexed.segments) if (segmentNames(seg, names)) unsupported = true
  if (depth < 3)
    for (const sub of lexed.subs) {
      const inner = analyzeCommand(sub, depth + 1)
      names.push(...inner.names)
      if (inner.unsupportedSyntax) unsupported = true
    }
  return { names, unsupportedSyntax: unsupported }
}

/**
 * True when the simulated shell models every program and every bit of syntax the line uses. A line
 * of assignments only (GREETING=hello) runs no program and is fine.
 */
export function canSimulate(line: string): boolean {
  if (!line.trim()) return false
  const a = analyzeCommand(line)
  if (a.unsupportedSyntax) return false
  // A path (./deploy.sh, /usr/local/bin/x) runs a script or program file: the shell models that.
  return a.names.every((n) => n.includes('/') || isSimulated(n))
}

/** The commands of a code block when the playground can run all of them, otherwise null. */
export function runnableCommands(code: string, lang = 'bash'): string[] | null {
  const cmds = extractCommands(code, lang)
  if (!cmds.length || cmds.length > MAX_QUEUED) return null
  return cmds.every(canSimulate) ? cmds : null
}

/** Link to the playground with commands queued to run, optionally naming the page they came from. */
export function playgroundHref(commands: string[], from?: string): string {
  const params = new URLSearchParams()
  if (commands.length) params.set('cmd', commands.join('\n'))
  if (from) params.set('from', from)
  const qs = params.toString()
  return qs ? `/playground?${qs}` : '/playground'
}

/** Commands queued by ?cmd= (one or more parameters, each one or more newline separated commands). */
export function parseQueuedCommands(params: URLSearchParams): string[] {
  const out: string[] = []
  for (const value of params.getAll('cmd'))
    for (const raw of value.split(/\r?\n/)) {
      const line = raw.replace(/^\s*\$\s+/, '').trim()
      if (!line || line.startsWith('#')) continue
      out.push(line.slice(0, MAX_LINE))
      if (out.length >= MAX_QUEUED) return out
    }
  return out
}

/** The ?from= page name, when it looks like a command name. */
export function parseFrom(params: URLSearchParams): string | null {
  const v = params.get('from')?.trim() ?? ''
  return /^[A-Za-z0-9][A-Za-z0-9._+-]{0,39}$/.test(v) ? v : null
}
