import type { LabMeta } from '../types'
import type { LabDefinition } from '../lab-types'

export const meta: LabMeta = {
  id: 'disk-full',
  title: 'Disk full: find what fills it',
  lesson: 'files-permissions-storage/storage-and-filesystems',
  kind: 'starter',
  difficulty: 'advanced',
  minutes: 15,
  objective:
    'Use df and du to find what fills the root filesystem, then reclaim space without breaking the running service.',
  order: 11,
}

const GiB = 1024 ** 3
const MiB = 1024 ** 2

const APP_UNIT = `[Unit]
Description=Orders web application
After=network.target

[Service]
ExecStart=/usr/local/bin/app-server --config /etc/app/app.yaml
User=app
Restart=on-failure

[Install]
WantedBy=multi-user.target
`

const DEBS: [string, number][] = [
  ['linux-modules-extra-5.15.0-91-generic_5.15.0-91.101_amd64.deb', 63 * MiB],
  ['linux-firmware_20220329.git681281e4-0ubuntu3.24_all.deb', 312 * MiB],
  ['postgresql-14_14.10-0ubuntu0.22.04.1_amd64.deb', 16 * MiB],
  ['openjdk-17-jre-headless_17.0.9+9-1~22.04_amd64.deb', 44 * MiB],
  ['google-cloud-cli_456.0.0-0_all.deb', 691 * MiB],
  ['python3.10_3.10.12-1~22.04.3_amd64.deb', 1 * MiB],
]

// a database the size of a real one: 1 GiB segment files, as PostgreSQL stores large tables
const PG_SEGMENTS: [string, number][] = [
  ['16391', GiB],
  ['16391.1', GiB],
  ['16391.2', GiB],
  ['16391.3', GiB],
  ['16391.4', GiB],
  ['16391.5', 790 * MiB],
]

