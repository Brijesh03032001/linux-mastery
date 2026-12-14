import { describe, expect, it } from 'vitest'
import { DIMENSIONS, FIT, FORMATS, NEEDS, patchPlan, recommend, SCENARIOS } from './model'

describe('the comparison table (Lesson 5.3, section 5)', () => {
  const dim = (id: string) => DIMENSIONS.find((d) => d.id === id)!

  it('has a value for every format in every dimension', () => {
    for (const d of DIMENSIONS) for (const f of FORMATS) expect(d.values[f].length).toBeGreaterThan(0)
  })

  it('covers the dimensions the lesson compares', () => {
    expect(DIMENSIONS.map((d) => d.id)).toEqual(
      expect.arrayContaining([
        'deps',
        'sandbox',
        'updates',
        'publisher',
        'store',
        'disk',
        'typical',
        'release',
        'installer',
        'startup',
      ]),
    )
  })

  it('states the lesson’s key facts', () => {
    expect(dim('deps').values.deb).toMatch(/Shared system libraries/)
    expect(dim('deps').values.snap).toMatch(/Bundled/)
    expect(dim('deps').values.flatpak).toMatch(/runtime/)
    expect(dim('sandbox').values.deb).toMatch(/None by default/)
    expect(dim('sandbox').values.snap).toMatch(/AppArmor, seccomp, cgroups/)
    expect(dim('sandbox').values.flatpak).toMatch(/bubblewrap/)
    expect(dim('release').values).toMatchObject({ snap: 'No', flatpak: 'No' })
    expect(dim('release').values.deb).toMatch(/^Yes/)
    expect(dim('store').values.snap).toMatch(/Snap Store/)
    expect(dim('store').values.flatpak).toMatch(/Flathub/)
    expect(dim('disk').values.deb).toBe('Smallest')
  })
})

describe('recommendations reproduce “Which one should be used when?” (section 7)', () => {
  for (const s of SCENARIOS) {
    it(`${s.label} → ${s.lesson.join(' or ')}`, () => {
      expect(recommend(s.needs).best).toEqual(s.lesson)
    })
  }

  it('keeps a snap as a careful alternative for a server daemon', () => {
    const r = recommend(['serviceIntegration'])
    expect(r.best).toEqual(['deb'])
    expect(r.alternatives).toEqual(['snap'])
    expect(r.verdict).toContain('with care')
  })

  it('rules out Flatpak for anything that is not a desktop app', () => {
    for (const need of ['baseSystem', 'serviceIntegration', 'appliance'] as const)
      expect(FIT[need].flatpak.fit).toBe('unsuitable')
  })

  it('only Flatpak installs without admin rights', () => {
    expect(FIT.noAdmin.deb.fit).toBe('unsuitable')
    expect(FIT.noAdmin.snap.fit).toBe('unsuitable')
    expect(FIT.noAdmin.flatpak.fit).toBe('best')
  })

  it('says so when needs conflict', () => {
    const r = recommend(['baseSystem', 'noAdmin'])
    expect(r.best).toEqual([])
    expect(r.verdict).toMatch(/No single format/)
  })

  it('names the weak spots of the winner', () => {
    const r = recommend(['serviceIntegration', 'sandbox'])
    expect(r.best).toEqual(['snap'])
    const r2 = recommend(['baseSystem', 'sandbox'])
    expect(r2.best).toEqual(['deb'])
    expect(r2.verdict).toMatch(/Weak on/)
  })

  it('asks for a need when none is chosen', () => {
    expect(recommend([]).best).toEqual([])
  })

  it('gives a reason for every format and need', () => {
    for (const n of NEEDS) for (const f of FORMATS) expect(FIT[n.id][f].why.length).toBeGreaterThan(10)
  })
})

describe('who patches a vulnerable library (section 6)', () => {
  it('deb: the distribution, once', () => {
    expect(patchPlan('deb', 3)).toMatchObject({ actor: 'The distribution', fixes: 1 })
  })
  it('snap: every publisher, once per snap', () => {
    expect(patchPlan('snap', 3).fixes).toBe(3)
    expect(patchPlan('snap', 5).fixes).toBe(5)
  })
  it('flatpak: the runtime maintainers, once for the shared runtime', () => {
    expect(patchPlan('flatpak', 3)).toMatchObject({ actor: 'The runtime maintainers', fixes: 1 })
  })
})
