import type { SimulatorMeta } from '../types'

export const meta: SimulatorMeta = {
  id: 'process-signals',
  title: 'Processes, fork and exec, and signals',
  summary:
    'Step through how the shell runs a command with fork, exec and wait, then send TERM, KILL, INT, HUP, STOP and CONT to a live process tree and watch zombies, orphans and the D state.',
  lessons: ['processes-and-environment/processes-and-signals', 'linux-foundations/kernel-vs-shell'],
  order: 12,
  tags: [
    'processes',
    'fork',
    'exec',
    'wait',
    'signals',
    'SIGTERM',
    'SIGKILL',
    'zombie',
    'orphan',
    'process states',
  ],
}
