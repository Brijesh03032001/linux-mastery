import type { SimulatorMeta } from '../types'

export const meta: SimulatorMeta = {
  id: 'page-replacement',
  title: 'Page replacement: FIFO, LRU, Clock and OPT',
  summary:
    'Edit a reference string, choose the number of frames, and step through which page each algorithm evicts. Compare fault counts and see Belady’s anomaly.',
  lessons: ['memory-and-cpu/page-replacement-and-lru'],
  signature: true,
  order: 2,
  tags: ['memory', 'LRU', 'clock', 'second chance', 'Belady'],
}
