import type { LabMeta } from '../types'
import type { LabDefinition } from '../lab-types'

export const meta: LabMeta = {
  id: 'shared-team-directory',
  title: 'A shared team directory',
  lesson: 'files-permissions-storage/users-groups-permissions-acls',
  kind: 'starter',
  difficulty: 'core',
  minutes: 15,
  objective:
    'Give a team a directory where new files belong to the team group, using a group, setgid and a fresh login.',
  order: 5,
}

const DIR = '/srv/atlas'

export const lab: LabDefinition = {
  story:
    'You (`learner`) and Ravi work on project Atlas. You need `/srv/atlas`, a directory where both of you can create and edit each other’s files. Mei works on another project and must not be able to look inside.\n\nThe lesson’s recipe is a group plus a setgid directory. One detail trips everyone up: a shell gets its group list when you log in, so a group you were just added to is not in the shell you are typing in.',
  tasks: [
    'Create the group `atlas` and add `learner` and `ravi` to it, keeping your other groups.',
    'Create `/srv/atlas`, owned by root and group `atlas`, with mode `2770` (`rwxrws---`).',
    'In a session that really has the group, create `/srv/atlas/plan.txt` as yourself.',
  ],
  setup(b) {
    b.user('learner', { groups: ['adm', 'sudo'] })
    b.user('ravi')
    b.user('mei')
    b.login('learner')
  },
  hints: [
    'Group membership is stored in `/etc/group` (`getent group atlas`), but `id` with no argument shows the groups your current shell carries. Compare `id` with `id learner` after changing membership.',
    '`sudo groupadd atlas`, then `sudo usermod -aG atlas learner` (the `-a` appends; without it `-G` replaces all your groups, including `sudo`). The setgid bit (the 2 in 2770) makes new files inherit the directory’s group. To pick up the new group, start a new login with `su - learner` or `newgrp atlas`.',
    '`sudo groupadd atlas`, `sudo usermod -aG atlas learner`, `sudo usermod -aG atlas ravi`, `sudo mkdir /srv/atlas`, `sudo chgrp atlas /srv/atlas`, `sudo chmod 2770 /srv/atlas`, `su - learner`, `touch /srv/atlas/plan.txt`, `ls -l /srv/atlas`.',
  ],
  checks: [
    {
      id: 'group',
      label: 'Group atlas exists with learner and ravi as members (and not mei)',
      test: (p) => {
        const m = p.groupMembers('atlas')
        return !!m && m.includes('learner') && m.includes('ravi') && !m.includes('mei')
      },
    },
    {
      id: 'sudo',
      label: 'learner kept their other groups (still in sudo and adm)',
      test: (p) =>
        !!p.groupMembers('sudo')?.includes('learner') && !!p.groupMembers('adm')?.includes('learner'),
    },
    {
      id: 'dir',
      label: '/srv/atlas is group atlas with mode 2770 (setgid, nothing for others)',
      test: (p) => {
        const s = p.stat(DIR)
        return !!s && s.type === 'dir' && s.group === 'atlas' && s.mode === 0o2770
      },
    },
    {
      id: 'plan',
      label: 'plan.txt was created by learner and belongs to group atlas',
      test: (p) => {
        const s = p.stat(`${DIR}/plan.txt`)
        return !!s && s.owner === 'learner' && s.group === 'atlas'
      },
    },
  ],
  solution: [
    { command: 'id', why: 'Your current groups: no atlas yet.' },
    { command: 'sudo groupadd atlas', why: 'Creates the group in `/etc/group`.' },
    {
      command: 'sudo usermod -aG atlas learner',
      why: '`-a` appends to the supplementary groups. Plain `-G` would replace them and drop `sudo`.',
    },
    { command: 'sudo usermod -aG atlas ravi', why: 'The second team member.' },
    { command: 'sudo mkdir /srv/atlas', why: '`/srv` holds data this machine serves.' },
    { command: 'sudo chgrp atlas /srv/atlas', why: 'The directory belongs to the team group.' },
    {
      command: 'sudo chmod 2770 /srv/atlas',
      why: '2 = setgid: new files inherit the group. 770: full access for owner and group, nothing for others.',
    },
    {
      command: 'touch /srv/atlas/plan.txt',
      why: 'Fails with `Permission denied`: this shell was started before you joined atlas.',
    },
    {
      command: 'su - learner',
      why: 'A new login computes the group list again (in this simulation su does not ask for a password).',
    },
    { command: 'id', why: 'Now atlas is listed.' },
    {
      command: 'touch /srv/atlas/plan.txt',
      why: 'Works, and setgid gives the file group atlas instead of your personal group.',
    },
    { command: 'ls -l /srv/atlas', why: '`-rw-r--r-- 1 learner atlas ... plan.txt`.' },
  ],
  learned:
    'Permissions check one class: owner, else group, else others. A team directory is a group plus a setgid directory (`chgrp team d; chmod 2770 d`), so every new file inherits the team group. `usermod -aG` appends a group; without `-a` it replaces them all. And a process gets its groups at login: after adding yourself to a group, start a new login (`su - user`, `newgrp`) or `id` will not show it and access is still denied.',
  wrongAttempts: [
    {
      label: 'uses usermod -G without -a and loses sudo',
      commands: [
        'sudo groupadd atlas',
        'sudo usermod -aG atlas ravi',
        'sudo mkdir /srv/atlas',
        'sudo chgrp atlas /srv/atlas',
        'sudo chmod 2770 /srv/atlas',
        'sudo usermod -G atlas learner',
        'su - learner',
        'touch /srv/atlas/plan.txt',
      ],
    },
    {
      label: 'forgets the setgid bit',
      commands: [
        'sudo groupadd atlas',
        'sudo usermod -aG atlas learner',
        'sudo usermod -aG atlas ravi',
        'sudo mkdir /srv/atlas',
        'sudo chgrp atlas /srv/atlas',
        'sudo chmod 770 /srv/atlas',
        'su - learner',
        'touch /srv/atlas/plan.txt',
      ],
    },
    {
      label: 'never starts a new login',
      commands: [
        'sudo groupadd atlas',
        'sudo usermod -aG atlas learner',
        'sudo usermod -aG atlas ravi',
        'sudo mkdir /srv/atlas',
        'sudo chgrp atlas /srv/atlas',
        'sudo chmod 2770 /srv/atlas',
        'touch /srv/atlas/plan.txt',
      ],
    },
    {
      label: 'opens the directory to everyone',
      commands: [
        'sudo groupadd atlas',
        'sudo usermod -aG atlas learner',
        'sudo usermod -aG atlas ravi',
        'sudo mkdir /srv/atlas',
        'sudo chmod 777 /srv/atlas',
        'touch /srv/atlas/plan.txt',
      ],
    },
  ],
}
