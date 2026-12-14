import type { SimulatorMeta } from '../types'

export const meta: SimulatorMeta = {
  id: 'package-formats',
  title: 'deb and rpm versus Snap and Flatpak',
  summary:
    'Compare traditional packages with Snap and Flatpak across dependencies, sandboxing, updates and stores, get a recommendation for a scenario with the lesson’s reasoning, and see who has to patch a shared library in each model.',
  lessons: ['libraries-and-packaging/deb-rpm-vs-snap-flatpak'],
  order: 16,
  tags: ['deb', 'rpm', 'snap', 'flatpak', 'sandbox', 'confinement', 'runtimes', 'packaging'],
}
