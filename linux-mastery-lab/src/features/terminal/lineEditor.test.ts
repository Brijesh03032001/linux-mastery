import { describe, expect, it } from 'vitest'
import { formatColumns, LineEditor, parseInput, type EditorEvent, type Key } from './lineEditor'

/** A minimal VT100 screen: enough to check what the editor's escape sequences draw. */
class Screen {
  rows: string[][] = [[]]
  row = 0
  col = 0
  pending = false
  constructor(readonly cols: number) {}
  private line(r: number) {
    while (this.rows.length <= r) this.rows.push([])
    return this.rows[r] as string[]
  }
  write(s: string) {
    for (let i = 0; i < s.length; i++) {
      const ch = s[i] as string
      if (ch === '\x1b' && s[i + 1] === '[') {
        let j = i + 2
        while (j < s.length && !/[@-~]/.test(s[j] as string)) j++
        const n = Number(s.slice(i + 2, j) || '1')
        const f = s[j]
        if (f === 'A') this.row = Math.max(0, this.row - n)
        if (f === 'B') this.row += n
        if (f === 'C') this.col = Math.min(this.cols - 1, this.col + n)
        if (f === 'D') this.col = Math.max(0, this.col - n)
        if (f === 'K') this.line(this.row).length = Math.min(this.line(this.row).length, this.col)
        if (f === 'J') {
          this.line(this.row).length = Math.min(this.line(this.row).length, this.col)
          this.rows.length = this.row + 1
        }
        this.pending = false
        i = j
        continue
      }
      if (ch === '\r') {
        this.col = 0
        this.pending = false
      } else if (ch === '\n') {
        this.row++
        this.line(this.row)
        this.pending = false
      } else if (ch === '\b') {
        if (this.col > 0) this.col--
        this.pending = false
      } else {
        if (this.pending) {
          this.row++
          this.col = 0
          this.pending = false
        }
        const l = this.line(this.row)
        while (l.length < this.col) l.push(' ')
        l[this.col] = ch
        if (this.col === this.cols - 1) this.pending = true
        else this.col++
      }
    }
  }
  text() {
    return this.rows.map((r) => r.join('').trimEnd())
  }
}

function setup(cols = 40, prompt = '$ ') {
  const screen = new Screen(cols)
  const ed = new LineEditor({ cols })
  screen.write(prompt)
  ed.begin(prompt.length)
  const events: EditorEvent[] = []
  const type = (data: string) => {
    for (const k of parseInput(data)) {
      const ev = ed.handle(k)
      events.push(ev)
      if ('out' in ev) screen.write(ev.out)
    }
    return events[events.length - 1] as EditorEvent
  }
  const prompt2 = () => {
    screen.write(prompt)
    ed.begin(prompt.length)
  }
  return { screen, ed, type, events, prompt: prompt2 }
}

const keys = (data: string): Key[] => parseInput(data)

