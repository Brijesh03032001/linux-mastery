// Tokenizer and recursive-descent parser for the bash subset the labs use:
// words with single/double/backslash quoting, $VAR ${VAR} ${VAR:-x} $? $$ $# $@ $1, $(...) and `...`,
// pipes, redirections (> >> < 2> 2>> &> 2>&1 >&2 <<<), ; & && || ! , newlines, comments,
// if/then/elif/else/fi and for/in/do/done. Anything else is reported as unsupported.

export type WordPart =
  | { t: 'lit'; v: string }
  | { t: 'sq'; v: string }
  | { t: 'esc'; v: string }
  | { t: 'dq'; parts: WordPart[] }
  | { t: 'param'; name: string; op?: string; arg?: WordPart[]; length?: boolean }
  | { t: 'cmd'; src: string }

export type Word = WordPart[]

export interface Redirect {
  fd: number
  op: '>' | '>>' | '<' | '>&' | '<&' | '&>' | '&>>' | '<<<' | '>|'
  target: Word
}

export interface SimpleCommand {
  t: 'simple'
  assigns: { name: string; value: Word; append: boolean }[]
  words: Word[]
  redirs: Redirect[]
}
export interface IfCommand {
  t: 'if'
  clauses: { cond: List; body: List }[]
  elseBody: List | null
  redirs: Redirect[]
}
export interface ForCommand {
  t: 'for'
  name: string
  items: Word[] | null
  body: List
  redirs: Redirect[]
}
export interface Unsupported {
  t: 'unsupported'
  what: string
}
export type Command = SimpleCommand | IfCommand | ForCommand | Unsupported

export interface Pipeline {
  negate: boolean
  cmds: Command[]
}
export interface AndOr {
  first: Pipeline
  rest: { op: '&&' | '||'; p: Pipeline }[]
}
export interface ListItem {
  andOr: AndOr
  background: boolean
  /** Source text of this item (for job display) */
  text: string
}
export type List = ListItem[]

export class ParseError extends Error {
  constructor(
    message: string,
    public incomplete = false,
  ) {
    super(message)
  }
}

/** Valid bash that this shell does not model. */
export class UnsupportedSyntax extends Error {}

// ---------------- tokenizer ----------------

type Tok =
  | { k: 'word'; w: Word; raw: string; start: number; end: number }
  | { k: 'op'; v: string; start: number; end: number }
  | { k: 'redir'; fd: number | null; op: string; start: number; end: number }
  | { k: 'nl'; start: number; end: number }
  | { k: 'eof'; start: number; end: number }

const META = new Set([' ', '\t', '\n', '|', '&', ';', '<', '>', '(', ')'])
const SPECIAL_PARAMS = new Set(['?', '$', '#', '@', '*', '!', '-', '0'])

/** Find the end of a $( ... ) starting after "$(": returns index of the matching ")". */
function matchParen(src: string, i: number): number {
  let depth = 1
  while (i < src.length) {
    const c = src[i]
    if (c === '\\') {
      i += 2
      continue
    }
    if (c === "'") {
      const e = src.indexOf("'", i + 1)
      if (e < 0) return -1
      i = e + 1
      continue
    }
    if (c === '"') {
      i++
      while (i < src.length && src[i] !== '"') i += src[i] === '\\' ? 2 : 1
      i++
      continue
    }
    if (c === '(') depth++
    if (c === ')') {
      depth--
      if (depth === 0) return i
    }
    i++
  }
  return -1
}

