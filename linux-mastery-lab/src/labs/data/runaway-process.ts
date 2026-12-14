import type { LabMeta } from '../types'
import type { LabDefinition } from '../lab-types'
import type { Probe } from '@/engine/lab-api'

export const meta: LabMeta = {
  id: 'runaway-process',
  title: 'A runaway process and signals',
  lesson: 'processes-and-environment/processes-and-signals',
  kind: 'starter',
  difficulty: 'core',
  minutes: 12,
  objective:
    'Find what is eating the CPU and stop it politely: SIGTERM first, SIGKILL only when TERM is ignored.',
  order: 8,
}

const YES = 2481
const REPORT = 2502
const PG = 1302

const proc = (p: Probe, pid: number) => p.processes({ includeDead: true }).find((x) => x.pid === pid)

export const lab: LabDefinition = {
  story:
    '**web1** feels sluggish. Something you left running in another terminal is spinning a CPU, and a report job you started yesterday is stuck. Clean up like a professional: ask nicely with `SIGTERM`, and only use `SIGKILL` when a process ignores the request.\n\nThe PostgreSQL server also runs here. It is not yours to touch.',
  tasks: [
    'Find the process using the most CPU and end it with `SIGTERM`.',
    'Ask `report-gen` to exit with `SIGTERM`. It ignores that, so end it with `SIGKILL`.',
    'Leave PostgreSQL and the system services running.',
  ],
  setup(b) {
    b.hostname('web1')
    b.user('learner', { groups: ['adm', 'sudo'] })
    b.user('postgres', {
      home: '/var/lib/postgresql',
      shell: '/bin/bash',
      createHome: true,
      comment: 'PostgreSQL administrator,,,',
    })
    b.process({
      pid: PG,
      command: 'postgres',
      args: [
        '/usr/lib/postgresql/14/bin/postgres',
        '-D',
        '/var/lib/postgresql/14/main',
        '-c',
        'config_file=/etc/postgresql/14/main/postgresql.conf',
      ],
      user: 'postgres',
      stat: 's',
      cpu: 0.3,
      mem: 1.6,
      vszKiB: 218440,
      rssKiB: 29812,
      startedMinutesAgo: 46,
    })
    b.process({
      pid: YES,
      command: 'yes',
      args: ['yes'],
      user: 'learner',
      state: 'R',
      tty: 'pts/1',
      cpu: 99.6,
      vszKiB: 8104,
      rssKiB: 1844,
      startedMinutesAgo: 131,
      cpuSeconds: 7800,
    })
    b.process({
      pid: REPORT,
      command: 'report-gen',
      args: ['/usr/local/bin/report-gen', '--all', '--since=2026-01-01'],
      user: 'learner',
      tty: 'pts/1',
      cpu: 0.1,
      mem: 2.3,
      vszKiB: 412300,
      rssKiB: 96120,
      catches: ['TERM'],
      startedMinutesAgo: 1260,
      cpuSeconds: 41,
    })
    b.login('learner')
  },
  hints: [
    '`ps aux --sort=-%cpu | head` shows the busiest processes first (`top` is interactive and not modelled here). Note the PID column. `kill PID` sends `SIGTERM` by default.',
    'After `kill`, check with `ps -p PID` or `pgrep -l report-gen`: a process that catches `SIGTERM` keeps running. `kill -KILL PID` (or `kill -9 PID`) cannot be caught. You can only signal your own processes without sudo.',
    '`kill 2481` ends `yes`. Then `kill 2502`, `ps -p 2502` (still there), and `kill -9 2502`. Leave PID 1302 (postgres) alone.',
  ],
  checks: [
    {
      id: 'yes',
      label: 'The CPU hog is gone, ended by SIGTERM',
      test: (p) => {
        const x = proc(p, YES)
        return !!x && !x.alive && x.killedBy === 15
      },
    },
    {
      id: 'report',
      label: 'report-gen got SIGTERM first, then was ended with SIGKILL',
      test: (p) => {
        const x = proc(p, REPORT)
        if (!x || x.alive || x.killedBy !== 9) return false
        const term = x.signals.indexOf(15)
        return term >= 0 && term < x.signals.indexOf(9)
      },
    },
    { id: 'pg', label: 'PostgreSQL is still running', test: (p) => !!proc(p, PG)?.alive },
    {
      id: 'system',
      label: 'System services (sshd, cron) are still running',
      test: (p) => {
        const live = p.processes().map((x) => x.command)
        return live.includes('sshd') && live.includes('cron')
      },
    },
  ],
  solution: [
    { command: 'ps aux --sort=-%cpu | head -5', why: '`yes` at 99.6 % CPU, PID 2481, in state R (running).' },
    {
      command: 'kill 2481',
      why: '`kill` sends `SIGTERM` (15) by default: a polite request that lets a program clean up.',
    },
    { command: 'pgrep -l report-gen', why: 'Find the report job by name: PID 2502.' },
    { command: 'kill -TERM 2502', why: 'Always try TERM first.' },
    { command: 'ps -p 2502', why: 'Still alive: the program catches `SIGTERM` and carries on.' },
    {
      command: 'kill -KILL 2502',
      why: '`SIGKILL` (9) cannot be caught or ignored: the kernel removes the process at once, with no clean-up.',
    },
    { command: 'ps aux --sort=-%cpu | head -5', why: 'The CPU is idle again and postgres is untouched.' },
  ],
  learned:
    'A signal is a small message to a process. `SIGTERM` (15, the default of `kill`) asks it to exit and can be caught, so a well-behaved program cleans up first. `SIGKILL` (9) cannot be caught: use it last, because it skips clean-up and can leave lock files or half-written data. `ps aux` shows state, CPU and owner; you may signal only your own processes unless you are root. Use names (`-TERM`, `-KILL`) because numbers differ between systems.',
  wrongAttempts: [
    { label: 'reaches for kill -9 straight away', commands: ['kill -9 2481', 'kill -9 2502'] },
    { label: 'gives up when TERM is ignored', commands: ['kill 2481', 'kill 2502'] },
    {
      label: 'kills the database too',
      commands: ['kill 2481', 'kill 2502', 'kill -9 2502', 'sudo kill 1302'],
    },
  ],
}
