import type { LabMeta } from '../types'
import type { LabDefinition } from '../lab-types'
import type { Probe } from '@/engine/lab-api'

export const meta: LabMeta = {
  id: 'incident-300gb-job',
  title: 'The 300 GB job',
  lesson: 'memory-and-cpu/virtual-memory-and-swap',
  kind: 'incident',
  difficulty: 'advanced',
  minutes: 20,
  objective:
    'Diagnose why a 300 GB allocation fails on a 256 GB machine, add a safe swap file that lets it pass, and stop the job that caused Thursday’s OOM kill.',
  caseStudy: 'case-studies/the-300gb-job',
  order: 1,
}

const GiB = 1024 ** 3
const RAM_KIB = 263_855_316 // about 251.6 GiB usable from 256 GB installed (illustrative)
const ADHOC = 5120

const swapfile = (p: Probe) => p.swaps().find((s) => s.path === '/swapfile')

export const lab: LabDefinition = {
  story:
    'A data-analytics team runs a nightly job on **analytics01**, a server with **256 GB of RAM** and no swap. After an update the job needs about **300 GB**. On Tuesday it failed at startup with “Cannot allocate memory”. On Thursday a second, ad-hoc job started on the same machine and the kernel log showed `Out of memory: Killed process 4127 (analytics)`.\n\nThe team agreed a short-term plan while the job is reworked: give the machine enough swap that the single 300 GB request is no longer refused, set it up the way the case study recommends, and stop running a second memory-hungry job next to it.',
  tasks: [
    'Diagnose: check memory, swap and the overcommit policy.',
    'Create `/swapfile`, owned by root with mode 600, big enough that RAM + swap ≥ 300 GB. 64G is a sensible size.',
    'Format it, enable it, and make it survive a reboot.',
    'Leave the overcommit policy at its default (0).',
    'Stop the ad-hoc report job politely (SIGTERM).',
  ],
  setup(b) {
    b.hostname('analytics01')
    b.user('learner', { groups: ['adm', 'sudo'] })
    b.user('analytics', { comment: 'analytics jobs' })
    b.memory({ totalKiB: RAM_KIB, usedKiB: 61_204_112, buffCacheKiB: 9_882_440, sharedKiB: 2_212 })
    b.rootFs({ sizeBytes: 900 * GiB, baseUsedBytes: 312 * GiB })
    b.process({
      pid: ADHOC,
      command: 'adhoc-report',
      args: ['/opt/analytics/bin/adhoc-report', '--year=2026', '--all-regions'],
      user: 'analytics',
      cpu: 97.8,
      mem: 18.9,
      vszKiB: 52_428_800,
      rssKiB: 49_871_204,
      startedMinutesAgo: 38,
      cpuSeconds: 2190,
    })
    b.journal({
      ident: 'kernel',
      message:
        'Out of memory: Killed process 4127 (analytics) total-vm:313524224kB, anon-rss:248123392kB, file-rss:0kB, shmem-rss:0kB, UID:1001 pgtables:612340kB oom_score_adj:0',
      priority: 3,
      minutesAgo: 41,
    })
    b.dir('/opt/analytics/bin')
    b.file(
      '/opt/analytics/README',
      'nightly-index: builds the in-memory index (about 300 GB after release 4.2)\nadhoc-report: ad-hoc reporting, about 50 GB\n',
    )
    b.login('learner')
  },
  hints: [
    'Collect evidence first: `free -h` (how much RAM, any swap?), `swapon --show`, `cat /proc/sys/vm/overcommit_memory`, and `ps aux --sort=-%mem | head` for who is using memory now. In mode 0 the kernel refuses a single request larger than RAM plus swap.',
    'A swap file needs four steps: create it (`fallocate -l SIZE FILE`), restrict it to root (`chmod 600`), write a swap signature (`mkswap`), enable it (`swapon`). A line in `/etc/fstab` makes it permanent. 256 GB + 44 GB or more passes the 300 GB check. Do not switch overcommit to 2: then the limit becomes swap + 50 % of RAM, and the job would fail.',
    '`sudo fallocate -l 64G /swapfile`, `sudo chmod 600 /swapfile`, `sudo mkswap /swapfile`, `sudo swapon /swapfile`, `echo "/swapfile none swap sw 0 0" | sudo tee -a /etc/fstab`, then `sudo kill 5120` and check with `swapon --show` and `free -h`.',
  ],
  checks: [
    {
      id: 'file',
      label: '/swapfile exists, owned by root, mode 600',
      test: (p) => {
        const s = p.stat('/swapfile')
        return !!s && s.type === 'file' && s.owner === 'root' && s.mode === 0o600
      },
    },
    {
      id: 'active',
      label: 'Swap is active on /swapfile and 256 GB RAM + swap ≥ 300 GB',
      test: (p) => {
        const s = swapfile(p)
        return !!s && 256e9 + s.sizeBytes >= 300e9
      },
    },
    {
      id: 'fstab',
      label: '/etc/fstab enables /swapfile at boot',
      test: (p) =>
        (p.read('/etc/fstab') ?? '').split('\n').some((l) => {
          const f = l.trim().split(/\s+/)
          return !l.trim().startsWith('#') && f[0] === '/swapfile' && f[2] === 'swap'
        }),
    },
    {
      id: 'overcommit',
      label: 'vm.overcommit_memory is still 0 (mode 2 would refuse the job)',
      test: (p) => p.sysctl('vm.overcommit_memory') === '0',
    },
    {
      id: 'adhoc',
      label: 'The ad-hoc report job is gone, stopped with SIGTERM',
      test: (p) => {
        const x = p.processes({ includeDead: true }).find((q) => q.pid === ADHOC)
        return !!x && !x.alive && x.killedBy === 15
      },
    },
  ],
  solution: [
    { command: 'free -h', why: 'About 251Gi of RAM visible, and `Swap: 0B`.' },
    { command: 'swapon --show', why: 'Prints nothing: no swap at all.' },
    {
      command: 'cat /proc/sys/vm/overcommit_memory',
      why: '`0`, the heuristic mode: one request larger than RAM + swap is refused, which is Tuesday’s “Cannot allocate memory”.',
    },
    {
      command: 'sudo journalctl -k | grep -i "out of memory"',
      why: 'Thursday’s OOM kill, when two jobs together exhausted memory.',
    },
    {
      command: 'ps aux --sort=-%mem | head -3',
      why: '`adhoc-report` (PID 5120) is holding about 48 GB right now.',
    },
    {
      command: 'sudo fallocate -l 64G /swapfile',
      why: 'Allocates the space. 64 GiB plus about 256 GB of RAM clears the 300 GB check with margin.',
    },
    {
      command: 'sudo chmod 600 /swapfile',
      why: 'Swap holds copies of process memory: only root may read it. `swapon` warns about insecure permissions otherwise.',
    },
    { command: 'sudo mkswap /swapfile', why: 'Writes the swap signature.' },
    { command: 'sudo swapon /swapfile', why: 'Enables it now.' },
    {
      command: 'echo "/swapfile none swap sw 0 0" | sudo tee -a /etc/fstab',
      why: 'Enables it at every boot. `tee` runs as root; a plain `>>` would be opened by your shell and refused.',
    },
    {
      command: 'sudo kill 5120',
      why: 'SIGTERM to the second memory-hungry job, so the two never compete again.',
    },
    { command: 'swapon --show', why: '`/swapfile file 64G 0B -2`.' },
  ],
  learned:
    'Address space is not the limit; the overcommit policy is. In the default mode the kernel refuses a single allocation larger than RAM plus swap, so adding about 44 GB of swap or more lets the 300 GB request through. That is a safety net, not a fix: if the working set really is larger than RAM the job thrashes (major faults, idle CPU, busy disk), and two big jobs together invite the OOM killer. A swap file is `fallocate`, `chmod 600`, `mkswap`, `swapon`, plus an `/etc/fstab` line. The real remedies are a smaller working set, mmap, more RAM, or isolating the job.',
  wrongAttempts: [
    {
      label: 'leaves the swap file world-readable',
      commands: [
        'sudo fallocate -l 64G /swapfile',
        'sudo mkswap /swapfile',
        'sudo swapon /swapfile',
        'echo "/swapfile none swap sw 0 0" | sudo tee -a /etc/fstab',
        'sudo kill 5120',
      ],
    },
    {
      label: 'adds too little swap for the check to pass',
      commands: [
        'sudo fallocate -l 16G /swapfile',
        'sudo chmod 600 /swapfile',
        'sudo mkswap /swapfile',
        'sudo swapon /swapfile',
        'echo "/swapfile none swap sw 0 0" | sudo tee -a /etc/fstab',
        'sudo kill 5120',
      ],
    },
    {
      label: 'forgets /etc/fstab',
      commands: [
        'sudo fallocate -l 64G /swapfile',
        'sudo chmod 600 /swapfile',
        'sudo mkswap /swapfile',
        'sudo swapon /swapfile',
        'sudo kill 5120',
      ],
    },
    {
      label: 'switches to strict overcommit, which would refuse the job',
      commands: [
        'sudo fallocate -l 64G /swapfile',
        'sudo chmod 600 /swapfile',
        'sudo mkswap /swapfile',
        'sudo swapon /swapfile',
        'echo "/swapfile none swap sw 0 0" | sudo tee -a /etc/fstab',
        'sudo sysctl -w vm.overcommit_memory=2',
        'sudo kill 5120',
      ],
    },
    {
      label: 'kills the second job with SIGKILL',
      commands: [
        'sudo fallocate -l 64G /swapfile',
        'sudo chmod 600 /swapfile',
        'sudo mkswap /swapfile',
        'sudo swapon /swapfile',
        'echo "/swapfile none swap sw 0 0" | sudo tee -a /etc/fstab',
        'sudo kill -9 5120',
      ],
    },
  ],
  files: ['/etc/fstab'],
}
