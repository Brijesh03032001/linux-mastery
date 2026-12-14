import { describe, expect, it } from 'vitest'
import {
  ANALYZE,
  ANALYZE_LINES,
  ANALYZE_TOTAL,
  bootUntil,
  failuresAt,
  FAILURES,
  stageById,
  STAGE_ORDER,
  STAGES,
  TIMING_PARTS,
} from './model'

describe('stage order (Lesson 1.2)', () => {
  it('follows the lesson: power on, firmware, GRUB, kernel, initramfs, real root, systemd, target, ready', () => {
    expect(STAGE_ORDER).toEqual([
      'power',
      'firmware',
      'bootloader',
      'kernel',
      'initramfs',
      'switch-root',
      'systemd',
      'target',
      'ready',
    ])
  })
  it('numbers the stages as the lesson does (0 power on ... 6 ready)', () => {
    expect(STAGES.map((s) => s.lessonStage)).toEqual([0, 1, 2, 3, 4, 4, 5, 5, 6])
  })
  it('makes the lesson’s self-test answer a subsequence of the chain', () => {
    const answer = ['firmware', 'bootloader', 'kernel', 'initramfs', 'switch-root', 'systemd', 'target']
    const positions = answer.map((id) => STAGE_ORDER.indexOf(id as (typeof STAGE_ORDER)[number]))
    expect(positions.every((p, i) => p > (positions[i - 1] ?? -1))).toBe(true)
  })
  it('gives every stage but the last a hand-off to the next', () => {
    for (const s of STAGES.slice(0, -1)) expect(s.handsOff, s.id).toBeTruthy()
    expect(STAGES.at(-1)!.handsOff).toBeNull()
  })
  it('states the limit that makes each early stage need the next one', () => {
    for (const id of ['power', 'firmware', 'bootloader', 'kernel', 'initramfs'] as const)
      expect(stageById(id).limit, id).toBeTruthy()
    expect(stageById('firmware').limit).toMatch(/FAT/)
    expect(stageById('kernel').limit).toMatch(/stored on that same root/)
  })
  it('has the facts the lesson stresses at each stage', () => {
    expect(stageById('firmware').details.join(' ')).toMatch(/512-byte/)
    expect(stageById('firmware').details.join(' ')).toMatch(/\/boot\/efi/)
    expect(stageById('bootloader').details.join(' ')).toMatch(/vmlinuz-<version>.*initrd\.img-<version>/)
    expect(stageById('initramfs').details.join(' ')).toMatch(/update-initramfs -u/)
    expect(stageById('switch-root').job).toMatch(/\/sbin\/init/)
    expect(stageById('systemd').details.join(' ')).toMatch(/Attempted to kill init!/)
  })
})

describe('failure mapping (Lesson 1.2, section 8)', () => {
  const table: [string, string, number][] = [
    ['no-boot-device', 'firmware', 1],
    ['grub-prompt', 'bootloader', 2],
    ['vfs-panic', 'kernel', 3],
    ['initramfs-shell', 'initramfs', 4],
    ['start-job', 'target', 5],
    ['emergency', 'target', 5],
    ['slow', 'target', 5],
    ['bad-kernel-update', 'kernel', 3],
  ]
  it('maps each symptom to the stage in the lesson’s table', () => {
    for (const [id, stage, lessonStage] of table) {
      const f = FAILURES.find((x) => x.id === id)!
      expect(f.stage, id).toBe(stage)
      expect(stageById(f.stage).lessonStage, id).toBe(lessonStage)
    }
    expect(FAILURES).toHaveLength(table.length)
  })
  it('quotes the screens and first moves the lesson gives', () => {
    const by = (id: string) => FAILURES.find((f) => f.id === id)!
    expect(by('grub-prompt').screen).toContain('grub rescue>')
    expect(by('vfs-panic').screen).toEqual(['Kernel panic - not syncing: VFS: Unable to mount root fs'])
    expect(by('vfs-panic').firstMove).toMatch(/update-initramfs -u/)
    expect(by('initramfs-shell').screen).toContain('(initramfs)')
    expect(by('initramfs-shell').screen.join(' ')).toMatch(/does not exist\. Dropping to a shell!/)
    expect(by('emergency').firstMove).toMatch(/journalctl -xb/)
    expect(by('slow').firstMove).toMatch(/systemd-analyze blame/)
    expect(by('start-job').cause).toMatch(/fstab/)
  })
  it('lists the failures of a stage', () => {
    expect(failuresAt('target').map((f) => f.id)).toEqual(['start-job', 'emergency', 'slow'])
    expect(failuresAt('power')).toEqual([])
  })
})

describe('breaking the chain', () => {
  it('reaches every stage when nothing fails', () => {
    expect(bootUntil(null)).toEqual({ reached: STAGE_ORDER, brokenAt: null, slowAt: null })
  })
  it('stops at the failing link: later stages never run', () => {
    expect(bootUntil('grub-prompt')).toEqual({
      reached: ['power', 'firmware', 'bootloader'],
      brokenAt: 'bootloader',
      slowAt: null,
    })
    const r = bootUntil('initramfs-shell')
    expect(r.reached.at(-1)).toBe('initramfs')
    expect(r.reached).not.toContain('systemd')
  })
  it('a slow boot still reaches the login prompt', () => {
    expect(bootUntil('slow')).toEqual({ reached: STAGE_ORDER, brokenAt: null, slowAt: 'target' })
  })
})

describe('systemd-analyze (illustrative numbers from section 4)', () => {
  it('adds up to the total the lesson prints', () => {
    const sum = TIMING_PARTS.reduce((a, p) => a + ANALYZE[p], 0)
    expect(Math.round(sum * 10) / 10).toBe(ANALYZE_TOTAL)
    expect(ANALYZE_LINES.join(' ')).toMatch(/= 21\.5s$/)
  })
  it('maps each part to the stage the lesson matches it with', () => {
    expect(stageById('firmware').timing).toBe('firmware')
    expect(stageById('bootloader').timing).toBe('loader')
    expect(stageById('kernel').timing).toBe('kernel')
    expect(stageById('initramfs').timing).toBe('kernel')
    expect(stageById('systemd').timing).toBe('userspace')
  })
})
