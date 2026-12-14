import { describe, expect, it } from 'vitest'
import {
  COMPATIBILITY,
  DEFAULT_SCENARIO,
  evaluate,
  LESSON_SCENARIOS,
  LICENCES,
  type LicenceId,
  type Scenario,
  type Use,
} from './model'

const sc = (patch: Partial<Scenario>): Scenario => ({ ...DEFAULT_SCENARIO, ...patch })
const ids = (l: LicenceId, s: Scenario) => evaluate(l, s).obligations.map((o) => o.id)
const lessonScenario = (id: string) => LESSON_SCENARIOS.find((x) => x.id === id)!.scenario

const USES: Use[] = ['separate', 'dynamic', 'static']
const bools = [false, true]

describe('licence obligations (Lesson 9.1)', () => {
  it('covers Apache 2.0 and the GPL, plus the other licences the lesson discusses', () => {
    expect(LICENCES.map((l) => l.id)).toEqual(['mit', 'apache', 'lgpl', 'gpl2', 'gpl3', 'agpl'])
  })

  it('scenario 1: an Apache library in a shipped proprietary product is allowed; keep the notices and NOTICE file', () => {
    const v = evaluate('apache', lessonScenario('s1'))
    expect(v.ownCode).toBe('yes')
    expect(ids('apache', lessonScenario('s1'))).toEqual(['notices', 'notice-file'])
    expect(ids('apache', lessonScenario('s1'))).not.toContain('source')
  })

  it('scenario 2: GPL code in a shipped product makes the whole work GPL, with source', () => {
    for (const l of ['gpl2', 'gpl3'] as const) {
      const v = evaluate(l, lessonScenario('s2'))
      expect(v.ownCode).toBe('no')
      expect(v.obligations.map((o) => o.id)).toEqual(expect.arrayContaining(['source', 'whole-work']))
      expect(v.trigger).toBe('distribution')
    }
  })

  it('scenario 3: GPL used and modified internally triggers nothing; the AGPL triggers on network use', () => {
    for (const l of ['gpl2', 'gpl3', 'agpl'] as const) {
      expect(evaluate(l, lessonScenario('s3')).triggered).toBe(false)
    }
    const net = lessonScenario('s3-agpl')
    expect(evaluate('agpl', net)).toMatchObject({ triggered: true, trigger: 'network' })
    expect(ids('agpl', net)).toContain('network-source')
    expect(evaluate('gpl3', net).triggered).toBe(false)
    expect(evaluate('gpl3', net).notes.join(' ')).toMatch(/SaaS loophole/)
  })

  it('scenario 4: a program dynamically linking an LGPL library can stay closed if the library is replaceable', () => {
    const dyn = evaluate('lgpl', lessonScenario('s4'))
    expect(dyn.ownCode).toBe('yes-if')
    expect(dyn.obligations.map((o) => o.id)).toContain('replaceable')
    expect(evaluate('lgpl', { ...lessonScenario('s4'), use: 'static' }).ownCode).toBe('hard')
    expect(ids('lgpl', { ...lessonScenario('s4'), modify: true })).toContain('library-changes')
  })

  it('never triggers GPL or LGPL obligations without distribution, whatever else you do', () => {
    for (const l of ['lgpl', 'gpl2', 'gpl3'] as const)
      for (const modify of bools)
        for (const network of bools)
          for (const use of USES) {
            const v = evaluate(l, sc({ distribute: false, modify, network, use }))
            expect(v.triggered).toBe(false)
            expect(v.obligations).toEqual([])
            expect(v.ownCode).toBe('yes')
          }
  })

  it('triggers the AGPL without distribution only for a modified version used over a network', () => {
    for (const modify of bools)
      for (const network of bools)
        for (const use of USES) {
          const v = evaluate('agpl', sc({ distribute: false, modify, network, use }))
          expect(v.triggered).toBe(modify && network)
        }
  })

  it('lets permissive licences keep your changes and your own code closed in every case', () => {
    for (const l of ['mit', 'apache'] as const)
      for (const distribute of bools)
        for (const modify of bools)
          for (const network of bools)
            for (const use of USES) {
              const v = evaluate(l, sc({ distribute, modify, network, use }))
              expect(v.ownCode).toBe('yes')
              expect(v.obligations.map((o) => o.id)).not.toContain('source')
            }
  })

  it('asks Apache users to state changes only when they modified the code', () => {
    expect(ids('apache', sc({ modify: false }))).not.toContain('state-changes')
    expect(ids('apache', sc({ modify: true }))).toContain('state-changes')
  })

  it('does not make your own program GPL when you only ship the GPL program alongside it, unmodified', () => {
    const v = evaluate('gpl2', sc({ distribute: true, modify: false, use: 'separate' }))
    expect(v.ownCode).toBe('yes')
    expect(v.obligations.map((o) => o.id)).toContain('source')
    expect(v.obligations.map((o) => o.id)).not.toContain('whole-work')
  })

  it('flags dynamic linking with the GPL as the FSF’s position, which is debated', () => {
    const v = evaluate('gpl3', sc({ distribute: true, use: 'dynamic' }))
    expect(v.ownCode).toBe('no')
    expect(v.notes.join(' ')).toMatch(/debated/)
  })

  it('matches the lesson on patent grants and on keeping derivatives open', () => {
    const want = sc({ wantPatent: true, wantOpen: true })
    expect(evaluate('apache', want)).toMatchObject({ patentFit: 'meets', openFit: 'no' })
    expect(evaluate('gpl3', want)).toMatchObject({ patentFit: 'meets', openFit: 'meets' })
    expect(evaluate('gpl2', want)).toMatchObject({ patentFit: 'partly', openFit: 'meets' })
    expect(evaluate('mit', want)).toMatchObject({ patentFit: 'no', openFit: 'no' })
    expect(evaluate('lgpl', want).openFit).toBe('partly')
    expect(evaluate('apache', sc({})).patentFit).toBeNull()
    expect(LICENCES.find((l) => l.id === 'apache')!.patentNote).toMatch(/retaliation/)
  })

  it('states the lesson’s compatibility rules', () => {
    expect(COMPATIBILITY.map((c) => [c.from, c.into, c.ok])).toEqual([
      ['Apache 2.0 code', 'a GPLv3 project', true],
      ['Apache 2.0 code', 'a GPLv2-only project', false],
      ['GPL code', 'an Apache-licensed project', false],
      ['MIT or BSD code', 'almost any project', true],
    ])
  })
})
