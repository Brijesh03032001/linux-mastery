import { describe, expect, it } from 'vitest'
import { promptAnsi, promptText, promptWidth, stripAnsi, toTerminal, trailingColumn } from './ansi'

const user = { user: 'learner', host: 'lab', cwd: '~/bin', root: false }
const root = { user: 'root', host: 'lab', cwd: '/etc', root: true }

describe('ansi helpers', () => {
  it('strips colour, cursor and title sequences', () => {
    expect(stripAnsi('\x1b[01;34mbin\x1b[0m  \x1b[01;32mfo.sh\x1b[00m')).toBe('bin  fo.sh')
    expect(stripAnsi('\x1b]0;learner@lab: ~\x07ok\x1b[2K\x1b[1A')).toBe('ok')
  })

  it('converts newlines for xterm', () => {
    expect(toTerminal('a\nb\r\nc\n')).toBe('a\r\nb\r\nc\r\n')
  })

  it('renders Ubuntu-style prompts with $ and #', () => {
    expect(promptText(user)).toBe('learner@lab:~/bin$ ')
    expect(promptText(root)).toBe('root@lab:/etc# ')
    expect(stripAnsi(promptAnsi(user))).toBe(promptText(user))
    expect(promptAnsi(user)).toContain('\x1b[01;32mlearner@lab\x1b[00m')
    expect(promptAnsi(user)).toContain('\x1b[01;34m~/bin\x1b[00m')
    expect(promptWidth(user)).toBe(19)
  })

  it('finds where the next prompt starts after output without a final newline', () => {
    expect(trailingColumn('hello\n', 80)).toBe(0)
    expect(trailingColumn('', 80)).toBe(0)
    expect(trailingColumn('line\n\x1b[31mabc\x1b[0m', 80)).toBe(3)
    expect(trailingColumn('x'.repeat(85), 80)).toBe(5)
  })
})
