import { describe, expect, it } from 'vitest'
import {
  anySecretSent,
  buildTrace,
  FAILURES,
  failureById,
  firstEncrypted,
  PROTOCOL_ORDER,
  STAGE_ORDER,
  stageStatus,
  stagesVisited,
  terminalAt,
  wireSoFar,
  type ScenarioId,
} from './model'

const ALL: ScenarioId[] = ['known-host', 'first-connection', 'timeout', 'refused', 'publickey', 'hostkey']

describe('SSH handshake (Lesson 7.2)', () => {
  it('visits the stages in the lesson’s order on a successful login', () => {
    for (const s of ['known-host', 'first-connection'] as const) {
      const t = buildTrace(s)
      expect(stagesVisited(t)).toEqual([
        'tcp',
        'version',
        'algorithms',
        'kex',
        'hostkey',
        'encrypt',
        'auth',
        'channel',
      ])
      expect(t.outcome).toBe('logged-in')
      expect(t.stoppedAt).toBeNull()
      expect(t.error).toBeNull()
    }
  })

  it('never moves backwards through the stages in any scenario', () => {
    for (const s of ALL) {
      const order = stagesVisited(buildTrace(s)).map((id) => STAGE_ORDER.indexOf(id))
      expect([...order].sort((a, b) => a - b)).toEqual(order)
    }
  })

  it('starts with the TCP three-way handshake to port 22', () => {
    const t = buildTrace('known-host')
    expect(t.events.slice(0, 3).map((e) => e.carries[0])).toEqual(['syn', 'syn-ack', 'ack'])
    expect(t.events.slice(0, 3).map((e) => e.lane)).toEqual(['client', 'server', 'client'])
  })

  it('never sends the shared secret or any private key', () => {
    for (const s of ALL) expect(anySecretSent(buildTrace(s))).toBe(false)
    const t = buildTrace('known-host')
    // The shared secret is computed on both sides without a message.
    const shared = t.events.find((e) => e.uses.includes('shared-secret'))!
    expect(shared.kind).toBe('both')
    expect(shared.carries).toEqual([])
    // The private key is used only locally on the client; only the signature travels.
    const signing = t.events.filter((e) => e.uses.includes('user-private-key'))
    expect(signing).toHaveLength(1)
    expect(signing[0]).toMatchObject({ kind: 'local', lane: 'client' })
    expect(wireSoFar(t, t.events.length - 1)).toContain('user-signature')
  })

  it('sends the host public key and a signature with the server’s key-exchange reply', () => {
    const t = buildTrace('known-host')
    const reply = t.events.find((e) => e.carries.includes('host-public-key'))!
    expect(reply.stage).toBe('kex')
    expect(reply.lane).toBe('server')
    expect(reply.carries).toEqual(expect.arrayContaining(['server-dh-public', 'host-signature']))
    expect(reply.uses).toContain('host-private-key')
  })

  it('encrypts everything after the session keys, and only then authenticates the user', () => {
    const t = buildTrace('known-host')
    const first = firstEncrypted(t)
    expect(first).toBeGreaterThan(0)
    expect(t.events.slice(0, first).every((e) => !e.encrypted)).toBe(true)
    expect(t.events.slice(first).every((e) => e.encrypted)).toBe(true)
    const firstAuth = t.events.findIndex((e) => e.stage === 'auth')
    expect(firstAuth).toBe(first)
  })

  it('follows the public-key diagram: offer, check, challenge, sign, verify, success', () => {
    const auth = buildTrace('known-host').events.filter((e) => e.stage === 'auth')
    expect(auth.map((e) => [e.kind, e.lane])).toEqual([
      ['send', 'client'],
      ['local', 'server'],
      ['send', 'server'],
      ['local', 'client'],
      ['send', 'client'],
      ['local', 'server'],
      ['send', 'server'],
    ])
    expect(auth[0]!.carries).toEqual(['username', 'user-public-key'])
    expect(auth[6]!.carries).toEqual(['auth-success'])
  })

  it('asks to trust an unknown host key on first connection and is silent for a known one', () => {
    const first = buildTrace('first-connection').events.find((e) => e.stage === 'hostkey')!
    const known = buildTrace('known-host').events.find((e) => e.stage === 'hostkey')!
    expect(first.kind).toBe('prompt')
    expect(first.detail).toMatch(/trust on first use/i)
    expect(known.kind).toBe('local')
    expect(known.term).toBeUndefined()
  })
})

