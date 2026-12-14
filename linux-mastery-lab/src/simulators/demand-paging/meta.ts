import type { SimulatorMeta } from '../types'

export const meta: SimulatorMeta = {
  id: 'demand-paging',
  title: '300 GB on a 256 GB machine: demand paging and swap',
  summary:
    'Step through malloc, first touch, reclaim, swap-in and the OOM killer on a scaled machine. Change swap, the overcommit mode and the working set, and replay the three days of case study 1.',
  lessons: ['memory-and-cpu/virtual-memory-and-swap', 'memory-and-cpu/page-replacement-and-lru'],
  signature: true,
  order: 1,
  tags: ['memory', 'virtual memory', 'swap', 'page fault', 'overcommit', 'OOM killer', 'thrashing'],
}
