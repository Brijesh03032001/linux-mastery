import { describe, expect, it } from 'vitest'
import {
  BROKEN_CLOUD_CONFIG,
  CI_STAGES,
  CLOUD_CONFIG,
  DEFAULT_CONFIG,
  INSTANCE_ANSWER,
  launchEvents,
  METADATA_ADDRESS,
  MESSAGES,
  pickHost,
  sshAt,
  troubleStage,
  type EventId,
  type LaunchConfig,
} from './model'

const cfg = (patch: Partial<LaunchConfig> = {}): LaunchConfig => ({ ...DEFAULT_CONFIG, ...patch })
const at = (c: LaunchConfig, id: EventId) => {
  const ev = launchEvents(c)
  const i = ev.findIndex((e) => e.id === id)
  if (i < 0) throw new Error(`no event ${id}`)
  return { ev, i, e: ev[i]!, ssh: sshAt(c, ev, i) }
}

describe('launch sequence (Lesson 8.2)', () => {
  it('follows the lesson: request, placement, hypervisor creates the VM, it boots its own kernel, cloud-init, SSH', () => {
    expect(launchEvents(cfg()).map((e) => e.id)).toEqual([
      'request',
      'schedule',
      'create-vm',
      'boot',
      'ci-local',
      'ci-network',
      'ci-config',
      'sshd',
      'ci-final',
      'done',
    ])
  })

  it('places the VM on a host of the right architecture with spare capacity', () => {
    expect(pickHost(cfg())).toMatchObject({ id: 'host-b', arch: 'amd64' })
    expect(pickHost(cfg({ image: 'ubuntu-arm64', type: 'arm-small' }))).toMatchObject({
      id: 'host-d',
      arch: 'arm64',
    })
    expect(pickHost(cfg())!.used).toBeLessThan(100)
  })

  it('keeps time moving forward', () => {
    const ts = launchEvents(cfg()).map((e) => e.t)
    expect([...ts].sort((a, b) => a - b)).toEqual(ts)
  })

  it('refuses at launch when the image and instance type architectures differ', () => {
    const c = cfg({ image: 'ubuntu-amd64', type: 'arm-small' })
    const ev = launchEvents(c)
    expect(ev.map((e) => e.id)).toEqual(['request', 'rejected'])
    expect(sshAt(c, ev, 1).outcome).toBe('no-instance')
    expect(troubleStage(c)).toBe('launch')
  })

  it('states the interview answer as the lesson does', () => {
    expect(INSTANCE_ANSWER.short).toBe('A virtual machine.')
    expect(INSTANCE_ANSWER.full).toMatch(
      /an instance is a virtual machine running on the provider’s hypervisor/,
    )
  })
})

