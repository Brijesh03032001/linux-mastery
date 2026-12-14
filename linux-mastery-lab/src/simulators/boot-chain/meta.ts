import type { SimulatorMeta } from '../types'

export const meta: SimulatorMeta = {
  id: 'boot-chain',
  title: 'The boot chain, stage by stage',
  summary:
    'Step from power-on to the login prompt: what each stage does, why it needs the next, what it hands over and how to inspect it. Then break the chain at any link and see what the screen would show.',
  lessons: ['linux-foundations/boot-process-and-init'],
  order: 10,
  tags: ['boot', 'UEFI', 'BIOS', 'GRUB', 'kernel', 'initramfs', 'systemd', 'PID 1'],
}
