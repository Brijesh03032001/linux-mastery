import type { LabMeta } from '../types'
import type { LabDefinition } from '../lab-types'

export const meta: LabMeta = {
  id: 'stop-disable-mask',
  title: 'Stop, disable or mask?',
  lesson: 'systemd-and-services/stop-disable-mask',
  kind: 'starter',
  difficulty: 'core',
  minutes: 12,
  objective: 'Choose stop, disable --now or mask --now for three services, each for a different reason.',
  order: 10,
}

export const lab: LabDefinition = {
  story:
    'Three requests arrive on **web1**, each needing a different tool:\n\n- **cron**: you are migrating data for the next hour and scheduled jobs must pause, but cron must come back at the next boot.\n- **bluetooth**: this server has no Bluetooth hardware. It should be off now and at boot, but someone may still start it by hand later.\n- **apache2**: it was pulled in as a dependency and fights nginx for port 80. It must be impossible to start, by anyone or anything.',
  tasks: [
    'cron: off now, back at boot.',
    'bluetooth: off now and at boot, still startable by hand.',
    'apache2: off now and impossible to start.',
  ],
  setup(b) {
    b.hostname('web1')
    b.user('learner', { groups: ['adm', 'sudo'] })
    b.install('bluez')
    b.unitState('bluetooth', { enabled: true, state: 'active' })
    b.install('apache2')
    b.unitState('apache2', { enabled: true, state: 'active' })
    b.login('learner')
  },
  hints: [
    'Frame it as now, boot, at all: `stop` acts now, `disable` removes the boot symlink, `mask` links the unit to `/dev/null` so nothing can start it.',
    'Neither `disable` nor `mask` stops a running service on its own; add `--now`. `systemctl is-enabled` answers enabled, disabled or masked.',
    '`sudo systemctl stop cron`, `sudo systemctl disable --now bluetooth`, `sudo systemctl mask --now apache2`, then `systemctl is-enabled cron bluetooth apache2` and `systemctl is-active cron bluetooth apache2`.',
  ],
  checks: [
    {
      id: 'cron',
      label: 'cron is stopped now but still enabled for the next boot',
      test: (p) => {
        const u = p.unit('cron')
        return u?.active === 'inactive' && u.enabled === 'enabled'
      },
    },
    {
      id: 'bluetooth',
      label: 'bluetooth is stopped and disabled, but not masked',
      test: (p) => {
        const u = p.unit('bluetooth')
        return u?.active === 'inactive' && u.enabled === 'disabled'
      },
    },
    {
      id: 'apache2',
      label: 'apache2 is stopped and masked (linked to /dev/null)',
      test: (p) =>
        p.unit('apache2')?.active === 'inactive' &&
        p.readlink('/etc/systemd/system/apache2.service') === '/dev/null',
    },
  ],
  solution: [
    { command: 'systemctl is-enabled cron bluetooth apache2', why: 'All three are enabled now.' },
    { command: 'sudo systemctl stop cron', why: 'Stops it now and touches no files, so it returns at boot.' },
    {
      command: 'sudo systemctl disable --now bluetooth',
      why: '`disable` removes the boot symlink; `--now` also stops it. A manual `start` still works.',
    },
    {
      command: 'sudo systemctl mask --now apache2',
      why: 'Creates `/etc/systemd/system/apache2.service -> /dev/null`, shadowing the real unit, and stops it.',
    },
    {
      command: 'sudo systemctl start apache2',
      why: '`Failed to start apache2.service: Unit apache2.service is masked.` That is the point.',
    },
    { command: 'systemctl is-enabled cron bluetooth apache2', why: '`enabled`, `disabled`, `masked`.' },
  ],
  learned:
    '`stop` = now, `disable` = boot, `mask` = never. `stop` changes no files; `disable` removes the symlink in a `.wants` directory; `mask` creates `/etc/systemd/system/X.service -> /dev/null`, which blocks manual starts, dependencies, sockets and timers. None of the boot commands stops a running unit unless you add `--now`. Use `disable --now` for “off for good”, and `mask` only when it must be impossible to start.',
  wrongAttempts: [
    {
      label: 'disables cron, which then stays off after the reboot',
      commands: [
        'sudo systemctl disable --now cron',
        'sudo systemctl disable --now bluetooth',
        'sudo systemctl mask --now apache2',
      ],
    },
    {
      label: 'masks bluetooth, so nobody can start it by hand',
      commands: [
        'sudo systemctl stop cron',
        'sudo systemctl mask --now bluetooth',
        'sudo systemctl mask --now apache2',
      ],
    },
    {
      label: 'masks apache2 without --now, leaving it running',
      commands: [
        'sudo systemctl stop cron',
        'sudo systemctl disable --now bluetooth',
        'sudo systemctl mask apache2',
      ],
    },
    {
      label: 'only disables apache2',
      commands: [
        'sudo systemctl stop cron',
        'sudo systemctl disable --now bluetooth',
        'sudo systemctl disable --now apache2',
      ],
    },
  ],
}
