import type { SimulatorMeta } from '../types'

export const meta: SimulatorMeta = {
  id: 'env-path',
  title: 'Environment inheritance and PATH lookup',
  summary:
    'Watch exported variables travel down to a child as a copy and never back up, then follow bash as it resolves a command name through aliases, functions, builtins, the hash table and each PATH directory in turn.',
  lessons: [
    'processes-and-environment/environment-variables',
    'processes-and-environment/path-and-command-lookup',
  ],
  order: 13,
  tags: [
    'environment variables',
    'export',
    'source',
    'PATH',
    'type',
    'command -v',
    'hash',
    'command not found',
  ],
}
