import { describe, expect, it } from 'vitest'
import {
  apply,
  eventsFor,
  FILE_EDGES,
  fileState,
  fsEntries,
  makeWorld,
  run,
  RUNTIME_EDGES,
  SCENARIOS,
  statusLines,
  threeQuestions,
  unitDef,
  unitState,
  type ActiveState,
  type Command,
  type UnitDef,
  type UnitState,
  type Verb,
  type World,
} from './model'

const NGINX: UnitDef = {
  name: 'nginx.service',
  kind: 'service',
  path: '/usr/lib/systemd/system/nginx.service',
  wantedBy: 'multi-user.target',
}
const STATIC: UnitDef = {
  name: 'helper.service',
  kind: 'service',
  path: '/usr/lib/systemd/system/helper.service',
  wantedBy: null,
}
const ADMIN: UnitDef = {
  name: 'myapp.service',
  kind: 'service',
  path: '/etc/systemd/system/myapp.service',
  wantedBy: 'multi-user.target',
}

const nginx = (init: Partial<UnitState> = {}) => makeWorld([NGINX], { 'nginx.service': init })
const sc = (verb: Verb, ...units: string[]): Command => ({ type: 'systemctl', verb, units })
const ev = (event: Extract<Command, { type: 'event' }>['event'], unit?: string): Command => ({
  type: 'event',
  event,
  unit,
})
const st = (w: World, n = 'nginx.service') => unitState(w, n)
const fileOf = (w: World, n = 'nginx.service') => fileState(unitDef(w, n), unitState(w, n))
const scenario = (id: string) => {
  const s = SCENARIOS.find((x) => x.id === id)
  if (!s) throw new Error(id)
  return s
}

describe('runtime state machine (Active:)', () => {
  const cases: {
    name: string
    init: Partial<UnitState>
    cmd: Command
    edges: string[]
    final: ActiveState
  }[] = [
    {
      name: 'start from inactive',
      init: {},
      cmd: sc('start', 'nginx.service'),
      edges: ['start', 'started'],
      final: 'active',
    },
    {
      name: 'start from failed',
      init: { active: 'failed' },
      cmd: sc('start', 'nginx.service'),
      edges: ['start-failed-unit', 'started'],
      final: 'active',
    },
    {
      name: 'start when already active',
      init: { active: 'active' },
      cmd: sc('start', 'nginx.service'),
      edges: [],
      final: 'active',
    },
    {
      name: 'start with a fault',
      init: { fault: 'port 80 is already in use' },
      cmd: sc('start', 'nginx.service'),
      edges: ['start', 'start-failed'],
      final: 'failed',
    },
    {
      name: 'stop from active',
      init: { active: 'active' },
      cmd: sc('stop', 'nginx.service'),
      edges: ['stop', 'stopped'],
      final: 'inactive',
    },
    { name: 'stop when inactive', init: {}, cmd: sc('stop', 'nginx.service'), edges: [], final: 'inactive' },
    {
      name: 'stop when failed',
      init: { active: 'failed' },
      cmd: sc('stop', 'nginx.service'),
      edges: [],
      final: 'failed',
    },
    {
      name: 'restart from active',
      init: { active: 'active' },
      cmd: sc('restart', 'nginx.service'),
      edges: ['stop', 'stopped', 'start', 'started'],
      final: 'active',
    },
    {
      name: 'restart from inactive',
      init: {},
      cmd: sc('restart', 'nginx.service'),
      edges: ['start', 'started'],
      final: 'active',
    },
    {
      name: 'restart from failed',
      init: { active: 'failed' },
      cmd: sc('restart', 'nginx.service'),
      edges: ['start-failed-unit', 'started'],
      final: 'active',
    },
    {
      name: 'crash',
      init: { active: 'active' },
      cmd: ev('crash', 'nginx.service'),
      edges: ['crash'],
      final: 'failed',
    },
    {
      name: 'reboot clears a failed state, then starts the enabled unit',
      init: { active: 'failed', wantsLink: true },
      cmd: ev('reboot'),
      edges: ['new-boot', 'start', 'started'],
      final: 'active',
    },
    {
      name: 'reboot stops and starts an enabled running unit',
      init: { active: 'active', wantsLink: true },
      cmd: ev('reboot'),
      edges: ['stop', 'stopped', 'start', 'started'],
      final: 'active',
    },
    {
      name: 'reboot leaves a disabled unit stopped',
      init: { active: 'active', wantsLink: false },
      cmd: ev('reboot'),
      edges: ['stop', 'stopped'],
      final: 'inactive',
    },
  ]
  for (const c of cases) {
    it(c.name, () => {
      const s = apply(nginx(c.init), c.cmd)
      expect(s.runtime.map((r) => r.edge)).toEqual(c.edges)
      expect(st(s.world).active).toBe(c.final)
    })
  }

  it('runs a oneshot service and returns it to inactive', () => {
    const s = apply(scenario('timer').world, ev('trigger', 'backup.timer'))
    expect(s.runtime.filter((r) => r.unit === 'backup.service').map((r) => r.edge)).toEqual([
      'start',
      'oneshot-done',
    ])
    expect(st(s.world, 'backup.service').active).toBe('inactive')
  })

  it('uses every runtime edge somewhere in the cases above', () => {
    const used = new Set<string>()
    for (const c of cases) apply(nginx(c.init), c.cmd).runtime.forEach((r) => used.add(r.edge))
    apply(scenario('timer').world, ev('trigger', 'backup.timer')).runtime.forEach((r) => used.add(r.edge))
    expect([...used].sort()).toEqual(RUNTIME_EDGES.map((e) => e.id).sort())
  })
})

