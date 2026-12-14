// Builds a lab's machine from its definition and evaluates its checks. Used by the worker and by
// the Vitest suites (no worker needed).
import type { LabDefinition } from '@/labs/lab-types'
import type { CheckResult } from './protocol'
import { createBaseMachine } from './image'
import { LabBuilderImpl } from './builder'
import { createProbe } from './probe'
import type { Machine } from './machine'
import { C } from './util'

/** The parts of a lab the engine needs to build and check a machine (the playground has only these). */
export type MachineDefinition = Pick<LabDefinition, 'setup' | 'checks'>

export function buildLab(def: MachineDefinition): Machine {
  const m = createBaseMachine()
  const b = new LabBuilderImpl(m)
  def.setup(b)
  if (!m.s.sessions.length) b.login('learner')
  return m
}

export function evaluate(def: MachineDefinition, m: Machine): CheckResult[] {
  const probe = createProbe(m)
  return def.checks.map((c) => {
    let pass: boolean
    try {
      pass = !!c.test(probe)
    } catch {
      pass = false
    }
    return { id: c.id, label: c.label, pass }
  })
}

export function banner(m: Machine): string {
  return (
    `Welcome to Ubuntu 22.04.3 LTS (GNU/Linux ${m.s.kernel.release} x86_64)\n\n` +
    `${C.dim}(simulated) A deterministic model of a Linux server, running in your browser.\n` +
    `Tab completes, Up/Down recall history, \`help\` lists what is modelled.${C.reset}\n\n`
  )
}

/** Replay commands and return the transcript (handy in tests). */
export function replay(m: Machine, commands: string[]): string {
  let out = ''
  for (const cmd of commands) out += `$ ${cmd}\n${m.run(cmd).output}`
  return out
}
