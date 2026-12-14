// Every "Things to try" item runs on the playground machine, in order, and does what it says.
import { describe, expect, it } from 'vitest'
import { buildLab } from '@/engine/runtime'
import { stripAnsi } from '@/engine/util'
import { playgroundMachine } from './machine'
import { TRY_GROUPS } from './tryItems'
import { canSimulate } from './commands'

describe('things to try', () => {
  const items = TRY_GROUPS.flatMap((g) => g.items)

  it('has unique group ids and a handful of items per group', () => {
    expect(new Set(TRY_GROUPS.map((g) => g.id)).size).toBe(TRY_GROUPS.length)
    for (const g of TRY_GROUPS) {
      expect(g.items.length).toBeGreaterThanOrEqual(4)
      expect(g.items.length).toBeLessThanOrEqual(8)
    }
  })

  it('only uses commands the simulated shell models', () => {
    for (const it of items) expect(canSimulate(it.command), it.command).toBe(true)
  })

  it('replays cleanly: expected failures fail, everything else succeeds', () => {
    const m = buildLab(playgroundMachine)
    for (const it of items) {
      const r = m.run(it.command)
      const out = stripAnsi(r.output)
      expect(out, it.command).not.toMatch(/command not found|not modelled|does not model/)
      if (it.fails) expect(r.exitCode, it.command).not.toBe(0)
      else expect(r.exitCode, `${it.command}\n${out}`).toBe(0)
    }
  })

  it('shows what the items promise', () => {
    const m = buildLab(playgroundMachine)
    const run = (c: string) => stripAnsi(m.run(c).output)
    expect(run('grep -c WARN ~/logs/app.log').trim()).toBe('4')
    expect(run('grep -c ERROR ~/logs/app.log').trim()).toBe('5')
    expect(run('wc -l ~/logs/app.log').trim()).toBe('20 /home/learner/logs/app.log')
    expect(run('cut -d" " -f1 ~/logs/access.log | sort | uniq -c | sort -rn').split('\n')[0]?.trim()).toBe(
      '6 10.0.4.17',
    )
    expect(run('~/deploy.sh')).toBe('bash: /home/learner/deploy.sh: Permission denied\n')
    run('chmod u+x ~/deploy.sh')
    expect(run('~/deploy.sh')).toContain('Done.')
    expect(run('pgrep -a python3')).toMatch(/^\d+ python3 -m http\.server 8000\n$/)
    expect(run('systemctl is-active inventory').trim()).toBe('inactive')
    expect(run('systemctl is-enabled nginx').trim()).toBe('enabled')
  })
})
