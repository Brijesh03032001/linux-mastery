import { describe, expect, it } from 'vitest'
import {
  abilities,
  COMPARISON,
  LIMITS,
  makeConfig,
  NAMESPACES,
  PRESETS,
  processView,
  SECURITY,
  summarise,
  toggle,
  type Config,
} from './model'

const can = (c: Config, id: string) => abilities(c).find((a) => a.id === id)!.can
const view = (c: Config, id: string) => processView(c).find((v) => v.id === id)!

/** Every combination of the 15 switches. */
function* everyConfig(): Generator<Config> {
  const ids = [
    ...NAMESPACES.map((f) => ['ns', f.id] as const),
    ...LIMITS.map((f) => ['limits', f.id] as const),
    ...SECURITY.map((f) => ['security', f.id] as const),
  ]
  for (let mask = 0; mask < 1 << ids.length; mask++) {
    let c = makeConfig()
    ids.forEach(([g, id], k) => {
      if (mask & (1 << k)) c = toggle(c, g, id)
    })
    yield c
  }
}

describe('containers: what is isolated (Lesson 8.1)', () => {
  it('offers exactly the eight namespace types the lesson lists', () => {
    expect(NAMESPACES.map((n) => n.id)).toEqual(['pid', 'net', 'mnt', 'uts', 'ipc', 'user', 'cgroup', 'time'])
    expect(LIMITS.map((l) => l.id)).toEqual(['cpu', 'memory', 'pids', 'io'])
    expect(SECURITY.map((s) => s.id)).toEqual(['capabilities', 'seccomp', 'lsm'])
  })

  it('isolates nothing for a plain process', () => {
    const c = makeConfig()
    expect(processView(c).every((v) => !v.isolated)).toBe(true)
    expect(summarise(c)).toMatchObject({ namespaces: 0, limits: 0, security: 0, kernelShared: true })
    expect(can(c, 'see-host-processes')).toBe(true)
    expect(can(c, 'host-root')).toBe(true)
    expect(can(c, 'load-module')).toBe(true)
  })

  it('isolates exactly the views whose namespace is on', () => {
    for (const n of NAMESPACES) {
      const c = makeConfig({ ns: [n.id] })
      const isolated = processView(c)
        .filter((v) => v.isolated)
        .map((v) => v.id)
      expect(isolated).toEqual([n.id])
    }
  })

  it('never gives the process its own kernel, whatever is switched on', () => {
    let n = 0
    for (const c of everyConfig()) {
      const k = view(c, 'kernel')
      expect(k.isolated).toBe(false)
      expect(k.value).toContain('host')
      expect(summarise(c).kernelShared).toBe(true)
      expect(can(c, 'own-kernel')).toBe(false)
      n++
    }
    expect(n).toBe(2 ** 15)
  })

  it('makes the main process PID 1 inside a PID namespace, while the host still sees its host PID', () => {
    const c = makeConfig({ ns: ['pid'] })
    expect(view(c, 'pid').value).toMatch(/itself as PID 1/)
    expect(view(c, 'pid').detail).toMatch(/PID 4242/)
    expect(can(c, 'see-host-processes')).toBe(false)
  })

  it('gives it its own hostname with UTS and its own ports with a network namespace', () => {
    expect(view(makeConfig(), 'uts').value).toMatch(/host-01/)
    expect(view(makeConfig({ ns: ['uts'] }), 'uts').value).toMatch(/app-1/)
    expect(can(makeConfig(), 'port-80')).toBe(false)
    expect(can(makeConfig({ ns: ['net'] }), 'port-80')).toBe(true)
  })

  it('maps container root to an unprivileged host user with a user namespace', () => {
    const c = makeConfig({ ns: ['user'] })
    expect(can(c, 'host-root')).toBe(false)
    expect(view(c, 'user').value).toMatch(/unprivileged UID 100000/)
  })

  it('stops a module going into the shared kernel when capabilities are dropped or root is mapped', () => {
    expect(can(makeConfig({ security: ['capabilities'] }), 'load-module')).toBe(false)
    expect(can(makeConfig({ ns: ['user'] }), 'load-module')).toBe(false)
    // seccomp, LSM and namespaces other than user do not change it in this model
    expect(
      can(
        makeConfig({
          ns: ['pid', 'net', 'mnt', 'uts', 'ipc', 'cgroup', 'time'],
          security: ['seccomp', 'lsm'],
        }),
        'load-module',
      ),
    ).toBe(true)
  })

  it('limits what it can use with cgroups, and the memory limit means the OOM killer', () => {
    const c = makeConfig({ limits: ['memory', 'cpu', 'pids', 'io'] })
    for (const id of ['memory', 'cpu', 'fork', 'disk']) expect(can(c, id)).toBe(false)
    expect(abilities(c).find((a) => a.id === 'memory')!.because).toMatch(/OOM killer/)
    expect(LIMITS.find((l) => l.id === 'memory')!.note).toMatch(/OOM killer/)
    // Limits do not change what it can see
    expect(processView(c).every((v) => !v.isolated)).toBe(true)
  })

  it('filters system calls with seccomp and access with AppArmor or SELinux', () => {
    expect(can(makeConfig({ security: ['seccomp'] }), 'any-syscall')).toBe(false)
    expect(can(makeConfig({ security: ['lsm'] }), 'mac')).toBe(false)
  })

  it('does not namespace the wall clock', () => {
    expect(view(makeConfig({ ns: ['time'] }), 'time').detail).toMatch(/wall-clock time is still the host/)
  })

  it('keeps root as host root in the typical preset, and fixes it in the hardened one', () => {
    const typical = PRESETS.find((p) => p.id === 'container')!.config
    const hardened = PRESETS.find((p) => p.id === 'hardened')!.config
    expect(can(typical, 'host-root')).toBe(true)
    expect(can(hardened, 'host-root')).toBe(false)
    expect(summarise(PRESETS.find((p) => p.id === 'all')!.config)).toMatchObject({
      namespaces: 8,
      limits: 4,
      security: 3,
    })
  })

  it('states the lesson’s comparison points', () => {
    const row = (a: string) => COMPARISON.find((r) => r.aspect === a)!
    expect(row('Kernel')).toEqual({
      aspect: 'Kernel',
      vm: 'Own guest kernel',
      container: 'Shares the host kernel',
    })
    expect(row('Isolation').vm).toMatch(/^Strong/)
    expect(row('Isolation').container).toMatch(/^Weaker/)
    expect(row('Start-up').container).toMatch(/Milliseconds to seconds/)
    expect(row('Density per host')).toMatchObject({ vm: 'Tens', container: 'Hundreds to thousands' })
  })
})
