import type { LabMeta } from '../types'
import type { LabDefinition } from '../lab-types'

export const meta: LabMeta = {
  id: 'start-and-enable',
  title: 'Start and enable a service',
  lesson: 'systemd-and-services/systemd-basics',
  kind: 'starter',
  difficulty: 'intro',
  minutes: 8,
  objective:
    'Make nginx run now and at every boot, and see that “active” and “enabled” are separate questions.',
  order: 9,
}

export const lab: LabDefinition = {
  story:
    'nginx is installed on **web1**, but nobody turned it on: it is not running and it will not start at the next boot. You want it serving now and after every reboot.\n\nsystemd keeps two independent facts about a unit: **active** (running now) and **enabled** (started at boot, stored as a symlink in a `.wants` directory).',
  tasks: [
    'Look at nginx’s state with `systemctl status`.',
    'Start it now.',
    'Enable it for boot.',
    'Confirm both facts.',
  ],
  setup(b) {
    b.hostname('web1')
    b.user('learner', { groups: ['adm', 'sudo'] })
    b.install('nginx')
    b.unitState('nginx', { enabled: false, state: 'inactive' })
    b.login('learner')
  },
  hints: [
    '`systemctl status nginx` shows both facts: the `Loaded:` line says enabled or disabled, the `Active:` line says whether it runs. Changing them needs root, so use `sudo`.',
    '`start` acts on the present, `enable` on the boot. `enable` creates a symlink under `/etc/systemd/system/multi-user.target.wants/`. `enable --now` does both.',
    '`sudo systemctl enable --now nginx`, then `systemctl is-active nginx`, `systemctl is-enabled nginx` and `ls -l /etc/systemd/system/multi-user.target.wants/`.',
  ],
  checks: [
    {
      id: 'active',
      label: 'nginx is active (running) now',
      test: (p) => p.unit('nginx')?.active === 'active',
    },
    {
      id: 'enabled',
      label: 'nginx is enabled for boot',
      test: (p) => p.unit('nginx')?.enabled === 'enabled',
    },
    {
      id: 'link',
      label: 'The enable symlink in multi-user.target.wants points at the nginx unit file',
      test: (p) =>
        p.readlink('/etc/systemd/system/multi-user.target.wants/nginx.service') ===
        '/lib/systemd/system/nginx.service',
    },
    {
      id: 'procs',
      label: 'nginx’s master and worker processes are running',
      test: (p) => p.processes().filter((x) => x.command === 'nginx').length >= 2,
    },
  ],
  solution: [
    {
      command: 'systemctl status nginx',
      why: '`Loaded: ... disabled` and `Active: inactive (dead)`: neither running nor enabled.',
    },
    { command: 'sudo systemctl start nginx', why: 'Starts it now. Starting changes no files.' },
    {
      command: 'systemctl is-enabled nginx',
      why: 'Still `disabled`: starting does not affect the next boot.',
    },
    {
      command: 'sudo systemctl enable nginx',
      why: 'Creates the symlink `multi-user.target.wants/nginx.service -> /lib/systemd/system/nginx.service`.',
    },
    {
      command: 'systemctl status nginx',
      why: '`enabled` and `active (running)`, with the master process as the main PID.',
    },
    {
      command: 'ls -l /etc/systemd/system/multi-user.target.wants/',
      why: 'Enabled is literally a symlink in a `.wants` directory.',
    },
  ],
  learned:
    'systemd is PID 1, and everything it manages is a unit. Active means running now; enabled means started at boot, and the two are independent. `start` and `stop` change no files, while `enable` and `disable` create and remove a symlink in `/etc/systemd/system/<target>.wants/`. `enable --now` does both in one step, and `systemctl status` shows both answers on its `Loaded:` and `Active:` lines.',
  wrongAttempts: [
    { label: 'starts it but never enables it', commands: ['sudo systemctl start nginx'] },
    { label: 'enables it but never starts it', commands: ['sudo systemctl enable nginx'] },
    { label: 'forgets sudo', commands: ['systemctl enable --now nginx'] },
  ],
  files: ['/lib/systemd/system/nginx.service'],
}
