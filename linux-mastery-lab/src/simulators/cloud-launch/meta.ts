import type { SimulatorMeta } from '../types'

export const meta: SimulatorMeta = {
  id: 'cloud-launch',
  title: 'Launching a cloud instance and cloud-init',
  summary:
    'Pick an image, an instance type, a key pair, a port-22 rule and user data, then watch the cloud place a VM on a hypervisor host, boot it and run cloud-init stage by stage. Try ssh at any moment to see why it times out, is refused, or lets you in.',
  lessons: [
    'virtualization-containers-cloud/cloud-instances',
    'virtualization-containers-cloud/cloud-init-and-images',
  ],
  order: 19,
  tags: ['cloud', 'cloud-init', 'metadata', 'user data', 'security group', 'SSH'],
}
