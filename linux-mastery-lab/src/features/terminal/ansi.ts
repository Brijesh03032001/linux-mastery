// Small pure helpers shared by the terminal and the live region.
import type { PromptInfo } from '@/engine/protocol'

// CSI sequences, OSC titles (ended by BEL or ST) and single-character escapes.
// eslint-disable-next-line no-control-regex
const ANSI = /\x1b\[[0-?]*[ -/]*[@-~]|\x1b\][^\x07\x1b]*(?:\x07|\x1b\\)|\x1b[@-Z\\-_]/g

/** Remove colour and cursor sequences, for screen readers and width calculations. */
export function stripAnsi(s: string): string {
  return s.replace(ANSI, '')
}

/** Engine output uses \n; xterm needs \r\n. */
export function toTerminal(s: string): string {
  return s.replace(/\r?\n/g, '\r\n')
}

/** Ubuntu's default coloured PS1: bold green user@host, bold blue directory, then $ or #. */
export function promptAnsi(p: PromptInfo): string {
  return `\x1b[01;32m${p.user}@${p.host}\x1b[00m:\x1b[01;34m${p.cwd}\x1b[00m${p.root ? '#' : '$'} `
}

export function promptText(p: PromptInfo): string {
  return `${p.user}@${p.host}:${p.cwd}${p.root ? '#' : '$'} `
}

/** Visible width of the prompt in columns. */
export function promptWidth(p: PromptInfo): number {
  return Array.from(promptText(p)).length
}

/** Column where the next output starts, given text already written on the current row. */
export function trailingColumn(output: string, cols: number): number {
  const plain = stripAnsi(output)
  const lastBreak = plain.lastIndexOf('\n')
  const tail = lastBreak === -1 ? plain : plain.slice(lastBreak + 1)
  const width = Array.from(tail.replace(/\r/g, '')).length
  return cols > 0 ? width % cols : width
}
