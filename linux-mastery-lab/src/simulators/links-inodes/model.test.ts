import { describe, expect, it } from 'vitest'
import {
  FIRST_INO,
  lookup,
  lsLi,
  PRESETS,
  replay,
  symlinkTarget,
  visibleDirs,
  visibleInodes,
  type HistoryEntry,
  type Step,
} from './model'

const run = (...cmds: string[]) => replay(cmds.map((cmd) => ({ cmd })))
const last = (steps: Step[]) => steps.at(-1)!
const inodeOf = (step: Step, path: string) => {
  const r = lookup(step.state, path, false)
  return r.ok ? step.state.inodes[r.key]! : null
}
const errors = (step: Step) => step.output.filter((o) => o.kind === 'err').map((o) => o.text)
const out = (step: Step) => step.output.filter((o) => o.kind === 'out').map((o) => o.text)

describe('names, inodes and hard links (Lesson 4.2, section 3)', () => {
  const steps = run('echo hello > a.txt', 'ln a.txt hard.txt')
  it('creates a file with one name and link count 1', () => {
    const a = inodeOf(steps[1]!, 'a.txt')!
    expect(a).toMatchObject({ ino: FIRST_INO, type: 'file', nlink: 1, size: 6 })
  })
  it('gives a hard link the same inode and raises the link count to 2', () => {
    const s = last(steps)
    const a = inodeOf(s, 'a.txt')!
    const h = inodeOf(s, 'hard.txt')!
    expect(h.key).toBe(a.key)
    expect(a.nlink).toBe(2)
    expect(Object.keys(s.state.blocks)).toHaveLength(1) // no data copied
  })
  it('shows the same inode number and size for both names in ls -li', () => {
    const lines = lsLi(last(steps).state)
    expect(lines).toEqual([
      `${FIRST_INO} -rw-r--r-- 2 asha asha 6 Dec 11 10:02 a.txt`,
      `${FIRST_INO} -rw-r--r-- 2 asha asha 6 Dec 11 10:02 hard.txt`,
    ])
  })
  it('shares edits made through either name', () => {
    const s = last(run('echo hello > a.txt', 'ln a.txt hard.txt', 'echo more >> hard.txt', 'cat a.txt'))
    expect(out(s)).toEqual(['hello', 'more'])
    expect(inodeOf(s, 'a.txt')!.size).toBe(11)
  })
})

describe('symbolic links (Lesson 4.2, section 4)', () => {
  const steps = run('echo hello > a.txt', 'ln -s a.txt soft.txt')
  it('gets its own inode whose size is the length of the stored path', () => {
    const s = last(steps)
    const soft = inodeOf(s, 'soft.txt')!
    expect(soft).toMatchObject({ type: 'symlink', nlink: 1, size: 5, target: 'a.txt', block: null })
    expect(soft.key).not.toBe(inodeOf(s, 'a.txt')!.key)
    expect(inodeOf(s, 'a.txt')!.nlink).toBe(1)
  })
  it('is listed by ls -li as lrwxrwxrwx with name -> target, aligned like ls', () => {
    expect(lsLi(last(steps).state)).toEqual([
      `${FIRST_INO} -rw-r--r-- 1 asha asha 6 Dec 11 10:02 a.txt`,
      `${FIRST_INO + 1} lrwxrwxrwx 1 asha asha 5 Dec 11 10:02 soft.txt -> a.txt`,
    ])
  })
  it('is followed when opened', () => {
    expect(out(last(run('echo hello > a.txt', 'ln -s a.txt soft.txt', 'cat soft.txt')))).toEqual(['hello'])
  })
  it('right-aligns sizes and link counts of different widths', () => {
    const lines = lsLi(last(run('echo hello > a.txt', 'mkdir d')).state)
    expect(lines).toEqual([
      `${FIRST_INO} -rw-r--r-- 1 asha asha    6 Dec 11 10:02 a.txt`,
      `${FIRST_INO + 1} drwxr-xr-x 2 asha asha 4096 Dec 11 10:02 d`,
    ])
  })
})