describe('cloud-init (Lesson 8.3)', () => {
  it('runs the four stages in the lesson’s order, after boot and before done', () => {
    expect(CI_STAGES.map((s) => s.id)).toEqual(['local', 'network', 'config', 'final'])
    const ids = launchEvents(cfg()).map((e) => e.id)
    const pos = (id: EventId) => ids.indexOf(id)
    expect(pos('boot')).toBeLessThan(pos('ci-local'))
    expect(pos('ci-local')).toBeLessThan(pos('ci-network'))
    expect(pos('ci-network')).toBeLessThan(pos('ci-config'))
    expect(pos('ci-config')).toBeLessThan(pos('ci-final'))
    expect(pos('ci-final')).toBeLessThan(pos('done'))
  })

  it('detects the datasource in local, before the network, and reads metadata from the metadata service in network', () => {
    const local = at(cfg(), 'ci-local').e
    expect(local.state.datasource).toBe('EC2')
    expect(local.state.networkUp).toBe(false)
    expect(local.state.metadata).toBe(false)
    const net = at(cfg(), 'ci-network').e
    expect(net.state.networkUp).toBe(true)
    expect(net.state.metadata).toBe(true)
    expect(net.detail).toContain(METADATA_ADDRESS)
  })

  it('installs your SSH key in config and runs packages in final', () => {
    expect(at(cfg(), 'ci-network').e.state.keyInstalled).toBe(false)
    expect(at(cfg(), 'ci-config').e.state.keyInstalled).toBe(true)
    expect(at(cfg(), 'ci-config').e.state.nginx).toBe('waiting')
    expect(at(cfg(), 'ci-final').e.state.nginx).toBe('installing')
    expect(at(cfg(), 'done').e.state).toMatchObject({ ci: 'done', nginx: 'running', hostname: 'web-01' })
  })

  it('lets SSH in before cloud-init has finished (the gotcha)', () => {
    const { e, ssh } = at(cfg(), 'ci-final')
    expect(e.state.ci).toBe('running')
    expect(ssh.outcome).toBe('ok')
    expect(ssh.lines).toContainEqual({ kind: 'out', text: 'status: running' })
    expect(at(cfg(), 'done').ssh.lines).toContainEqual({ kind: 'out', text: 'status: done' })
  })

  it('still installs the key from the metadata when the user data is broken, but applies none of it', () => {
    const c = cfg({ userData: 'broken' })
    const done = at(c, 'done')
    expect(done.ssh.outcome).toBe('ok')
    expect(done.e.state).toMatchObject({
      userDataProblem: true,
      nginx: 'not installed',
      hostname: 'from metadata',
    })
    expect(troubleStage(c)).toBe('init')
  })

  it('uses a valid user-data example and a broken copy that differs by one space', () => {
    expect(CLOUD_CONFIG.startsWith('#cloud-config\n')).toBe(true)
    expect(CLOUD_CONFIG.split('\n')).toContain('runcmd:')
    expect(BROKEN_CLOUD_CONFIG.replace('\n runcmd:', '\nruncmd:')).toBe(CLOUD_CONFIG)
  })
})

describe('SSH consequences (Case Study 4)', () => {
  it('times out at every step without a port-22 rule', () => {
    const c = cfg({ sshRule: 'none' })
    const ev = launchEvents(c)
    ev.forEach((e, i) => {
      if (!e.state.vm) return
      const r = sshAt(c, ev, i)
      expect(r.outcome).toBe('timeout')
      expect(r.lines).toContainEqual({
        kind: 'err',
        text: 'ssh: connect to host 203.0.113.10 port 22: Connection timed out',
      })
      expect(r.caseAttempt).toBe(1)
    })
  })

  it('times out while booting, and is refused once the network is up but sshd is not', () => {
    expect(at(cfg(), 'boot').ssh.outcome).toBe('timeout')
    expect(at(cfg(), 'ci-local').ssh.outcome).toBe('timeout')
    const refused = at(cfg(), 'ci-config').ssh
    expect(refused.outcome).toBe('refused')
    expect(refused.lines).toContainEqual({
      kind: 'err',
      text: 'ssh: connect to host 203.0.113.10 port 22: Connection refused',
    })
    expect(refused.caseAttempt).toBe(2)
  })

  it('denies the wrong key pair or the wrong user with the exact message', () => {
    const wrongKey = at(cfg({ keyPair: 'old-key' }), 'done').ssh
    expect(wrongKey.outcome).toBe('publickey')
    expect(wrongKey.lines).toContainEqual({
      kind: 'err',
      text: 'ubuntu@203.0.113.10: Permission denied (publickey).',
    })
    const wrongUser = at(cfg({ loginUser: 'ec2-user' }), 'done').ssh
    expect(wrongUser.lines).toContainEqual({
      kind: 'err',
      text: 'ec2-user@203.0.113.10: Permission denied (publickey).',
    })
    expect(MESSAGES.publickey('ubuntu')).toBe('ubuntu@203.0.113.10: Permission denied (publickey).')
  })

  it('warns about a changed host key before trying the key (protocol order)', () => {
    const r = at(cfg({ staleKnownHost: true, keyPair: 'old-key' }), 'done').ssh
    expect(r.outcome).toBe('hostkey')
    expect(r.lines).toContainEqual({ kind: 'err', text: 'WARNING: REMOTE HOST IDENTIFICATION HAS CHANGED!' })
    expect(r.caseAttempt).toBe(4)
  })

  it('lets you in with the right key and user once sshd is up', () => {
    expect(at(cfg(), 'sshd').ssh.outcome).toBe('ok')
    expect(at(cfg({ sshRule: 'anywhere', userData: 'none' }), 'done').ssh.outcome).toBe('ok')
  })
})