/** Parse a $... expansion at src[i] === '$'. Returns the part and the index after it, or null if '$' is literal. */
function readDollar(src: string, i: number): { part: WordPart; next: number } | null {
  const c = src[i + 1]
  if (c === undefined) return null
  if (c === '(') {
    if (src[i + 2] === '(') throw new UnsupportedSyntax('arithmetic expansion $(( ))')
    const end = matchParen(src, i + 2)
    if (end < 0) throw new ParseError("unexpected EOF while looking for matching `)'", true)
    return { part: { t: 'cmd', src: src.slice(i + 2, end) }, next: end + 1 }
  }
  if (c === '{') {
    const end = src.indexOf('}', i + 2)
    if (end < 0) throw new ParseError("unexpected EOF while looking for matching `}'", true)
    const body = src.slice(i + 2, end)
    let m = /^#([A-Za-z_][A-Za-z0-9_]*)$/.exec(body)
    if (m) return { part: { t: 'param', name: m[1] as string, length: true }, next: end + 1 }
    // ${X:offset} and ${X:offset:length} (a digit or a space must follow the colon, so ${X:-y} stays a default)
    m = /^([A-Za-z_][A-Za-z0-9_]*):( ?-?\d+)(?::(\d+))?$/.exec(body)
    if (m)
      return {
        part: {
          t: 'param',
          name: m[1] as string,
          op: 'substr',
          arg: [{ t: 'lit', v: `${(m[2] as string).trim()}:${m[3] ?? ''}` }],
        },
        next: end + 1,
      }
    // ${X#pat} ${X##pat} ${X%pat} ${X%%pat} ${X/pat/rep} ${X//pat/rep}
    m = /^([A-Za-z_][A-Za-z0-9_]*)(##|#|%%|%|\/\/|\/)(.*)$/s.exec(body)
    if (m)
      return {
        part: { t: 'param', name: m[1] as string, op: m[2] as string, arg: [{ t: 'sq', v: m[3] as string }] },
        next: end + 1,
      }
    m = /^([A-Za-z_][A-Za-z0-9_]*|[0-9]+|[?$#@*!-])(?:(:?[-=?+])(.*))?$/s.exec(body)
    if (!m) throw new ParseError(`\${${body}}: bad substitution`)
    const part: WordPart = { t: 'param', name: m[1] as string }
    if (m[2]) {
      part.op = m[2]
      part.arg = tokenizeWordText(m[3] ?? '')
    }
    return { part, next: end + 1 }
  }
  if (/[A-Za-z_]/.test(c)) {
    let j = i + 1
    while (j < src.length && /[A-Za-z0-9_]/.test(src[j] as string)) j++
    return { part: { t: 'param', name: src.slice(i + 1, j) }, next: j }
  }
  if (/[0-9]/.test(c) || SPECIAL_PARAMS.has(c)) return { part: { t: 'param', name: c }, next: i + 2 }
  return null
}

/** Tokenize the text of a parameter-expansion argument (already inside ${...}). */
function tokenizeWordText(text: string): Word {
  const parts: WordPart[] = []
  let i = 0
  let lit = ''
  const flush = () => {
    if (lit) parts.push({ t: 'lit', v: lit })
    lit = ''
  }
  while (i < text.length) {
    const c = text[i] as string
    if (c === "'") {
      const e = text.indexOf("'", i + 1)
      flush()
      parts.push({ t: 'sq', v: text.slice(i + 1, e < 0 ? text.length : e) })
      i = e < 0 ? text.length : e + 1
    } else if (c === '"') {
      flush()
      const r = readDouble(text, i + 1)
      parts.push({ t: 'dq', parts: r.parts })
      i = r.next
    } else if (c === '$') {
      const d = readDollar(text, i)
      if (d) {
        flush()
        parts.push(d.part)
        i = d.next
      } else {
        lit += c
        i++
      }
    } else if (c === '\\' && i + 1 < text.length) {
      flush()
      parts.push({ t: 'esc', v: text[i + 1] as string })
      i += 2
    } else {
      lit += c
      i++
    }
  }
  flush()
  return parts
}

/** Read a double-quoted string starting after the opening quote. */
function readDouble(src: string, i: number): { parts: WordPart[]; next: number } {
  const parts: WordPart[] = []
  let lit = ''
  const flush = () => {
    if (lit) parts.push({ t: 'lit', v: lit })
    lit = ''
  }
  while (i < src.length) {
    const c = src[i] as string
    if (c === '"') {
      flush()
      return { parts, next: i + 1 }
    }
    if (c === '\\') {
      const n = src[i + 1]
      if (n !== undefined && '$`"\\\n'.includes(n)) {
        if (n !== '\n') lit += n
        i += 2
        continue
      }
      lit += c
      i++
      continue
    }
    if (c === '$') {
      const d = readDollar(src, i)
      if (d) {
        flush()
        parts.push(d.part)
        i = d.next
        continue
      }
    }
    if (c === '`') {
      const e = src.indexOf('`', i + 1)
      if (e < 0) throw new ParseError("unexpected EOF while looking for matching ``'", true)
      flush()
      parts.push({ t: 'cmd', src: src.slice(i + 1, e) })
      i = e + 1
      continue
    }
    lit += c
    i++
  }
  throw new ParseError('unexpected EOF while looking for matching `"\'', true)
}

export function tokenize(src: string): Tok[] {
  const toks: Tok[] = []
  let i = 0
  while (i < src.length) {
    const c = src[i] as string
    if (c === ' ' || c === '\t') {
      i++
      continue
    }
    if (c === '\\' && src[i + 1] === '\n') {
      i += 2
      continue
    }
    if (c === '#') {
      while (i < src.length && src[i] !== '\n') i++
      continue
    }
    if (c === '\n') {
      toks.push({ k: 'nl', start: i, end: i + 1 })
      i++
      continue
    }
    // operators and redirections
    const three = src.slice(i, i + 3)
    const two = src.slice(i, i + 2)
    if (three === '&>>') {
      toks.push({ k: 'redir', fd: null, op: '&>>', start: i, end: i + 3 })
      i += 3
      continue
    }
    if (three === '<<<') {
      toks.push({ k: 'redir', fd: null, op: '<<<', start: i, end: i + 3 })
      i += 3
      continue
    }
    if (two === '<<') throw new UnsupportedSyntax('here-documents (<<)')
    if (['&&', '||', ';;'].includes(two)) {
      toks.push({ k: 'op', v: two, start: i, end: i + 2 })
      i += 2
      continue
    }
    if (['&>', '>>', '>&', '<&', '>|'].includes(two)) {
      toks.push({ k: 'redir', fd: null, op: two, start: i, end: i + 2 })
      i += 2
      continue
    }
    if (c === '>' || c === '<') {
      toks.push({ k: 'redir', fd: null, op: c, start: i, end: i + 1 })
      i++
      continue
    }
    if ('|&;()'.includes(c)) {
      toks.push({ k: 'op', v: c, start: i, end: i + 1 })
      i++
      continue
    }
    // io number: digits directly followed by < or >
    const io = /^(\d+)(>>|>&|<&|>\||>|<)/.exec(src.slice(i))
    if (io) {
      toks.push({ k: 'redir', fd: Number(io[1]), op: io[2] as string, start: i, end: i + io[0].length })
      i += io[0].length
      continue
    }
    // a word
    const start = i
    const parts: WordPart[] = []
    let lit = ''
    const flush = () => {
      if (lit) parts.push({ t: 'lit', v: lit })
      lit = ''
    }
    while (i < src.length && !META.has(src[i] as string)) {
      const ch = src[i] as string
      if (ch === "'") {
        const e = src.indexOf("'", i + 1)
        if (e < 0) throw new ParseError("unexpected EOF while looking for matching `''", true)
        flush()
        parts.push({ t: 'sq', v: src.slice(i + 1, e) })
        i = e + 1
      } else if (ch === '"') {
        flush()
        const r = readDouble(src, i + 1)
        parts.push({ t: 'dq', parts: r.parts })
        i = r.next
      } else if (ch === '\\') {
        if (i + 1 >= src.length) {
          i++
          continue
        }
        flush()
        if (src[i + 1] !== '\n') parts.push({ t: 'esc', v: src[i + 1] as string })
        i += 2
      } else if (ch === '$') {
        const d = readDollar(src, i)
        if (d) {
          flush()
          parts.push(d.part)
          i = d.next
        } else {
          lit += ch
          i++
        }
      } else if (ch === '`') {
        const e = src.indexOf('`', i + 1)
        if (e < 0) throw new ParseError("unexpected EOF while looking for matching ``'", true)
        flush()
        parts.push({ t: 'cmd', src: src.slice(i + 1, e) })
        i = e + 1
      } else {
        lit += ch
        i++
      }
    }
    flush()
    toks.push({ k: 'word', w: parts, raw: src.slice(start, i), start, end: i })
  }
  toks.push({ k: 'eof', start: src.length, end: src.length })
  return toks
}

// ---------------- parser ----------------

const RESERVED = new Set([
  'if',
  'then',
  'elif',
  'else',
  'fi',
  'for',
  'in',
  'do',
  'done',
  'while',
  'until',
  'case',
  'esac',
  'function',
  '{',
  '}',
  '!',
  'select',
  '[[',
])
const UNSUPPORTED_START = new Set(['while', 'until', 'case', 'function', 'select', '{', '[['])

/** The plain text of a word if it is entirely unquoted literal text. */
export function plainWord(w: Word): string | null {
  if (w.length === 1 && w[0]?.t === 'lit') return w[0].v
  return null
}

export class Parser {
  private p = 0
  constructor(
    private toks: Tok[],
    private src: string,
  ) {}

  static parse(src: string): List {
    const parser = new Parser(tokenize(src), src)
    const list = parser.list(new Set())
    const t = parser.peek()
    if (t.k !== 'eof') parser.unexpected(t)
    return list
  }

  private peek(): Tok {
    return this.toks[this.p] as Tok
  }
  private next(): Tok {
    return this.toks[this.p++] as Tok
  }
  private tokText(t: Tok): string {
    if (t.k === 'nl') return 'newline'
    if (t.k === 'eof') return 'newline'
    if (t.k === 'op') return t.v
    if (t.k === 'redir') return (t.fd ?? '') + t.op
    return t.raw
  }
  private unexpected(t: Tok): never {
    if (t.k === 'eof') throw new ParseError('syntax error: unexpected end of file', true)
    throw new ParseError(`syntax error near unexpected token \`${this.tokText(t)}'`)
  }
  private isWord(t: Tok, v: string) {
    return t.k === 'word' && t.raw === v
  }
  private skipNl() {
    while (this.peek().k === 'nl') this.p++
  }

  /** list := and_or ((';' | '&' | NL) and_or)*, stopping at any reserved word in `stops`. */
  list(stops: Set<string>): List {
    const items: List = []
    this.skipNl()
    for (;;) {
      const t = this.peek()
      if (t.k === 'eof') break
      if (t.k === 'word' && stops.has(t.raw)) break
      if (t.k === 'op' && t.v === ')') break
      const start = t.start
      const ao = this.andOr()
      let background = false
      const sep = this.peek()
      let end = sep.start
      if (sep.k === 'op' && (sep.v === ';' || sep.v === '&')) {
        background = sep.v === '&'
        end = sep.start
        this.p++
      } else if (sep.k === 'nl') {
        this.p++
      } else if (
        sep.k === 'eof' ||
        (sep.k === 'word' && stops.has(sep.raw)) ||
        (sep.k === 'op' && sep.v === ')')
      ) {
        // end of list
      } else {
        this.unexpected(sep)
      }
      items.push({ andOr: ao, background, text: this.src.slice(start, end).trim() })
      this.skipNl()
    }
    return items
  }

  private andOr(): AndOr {
    const first = this.pipeline()
    const rest: AndOr['rest'] = []
    for (;;) {
      const t = this.peek()
      if (t.k === 'op' && (t.v === '&&' || t.v === '||')) {
        this.p++
        this.skipNl()
        rest.push({ op: t.v as '&&' | '||', p: this.pipeline() })
      } else break
    }
    return { first, rest }
  }

  private pipeline(): Pipeline {
    let negate = false
    if (this.isWord(this.peek(), '!')) {
      negate = true
      this.p++
    }
    const cmds = [this.command()]
    for (;;) {
      const t = this.peek()
      if (t.k === 'op' && t.v === '|') {
        this.p++
        this.skipNl()
        cmds.push(this.command())
      } else break
    }
    return { negate, cmds }
  }

  private command(): Command {
    const t = this.peek()
    if (t.k === 'word') {
      if (t.raw === 'if') return this.ifCommand()
      if (t.raw === 'for') return this.forCommand()
      if (UNSUPPORTED_START.has(t.raw)) {
        // swallow the rest so we can report it
        this.p = this.toks.length - 1
        return { t: 'unsupported', what: `${t.raw} compound commands` }
      }
      if (RESERVED.has(t.raw) && t.raw !== '!' && t.raw !== 'in') this.unexpected(t)
      if (/^[A-Za-z_][A-Za-z0-9_]*\(\)$/.test(t.raw) || this.isFuncDef()) {
        this.p = this.toks.length - 1
        return { t: 'unsupported', what: 'shell functions' }
      }
    }
    if (t.k === 'op' && t.v === '(') {
      this.p = this.toks.length - 1
      return { t: 'unsupported', what: 'subshells in parentheses' }
    }
    return this.simple()
  }

  private isFuncDef() {
    const a = this.toks[this.p]
    const b = this.toks[this.p + 1]
    const c = this.toks[this.p + 2]
    return a?.k === 'word' && b?.k === 'op' && b.v === '(' && c?.k === 'op' && c.v === ')'
  }

  private redirect(): Redirect {
    const r = this.next() as Extract<Tok, { k: 'redir' }>
    const target = this.next()
    if (target.k === 'eof' || target.k === 'nl')
      throw new ParseError("syntax error near unexpected token `newline'")
    if (target.k !== 'word') this.unexpected(target)
    const op = r.op as Redirect['op']
    const fd = r.fd ?? (op === '<' || op === '<&' || op === '<<<' ? 0 : 1)
    return { fd, op, target: target.w }
  }

  private simple(): SimpleCommand {
    const cmd: SimpleCommand = { t: 'simple', assigns: [], words: [], redirs: [] }
    for (;;) {
      const t = this.peek()
      if (t.k === 'redir') {
        cmd.redirs.push(this.redirect())
        continue
      }
      if (t.k !== 'word') break
      if (cmd.words.length === 0) {
        const m = /^([A-Za-z_][A-Za-z0-9_]*)(\+?)=/.exec(t.raw)
        const first = t.w[0]
        if (m && first?.t === 'lit' && first.v.startsWith(m[0])) {
          this.p++
          const rest = first.v.slice(m[0].length)
          const value: Word = [...(rest ? [{ t: 'lit' as const, v: rest }] : []), ...t.w.slice(1)]
          cmd.assigns.push({ name: m[1] as string, value, append: m[2] === '+' })
          continue
        }
      }
      this.p++
      cmd.words.push(t.w)
    }
    if (!cmd.words.length && !cmd.assigns.length && !cmd.redirs.length) this.unexpected(this.peek())
    return cmd
  }

  private expectWord(v: string) {
    const t = this.peek()
    if (!this.isWord(t, v)) this.unexpected(t)
    this.p++
  }

  private trailingRedirs(): Redirect[] {
    const out: Redirect[] = []
    while (this.peek().k === 'redir') out.push(this.redirect())
    return out
  }

  private ifCommand(): IfCommand {
    this.expectWord('if')
    const clauses: IfCommand['clauses'] = []
    let cond = this.list(new Set(['then']))
    this.expectWord('then')
    let body = this.list(new Set(['elif', 'else', 'fi']))
    clauses.push({ cond, body })
    let elseBody: List | null = null
    for (;;) {
      const t = this.peek()
      if (this.isWord(t, 'elif')) {
        this.p++
        cond = this.list(new Set(['then']))
        this.expectWord('then')
        body = this.list(new Set(['elif', 'else', 'fi']))
        clauses.push({ cond, body })
        continue
      }
      if (this.isWord(t, 'else')) {
        this.p++
        elseBody = this.list(new Set(['fi']))
      }
      break
    }
    this.expectWord('fi')
    return { t: 'if', clauses, elseBody, redirs: this.trailingRedirs() }
  }

  private forCommand(): ForCommand {
    this.expectWord('for')
    const nameTok = this.next()
    if (nameTok.k !== 'word' || !/^[A-Za-z_][A-Za-z0-9_]*$/.test(nameTok.raw)) this.unexpected(nameTok)
    let items: Word[] | null = null
    this.skipNl()
    if (this.isWord(this.peek(), 'in')) {
      this.p++
      items = []
      while (this.peek().k === 'word' && !this.isWord(this.peek(), 'do'))
        items.push((this.next() as Extract<Tok, { k: 'word' }>).w)
    }
    const sep = this.peek()
    if ((sep.k === 'op' && sep.v === ';') || sep.k === 'nl') this.p++
    this.skipNl()
    this.expectWord('do')
    const body = this.list(new Set(['done']))
    this.expectWord('done')
    return { t: 'for', name: nameTok.raw, items, body, redirs: this.trailingRedirs() }
  }
}