describe('Case Study 4: where each failure stops', () => {
  it('uses the exact messages from the case study table', () => {
    expect(failureById.get('timeout')!.message).toBe(
      'ssh: connect to host 203.0.113.10 port 22: Connection timed out',
    )
    expect(failureById.get('refused')!.message).toBe(
      'ssh: connect to host 203.0.113.10 port 22: Connection refused',
    )
    expect(failureById.get('publickey')!.message).toBe('ubuntu@203.0.113.10: Permission denied (publickey).')
    expect(failureById.get('hostkey')!.message).toBe('WARNING: REMOTE HOST IDENTIFICATION HAS CHANGED!')
    expect(FAILURES.map((f) => f.attempt)).toEqual([1, 2, 3, 4])
  })

  it('stops a timeout at TCP with no reply ever coming back', () => {
    const t = buildTrace('timeout')
    expect(t.stoppedAt).toBe('tcp')
    expect(stagesVisited(t)).toEqual(['tcp'])
    expect(t.events.some((e) => e.lane === 'server')).toBe(false)
    expect(t.events.filter((e) => e.kind === 'drop').length).toBeGreaterThan(0)
  })

  it('stops a refusal at TCP after the host answers with a reset', () => {
    const t = buildTrace('refused')
    expect(t.stoppedAt).toBe('tcp')
    const reply = t.events.find((e) => e.lane === 'server')!
    expect(reply.carries).toEqual(['rst'])
  })

  it('stops a changed host key at the known_hosts check, before any user authentication', () => {
    const t = buildTrace('hostkey')
    expect(t.stoppedAt).toBe('hostkey')
    expect(stagesVisited(t)).toEqual(['tcp', 'version', 'algorithms', 'kex', 'hostkey'])
    expect(wireSoFar(t, t.events.length - 1)).not.toContain('user-public-key')
  })

  it('stops a rejected key at user authentication, after the channel is already encrypted', () => {
    const t = buildTrace('publickey')
    expect(t.stoppedAt).toBe('auth')
    expect(stagesVisited(t)).not.toContain('channel')
    expect(t.events.filter((e) => e.stage === 'auth').every((e) => e.encrypted)).toBe(true)
    expect(t.events.some((e) => e.uses.includes('user-private-key'))).toBe(false)
  })

  it('prints the error as the last terminal line and stops there', () => {
    for (const f of FAILURES) {
      const t = buildTrace(f.id)
      expect(t.error).toBe(f.message)
      expect(t.events[t.events.length - 1]!.kind).toBe('fail')
      const lines = terminalAt(t, t.events.length - 1)
      expect(lines[0]).toEqual({ kind: 'cmd', text: 'ssh -i mykey.pem ubuntu@203.0.113.10' })
      expect(lines.find((l) => l.kind === 'err')!.text).toBe(f.message)
      expect(stageStatus(t, t.events.length - 1)[f.stage]).toBe('failed')
    }
  })

  it('lists the four errors in protocol order: reach, service, trust, prove who you are', () => {
    const pos = PROTOCOL_ORDER.map((id) => STAGE_ORDER.indexOf(failureById.get(id)!.stage))
    expect([...pos].sort((a, b) => a - b)).toEqual(pos)
    expect(PROTOCOL_ORDER).toEqual(['timeout', 'refused', 'hostkey', 'publickey'])
  })

  it('reports stage status for the timeline', () => {
    const t = buildTrace('known-host')
    const s0 = stageStatus(t, 0)
    expect(s0.tcp).toBe('current')
    expect(s0.version).toBe('pending')
    const end = stageStatus(t, t.events.length - 1)
    expect(Object.values(end).every((v) => v === 'done')).toBe(true)
    const failed = buildTrace('hostkey')
    const fEnd = stageStatus(failed, failed.events.length - 1)
    expect(fEnd.encrypt).toBe('skipped')
    expect(fEnd.kex).toBe('done')
  })
})
