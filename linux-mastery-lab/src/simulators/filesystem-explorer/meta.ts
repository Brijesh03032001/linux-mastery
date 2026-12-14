import type { SimulatorMeta } from '../types'

export const meta: SimulatorMeta = {
  id: 'filesystem-explorer',
  title: 'The filesystem hierarchy explorer',
  summary:
    'Walk the one tree that starts at /, see what each directory is for and how it answers the three questions about a file, then play “Where does it go?” and file examples into the right place.',
  lessons: ['linux-foundations/filesystem-hierarchy'],
  order: 11,
  tags: ['FHS', '/etc', '/var', '/usr', '/proc', 'mount points', 'virtual filesystems'],
}
