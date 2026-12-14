import { describe, expect, it } from 'vitest'
import {
  answersFor,
  BIN_PATHS,
  BINS,
  flatten,
  GROUPS,
  isCorrect,
  itemById,
  ITEMS,
  newRound,
  nodeByPath,
  parentPath,
  place,
  ROUND_SIZE,
  score,
  THREE_QUESTIONS,
  TREE,
  type GameState,
} from './model'

describe('the tree (Lesson 1.3)', () => {
  it('starts at / and has the top-level directories the lesson covers', () => {
    expect(TREE.path).toBe('/')
    const top = TREE.children!.map((c) => c.path)
    for (const p of [
      '/bin',
      '/boot',
      '/dev',
      '/etc',
      '/home',
      '/lib',
      '/proc',
      '/root',
      '/run',
      '/sbin',
      '/srv',
      '/sys',
      '/tmp',
      '/usr',
      '/var',
      '/opt',
      '/mnt',
      '/media',
      '/lost+found',
    ])
      expect(top, p).toContain(p)
  })
  it('includes the subfolders the lesson names', () => {
    for (const p of [
      '/var/log',
      '/var/lib',
      '/var/cache',
      '/var/spool',
      '/var/tmp',
      '/usr/bin',
      '/usr/local',
      '/boot/efi',
      '/proc/1234',
      '/sys/class/net',
      '/etc/ssh/sshd_config',
      '/var/lib/dpkg',
      '/dev/null',
    ])
      expect(nodeByPath(p), p).toBeTruthy()
  })
  it('makes /bin, /sbin and /lib symlinks into /usr (merged /usr), and /var/run a link to /run', () => {
    expect(nodeByPath('/bin')).toMatchObject({ kind: 'symlink', target: '/usr/bin' })
    expect(nodeByPath('/sbin')).toMatchObject({ kind: 'symlink', target: '/usr/sbin' })
    expect(nodeByPath('/lib')).toMatchObject({ kind: 'symlink', target: '/usr/lib' })
    expect(nodeByPath('/var/run')).toMatchObject({ kind: 'symlink', target: '/run' })
  })
  it('marks /proc, /sys, /dev and /run as virtual (generated, never stored on disk)', () => {
    for (const p of ['/proc', '/sys', '/dev', '/run']) expect(nodeByPath(p)?.virtual, p).toBe(true)
    for (const p of ['/etc', '/var', '/usr', '/home']) expect(nodeByPath(p)?.virtual, p).toBeFalsy()
  })
  it('puts every directory in one of the lesson’s five groups, with a purpose', () => {
    const groups = new Set(GROUPS.map((g) => g.id))
    for (const n of flatten()) {
      if (n.path === '/') continue
      expect(groups.has(n.group!), n.path).toBe(true)
      expect(n.purpose.length, n.path).toBeGreaterThan(5)
      expect(
        n.path.startsWith((parentPath(n.path) ?? '') === '/' ? '/' : `${parentPath(n.path)}/`),
        n.path,
      ).toBe(true)
    }
  })
  it('keeps /, /root and root apart', () => {
    expect(nodeByPath('/root')?.purpose).toMatch(/root user’s home/)
    expect(TREE.purpose).toMatch(/Not the same as \/root/)
  })
})

