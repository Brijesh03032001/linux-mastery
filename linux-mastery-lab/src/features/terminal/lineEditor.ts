// A small readline: the line editor behind the lab terminal. Pure TypeScript with no DOM, so it is
// unit-tested in Node. The host (LabTerminal) turns xterm input into keys with parseInput(), feeds
// them to LineEditor.handle() one at a time and writes the returned ANSI to the terminal.
//
// Geometry: positions are counted in columns from the start of the row where the prompt began.
// `begin(offset)` is called after the prompt is written, with offset = the prompt's visible width
// (plus any text already on that row). Lines longer than the terminal wrap; moves use relative
// cursor sequences, so the editor works without knowing the absolute screen row.

export type CtrlKey = 'a' | 'e' | 'u' | 'k' | 'w' | 'l' | 'c' | 'd' | 'y'

export type Key =
  | { t: 'text'; s: string }
  | { t: 'enter' }
  | { t: 'backspace' }
  | { t: 'delete' }
  | { t: 'left' }
  | { t: 'right' }
  | { t: 'wordLeft' }
  | { t: 'wordRight' }
  | { t: 'home' }
  | { t: 'end' }
  | { t: 'up' }
  | { t: 'down' }
  | { t: 'tab' }
  | { t: 'escape' }
  | { t: 'ctrl'; k: CtrlKey }

export type EditorEvent =
  | { type: 'none' }
  | { type: 'render'; out: string }
  /** Enter: the line to run. `out` moves the cursor past the input and starts a new row. */
  | { type: 'submit'; line: string; out: string }
  /** Ctrl+C: `out` prints ^C and a newline; the host prints a fresh prompt. */
  | { type: 'cancel'; out: string }
  /** Tab: the host asks the engine to complete `line` at `cursor`. `double` is a second Tab in a row. */
  | { type: 'tab'; line: string; cursor: number; double: boolean }
  /** Ctrl+L: the host clears the screen, rewrites the prompt and calls resume(). */
  | { type: 'clear' }
  /** Ctrl+D on an empty line */
  | { type: 'eof' }
  /** Escape: the host may release keyboard focus */
  | { type: 'escape' }

const ESC = '\x1b'
const CLEAR_TO_END = `${ESC}[J`

/** Split raw terminal input (keystrokes or a paste) into keys. */
export function parseInput(data: string): Key[] {
  const keys: Key[] = []
  let text = ''
  const flush = () => {
    if (text) keys.push({ t: 'text', s: text })
    text = ''
  }
  let i = 0
  while (i < data.length) {
    const ch = data[i] as string
    if (ch === ESC) {
      flush()
      const next = data[i + 1]
      if (next === '[') {
        // CSI: parameters, then a final byte in @..~
        let j = i + 2
        while (j < data.length && !/[@-~]/.test(data[j] as string)) j++
        const params = data.slice(i + 2, j)
        const final = data[j] ?? ''
        i = j + 1
        const key = csiKey(params, final)
        if (key) keys.push(key)
        continue
      }
      if (next === 'O') {
        const final = data[i + 2] ?? ''
        i += 3
        const key = csiKey('', final)
        if (key) keys.push(key)
        continue
      }
      if (next === 'b' || next === 'B') {
        keys.push({ t: 'wordLeft' })
        i += 2
        continue
      }
      if (next === 'f' || next === 'F') {
        keys.push({ t: 'wordRight' })
        i += 2
        continue
      }
      if (next === '\x7f') {
        // Alt+Backspace: like Ctrl+W
        keys.push({ t: 'ctrl', k: 'w' })
        i += 2
        continue
      }
      keys.push({ t: 'escape' })
      i += 1
      continue
    }
    const code = ch.charCodeAt(0)
    if (ch === '\r' || ch === '\n') {
      flush()
      keys.push({ t: 'enter' })
      // treat \r\n from a paste as one Enter
      if (ch === '\r' && data[i + 1] === '\n') i++
    } else if (ch === '\x7f' || ch === '\b') {
      flush()
      keys.push({ t: 'backspace' })
    } else if (ch === '\t') {
      flush()
      keys.push({ t: 'tab' })
    } else if (code < 0x20) {
      flush()
      const k = CTRL_MAP[code]
      if (k) keys.push(k)
    } else {
      text += ch
    }
    i++
  }
  flush()
  return keys
}

