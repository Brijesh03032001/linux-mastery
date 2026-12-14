import type { SimulatorMeta } from '../types'

export const meta: SimulatorMeta = {
  id: 'realtime-latency',
  title: 'Real-time latency: average versus worst case',
  summary:
    'Compare wake-up latency on a standard kernel and a PREEMPT_RT kernel under load: real-time bounds the worst case, does not make the average faster, and costs throughput. Then step through priority inversion with and without priority inheritance.',
  lessons: ['memory-and-cpu/real-time-kernel'],
  signature: true,
  order: 6,
  tags: ['real-time', 'PREEMPT_RT', 'latency', 'jitter', 'priority inversion', 'priority inheritance'],
}
