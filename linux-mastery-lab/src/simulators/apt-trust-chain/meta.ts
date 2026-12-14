import type { SimulatorMeta } from '../types'

export const meta: SimulatorMeta = {
  id: 'apt-trust-chain',
  title: 'apt’s signed index chain and a tamper test',
  summary:
    'Follow the chain from a trusted key to a signed InRelease, the Packages index and a .deb. Flip a byte anywhere, or remove the key, and see which link breaks and what apt refuses to do.',
  lessons: ['libraries-and-packaging/apt-and-dpkg-basics'],
  order: 15,
  tags: ['apt', 'dpkg', 'InRelease', 'Packages', 'signed-by', 'GPG', 'checksums', 'NO_PUBKEY'],
}