describe('unit file state machine (is-enabled)', () => {
  const cases: {
    name: string
    def: UnitDef
    init: Partial<UnitState>
    verb: Verb
    edges: string[]
    final: string
  }[] = [
    {
      name: 'enable a disabled unit',
      def: NGINX,
      init: {},
      verb: 'enable',
      edges: ['enable'],
      final: 'enabled',
    },
    {
      name: 'disable an enabled unit',
      def: NGINX,
      init: { wantsLink: true },
      verb: 'disable',
      edges: ['disable'],
      final: 'disabled',
    },
    {
      name: 'mask an enabled unit',
      def: NGINX,
      init: { wantsLink: true },
      verb: 'mask',
      edges: ['mask-enabled'],
      final: 'masked',
    },
    {
      name: 'mask a disabled unit',
      def: NGINX,
      init: {},
      verb: 'mask',
      edges: ['mask-disabled'],
      final: 'masked',
    },
    {
      name: 'mask a static unit',
      def: STATIC,
      init: {},
      verb: 'mask',
      edges: ['mask-static'],
      final: 'masked',
    },
    {
      name: 'unmask back to enabled (the .wants link stayed)',
      def: NGINX,
      init: { wantsLink: true, masked: true },
      verb: 'unmask',
      edges: ['unmask-enabled'],
      final: 'enabled',
    },
    {
      name: 'unmask back to disabled',
      def: NGINX,
      init: { masked: true },
      verb: 'unmask',
      edges: ['unmask-disabled'],
      final: 'disabled',
    },
    {
      name: 'unmask back to static',
      def: STATIC,
      init: { masked: true },
      verb: 'unmask',
      edges: ['unmask-static'],
      final: 'static',
    },
    {
      name: 'enable a masked unit fails',
      def: NGINX,
      init: { masked: true },
      verb: 'enable',
      edges: [],
      final: 'masked',
    },
    {
      name: 'enable a static unit changes nothing',
      def: STATIC,
      init: {},
      verb: 'enable',
      edges: [],
      final: 'static',
    },
    {
      name: 'disable does not remove a mask',
      def: NGINX,
      init: { masked: true },
      verb: 'disable',
      edges: [],
      final: 'masked',
    },
    {
      name: 'mask fails for a unit in /etc/systemd/system',
      def: ADMIN,
      init: {},
      verb: 'mask',
      edges: [],
      final: 'disabled',
    },
  ]
  for (const c of cases) {
    it(c.name, () => {
      const w = makeWorld([c.def], { [c.def.name]: c.init })
      const s = apply(w, sc(c.verb, c.def.name))
      expect(s.file.map((f) => f.edge)).toEqual(c.edges)
      expect(fileOf(s.world, c.def.name)).toBe(c.final)
    })
  }
  it('uses every file edge somewhere in the cases above', () => {
    const used = new Set(
      cases.flatMap((c) =>
        apply(makeWorld([c.def], { [c.def.name]: c.init }), sc(c.verb, c.def.name)).file.map((f) => f.edge),
      ),
    )
    expect([...used].sort()).toEqual(FILE_EDGES.map((e) => e.id).sort())
  })
})