const CTRL_MAP: Record<number, Key> = {
  0x01: { t: 'ctrl', k: 'a' },
  0x02: { t: 'left' },
  0x03: { t: 'ctrl', k: 'c' },
  0x04: { t: 'ctrl', k: 'd' },
  0x05: { t: 'ctrl', k: 'e' },
  0x06: { t: 'right' },
  0x0b: { t: 'ctrl', k: 'k' },
  0x0c: { t: 'ctrl', k: 'l' },
  0x0e: { t: 'down' },
  0x10: { t: 'up' },
  0x15: { t: 'ctrl', k: 'u' },
  0x17: { t: 'ctrl', k: 'w' },
  0x19: { t: 'ctrl', k: 'y' },
}

function csiKey(params: string, final: string): Key | null {
  const ctrlMod = params.endsWith(';5') || params.endsWith(';3')
  switch (final) {
    case 'A':
      return { t: 'up' }
    case 'B':
      return { t: 'down' }
    case 'C':
      return ctrlMod ? { t: 'wordRight' } : { t: 'right' }
    case 'D':
      return ctrlMod ? { t: 'wordLeft' } : { t: 'left' }
    case 'H':
      return { t: 'home' }
    case 'F':
      return { t: 'end' }
    case '~':
      if (params === '1' || params === '7') return { t: 'home' }
      if (params === '4' || params === '8') return { t: 'end' }
      if (params === '3') return { t: 'delete' }
      return null
    default:
      return null
  }
}

export interface LineEditorOptions {
  cols?: number
  /** Entries kept for Up/Down */
  maxHistory?: number
}

export class LineEditor {
  private chars: string[] = []
  private cur = 0
  private origin = 0
  /** Where the terminal cursor is now, in columns from the prompt row start */
  private shown = 0
  private cols: number
  private history: string[] = []
  private histIndex = 0
  private draft: string[] = []
  private killed = ''
  private lastWasTab = false
  private readonly maxHistory: number

  constructor(opts: LineEditorOptions = {}) {
    this.cols = Math.max(2, opts.cols ?? 80)
    this.maxHistory = opts.maxHistory ?? 500
  }

  get line() {
    return this.chars.join('')
  }
  get cursor() {
    return this.cur
  }
  get historyEntries(): readonly string[] {
    return this.history
  }

  setCols(cols: number) {
    this.cols = Math.max(2, cols)
  }

  /** Start a new, empty line after a prompt of visible width `offset`. */
  begin(offset: number) {
    this.chars = []
    this.cur = 0
    this.origin = offset
    this.shown = offset
    this.histIndex = this.history.length
    this.draft = []
    this.lastWasTab = false
  }

  /** Redraw the current line after the host rewrote the prompt (after Ctrl+L or a completion list). */
  resume(offset: number): string {
    this.origin = offset
    this.shown = offset
    return this.redraw()
  }

  /** Replace the line (for completions). Returns the redraw sequence. */
  setLine(line: string, cursor = line.length): string {
    this.chars = Array.from(line)
    this.cur = Math.max(0, Math.min(this.chars.length, Array.from(line.slice(0, cursor)).length))
    return this.redraw()
  }

  /**
   * Move below the input without submitting it (to print completion candidates). The host then
   * writes a new prompt and calls resume().
   */
  exitLine(): string {
    const end = this.endPos()
    return this.moveTo(end) + (end > this.origin && end % this.cols === 0 ? '' : '\r\n')
  }

  /** Seed history (for example from a previous session). */
  loadHistory(lines: string[]) {
    this.history = lines.slice(-this.maxHistory)
    this.histIndex = this.history.length
  }

