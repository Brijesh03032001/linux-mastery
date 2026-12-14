// Every lab: the reference solution replays green through the engine, every wrong attempt leaves at
// least one check failing, and the starting state is not already solved.
import { describe, expect, it } from 'vitest'
import type { LabMeta } from './types'
import type { LabDefinition } from './lab-types'
import { buildLab, evaluate } from '@/engine/runtime'
import { stripAnsi } from '@/engine/util'

const modules = import.meta.glob<{ meta: LabMeta; lab: LabDefinition }>('./data/*.ts', { eager: true })
const entries = Object.entries(modules).map(([path, mod]) => ({
  file: path.replace('./data/', '').replace('.ts', ''),
  ...mod,
}))

function run(lab: LabDefinition, commands: string[]) {
  const m = buildLab(lab)
  let transcript = ''
  for (const c of commands) transcript += `$ ${c}\n${stripAnsi(m.run(c).output)}`
  return { m, transcript, checks: evaluate(lab, m) }
}

describe('lab catalogue', () => {
  it('has 12 starter and 6 incident labs with unique ids and orders', () => {
    const starters = entries.filter((e) => e.meta.kind === 'starter')
    const incidents = entries.filter((e) => e.meta.kind === 'incident')
    expect(starters).toHaveLength(12)
    expect(incidents).toHaveLength(6)
    expect(starters.map((e) => e.meta.order).sort((a, b) => a - b)).toEqual([
      1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12,
    ])
    expect(incidents.map((e) => e.meta.order).sort((a, b) => a - b)).toEqual([1, 2, 3, 4, 5, 6])
    expect(new Set(entries.map((e) => e.meta.id)).size).toBe(entries.length)
  })

  it('links every incident lab to a case study and every lab to a lesson', () => {
    for (const e of entries) {
      expect(e.meta.id).toBe(e.file)
      expect(e.meta.lesson).toMatch(/^[a-z-]+\/[a-z-]+$/)
      if (e.meta.kind === 'incident') expect(e.meta.caseStudy).toMatch(/^case-studies\//)
    }
  })
})

describe.each(entries.map((e) => [e.meta.id, e] as const))('%s', (_id, e) => {
  const lab = e.lab

  it('is well formed', () => {
    expect(lab.hints).toHaveLength(3)
    expect(lab.checks.length).toBeGreaterThan(0)
    expect(lab.solution.length).toBeGreaterThan(0)
    expect(lab.wrongAttempts.length).toBeGreaterThan(0)
    expect(new Set(lab.checks.map((c) => c.id)).size).toBe(lab.checks.length)
  })

  it('does not start solved', () => {
    const checks = evaluate(lab, buildLab(lab))
    expect(checks.every((c) => c.pass)).toBe(false)
  })

  it('passes every check after the reference solution', () => {
    const { checks, transcript } = run(
      lab,
      lab.solution.map((s) => s.command),
    )
    const failed = checks.filter((c) => !c.pass).map((c) => c.label)
    expect(failed, transcript).toEqual([])
  })

  it('reference solution uses only modelled commands', () => {
    const { transcript } = run(
      lab,
      lab.solution.map((s) => s.command),
    )
    expect(transcript).not.toMatch(/\(simulated\)|not modelled/)
  })

  for (const w of lab.wrongAttempts) {
    it(`fails a check when the learner ${w.label}`, () => {
      const { checks, transcript } = run(lab, w.commands)
      expect(
        checks.some((c) => !c.pass),
        transcript,
      ).toBe(true)
    })
  }
})
