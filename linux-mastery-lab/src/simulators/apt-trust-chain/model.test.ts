import { describe, expect, it } from 'vitest'
import {
  CHECKSUM_LABEL,
  debText,
  dpkgDirect,
  listedDebSum,
  listedPackagesSum,
  pristineRepo,
  SCENARIOS,
  simHash,
  SOURCES_LINE,
  tamper,
  verify,
  type Repo,
  type Tamper,
} from './model'

const apply = (...ts: Tamper[]): Repo => ts.reduce((r, t) => tamper(r, t), pristineRepo())

describe('the simulated checksum', () => {
  it('is deterministic, 8 hex digits, and labelled as simulated rather than SHA-256', () => {
    expect(simHash('hello')).toBe(simHash('hello'))
    expect(simHash('hello')).toMatch(/^[0-9a-f]{8}$/)
    expect(CHECKSUM_LABEL).toMatch(/simulated/i)
    expect(CHECKSUM_LABEL).toMatch(/not SHA-256/)
  })

  it('changes when one byte changes', () => {
    const r = pristineRepo()
    const t = tamper(r, 'flip-deb')
    expect(simHash(debText(t.deb))).not.toBe(simHash(debText(r.deb)))
  })
})

describe('an untouched repository', () => {
  const r = pristineRepo()
  it('chains every checksum to the file below it', () => {
    expect(listedDebSum(r)).toBe(simHash(debText(r.deb)))
    expect(listedPackagesSum(r)).toBe(simHash(r.packages))
  })
  it('passes apt update and apt install, and reaches dpkg', () => {
    const v = verify(r)
    expect(v.links.map((l) => l.state)).toEqual(['ok', 'ok', 'ok', 'ok'])
    expect(v.updateOk).toBe(true)
    expect(v.installed).toBe(true)
    expect(v.broken).toBeNull()
  })
  it('uses signed-by in the sources line (Lesson 1.4)', () => {
    expect(SOURCES_LINE).toBe(
      'deb [signed-by=/etc/apt/keyrings/example.gpg] https://repo.example.com/ubuntu noble main',
    )
  })
  it('starts the .deb with the ar archive magic', () => {
    expect(debText(r.deb).startsWith('!<arch>\ndebian-b')).toBe(true)
  })
})

describe('tamper test: which link breaks', () => {
  it('a flipped byte in the .deb: apt update succeeds, apt install refuses, dpkg never runs', () => {
    const v = verify(apply('flip-deb'))
    expect(v.updateOk).toBe(true)
    expect(v.broken).toBe('deb')
    expect(v.installed).toBe(false)
    expect(v.links.find((l) => l.id === 'dpkg')!.state).toBe('unchecked')
    expect(v.install).toMatch(/stops before dpkg/)
  })

  it('a flipped byte in Packages: rejected at apt update with a hash mismatch', () => {
    const v = verify(apply('flip-packages'))
    expect(v.broken).toBe('packages')
    expect(v.updateOk).toBe(false)
    expect(v.links.find((l) => l.id === 'deb')!.state).toBe('unchecked')
    expect(v.install).toContain('Unable to locate package')
  })

  it('a flipped byte in InRelease: the signature breaks', () => {
    const v = verify(apply('flip-inrelease'))
    expect(v.broken).toBe('signature')
    expect(v.links.slice(1).every((l) => l.state === 'unchecked')).toBe(true)
  })

  it('rewriting checksums only moves the break up, until the signature stops it', () => {
    expect(verify(apply('flip-deb', 'rewrite-deb-sum')).broken).toBe('packages')
    expect(verify(apply('flip-deb', 'rewrite-deb-sum', 'rewrite-packages-sum')).broken).toBe('signature')
  })

  it('a missing key gives NO_PUBKEY (the lesson’s troubleshooting entry)', () => {
    const v = verify(apply('remove-key'))
    expect(v.broken).toBe('signature')
    expect(v.links[0]!.message).toContain('NO_PUBKEY')
    expect(v.installed).toBe(false)
  })

  it('another repository’s key cannot vouch for this one', () => {
    const v = verify(apply('other-key'))
    expect(v.broken).toBe('signature')
    expect(v.links[0]!.message).toContain('NO_PUBKEY')
  })

  it('flipping the same byte twice restores the file', () => {
    expect(verify(apply('flip-deb', 'flip-deb')).installed).toBe(true)
  })
})

describe('dpkg -i on a downloaded file', () => {
  it('installs even an altered file, because dpkg does not check the chain', () => {
    const d = dpkgDirect(apply('flip-deb'))
    expect(d.installs).toBe(true)
    expect(d.tampered).toBe(true)
    expect(d.message).toContain('as root')
  })
})

describe('scenarios', () => {
  it('break where their stories say', () => {
    const broken = Object.fromEntries(SCENARIOS.map((s) => [s.id, verify(apply(...s.steps)).broken]))
    expect(broken).toEqual({
      clean: null,
      deb: 'deb',
      'deb-forged': 'packages',
      'all-forged': 'signature',
      nokey: 'signature',
    })
  })
})
