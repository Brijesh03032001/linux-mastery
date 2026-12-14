import type { SimulatorMeta } from '../types'

export const meta: SimulatorMeta = {
  id: 'permissions',
  title: 'Permission bits and “Permission denied”',
  summary:
    'Toggle rwx and the special bits to see the ls -l string, octal and umask results, then walk the kernel’s checks to find out why a command is denied, with the four engineers of case study 2.',
  lessons: [
    'files-permissions-storage/users-groups-permissions-acls',
    'processes-and-environment/script-permission-denied',
  ],
  signature: true,
  order: 3,
  tags: ['permissions', 'chmod', 'umask', 'setuid', 'sticky bit', 'ACL', 'noexec', 'Permission denied'],
}
