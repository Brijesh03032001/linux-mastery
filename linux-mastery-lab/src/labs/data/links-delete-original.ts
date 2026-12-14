import type { LabMeta } from '../types'
import type { LabDefinition } from '../lab-types'

export const meta: LabMeta = {
  id: 'links-delete-original',
  title: 'Hard links, symlinks and deleting the original',
  lesson: 'files-permissions-storage/hard-links-vs-symlinks',
  kind: 'starter',
  difficulty: 'core',
  minutes: 12,
  objective:
    'See with ls -li why a hard link survives deleting the original and a symlink does not, then repair the symlink.',
  order: 4,
}

const D = '/home/learner/links'
const REPORT = 'Q4 revenue: 1,204,000\nQ4 costs:     987,500\n'

export const lab: LabDefinition = {
  story:
    'Your finance report lives at `~/links/report.txt`. You want a second name for it that survives an accidental delete, and a convenient `latest` pointer. Then, to prove the difference to a colleague, you delete the original.\n\nWatch the inode numbers and link counts with `ls -li` at every step: that is the whole lesson.',
  tasks: [
    'Create a hard link `backup.txt` to `report.txt`.',
    'Create a symbolic link `latest` that points to `report.txt`.',
    'Delete `report.txt`, then look at both links.',
    'Repoint `latest` at `backup.txt` so it works again.',
  ],
  setup(b) {
    b.user('learner', { groups: ['adm', 'sudo'] })
    b.dir(D, { owner: 'learner', mode: 0o755 })
    b.file(`${D}/report.txt`, REPORT, { owner: 'learner', mode: 0o644, minutesAgo: 120 })
    b.remember('reportInode', b.inodeOf(`${D}/report.txt`))
    b.mount('/mnt/usb', {
      source: '/dev/sdb1',
      fstype: 'ext4',
      options: 'rw,relatime',
      sizeBytes: 16 * 1024 ** 3,
      baseUsedBytes: 200 * 1024 ** 2,
    })
    b.login('learner', { cwd: D })
  },
  hints: [
    'Start with `ls -li`: the first column is the inode number and the third is the link count. A hard link is another name for the same inode; a symlink is a small file of its own that holds a path.',
    '`ln TARGET NAME` makes a hard link, `ln -s TARGET NAME` a symbolic link. After `rm report.txt`, `cat latest` fails because the path it stores no longer exists, while `backup.txt` still reaches the data. `ln -sf NEWTARGET NAME` replaces an existing link.',
    '`ln report.txt backup.txt`, `ln -s report.txt latest`, `ls -li`, `rm report.txt`, `cat backup.txt`, `cat latest` (fails), then `ln -sf backup.txt latest`. Bonus: `ln backup.txt /mnt/usb/b` fails, because a hard link cannot cross filesystems.',
  ],
  checks: [
    { id: 'gone', label: 'report.txt has been deleted', test: (p) => p.lstat(`${D}/report.txt`) === null },
    {
      id: 'same-inode',
      label: 'backup.txt is the original inode, not a copy',
      test: (p) => {
        const s = p.lstat(`${D}/backup.txt`)
        return !!s && s.type === 'file' && s.id === p.remembered<number>('reportInode')
      },
    },
    {
      id: 'data',
      label: 'backup.txt still holds the data, and its link count is back to 1',
      test: (p) => p.read(`${D}/backup.txt`) === REPORT && p.lstat(`${D}/backup.txt`)?.nlink === 1,
    },
    {
      id: 'latest',
      label: 'latest is a symlink that resolves to backup.txt',
      test: (p) =>
        p.lstat(`${D}/latest`)?.type === 'symlink' && p.realpath(`${D}/latest`) === `${D}/backup.txt`,
    },
  ],
  solution: [
    { command: 'ls -li', why: 'One name, one inode, link count 1.' },
    { command: 'ln report.txt backup.txt', why: 'A second directory entry pointing at the same inode.' },
    { command: 'ln -s report.txt latest', why: 'A new, tiny file whose content is the path `report.txt`.' },
    {
      command: 'ls -li',
      why: '`report.txt` and `backup.txt` share an inode number and show link count 2. `latest` has its own inode, type `l`, and size 10 (the length of the path).',
    },
    {
      command: 'rm report.txt',
      why: '`rm` is `unlink`: it removes one name and lowers the link count. The data is freed only when the count reaches 0.',
    },
    { command: 'cat backup.txt', why: 'Still works: the inode has one name left.' },
    {
      command: 'cat latest',
      why: 'Fails with `No such file or directory`: the symlink stores a path, and that path is gone. It is now dangling.',
    },
    { command: 'ln -sf backup.txt latest', why: '`-f` replaces the existing link.' },
    {
      command: 'ls -li',
      why: '`backup.txt` has link count 1 and the original inode number; `latest -> backup.txt` works again.',
    },
  ],
  learned:
    'A hard link is another name for the same inode, so there is no “original”: deleting one name only lowers the link count, and the data survives while any name (or open file) remains. A symbolic link is a separate file that stores a path; when that path disappears the link dangles. Hard links cannot cross filesystems or point at directories; symlinks can. `ls -li` shows all of it: inode numbers, link counts and `name -> target`.',
  wrongAttempts: [
    {
      label: 'makes a copy instead of a hard link',
      commands: [
        'cp report.txt backup.txt',
        'ln -s report.txt latest',
        'rm report.txt',
        'ln -sf backup.txt latest',
      ],
    },
    {
      label: 'leaves the symlink dangling',
      commands: ['ln report.txt backup.txt', 'ln -s report.txt latest', 'rm report.txt'],
    },
    {
      label: 'deletes before linking',
      commands: ['rm report.txt', 'ln report.txt backup.txt', 'ln -s backup.txt latest'],
    },
  ],
}
