import type { SimulatorMeta } from '../types'

export const meta: SimulatorMeta = {
  id: 'systemd-states',
  title: 'systemd unit states: start, stop, enable, disable, mask',
  summary:
    'Run systemctl commands and watch two independent questions change: is the unit running now, and will it start at boot (or at all)? See the symlinks each command creates, and replay the four incidents of Case Study 3.',
  lessons: ['systemd-and-services/systemd-basics', 'systemd-and-services/stop-disable-mask'],
  signature: true,
  order: 5,
  tags: ['systemd', 'systemctl', 'enable', 'disable', 'mask', 'daemon-reload', 'socket activation'],
}
