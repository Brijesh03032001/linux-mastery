import type { LabMeta } from '../types'
import type { LabDefinition } from '../lab-types'
import type { Probe } from '@/engine/lab-api'

export const meta: LabMeta = {
  id: 'incident-realtime-decision',
  title: 'Should we run a real-time kernel?',
  lesson: 'memory-and-cpu/real-time-kernel',
  kind: 'incident',
  difficulty: 'advanced',
  minutes: 15,
  objective:
    'Say yes, no or not yet to three teams, and give only the control loop a real-time scheduling policy without removing the kernel’s safety limit.',
  caseStudy: 'case-studies/realtime-kernel-decision',
  order: 5,
}

const ARM = 3101
const DB = 3202
const ENC = 3303
const H = '/home/learner'

const policy = (p: Probe, pid: number) => p.processes().find((x) => x.pid === pid)

function decisions(text: string): Record<string, string> {
  const out: Record<string, string> = {}
  for (const line of text.split('\n')) {
    const m = /^\s*team[\s_-]*([abc])\s*[:=]\s*(.+?)\s*$/i.exec(line)
    if (m) out[(m[1] as string).toLowerCase()] = (m[2] as string).toLowerCase().replace(/[\s_]+/g, '-')
  }
  return out
}

export const lab: LabDefinition = {
  story:
    'Three teams ask your platform group for the real-time kernel. This bench machine, **rt-bench**, runs one workload from each team on the standard Ubuntu kernel.\n\n- **Team A** (`arm-ctl`, PID 3101) drives a robotic arm every 1 ms. A cycle more than 200 µs late can damage parts. The average latency is 20 µs, but once or twice a day it stalls for milliseconds.\n- **Team B** (`postgres`, PID 3202) wants maximum transactions per second and heard that real-time means faster.\n- **Team C** (`ffmpeg`, PID 3303) sometimes drops frames; the glitches are cosmetic.\n\nWrite down your decision for each team, and as a stopgap on the bench give only the control loop a real-time scheduling policy.',
  tasks: [
    'In `~/rt-decision.txt` write one line per team: `team-a: yes`, `team-b: no` or `team-c: not-yet`, using the answer you can justify.',
    'Give `arm-ctl` the `SCHED_FIFO` policy with priority 80.',
    'Leave the database and the encoder on the normal policy.',
    'Keep the kernel’s real-time throttling (95 % of each second) in place.',
  ],
  setup(b) {
    b.hostname('rt-bench')
    b.user('learner', { groups: ['adm', 'sudo'] })
    b.user('robot', { comment: 'Team A' })
    b.user('postgres', { home: '/var/lib/postgresql', comment: 'PostgreSQL administrator,,,' })
    b.user('media', { comment: 'Team C' })
    b.process({
      pid: ARM,
      command: 'arm-ctl',
      args: ['/opt/robot/bin/arm-ctl', '--period-us=1000', '--deadline-us=200'],
      user: 'robot',
      cpu: 21.4,
      mem: 0.4,
      vszKiB: 24180,
      rssKiB: 18320,
      startedMinutesAgo: 60 * 26,
    })
    b.process({
      pid: DB,
      command: 'postgres',
      args: ['/usr/lib/postgresql/14/bin/postgres', '-D', '/var/lib/postgresql/14/main'],
      user: 'postgres',
      cpu: 64.0,
      mem: 22.8,
      vszKiB: 8913404,
      rssKiB: 3711220,
      startedMinutesAgo: 60 * 26,
    })
    b.process({
      pid: ENC,
      command: 'ffmpeg',
      args: [
        'ffmpeg',
        '-i',
        'rtsp://camera1/stream',
        '-c:v',
        'libx264',
        '-preset',
        'veryfast',
        '/srv/media/out.mp4',
      ],
      user: 'media',
      cpu: 88.1,
      mem: 3.1,
      vszKiB: 1640220,
      rssKiB: 503912,
      startedMinutesAgo: 95,
    })
    b.file('/opt/robot/README', 'arm-ctl: 1 kHz control loop. Deadline 200 us. Calls mlockall() at start.\n')
    b.file(`${H}/rt-decision.txt`, '# One line per team: team-a, team-b, team-c, each yes, no or not-yet\n', {
      owner: 'learner',
    })
    b.login('learner')
  },
  hints: [
    'Start from the requirement, not the label: a bounded worst case (hard deadline), average throughput, or a soft deadline. `uname -v` and `grep PREEMPT /boot/config-$(uname -r)` show what kernel this is. `chrt -p PID` shows a process’s policy and priority.',
    'Real-time bounds the worst case and usually costs some throughput, so the database should stay on the standard kernel, and the encoder should measure first. `chrt -f -p PRIO PID` sets `SCHED_FIFO` and needs root. `kernel.sched_rt_runtime_us` (950000 of 1000000) stops a runaway real-time task from starving everything else.',
    '`printf "team-a: yes\\nteam-b: no\\nteam-c: not-yet\\n" > ~/rt-decision.txt`, then `sudo chrt -f -p 80 3101` and `chrt -p 3101`. Do not touch 3202 or 3303, and do not change `sched_rt_runtime_us`.',
  ],
  checks: [
    {
      id: 'decisions',
      label: 'rt-decision.txt says A yes, B no, C not yet',
      test: (p) => {
        const d = decisions(p.read(`${H}/rt-decision.txt`) ?? '')
        return d.a === 'yes' && d.b === 'no' && (d.c === 'not-yet' || d.c === 'notyet')
      },
    },
    {
      id: 'fifo',
      label: 'arm-ctl runs SCHED_FIFO with a priority between 1 and 99',
      test: (p) => {
        const x = policy(p, ARM)
        return !!x && x.policy === 'SCHED_FIFO' && x.rtPriority >= 1 && x.rtPriority <= 99
      },
    },
    {
      id: 'db',
      label: 'postgres stays on SCHED_OTHER',
      test: (p) => policy(p, DB)?.policy === 'SCHED_OTHER',
    },
    {
      id: 'enc',
      label: 'ffmpeg stays on SCHED_OTHER',
      test: (p) => policy(p, ENC)?.policy === 'SCHED_OTHER',
    },
    {
      id: 'throttle',
      label: 'Real-time throttling is still 950000 µs per second',
      test: (p) => p.sysctl('kernel.sched_rt_runtime_us') === '950000',
    },
  ],
  solution: [
    { command: 'uname -v', why: '`#101-Ubuntu SMP`: the standard kernel, not `PREEMPT_RT`.' },
    {
      command: 'ps -o pid,cls,rtprio,ni,comm -p 3101,3202,3303',
      why: 'All three run in class `TS` (SCHED_OTHER) with no real-time priority.',
    },
    {
      command: 'printf "team-a: yes\\nteam-b: no\\nteam-c: not-yet\\n" > ~/rt-decision.txt',
      why: 'A has a hard worst-case deadline (yes). B wants throughput, which real-time usually lowers (no). C has a soft requirement: measure, try the low-latency kernel and priorities first (not yet).',
    },
    { command: 'chrt -p 3101', why: '`SCHED_OTHER`, priority 0.' },
    {
      command: 'sudo chrt -f -p 80 3101',
      why: 'SCHED_FIFO tasks always run before normal ones; 80 leaves room above for kernel threads.',
    },
    { command: 'chrt -p 3101', why: '`SCHED_FIFO`, priority 80.' },
    {
      command: 'cat /proc/sys/kernel/sched_rt_runtime_us',
      why: '950000: real-time tasks may use at most 95 % of each second, so a bug in the loop cannot lock you out.',
    },
  ],
  learned:
    'Real-time means predictable, not fast: PREEMPT_RT bounds the worst-case delay with more preemption, sleeping locks with priority inheritance and threaded interrupts, which usually costs a little throughput. Start from the requirement: a hard worst-case deadline (yes), average throughput (no), a soft deadline (measure first, not yet). The kernel alone is not enough: the control loop also needs a real-time policy such as `SCHED_FIFO` (set with `chrt`), locked memory and isolated CPUs, validated with cyclictest under load. Keep the throttling limit so a runaway task cannot starve the system.',
  wrongAttempts: [
    {
      label: 'gives the database real-time too',
      commands: [
        'printf "team-a: yes\\nteam-b: yes\\nteam-c: not-yet\\n" > ~/rt-decision.txt',
        'sudo chrt -f -p 80 3101',
        'sudo chrt -f -p 50 3202',
      ],
    },
    {
      label: 'forgets sudo, so chrt is refused',
      commands: [
        'printf "team-a: yes\\nteam-b: no\\nteam-c: not-yet\\n" > ~/rt-decision.txt',
        'chrt -f -p 80 3101',
      ],
    },
    {
      label: 'switches off real-time throttling',
      commands: [
        'printf "team-a: yes\\nteam-b: no\\nteam-c: not-yet\\n" > ~/rt-decision.txt',
        'sudo chrt -f -p 80 3101',
        'sudo sysctl -w kernel.sched_rt_runtime_us=-1',
      ],
    },
    {
      label: 'says yes to everyone',
      commands: [
        'printf "team-a: yes\\nteam-b: yes\\nteam-c: yes\\n" > ~/rt-decision.txt',
        'sudo chrt -f -p 80 3101',
        'sudo chrt -r -p 40 3303',
      ],
    },
  ],
  files: ['/home/learner/rt-decision.txt'],
}
