// The context every program and builtin receives, and the program registry.
import type { Machine } from '../machine'
import type { IO, Shell } from '../types'
import type { Cred } from '../vfs'

export interface Ctx {
  m: Machine
  sh: Shell
  /** Effective credentials (setuid programs run as the file owner) */
  cred: Cred
  /** Real uid of the caller */
  ruid: number
  argv: string[]
  env: Record<string, string>
  io: IO
  /** stdout is the terminal (not a pipe or file) */
  tty: boolean
  /** Typed at the interactive prompt as a plain command: may start a new shell session */
  top: boolean
  /** Started with & */
  bg: boolean
  pid: number
  /** Prefix for bash-style errors: "bash" or "./fo.sh: line 3" */
  prefix: string
  out(s: string): void
  err(s: string): void
}

export type Program = (c: Ctx) => number

export const PROGRAMS: Record<string, Program> = {}

/** Directory each program is installed in (default /usr/bin). */
export const INSTALL_DIR: Record<string, string> = {}

export function register(names: string | string[], fn: Program, dir = '/usr/bin') {
  for (const n of Array.isArray(names) ? names : [names]) {
    PROGRAMS[n] = fn
    INSTALL_DIR[n] = dir
  }
}

/** Parse short and long options GNU-style. Unknown options are returned for the caller to report. */
export function parseOpts(
  args: string[],
  spec: { flags?: string; withArg?: string; long?: Record<string, string>; longArg?: string[] },
): { flags: Set<string>; values: Map<string, string[]>; rest: string[]; bad: string | null } {
  const flags = new Set<string>()
  const values = new Map<string, string[]>()
  const rest: string[] = []
  const add = (k: string, v: string) => values.set(k, [...(values.get(k) ?? []), v])
  let bad: string | null = null
  for (let i = 0; i < args.length; i++) {
    const a = args[i] as string
    if (a === '--') {
      rest.push(...args.slice(i + 1))
      break
    }
    if (a.startsWith('--') && a.length > 2) {
      const [k, v] = a.slice(2).split(/=(.*)/s) as [string, string | undefined]
      if (spec.longArg?.includes(k)) {
        if (v !== undefined) add(k, v)
        else if (i + 1 < args.length) add(k, args[++i] as string)
        else bad = bad ?? `--${k}`
        continue
      }
      const mapped = spec.long?.[k]
      if (mapped !== undefined) {
        if (v !== undefined) add(mapped || k, v)
        flags.add(mapped || k)
        continue
      }
      bad = bad ?? a
      continue
    }
    if (a.startsWith('-') && a.length > 1) {
      for (let j = 1; j < a.length; j++) {
        const ch = a[j] as string
        if (spec.withArg?.includes(ch)) {
          const v = a.slice(j + 1) || (args[++i] as string | undefined)
          if (v === undefined) bad = bad ?? `-${ch}`
          else add(ch, v)
          break
        }
        if (spec.flags?.includes(ch)) flags.add(ch)
        else bad = bad ?? ch
      }
      continue
    }
    rest.push(a)
  }
  return { flags, values, rest, bad }
}