describe('parseInput', () => {
  it('splits printable runs and control keys', () => {
    expect(keys('ls -l\r')).toEqual([{ t: 'text', s: 'ls -l' }, { t: 'enter' }])
    expect(keys('\x7f\b\t')).toEqual([{ t: 'backspace' }, { t: 'backspace' }, { t: 'tab' }])
  })
  it('decodes arrows, Home, End and Delete in both cursor modes', () => {
    expect(keys('\x1b[A\x1b[B\x1b[C\x1b[D')).toEqual([
      { t: 'up' },
      { t: 'down' },
      { t: 'right' },
      { t: 'left' },
    ])
    expect(keys('\x1bOA\x1bOD')).toEqual([{ t: 'up' }, { t: 'left' }])
    expect(keys('\x1b[H\x1b[F\x1bOH\x1bOF\x1b[1~\x1b[4~\x1b[7~\x1b[8~')).toEqual([
      { t: 'home' },
      { t: 'end' },
      { t: 'home' },
      { t: 'end' },
      { t: 'home' },
      { t: 'end' },
      { t: 'home' },
      { t: 'end' },
    ])
    expect(keys('\x1b[3~')).toEqual([{ t: 'delete' }])
  })
  it('decodes word movement (Alt+B/F and Ctrl+arrows)', () => {
    expect(keys('\x1bb\x1bf\x1b[1;5D\x1b[1;5C')).toEqual([
      { t: 'wordLeft' },
      { t: 'wordRight' },
      { t: 'wordLeft' },
      { t: 'wordRight' },
    ])
  })
  it('decodes Ctrl keys', () => {
    expect(keys('\x01\x05\x15\x0b\x17\x0c\x03\x04\x19')).toEqual([
      { t: 'ctrl', k: 'a' },
      { t: 'ctrl', k: 'e' },
      { t: 'ctrl', k: 'u' },
      { t: 'ctrl', k: 'k' },
      { t: 'ctrl', k: 'w' },
      { t: 'ctrl', k: 'l' },
      { t: 'ctrl', k: 'c' },
      { t: 'ctrl', k: 'd' },
      { t: 'ctrl', k: 'y' },
    ])
    expect(keys('\x02\x06\x10\x0e')).toEqual([{ t: 'left' }, { t: 'right' }, { t: 'up' }, { t: 'down' }])
  })
  it('turns a multi-line paste into lines and Enters', () => {
    expect(keys('echo a\r\necho b\n')).toEqual([
      { t: 'text', s: 'echo a' },
      { t: 'enter' },
      { t: 'text', s: 'echo b' },
      { t: 'enter' },
    ])
  })
  it('reports a lone Escape and ignores unknown sequences', () => {
    expect(keys('\x1b')).toEqual([{ t: 'escape' }])
    expect(keys('\x1b[200~x')).toEqual([{ t: 'text', s: 'x' }])
    expect(keys('\x00\x1f')).toEqual([])
  })
})

describe('LineEditor editing', () => {
  it('inserts typed and pasted text', () => {
    const { screen, ed, type } = setup()
    type('echo')
    type(' hello world')
    expect(ed.line).toBe('echo hello world')
    expect(screen.text()[0]).toBe('$ echo hello world')
    expect(screen.col).toBe(2 + 16)
  })

  it('inserts in the middle and keeps the cursor there', () => {
    const { screen, ed, type } = setup()
    type('ech hi')
    type('\x1b[D\x1b[D\x1b[D')
    type('o')
    expect(ed.line).toBe('echo hi')
    expect(ed.cursor).toBe(4)
    expect(screen.text()[0]).toBe('$ echo hi')
    expect(screen.col).toBe(6)
  })

  it('Backspace at the end and in the middle', () => {
    const { screen, ed, type } = setup()
    type('lss')
    type('\x7f')
    expect(ed.line).toBe('ls')
    expect(screen.text()[0]).toBe('$ ls')
    type(' -la\x1b[D\x1b[D\x7f')
    expect(ed.line).toBe('ls la')
    expect(screen.text()[0]).toBe('$ ls la')
    expect(screen.col).toBe(5)
  })

  it('Backspace at the start does nothing', () => {
    const { ed, type } = setup()
    expect(type('\x7f')).toEqual({ type: 'none' })
    expect(ed.line).toBe('')
  })

  it('Delete removes the character under the cursor', () => {
    const { screen, ed, type } = setup()
    type('cat x.txt')
    type('\x1b[H\x1b[3~')
    expect(ed.line).toBe('at x.txt')
    expect(screen.text()[0]).toBe('$ at x.txt')
    type('\x1b[F')
    expect(type('\x1b[3~')).toEqual({ type: 'none' })
  })

  it('Left, Right, Home and End move without changing the line', () => {
    const { screen, ed, type } = setup()
    type('pwd')
    type('\x1b[D')
    expect(ed.cursor).toBe(2)
    type('\x1b[C')
    expect(ed.cursor).toBe(3)
    expect(type('\x1b[C')).toEqual({ type: 'none' })
    type('\x1b[H')
    expect(ed.cursor).toBe(0)
    expect(screen.col).toBe(2)
    expect(type('\x1b[D')).toEqual({ type: 'none' })
    type('\x1b[F')
    expect(ed.cursor).toBe(3)
    expect(screen.col).toBe(5)
    expect(ed.line).toBe('pwd')
  })

  it('Ctrl+A and Ctrl+E jump to the ends', () => {
    const { screen, ed, type } = setup()
    type('uname -r')
    type('\x01')
    expect(ed.cursor).toBe(0)
    expect(screen.col).toBe(2)
    type('\x05')
    expect(ed.cursor).toBe(8)
    expect(screen.col).toBe(10)
  })

  it('Ctrl+U kills to the start and Ctrl+Y yanks it back', () => {
    const { screen, ed, type } = setup()
    type('sudo systemctl status')
    type('\x1b[D\x1b[D\x1b[D\x1b[D\x1b[D\x1b[D')
    type('\x15')
    expect(ed.line).toBe('status')
    expect(ed.cursor).toBe(0)
    expect(screen.text()[0]).toBe('$ status')
    type('\x19')
    expect(ed.line).toBe('sudo systemctl status')
  })

  it('Ctrl+K kills to the end', () => {
    const { screen, ed, type } = setup()
    type('ls -la /tmp')
    type('\x01\x1b[C\x1b[C')
    type('\x0b')
    expect(ed.line).toBe('ls')
    expect(screen.text()[0]).toBe('$ ls')
    expect(type('\x0b')).toEqual({ type: 'none' })
  })

  it('Ctrl+W deletes the whitespace-delimited word before the cursor', () => {
    const { screen, ed, type } = setup()
    type('chmod u+x ./fo.sh  ')
    type('\x17')
    expect(ed.line).toBe('chmod u+x ')
    expect(screen.text()[0]).toBe('$ chmod u+x')
    type('\x17\x17')
    expect(ed.line).toBe('')
    expect(type('\x17')).toEqual({ type: 'none' })
  })

  it('Alt+B and Alt+F move by words', () => {
    const { ed, type } = setup()
    type('grep -rl ERROR /var/log')
    type('\x1bb')
    expect(ed.cursor).toBe(20)
    type('\x1bb\x1bb')
    expect(ed.cursor).toBe(9)
    type('\x1bf')
    expect(ed.cursor).toBe(14)
  })

  it('Ctrl+D deletes forward, or signals end of input on an empty line', () => {
    const { ed, type } = setup()
    expect(type('\x04')).toEqual({ type: 'eof' })
    type('ab\x01\x04')
    expect(ed.line).toBe('b')
  })
})