describe('the three questions', () => {
  it('answers them as the lesson’s table does', () => {
    expect(answersFor('/usr')?.answers).toEqual({
      who: 'The package manager',
      changes: 'No (only on upgrade)',
      survives: 'Yes',
    })
    expect(answersFor('/etc')?.answers.who).toBe('The administrator')
    expect(answersFor('/var')?.answers.changes).toBe('Constantly')
    expect(answersFor('/tmp')?.answers.survives).toBe('Not guaranteed')
    expect(answersFor('/run')?.answers.survives).toBe('No (rebuilt each boot)')
    for (const p of ['/proc', '/sys', '/dev'])
      expect(answersFor(p)?.answers.survives).toBe('Not stored on disk at all')
    expect(THREE_QUESTIONS.flatMap((r) => r.paths)).toEqual([
      '/usr',
      '/etc',
      '/var',
      '/home',
      '/tmp',
      '/run',
      '/proc',
      '/sys',
      '/dev',
    ])
  })
  it('passes them down to subfolders and through symlinks', () => {
    expect(answersFor('/var/log')).toMatchObject({ from: '/var' })
    expect(answersFor('/etc/systemd/system')).toMatchObject({ from: '/etc' })
    expect(answersFor('/bin')).toMatchObject({ from: '/usr' })
    expect(answersFor('/var/run')).toMatchObject({ from: '/run' })
  })
  it('does not invent answers the lesson does not give', () => {
    expect(answersFor('/usr/local')).toBeNull()
    expect(answersFor('/var/tmp')).toBeNull()
    expect(answersFor('/boot')).toBeNull()
    expect(answersFor('/opt')).toBeNull()
  })
})

describe('“Where does it go?” data', () => {
  it('offers only bins that exist in the tree, each once, grouped by the lesson’s groups', () => {
    for (const p of BIN_PATHS) expect(nodeByPath(p), p).toBeTruthy()
    expect(new Set(BIN_PATHS).size).toBe(BIN_PATHS.length)
    for (const b of BINS) for (const p of b.paths) expect(nodeByPath(p)?.group, p).toBe(b.group)
  })
  it('has an accepted answer in the bins and an explanation for every item', () => {
    expect(new Set(ITEMS.map((i) => i.id)).size).toBe(ITEMS.length)
    for (const i of ITEMS) {
      expect(i.answers.length, i.id).toBeGreaterThan(0)
      for (const a of i.answers) expect(BIN_PATHS, i.id).toContain(a)
      expect(i.explain, i.id).toContain(i.answers[0]!)
    }
  })
  it('follows the lesson’s “where would I look” table', () => {
    const answer = (id: string) => itemById(id)!.answers
    expect(answer('service-config')).toEqual(['/etc'])
    expect(answer('auth-log')).toEqual(['/var/log'])
    expect(answer('db-data')).toEqual(['/var/lib'])
    expect(answer('scratch')).toEqual(['/tmp'])
    expect(answer('ls-program')).toEqual(['/usr'])
    expect(answer('hand-built')).toEqual(['/usr/local', '/opt'])
    expect(answer('kernel')).toEqual(['/boot'])
    expect(answer('proc-info')).toEqual(['/proc'])
    expect(answer('dotfiles')).toEqual(['/home'])
    expect(answer('disk-device')).toEqual(['/dev'])
  })
})

describe('scoring', () => {
  it('deals a deterministic round of distinct items', () => {
    const a = newRound(7)
    expect(a.order).toHaveLength(ROUND_SIZE)
    expect(new Set(a.order).size).toBe(ROUND_SIZE)
    expect(newRound(7)).toEqual(a)
    expect(newRound(8).order).not.toEqual(a.order)
  })
  it('scores the first placement of each item and ignores repeats', () => {
    let s: GameState = { order: ['service-config', 'hand-built', 'scratch'], placed: {} }
    s = place(s, 'service-config', '/etc')
    s = place(s, 'service-config', '/var/log') // ignored: already placed
    s = place(s, 'hand-built', '/opt') // an accepted alternative
    expect(score(s)).toEqual({ correct: 2, placed: 2, total: 3, done: false })
    s = place(s, 'scratch', '/var/tmp')
    expect(score(s)).toEqual({ correct: 2, placed: 3, total: 3, done: true })
    expect(s.placed['scratch']).toEqual({ dir: '/var/tmp', correct: false })
  })
  it('ignores items that are not in the round', () => {
    const s: GameState = { order: ['scratch'], placed: {} }
    expect(place(s, 'kernel', '/boot')).toBe(s)
  })
  it('accepts every listed answer and nothing else', () => {
    const item = itemById('hand-built')!
    expect(isCorrect(item, '/usr/local')).toBe(true)
    expect(isCorrect(item, '/opt')).toBe(true)
    expect(isCorrect(item, '/usr')).toBe(false)
  })
})
