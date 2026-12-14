// The static list of simulated commands must match what the engine models on the playground machine.
import { describe, expect, it } from 'vitest'
import { PROGRAMS } from '@/engine/commands'
import { BUILTINS } from '@/engine/shell/builtins'
import { buildLab } from '@/engine/runtime'
import { createProbe } from '@/engine/probe'
import { playgroundMachine } from './machine'
import { SIMULATED_BUILTINS, SIMULATED_PROGRAMS, isSimulated } from './supported'

describe('simulated command list', () => {
  const probe = createProbe(buildLab(playgroundMachine))
  // Every unmodelled command is registered with the same stub, which prints a "not modelled" note.
  const stub = PROGRAMS.top

  it('lists exactly the modelled programs installed on the playground machine', () => {
    const expected = Object.keys(PROGRAMS)
      .filter((n) => PROGRAMS[n] !== stub && probe.lookup(n))
      .sort()
    expect([...SIMULATED_PROGRAMS].sort()).toEqual(expected)
  })

  it('lists every bash builtin the engine implements', () => {
    expect([...SIMULATED_BUILTINS].sort()).toEqual(Object.keys(BUILTINS).sort())
  })

  it('leaves out stubs and programs the machine does not have', () => {
    expect(isSimulated('chmod')).toBe(true)
    expect(isSimulated('cd')).toBe(true)
    expect(isSimulated('top')).toBe(false)
    expect(isSimulated('tar')).toBe(false)
    expect(isSimulated('ssh')).toBe(false)
    expect(isSimulated('dos2unix')).toBe(false)
    expect(isSimulated('no-such-command')).toBe(false)
  })
})