describe('deleting (Lesson 4.2, section 5)', () => {
  const tour = replay(PRESETS.find((p) => p.id === 'tour')!.history)
  const at = (cmd: string) => tour.find((s) => s.display === cmd)!

  it('rm a.txt removes one name: link count 2 → 1 and the data survives', () => {
    const s = at('rm a.txt')
    expect(inodeOf(s, 'a.txt')).toBeNull()
    expect(inodeOf(s, 'hard.txt')!.nlink).toBe(1)
    expect(s.freed).toHaveLength(0)
    expect(out(at('cat hard.txt'))).toEqual(['hello', 'more'])
  })

  it('leaves the symlink dangling, with the exact cat error', () => {
    const s = at('cat soft.txt')
    expect(errors(s)).toEqual(['cat: soft.txt: No such file or directory'])
    expect(symlinkTarget(s.state, inodeOf(s, 'soft.txt')!.key).dangling).toBe(true)
    expect(at('rm a.txt').note).toMatch(/soft\.txt now dangles/)
  })

  it('frees the inode and data when the last name goes and nothing has it open', () => {
    const s = at('rm hard.txt')
    expect(s.freed).toHaveLength(1)
    expect(s.freed[0]!.inode.ino).toBe(FIRST_INO)
    expect(Object.keys(s.state.blocks)).toHaveLength(0)
  })

  it('keeps an open file until the process closes it', () => {
    const steps = replay(PRESETS.find((p) => p.id === 'open')!.history)
    const rmLast = steps.find((s) => s.display === 'rm hard.txt')!
    expect(rmLast.freed).toHaveLength(0)
    const orphan = visibleInodes(rmLast.state).find((n) => n.ino === FIRST_INO)!
    expect(orphan.nlink).toBe(0)
    const close = last(steps)
    expect(close.freed).toHaveLength(1)
    expect(Object.keys(close.state.blocks)).toHaveLength(0)
  })

  it('removing a symlink never touches its target', () => {
    const s = last(run('echo hello > a.txt', 'ln -s a.txt soft.txt', 'rm soft.txt'))
    expect(inodeOf(s, 'a.txt')!.nlink).toBe(1)
    expect(s.freed[0]!.inode.type).toBe('symlink')
  })

  it('recreates the target when writing through a dangling symlink', () => {
    const s = last(run('echo hello > a.txt', 'ln -s a.txt soft.txt', 'rm a.txt', 'echo new >> soft.txt'))
    const a = inodeOf(s, 'a.txt')!
    expect(a.ino).toBe(FIRST_INO + 2)
    expect(a.size).toBe(4)
    expect(symlinkTarget(s.state, inodeOf(s, 'soft.txt')!.key).dangling).toBe(false)
  })
})