describe('what changes on disk (Lesson 6.2, section 3)', () => {
  it('enable creates the .wants symlink to the unit file, disable removes it', () => {
    const on = apply(nginx(), sc('enable', 'nginx.service'))
    expect(on.fs).toEqual([
      {
        op: 'create',
        path: '/etc/systemd/system/multi-user.target.wants/nginx.service',
        target: '/usr/lib/systemd/system/nginx.service',
      },
    ])
    const off = apply(on.world, sc('disable', 'nginx.service'))
    expect(off.fs).toEqual([
      {
        op: 'remove',
        path: '/etc/systemd/system/multi-user.target.wants/nginx.service',
        target: '/usr/lib/systemd/system/nginx.service',
      },
    ])
  })
  it('mask creates /etc/systemd/system/X.service -> /dev/null, unmask removes it, the vendor file stays', () => {
    const m = apply(nginx(), sc('mask', 'nginx.service'))
    expect(m.fs).toEqual([{ op: 'create', path: '/etc/systemd/system/nginx.service', target: '/dev/null' }])
    expect(fsEntries(m.world).map((e) => e.path)).toContain('/usr/lib/systemd/system/nginx.service')
    expect(apply(m.world, sc('unmask', 'nginx.service')).fs).toEqual([
      { op: 'remove', path: '/etc/systemd/system/nginx.service', target: '/dev/null' },
    ])
  })
  it('stop, start and restart touch no files', () => {
    for (const verb of ['start', 'stop', 'restart'] as Verb[]) {
      for (const active of ['inactive', 'active', 'failed'] as ActiveState[]) {
        expect(apply(nginx({ active, wantsLink: true }), sc(verb, 'nginx.service')).fs).toEqual([])
      }
    }
  })
})

describe('active and enabled are independent', () => {
  const actives: ActiveState[] = ['inactive', 'active', 'failed']
  it('enable and disable never change the running state', () => {
    for (const active of actives)
      for (const wantsLink of [true, false])
        for (const verb of ['enable', 'disable'] as Verb[]) {
          const s = apply(nginx({ active, wantsLink }), sc(verb, 'nginx.service'))
          expect(st(s.world).active).toBe(active)
          expect(s.runtime).toEqual([])
        }
  })
  it('start and stop never change the unit file state', () => {
    for (const active of actives)
      for (const wantsLink of [true, false])
        for (const verb of ['start', 'stop', 'restart'] as Verb[]) {
          const s = apply(nginx({ active, wantsLink }), sc(verb, 'nginx.service'))
          expect(fileOf(s.world)).toBe(wantsLink ? 'enabled' : 'disabled')
          expect(s.file).toEqual([])
        }
  })
  it('disable does not stop a running service, mask does not either; --now does', () => {
    expect(
      st(apply(nginx({ active: 'active', wantsLink: true }), sc('disable', 'nginx.service')).world).active,
    ).toBe('active')
    expect(
      st(apply(nginx({ active: 'active', wantsLink: true }), sc('mask', 'nginx.service')).world).active,
    ).toBe('active')
    expect(
      st(apply(nginx({ active: 'active', wantsLink: true }), sc('disable --now', 'nginx.service')).world),
    ).toMatchObject({ active: 'inactive', wantsLink: false })
    expect(
      st(apply(nginx({ active: 'active', wantsLink: true }), sc('mask --now', 'nginx.service')).world),
    ).toMatchObject({ active: 'inactive', masked: true })
  })
  it('enable --now is enable then start', () => {
    const s = apply(nginx(), sc('enable --now', 'nginx.service'))
    expect(s.file.map((f) => f.edge)).toEqual(['enable'])
    expect(s.runtime.map((r) => r.edge)).toEqual(['start', 'started'])
  })
  it('stop does not survive a reboot when the unit is enabled', () => {
    const { world } = run(nginx({ active: 'active', wantsLink: true }), [
      sc('stop', 'nginx.service'),
      ev('reboot'),
    ])
    expect(st(world).active).toBe('active')
  })
})