  handle(key: Key): EditorEvent {
    const wasTab = this.lastWasTab
    this.lastWasTab = key.t === 'tab'
    switch (key.t) {
      case 'text': {
        const ins = Array.from(key.s)
        const atEnd = this.cur === this.chars.length
        this.chars.splice(this.cur, 0, ...ins)
        this.cur += ins.length
        if (atEnd) return this.appendFast(key.s, ins.length)
        return { type: 'render', out: this.redraw() }
      }
      case 'enter': {
        const line = this.line
        const end = this.endPos()
        // When the input ends exactly at the right margin the cursor already sits on a fresh row.
        const out = this.moveTo(end) + (end > this.origin && end % this.cols === 0 ? '' : '\r\n')
        this.remember(line)
        this.chars = []
        this.cur = 0
        return { type: 'submit', line, out }
      }
      case 'backspace': {
        if (this.cur === 0) return { type: 'none' }
        const atEnd = this.cur === this.chars.length
        this.chars.splice(this.cur - 1, 1)
        this.cur--
        if (atEnd && this.shown % this.cols !== 0) {
          this.shown--
          return { type: 'render', out: `\b${ESC}[K` }
        }
        return { type: 'render', out: this.redraw() }
      }
      case 'delete': {
        if (this.cur >= this.chars.length) return { type: 'none' }
        this.chars.splice(this.cur, 1)
        return { type: 'render', out: this.redraw() }
      }
      case 'left':
        if (this.cur === 0) return { type: 'none' }
        this.cur--
        return { type: 'render', out: this.moveTo(this.pos(this.cur)) }
      case 'right':
        if (this.cur >= this.chars.length) return { type: 'none' }
        this.cur++
        return { type: 'render', out: this.moveTo(this.pos(this.cur)) }
      case 'wordLeft':
        this.cur = this.wordStartBefore(this.cur, isWordChar)
        return { type: 'render', out: this.moveTo(this.pos(this.cur)) }
      case 'wordRight':
        this.cur = this.wordEndAfter(this.cur)
        return { type: 'render', out: this.moveTo(this.pos(this.cur)) }
      case 'home':
        this.cur = 0
        return { type: 'render', out: this.moveTo(this.pos(0)) }
      case 'end':
        this.cur = this.chars.length
        return { type: 'render', out: this.moveTo(this.pos(this.cur)) }
      case 'up':
        return this.historyStep(-1)
      case 'down':
        return this.historyStep(1)
      case 'tab':
        return {
          type: 'tab',
          line: this.line,
          cursor: this.line.length - this.chars.slice(this.cur).join('').length,
          double: wasTab,
        }
      case 'escape':
        return { type: 'escape' }
      case 'ctrl':
        return this.ctrl(key.k)
    }
  }

  private ctrl(k: CtrlKey): EditorEvent {
    switch (k) {
      case 'a':
        this.cur = 0
        return { type: 'render', out: this.moveTo(this.pos(0)) }
      case 'e':
        this.cur = this.chars.length
        return { type: 'render', out: this.moveTo(this.pos(this.cur)) }
      case 'u': {
        if (this.cur === 0) return { type: 'none' }
        this.killed = this.chars.slice(0, this.cur).join('')
        this.chars.splice(0, this.cur)
        this.cur = 0
        return { type: 'render', out: this.redraw() }
      }
      case 'k': {
        if (this.cur >= this.chars.length) return { type: 'none' }
        this.killed = this.chars.slice(this.cur).join('')
        this.chars.splice(this.cur)
        return { type: 'render', out: this.redraw() }
      }
      case 'w': {
        if (this.cur === 0) return { type: 'none' }
        // unix-word-rubout: words are delimited by whitespace
        const start = this.wordStartBefore(this.cur, (c) => !/\s/.test(c))
        this.killed = this.chars.slice(start, this.cur).join('')
        this.chars.splice(start, this.cur - start)
        this.cur = start
        return { type: 'render', out: this.redraw() }
      }
      case 'y': {
        if (!this.killed) return { type: 'none' }
        return this.handle({ t: 'text', s: this.killed })
      }
      case 'l':
        return { type: 'clear' }
      case 'c': {
        const out = this.moveTo(this.endPos()) + '^C\r\n'
        this.chars = []
        this.cur = 0
        this.histIndex = this.history.length
        return { type: 'cancel', out }
      }
      case 'd': {
        if (this.chars.length === 0) return { type: 'eof' }
        return this.handle({ t: 'delete' })
      }
    }
  }