describe('LineEditor events', () => {
  it('Enter submits the line and moves to a new row', () => {
    const { screen, ed, type } = setup()
    type('ls -l')
    type('\x1b[H')
    const ev = type('\r')
    expect(ev).toMatchObject({ type: 'submit', line: 'ls -l' })
    expect(screen.row).toBe(1)
    expect(screen.col).toBe(0)
    expect(ed.line).toBe('')
  })

  it('Ctrl+C prints ^C and abandons the line', () => {
    const { screen, ed, type } = setup()
    type('rm -rf /tmp/x')
    type('\x01')
    const ev = type('\x03')
    expect(ev.type).toBe('cancel')
    expect(screen.text()[0]).toBe('$ rm -rf /tmp/x^C')
    expect(screen.row).toBe(1)
    expect(ed.line).toBe('')
  })

  it('Ctrl+L asks the host to clear, and resume() redraws the line', () => {
    const { ed, type } = setup()
    type('df -h')
    expect(type('\x0c')).toEqual({ type: 'clear' })
    const screen = new Screen(40)
    screen.write('$ ')
    screen.write(ed.resume(2))
    expect(screen.text()[0]).toBe('$ df -h')
    expect(screen.col).toBe(7)
  })

  it('Tab reports the line and cursor, and flags a second Tab in a row', () => {
    const { type } = setup()
    type('cat /et')
    expect(type('\t')).toEqual({ type: 'tab', line: 'cat /et', cursor: 7, double: false })
    expect(type('\t')).toEqual({ type: 'tab', line: 'cat /et', cursor: 7, double: true })
    type('c')
    expect(type('\t')).toMatchObject({ double: false })
  })

  it('setLine applies a completion and places the cursor', () => {
    const { screen, ed } = setup()
    screen.write(ed.setLine('cat /etc/', 9))
    expect(screen.text()[0]).toBe('$ cat /etc/')
    expect(ed.cursor).toBe(9)
    screen.write(ed.setLine('ls bin', 2))
    expect(screen.text()[0]).toBe('$ ls bin')
    expect(screen.col).toBe(4)
  })

  it('Escape is reported so the host can release focus', () => {
    const { type } = setup()
    expect(type('\x1b')).toEqual({ type: 'escape' })
  })
})