describe('mask blocks every route (Lesson 6.2, section 4)', () => {
  const masked = () => nginx({ masked: true, wantsLink: true })
  it('a manual start fails with the message the lesson gives', () => {
    const s = apply(masked(), sc('start', 'nginx.service'))
    expect(s.out).toContainEqual({
      kind: 'stderr',
      text: 'Failed to start nginx.service: Unit nginx.service is masked.',
    })
    expect(s.runtime).toEqual([])
  })
  it('a dependency cannot start it: Wants= carries on, Requires= fails', () => {
    const w = apply(masked(), ev('wanted-by', 'nginx.service'))
    expect(st(w.world).active).toBe('inactive')
    expect(w.out.map((o) => o.text).join(' ')).toMatch(/unit is masked.*carries on/)
    const r = apply(masked(), ev('required-by', 'nginx.service'))
    expect(st(r.world).active).toBe('inactive')
    expect(r.out.map((o) => o.text).join(' ')).toMatch(/unit is masked.*fails to start too/)
  })
  it('the boot link no longer starts it', () => {
    expect(st(apply(masked(), ev('reboot')).world).active).toBe('inactive')
  })
  it('a socket cannot start a masked service', () => {
    const s = scenario('incident-2')
    const { world } = run(s.world, [sc('mask --now', 'cups.service'), ev('trigger', 'cups.socket')])
    expect(st(world, 'cups.service').active).toBe('inactive')
  })
  it('restart is refused too, and a running masked unit keeps running', () => {
    const s = apply(nginx({ masked: true, active: 'active' }), sc('restart', 'nginx.service'))
    expect(s.runtime).toEqual([])
    expect(st(s.world).active).toBe('active')
  })
})

describe('a disabled unit can still start (Lesson 6.2, section 2)', () => {
  it('by hand, by Wants=, by Requires=', () => {
    expect(st(apply(nginx(), sc('start', 'nginx.service')).world).active).toBe('active')
    expect(st(apply(nginx(), ev('wanted-by', 'nginx.service')).world).active).toBe('active')
    expect(st(apply(nginx(), ev('required-by', 'nginx.service')).world).active).toBe('active')
  })
  it('but not at boot', () => {
    expect(st(apply(nginx(), ev('reboot')).world).active).toBe('inactive')
  })
  it('by a timer: the static backup.service runs when backup.timer elapses', () => {
    const s = scenario('timer')
    expect(fileOf(s.world, 'backup.service')).toBe('static')
    const step = apply(s.world, ev('trigger', 'backup.timer'))
    expect(step.runtime.some((r) => r.unit === 'backup.service' && r.edge === 'start')).toBe(true)
  })
})

