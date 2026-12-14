import type { SimulatorMeta } from '../types'

export const meta: SimulatorMeta = {
  id: 'linking',
  title: 'Shared versus static linking',
  summary:
    'Build the same program both ways, watch the dynamic loader find and map libc.so.6 at start-up, and patch a vulnerable libssl: one package and a restart, or a rebuild of every binary.',
  lessons: ['libraries-and-packaging/shared-vs-static-libraries'],
  order: 14,
  tags: [
    'shared libraries',
    'static linking',
    'ld.so',
    'ldd',
    'LD_LIBRARY_PATH',
    'ldconfig',
    'soname',
    'libssl',
  ],
}