describe('limits and error messages', () => {
  it('refuses a hard link to a directory', () => {
    const s = last(run('mkdir d', 'ln d dhard'))
    expect(errors(s)).toEqual(['ln: d: hard link not allowed for directory'])
    expect(s.failed).toBe(true)
    expect(inodeOf(s, 'dhard')).toBeNull()
  })

  it('allows a symlink to a directory', () => {
    const s = last(run('mkdir d', 'ln -s d dsoft'))
    expect(errors(s)).toEqual([])
    expect(inodeOf(s, 'dsoft')!.type).toBe('symlink')
  })

  it('refuses a hard link across filesystems', () => {
    const s = last(run('echo hello > a.txt', 'ln a.txt /mnt/data/a.txt'))
    expect(errors(s)).toEqual([
      "ln: failed to create hard link '/mnt/data/a.txt' => 'a.txt': Invalid cross-device link",
    ])
    expect(inodeOf(s, 'a.txt')!.nlink).toBe(1)
  })

  it('allows a symlink across filesystems; a relative one resolves from its own directory', () => {
    const steps = replay(PRESETS.find((p) => p.id === 'limits')!.history)
    expect(out(steps.find((s) => s.display === 'cat /mnt/data/abs.txt')!)).toEqual(['hello'])
    expect(errors(last(steps))).toEqual(['cat: /mnt/data/rel.txt: No such file or directory'])
    expect(inodeOf(last(steps), '/mnt/data/abs.txt')!.ino).toBe(12) // the other filesystem numbers its own inodes
  })

  it('reports existing names', () => {
    expect(errors(last(run('echo x > a', 'echo y > b', 'ln a b')))).toEqual([
      "ln: failed to create hard link 'b': File exists",
    ])
    expect(errors(last(run('echo x > a', 'echo y > b', 'ln -s a b')))).toEqual([
      "ln: failed to create symbolic link 'b': File exists",
    ])
    expect(errors(last(run('mkdir d', 'mkdir d')))).toEqual([
      'mkdir: cannot create directory ‘d’: File exists',
    ])
  })

  it('reports missing names', () => {
    expect(errors(last(run('ln nothere x')))).toEqual([
      "ln: failed to access 'nothere': No such file or directory",
    ])
    expect(errors(last(run('rm nothere')))).toEqual([
      "rm: cannot remove 'nothere': No such file or directory",
    ])
    expect(errors(last(run('cat nothere')))).toEqual(['cat: nothere: No such file or directory'])
    expect(errors(last(run('mv nothere x')))).toEqual([
      "mv: cannot stat 'nothere': No such file or directory",
    ])
  })

  it('refuses to rm or cat a directory', () => {
    expect(errors(last(run('mkdir d', 'rm d')))).toEqual(["rm: cannot remove 'd': Is a directory"])
    expect(errors(last(run('mkdir d', 'cat d')))).toEqual(['cat: d: Is a directory'])
  })

  it('reports a symlink loop', () => {
    expect(errors(last(run('ln -s a b', 'ln -s b a', 'cat a')))).toEqual([
      'cat: a: Too many levels of symbolic links',
    ])
  })

  it('links into a directory when the name is a directory', () => {
    const s = last(run('echo hello > a.txt', 'mkdir d', 'ln a.txt d'))
    expect(inodeOf(s, 'd/a.txt')!.key).toBe(inodeOf(s, 'a.txt')!.key)
    expect(inodeOf(s, 'a.txt')!.nlink).toBe(2)
  })

  it('answers unsupported commands with a simulator note, not invented shell output', () => {
    const s = last(run('cp a b'))
    expect(s.output[0]!.kind).toBe('sim')
  })
})

describe('relative symlinks (Lesson 4.2 gotcha)', () => {
  const steps = replay(PRESETS.find((p) => p.id === 'relative')!.history)
  it('works from sub/, then dangles after being moved', () => {
    expect(out(steps.find((s) => s.display === 'cat sub/rel.txt')!)).toEqual(['hello'])
    const mv = steps.find((s) => s.display === 'mv sub/rel.txt .')!
    expect(mv.note).toMatch(/dangles/)
    const link = inodeOf(mv, 'rel.txt')!
    expect(link.target).toBe('../hard.txt')
    expect(link.ino).toBe(
      inodeOf(
        steps.find((s) => s.display === 'cat sub/rel.txt')!,
        'sub/rel.txt',
      )!.ino,
    ) // rename keeps the inode
    expect(errors(last(steps))).toEqual(['cat: rel.txt: No such file or directory'])
  })
})

describe('directories', () => {
  it('starts a new directory at link count 2 and shows it in the views', () => {
    const s = last(run('mkdir sub'))
    expect(inodeOf(s, 'sub')!.nlink).toBe(2)
    expect(visibleDirs(s.state).map((d) => d.path)).toEqual(['/home/asha', '/home/asha/sub', '/mnt/data'])
  })
})

describe('determinism', () => {
  it('replays the same history to the same states', () => {
    const h: HistoryEntry[] = PRESETS.flatMap((p) => p.history)
    expect(replay(h)).toEqual(replay(h))
  })
})