describe('Case Study 3', () => {
  it('incident 1: enabled but failed after reboot', () => {
    const s = scenario('incident-1')
    const { steps } = run(s.world, s.script)
    expect(steps[1]!.out).toEqual([{ kind: 'stdout', text: 'enabled' }])
    expect(steps[2]!.out).toEqual([{ kind: 'stdout', text: 'failed' }])
    expect(steps[3]!.out.map((o) => o.text)).toContain('     Active: failed (Result: exit-code)')
    expect(st(steps.at(-1)!.world).active).toBe('active')
  })

  it('incident 2: cups comes back through cups.socket after stop and disable', () => {
    const s = scenario('incident-2')
    const { steps } = run(s.world, s.script)
    expect(st(steps[1]!.world, 'cups.service')).toMatchObject({ active: 'inactive', wantsLink: false })
    expect(st(steps[2]!.world, 'cups.service').active).toBe('active')
    expect(steps[3]!.out).toEqual([{ kind: 'stdout', text: 'active' }])
    // The fix from the case study: disable --now the socket, the path and the service.
    const fixed = steps[4]!.world
    for (const n of ['cups.service', 'cups.socket', 'cups.path'])
      expect(st(fixed, n)).toMatchObject({ active: 'inactive', wantsLink: false })
    expect(st(steps[5]!.world, 'cups.service').active).toBe('inactive')
    expect(st(steps[6]!.world, 'cups.service').active).toBe('inactive')
  })

  it('incident 3: the masked apache2 error and unmask', () => {
    const s = scenario('incident-3')
    const { steps } = run(s.world, s.script)
    expect(steps[0]!.fs).toEqual([
      { op: 'create', path: '/etc/systemd/system/apache2.service', target: '/dev/null' },
    ])
    expect(steps[1]!.out).toContainEqual({
      kind: 'stderr',
      text: 'Failed to start apache2.service: Unit apache2.service is masked.',
    })
    expect(st(steps[3]!.world, 'apache2.service').active).toBe('inactive')
    expect(steps[5]!.out).toEqual([{ kind: 'stdout', text: 'masked' }])
    expect(steps[7]!.out).toEqual([{ kind: 'stdout', text: 'enabled' }])
  })

  it('incident 4: daemon-reload is needed, and it restarts nothing', () => {
    const s = scenario('incident-4')
    const { steps } = run(s.world, s.script)
    const myapp = (i: number) => st(steps[i]!.world, 'myapp.service')
    // After the edit the file on disk is newer than what systemd has loaded.
    expect(myapp(0)).toMatchObject({ disk: 1, loaded: 0, running: 0 })
    // Restart without daemon-reload still uses the old, loaded version.
    expect(myapp(2)).toMatchObject({ loaded: 0, running: 0 })
    expect(steps[2]!.out.some((o) => /daemon-reload/.test(o.text))).toBe(true)
    // daemon-reload rereads the file but the running process keeps its old settings.
    expect(myapp(3)).toMatchObject({ loaded: 1, running: 0, active: 'active' })
    expect(steps[3]!.runtime).toEqual([])
    expect(steps[4]!.out).toContainEqual({ kind: 'stdout', text: 'Environment=LOG_LEVEL=debug' })
    // Only the restart after the reload runs the new version.
    expect(myapp(5)).toMatchObject({ running: 1 })
  })
})

describe('readouts', () => {
  it('status shows Loaded: (configuration) and Active: (now) separately', () => {
    const d = NGINX
    expect(statusLines(d, unitState(nginx({ active: 'active', wantsLink: true }), 'nginx.service'))).toEqual([
      '● nginx.service',
      '     Loaded: loaded (/usr/lib/systemd/system/nginx.service; enabled; …)',
      '     Active: active (running)',
    ])
    expect(statusLines(d, unitState(nginx({ masked: true }), 'nginx.service'))[1]).toBe(
      '     Loaded: masked (…)',
    )
    expect(statusLines(d, unitState(nginx(), 'nginx.service'))[2]).toBe('     Active: inactive (dead)')
  })
  it('answers the three questions of Lesson 6.2', () => {
    expect(threeQuestions(nginx({ active: 'active', wantsLink: true }), 'nginx.service')).toMatchObject({
      now: 'Yes',
      canStart: true,
    })
    expect(threeQuestions(nginx({ masked: true }), 'nginx.service')).toMatchObject({
      now: 'No',
      boot: 'No: masked',
      canStart: false,
    })
  })
  it('offers only events that make sense', () => {
    expect(eventsFor(nginx({ active: 'active' }), 'nginx.service')).toContain('crash')
    expect(eventsFor(nginx(), 'nginx.service')).not.toContain('crash')
    expect(eventsFor(scenario('incident-2').world, 'cups.socket')).toContain('trigger')
  })
  it('every scenario script runs without errors', () => {
    for (const s of SCENARIOS) expect(() => run(s.world, s.script)).not.toThrow()
  })
})
