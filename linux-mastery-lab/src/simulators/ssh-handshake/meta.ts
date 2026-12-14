import type { SimulatorMeta } from '../types'

export const meta: SimulatorMeta = {
  id: 'ssh-handshake',
  title: 'The SSH handshake, step by step',
  summary:
    'Watch client and server agree algorithms, derive a shared secret that never crosses the wire, check the host key and log in with a key that never leaves the client. Then break it the four ways Case Study 4 does.',
  lessons: ['networking-and-ssh/ssh', 'networking-and-ssh/networking-basics'],
  order: 17,
  tags: ['SSH', 'known_hosts', 'Diffie-Hellman', 'public key', 'troubleshooting'],
}
