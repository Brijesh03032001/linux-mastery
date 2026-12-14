import type { SimulatorMeta } from '../types'

export const meta: SimulatorMeta = {
  id: 'containers-vms',
  title: 'Containers versus VMs: build the isolation',
  summary:
    'Start from a plain process and add namespaces, cgroup limits and security layers one by one. Watch what the process can see and do change, while its kernel never does: a container shares the host’s.',
  lessons: ['virtualization-containers-cloud/containers-vs-vms'],
  order: 18,
  tags: ['containers', 'namespaces', 'cgroups', 'seccomp', 'hypervisor', 'virtual machine'],
}