  private historyStep(dir: -1 | 1): EditorEvent {
    const next = this.histIndex + dir
    if (next < 0 || next > this.history.length) return { type: 'none' }
    if (this.histIndex === this.history.length) this.draft = [...this.chars]
    this.histIndex = next
    this.chars = next === this.history.length ? [...this.draft] : Array.from(this.history[next] ?? '')
    this.cur = this.chars.length
    return { type: 'render', out: this.redraw() }
  }

  private remember(line: string) {
    // Ubuntu's ~/.bashrc sets HISTCONTROL=ignoreboth: skip lines starting with a space and repeats.
    if (line.trim() && !/^\s/.test(line) && this.history[this.history.length - 1] !== line) {
      this.history.push(line)
      if (this.history.length > this.maxHistory) this.history.shift()
    }
    this.histIndex = this.history.length
    this.draft = []
  }

  private wordStartBefore(i: number, inWord: (c: string) => boolean) {
    let j = i
    while (j > 0 && !inWord(this.chars[j - 1] as string)) j--
    while (j > 0 && inWord(this.chars[j - 1] as string)) j--
    return j
  }

  private wordEndAfter(i: number) {
    let j = i
    while (j < this.chars.length && !isWordChar(this.chars[j] as string)) j++
    while (j < this.chars.length && isWordChar(this.chars[j] as string)) j++
    return j
  }

  private pos(index: number) {
    return this.origin + index
  }
  private endPos() {
    return this.origin + this.chars.length
  }

  /** Relative cursor movement from the shown position to `target`. */
  private moveTo(target: number): string {
    const from = this.shown
    this.shown = target
    if (from === target) return ''
    const fromRow = Math.floor(from / this.cols)
    const toRow = Math.floor(target / this.cols)
    const toCol = target % this.cols
    const fromCol = from % this.cols
    let out = ''
    if (toRow < fromRow) out += `${ESC}[${fromRow - toRow}A`
    else if (toRow > fromRow) out += `${ESC}[${toRow - fromRow}B`
    if (toRow === fromRow && toCol < fromCol && fromCol - toCol <= 4) {
      out += '\b'.repeat(fromCol - toCol)
    } else if (toCol !== fromCol || toRow !== fromRow) {
      out += '\r' + (toCol > 0 ? `${ESC}[${toCol}C` : '')
    }
    return out
  }

  /**
   * After writing up to an exact multiple of the width, xterm holds the cursor at the last column
   * ("pending wrap"). Emit \r\n so the cursor really sits at column 0 of the next row.
   */
  private wrapFix(end: number): string {
    return end > this.origin && end % this.cols === 0 ? '\r\n' : ''
  }

  private appendFast(s: string, count: number): EditorEvent {
    const before = this.shown
    const end = before + count
    this.shown = end
    return { type: 'render', out: s + this.wrapFix(end) }
  }

  /** Rewrite the whole input after the prompt and put the cursor back. */
  private redraw(): string {
    let out = this.moveTo(this.origin)
    out += this.chars.join('') + CLEAR_TO_END
    const end = this.endPos()
    out += this.wrapFix(end)
    this.shown = end
    out += this.moveTo(this.pos(this.cur))
    return out
  }
}

function isWordChar(c: string) {
  return /[\p{L}\p{N}_]/u.test(c)
}

/** Lay out completion candidates in columns, top to bottom, like bash and ls. */
export function formatColumns(items: string[], width: number): string {
  if (items.length === 0) return ''
  const gap = 2
  const maxLen = Math.max(...items.map((s) => s.length))
  const perRow = Math.max(1, Math.floor((width + gap) / (maxLen + gap)))
  const rows = Math.ceil(items.length / perRow)
  const lines: string[] = []
  for (let r = 0; r < rows; r++) {
    let line = ''
    for (let c = 0; c < perRow; c++) {
      const item = items[c * rows + r]
      if (item === undefined) continue
      const isLast = (c + 1) * rows + r >= items.length
      line += isLast ? item : item.padEnd(maxLen + gap)
    }
    lines.push(line.trimEnd())
  }
  return lines.join('\r\n')
}
