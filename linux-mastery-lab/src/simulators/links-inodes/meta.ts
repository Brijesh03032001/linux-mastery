import type { SimulatorMeta } from '../types'

export const meta: SimulatorMeta = {
  id: 'links-inodes',
  title: 'Hard links and symlinks: the inode view',
  summary:
    'Run ln, ln -s, rm and mv and watch three linked panels: directory entries, the inode table and data blocks. See link counts change, data survive or be freed, and symlinks dangle.',
  lessons: ['files-permissions-storage/hard-links-vs-symlinks'],
  signature: true,
  order: 4,
  tags: ['inode', 'hard link', 'symlink', 'ln', 'unlink', 'link count', 'dangling link'],
}