describe('LineEditor history', () => {
  it('Up and Down walk history and keep the draft', () => {
    const { screen, ed, type, prompt } = setup()
    type('ls\r')
    prompt()
    type('pwd\r')
    prompt()
    type('echo dra')
    type('\x1b[A')
    expect(ed.line).toBe('pwd')
    type('\x1b[A')
    expect(ed.line).toBe('ls')
    expect(type('\x1b[A')).toEqual({ type: 'none' })
    type('\x1b[B\x1b[B')
    expect(ed.line).toBe('echo dra')
    expect(screen.text()[screen.row]).toBe('$ echo dra')
    expect(type('\x1b[B')).toEqual({ type: 'none' })
  })

  it('ignores duplicates and lines starting with a space (HISTCONTROL=ignoreboth)', () => {
    const { ed, type } = setup()
    type('ls\r')
    ed.begin(2)
    type('ls\r')
    ed.begin(2)
    type(' secret\r')
    ed.begin(2)
    type('\r')
    expect(ed.historyEntries).toEqual(['ls'])
  })

  it('loadHistory seeds entries', () => {
    const { ed, type } = setup()
    ed.loadHistory(['id', 'whoami'])
    type('\x1b[A')
    expect(ed.line).toBe('whoami')
  })
})

describe('LineEditor wrapping', () => {
  it('wraps long lines and redraws edits across rows', () => {
    const { screen, ed, type } = setup(10)
    type('abcdefghij')
    // "$ " + 10 chars = 12 columns: two rows
    expect(screen.text()).toEqual(['$ abcdefgh', 'ij'])
    type('\x01')
    expect(screen.row).toBe(0)
    expect(screen.col).toBe(2)
    type('X')
    expect(ed.line).toBe('Xabcdefghij')
    expect(screen.text()).toEqual(['$ Xabcdefg', 'hij'])
    expect(screen.row).toBe(0)
    expect(screen.col).toBe(3)
    type('\x05\x7f\x7f\x7f\x7f')
    expect(screen.text()).toEqual(['$ Xabcdef'])
    expect(ed.line).toBe('Xabcdef')
  })

  it('handles input ending exactly at the right margin', () => {
    const { screen, ed, type } = setup(10)
    type('12345678')
    expect(screen.row).toBe(1)
    expect(screen.col).toBe(0)
    type('\x7f')
    expect(ed.line).toBe('1234567')
    expect(screen.text()[0]).toBe('$ 1234567')
    expect(screen.row).toBe(0)
    type('8')
    const ev = type('\r')
    expect(ev.type).toBe('submit')
    expect(screen.row).toBe(1)
    expect(screen.col).toBe(0)
  })

  it('setCols changes the wrap width', () => {
    const { screen, ed, type } = setup(10)
    ed.setCols(40)
    type('abcdefghijkl')
    expect(screen.text()[0]).toBe('$ abcdefgh')
    expect(ed.line).toBe('abcdefghijkl')
  })
})

describe('formatColumns', () => {
  it('lays candidates out top to bottom', () => {
    expect(formatColumns(['alpha', 'beta', 'gamma', 'delta', 'eps'], 14)).toBe(
      'alpha  delta\r\nbeta   eps\r\ngamma',
    )
    expect(formatColumns(['alpha', 'beta', 'gamma', 'delta', 'eps'], 20)).toBe(
      'alpha  gamma  eps\r\nbeta   delta',
    )
  })
  it('puts one per line when the width is small and returns empty for none', () => {
    expect(formatColumns(['a-long-name', 'b'], 5)).toBe('a-long-name\r\nb')
    expect(formatColumns([], 80)).toBe('')
  })
})
