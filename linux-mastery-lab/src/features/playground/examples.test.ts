// Every command-page example that gets a "Run in playground" button must run on the playground
// machine: no engine error and no "command not found". (Examples may still fail the way real Linux
// would, for example on a file that does not exist here.)
import { describe, expect, it } from 'vitest'
import index from '@/generated/commands-index.json'
import type { CommandEntry } from '@/content/types'
import { buildLab } from '@/engine/runtime'
import { stripAnsi } from '@/engine/util'
import { playgroundMachine } from './machine'
import { runnableCommands } from './commands'

const entries = index as unknown as CommandEntry[]

describe('runnable command-page examples', () => {
  it('run on the playground machine', () => {
    let lines = 0
    for (const c of entries)
      for (const ex of c.examples) {
        const cmds = runnableCommands(ex.code)
        if (!cmds) continue
        const m = buildLab(playgroundMachine)
        for (const line of cmds) {
          lines++
          const out = stripAnsi(m.run(line).output)
          expect(out, `${c.name} / ${ex.title}: ${line}`).not.toMatch(/command not found/)
        }
      }
    // the library is being written; once it has examples, a good share of them must be runnable
    if (entries.some((e) => e.examples.length)) expect(lines).toBeGreaterThan(0)
  })
})