export const lab: LabDefinition = {
  story:
    'A monitoring alert fires: the root filesystem on **web1** is at 97 %. Writes will start failing soon. The orders application runs here as `app.service`, and someone left its debug logging on last week.\n\nYour job: find where the space went, reclaim it safely, and keep the application running. Deleting the wrong thing, or deleting the right thing the wrong way, will not help.',
  tasks: [
    'Measure with `df -h` and track the space down with `du`.',
    'Reclaim the space taken by the runaway log without stopping the application.',
    'Remove the downloaded package files apt keeps in its cache.',
    'Leave people’s files in `/home` and the database in `/var/lib/postgresql` alone.',
  ],
  setup(b) {
    b.hostname('web1')
    b.user('learner', { groups: ['adm', 'sudo'] })
    b.user('app', { home: '/srv/app', shell: '/usr/sbin/nologin', comment: 'orders app' })
    b.rootFs({ sizeBytes: 20 * GiB, baseUsedBytes: 80 * MiB })
    b.user('postgres', { home: '/var/lib/postgresql', comment: 'PostgreSQL administrator,,,' })
    for (const [seg, size] of PG_SEGMENTS)
      b.blob(`/var/lib/postgresql/14/main/base/16384/${seg}`, size, {
        owner: 'postgres',
        mode: 0o600,
        minutesAgo: 3,
      })
    b.dir('/etc/app')
    b.file(
      '/etc/app/app.yaml',
      'listen: 127.0.0.1:8080\nlog_level: debug\nlog_file: /var/log/app/debug.log\n',
    )
    b.dir('/var/log/app', { owner: 'app', mode: 0o755 })
    b.blob('/var/log/app/debug.log', Math.round(9.5 * GiB), {
      owner: 'app',
      group: 'adm',
      mode: 0o640,
      minutesAgo: 1,
      text: '2026-12-14T08:59:59Z DEBUG orders: cache probe key=cart:88213 hit=false\n2026-12-14T09:00:00Z DEBUG orders: sql SELECT * FROM orders WHERE user_id=$1 (1.2ms)\n',
    })
    b.file('/var/log/app/app.log', '2026-12-14T08:00:00Z INFO orders: started\n', {
      owner: 'app',
      group: 'adm',
      mode: 0o640,
    })
    b.unit('app.service', {
      file: APP_UNIT,
      binary: '/usr/local/bin/app-server',
      enabled: true,
      state: 'active',
      openFiles: ['/var/log/app/debug.log', '/var/log/app/app.log'],
    })
    for (const [name, size] of DEBS)
      b.blob(`/var/cache/apt/archives/${name}`, size, { minutesAgo: 60 * 24 * 9 })
    b.dir('/home/learner/Downloads', { owner: 'learner' })
    b.blob('/home/learner/Downloads/ubuntu-22.04.3-live-server-amd64.iso', Math.round(1.8 * GiB), {
      owner: 'learner',
      minutesAgo: 60 * 24 * 20,
    })
    b.login('learner')
  },
  hints: [
    'Start wide, then narrow: `df -h` for the filesystems, then `sudo du -xh --max-depth=1 / | sort -h` and drill into the biggest directory. Think about the lesson’s suspects: `/var/log`, `/var/cache`, `/home`.',
    'A process that still has a file open keeps its space even after `rm`: `df` stays full while `du` shrinks, and `sudo lsof +L1` shows the ghost. Empty the file instead with `sudo truncate -s 0 FILE`. `sudo apt clean` removes cached `.deb` files.',
    '`sudo du -h --max-depth=1 /var/log | sort -h`, `ls -lh /var/log/app`, `sudo truncate -s 0 /var/log/app/debug.log`, `sudo apt clean`, then `df -h /` and `systemctl is-active app`.',
  ],
  checks: [
    {
      id: 'space',
      label: 'The root filesystem is below 80 % used',
      test: (p) => (p.usage('/')?.percent ?? 100) < 80,
    },
    { id: 'app', label: 'app.service is still running', test: (p) => p.unit('app')?.active === 'active' },
    {
      id: 'ghost',
      label: 'No deleted file is still holding space (lsof +L1 would be empty)',
      test: (p) => p.deletedOpenFiles().length === 0,
    },
    {
      id: 'apt',
      label: 'apt’s package cache holds no .deb files',
      test: (p) => !(p.list('/var/cache/apt/archives') ?? []).some((n) => n.endsWith('.deb')),
    },
    {
      id: 'home',
      label: 'Files in /home were left alone',
      test: (p) => p.exists('/home/learner/Downloads/ubuntu-22.04.3-live-server-amd64.iso'),
    },
    {
      id: 'db',
      label: 'The database files in /var/lib/postgresql were left alone',
      test: (p) =>
        PG_SEGMENTS.every(
          ([seg, size]) => p.stat(`/var/lib/postgresql/14/main/base/16384/${seg}`)?.size === size,
        ),
    },
  ],
  solution: [
    {
      command: 'df -h',
      why: '`/dev/sda1` mounted on `/` is at 97 %. `df` asks the filesystem how full it is.',
    },
    {
      command: 'sudo du -xh --max-depth=1 / | sort -h',
      why: '`du` adds up file sizes directory by directory; `-x` stays on this filesystem; `sort -h` understands K, M and G. `/var` is the biggest.',
    },
    {
      command: 'sudo du -h --max-depth=1 /var | sort -h',
      why: '`/var/log` dominates. `/var/lib` is big too, but that is the database: data the system must keep.',
    },
    { command: 'ls -lh /var/log/app', why: '`debug.log` is 9.5G.' },
    {
      command: 'sudo truncate -s 0 /var/log/app/debug.log',
      why: 'Empties the file in place. The application keeps its open handle and the blocks are freed at once. `rm` would hide the name but keep the space until the app restarts.',
    },
    {
      command: 'sudo apt clean',
      why: 'Deletes the downloaded `.deb` files in `/var/cache/apt/archives`; apt can fetch them again.',
    },
    { command: 'df -h /', why: 'Under half full again.' },
    { command: 'systemctl is-active app', why: '`active`: nothing was broken along the way.' },
  ],
  learned:
    '`df` reports what the filesystem says is used; `du` adds up the files it can see. When they disagree, suspect a deleted file that a process still holds open (`lsof +L1`): its space returns only when the process closes it, so truncate a live log rather than deleting it, or restart the process. Growth happens where data changes and must be kept: `/var/log`, `/var/cache`, `/var/lib`, `/home`. Measure first with `df -h`, then `du -xh --max-depth=1 | sort -h` one level at a time.',
  wrongAttempts: [
    {
      label: 'deletes the open log, so the space stays in use',
      commands: ['sudo rm /var/log/app/debug.log', 'sudo apt clean'],
    },
    {
      label: 'stops the application to make room',
      commands: ['sudo systemctl stop app', 'sudo rm /var/log/app/debug.log', 'sudo apt clean'],
    },
    {
      label: 'deletes a user’s download instead of finding the cause',
      commands: ['rm ~/Downloads/ubuntu-22.04.3-live-server-amd64.iso', 'sudo apt clean'],
    },
    {
      label: 'tries to empty the log with a redirect the shell cannot open',
      commands: ['sudo echo -n > /var/log/app/debug.log', 'sudo apt clean'],
    },
  ],
}
