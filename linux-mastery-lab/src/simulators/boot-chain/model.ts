// The boot chain exactly as Lesson 1.2 tells it: each stage has a job and a limit, and the
// limit is the reason the next stage exists. The order follows the lesson's self-test answer:
// firmware, bootloader (GRUB), kernel, initramfs, switch to the real root, systemd (PID 1),
// default target and services; with power-on before and "ready for use" after, as in the
// lesson's chain diagram. The failure table is section 8 of the lesson, plus the bad kernel
// update of section 6. Text on "screens" is quoted from the lesson, which notes that the exact
// wording varies between versions.

export type StageId =
  | 'power'
  | 'firmware'
  | 'bootloader'
  | 'kernel'
  | 'initramfs'
  | 'switch-root'
  | 'systemd'
  | 'target'
  | 'ready'

/** The parts of `systemd-analyze`'s "Startup finished" line (Lesson 1.2, section 4). */
export type TimingPart = 'firmware' | 'loader' | 'kernel' | 'userspace'

export interface Stage {
  id: StageId
  /** The lesson's stage number (0 power on ... 6 ready) */
  lessonStage: number
  name: string
  /** Second line under the name */
  sub: string
  /** Label on the chain node */
  short: string
  job: string
  details: string[]
  /** Why it needs the next stage (null where the lesson gives none) */
  limit: string | null
  /** What it hands to the next stage */
  handsOff: string | null
  /** The matching row of the restaurant story (section 2) */
  story: string
  inspect: { cmd: string; what: string }[]
  timing: TimingPart | null
}

export const STAGES: Stage[] = [
  {
    id: 'power',
    lessonStage: 0,
    name: 'Power on',
    sub: 'the CPU wakes with amnesia',
    short: 'Power on',
    job: 'The CPU begins running code at a fixed address, where the firmware chip on the motherboard is connected. RAM is empty and nothing from the disk has been touched yet.',
    details: ['The CPU can run instructions, but it does not know what a disk, a file or a network is.'],
    limit:
      'The CPU knows exactly one thing: where to start. The operating system is on the disk, and the CPU cannot read the disk yet.',
    handsOff: 'Control, to the firmware code at that fixed address.',
    story: 'The lights switch on, and the only person there can read one laminated card on the wall.',
    inspect: [],
    timing: null,
  },
  {
    id: 'firmware',
    lessonStage: 1,
    name: 'Firmware',
    sub: 'UEFI, or the older BIOS',
    short: 'Firmware',
    job: 'Wake up the hardware and find something to boot. POST, the power-on self-test, checks that the CPU, the memory and the basic devices respond; then it picks a boot device from a saved boot order.',
    details: [
      'Legacy BIOS reads the first 512-byte sector of the disk, the boot sector.',
      'UEFI reads a file on the EFI System Partition (ESP), a small FAT partition that Ubuntu mounts at /boot/efi. Its boot entries are stored in the firmware’s own memory.',
      'Secure Boot only runs signed code: on Ubuntu a signed program called shim starts GRUB, which starts a signed kernel. Each link checks the next, a chain of trust.',
    ],
    limit:
      'Firmware understands only simple things such as the FAT filesystem. It cannot read most Linux filesystems, work with LVM or encryption, or show a friendly choice of kernels.',
    handsOff:
      'The first program from the boot device: the boot sector (BIOS) or a file on the ESP (UEFI; with Secure Boot, shim, which starts GRUB).',
    story:
      'The card says: “Check the equipment. Then open the envelope in the drawer.” The person reads plain paper only.',
    inspect: [
      { cmd: '[ -d /sys/firmware/efi ] && echo UEFI || echo BIOS', what: 'Booted via UEFI or BIOS?' },
      { cmd: 'efibootmgr -v', what: 'UEFI boot entries' },
    ],
    timing: 'firmware',
  },
  {
    id: 'bootloader',
    lessonStage: 2,
    name: 'Bootloader',
    sub: 'GRUB 2 on Ubuntu',
    short: 'GRUB',
    job: 'Let you choose a kernel, load it into RAM and start it. GRUB understands many filesystems, so it can read the kernel from the disk.',
    details: [
      'It loads two files from /boot: the kernel (vmlinuz-<version>, the “z” means compressed) and the initramfs (initrd.img-<version>).',
      'It passes the kernel a command line, for example root=UUID=... ro quiet splash.',
      'Hold Shift (BIOS) or press Esc (UEFI) to see a hidden menu. At the menu, e edits an entry for one boot only. Advanced options for Ubuntu lists the older kernels.',
      '/boot/grub/grub.cfg is generated: change /etc/default/grub or /etc/grub.d/, then run sudo update-grub.',
    ],
    limit: 'GRUB has no idea how to run services, manage memory or handle users. It is just a loader.',
    handsOff:
      'The kernel and the initramfs, both loaded into RAM, plus the kernel command line. Then it jumps into the kernel and is gone.',
    story:
      'The envelope holds a supervisor with a menu: “The new general manager, or the older one that worked?” The supervisor fetches the chosen manager and a toolbox, puts both in the building, and leaves.',
    inspect: [
      { cmd: 'cat /proc/cmdline', what: 'The command line GRUB passed for this boot' },
      { cmd: 'uname -r', what: 'The kernel that is running' },
    ],
    timing: 'loader',
  },
  {
    id: 'kernel',
    lessonStage: 3,
    name: 'Kernel',
    sub: 'takes control of the machine',
    short: 'Kernel',
    job: 'The kernel unpacks itself, then sets up memory management, the scheduler (who gets the CPU) and the drivers built into it. From here on it is the privileged core that manages the hardware.',
    details: [
      'A kernel is just files: /boot/vmlinuz-<version>, /boot/initrd.img-<version> and modules under /lib/modules/<version>.',
      'Installing a kernel only copies those files. The kernel in use changes at the next boot; uname -r shows the running one.',
    ],
    limit:
      'It now has to mount the real root filesystem. But the root may be on RAID, LVM, an encrypted disk, NVMe or a virtio disk, and the driver it needs is stored on that same root: a chicken-and-egg loop.',
    handsOff: 'It unpacks the initramfs into RAM as a temporary root filesystem and runs its /init script.',
    story:
      'The general manager takes charge of the building. But the rulebook is locked in a safe in the basement, and the safe’s key and instructions are inside the safe.',
    inspect: [
      { cmd: 'dmesg', what: 'Kernel messages' },
      { cmd: 'journalctl -k', what: 'Kernel messages from the journal' },
      { cmd: 'uname -r', what: 'Which kernel is running' },
    ],
    timing: 'kernel',
  },
  {
    id: 'initramfs',
    lessonStage: 4,
    name: 'initramfs',
    sub: 'the toolbox in RAM',
    short: 'initramfs',
    job: 'Break the loop. The initial RAM filesystem holds exactly the drivers and scripts needed to reach the real root. (initrd is the older name; the file is still initrd.img-*.)',
    details: [
      '/init loads the drivers: storage controller, RAID, device-mapper.',
      'It assembles RAID, activates LVM, and asks for the passphrase if the disk is encrypted.',
      'It finds the real root from root= on the kernel command line, and mounts it.',
      'After changing storage or encryption, rebuild it with sudo update-initramfs -u.',
    ],
    limit: 'It is temporary, and it only gets the root disk mounted. It does not run your system.',
    handsOff: 'The real root filesystem, mounted and ready to switch to.',
    story:
      'The toolbox holds a copy of the key and the tools. The manager opens the safe and takes out the rulebook...',
    inspect: [
      { cmd: 'lsinitramfs /boot/initrd.img-$(uname -r) | head', what: 'Peek inside the toolbox' },
      { cmd: 'sudo update-initramfs -u', what: 'Rebuild it' },
    ],
    timing: 'kernel',
  },
  {
    id: 'switch-root',
    lessonStage: 4,
    name: 'Switch to the real root',
    sub: 'often called switch_root',
    short: 'Real root',
    job: 'The initramfs switches over to the real root and starts /sbin/init from it. The initramfs is then discarded and its memory freed.',
    details: ['root= on the kernel command line is what told the initramfs which disk holds the real root.'],
    limit: null,
    handsOff: 'Control, to /sbin/init on the real root. On Ubuntu that is a link to systemd.',
    story: '...and puts the toolbox away.',
    inspect: [{ cmd: 'cat /proc/cmdline', what: 'The root= setting used for this boot' }],
    timing: 'kernel',
  },
  {
    id: 'systemd',
    lessonStage: 5,
    name: 'systemd, PID 1',
    sub: 'the first process',
    short: 'systemd',
    job: 'The last thing the kernel does is start one program from the real root: /sbin/init, which on Ubuntu is a link to systemd. It becomes PID 1, and every other process descends from it.',
    details: [
      'If PID 1 ever exits, the kernel panics (the message includes “Attempted to kill init!”), because nothing would be left to manage the system.',
      'It reads its default target (systemctl get-default) and works out the dependencies: the web server needs the network, the network needs the drivers.',
    ],
    limit: null,
    handsOff:
      'Start jobs for everything the default target needs, in dependency order and in parallel wherever it can.',
    story: 'The opening-crew chief reads the rulebook.',
    inspect: [
      { cmd: 'systemctl get-default', what: 'The default target' },
      { cmd: 'journalctl -b', what: 'Logs of this boot (-b -1 for the previous one)' },
      { cmd: 'systemd-analyze critical-chain', what: 'The chain of units that set the total time' },
    ],
    timing: 'userspace',
  },
  {
    id: 'target',
    lessonStage: 5,
    name: 'Default target and services',
    sub: 'multi-user.target or graphical.target',
    short: 'Target',
    job: 'A target is a named goal, a milestone made of many services: multi-user.target is a text-mode server, graphical.target a desktop. systemd mounts the other filesystems (from /etc/fstab), starts networking, SSH, logging and your services, many at the same time.',
    details: [
      'Starting in parallel wherever it can is why modern systems boot in seconds.',
      'Two special modes for trouble: rescue.target gives a minimal system with a root shell; emergency.target gives only a root shell with the root filesystem read-only.',
      'Adding systemd.unit=rescue.target to the kernel command line (e at the GRUB menu) boots into the rescue shell.',
    ],
    limit: null,
    handsOff: 'When the default target is reached, the system is up.',
    story:
      'The chief opens station after station in the right order: water and gas first, then the kitchen, then the dining room, many at the same time.',
    inspect: [
      { cmd: 'systemd-analyze', what: 'Time spent in each part of the boot' },
      { cmd: 'systemd-analyze blame', what: 'Slowest units first' },
    ],
    timing: 'userspace',
  },
  {
    id: 'ready',
    lessonStage: 6,
    name: 'Ready for use',
    sub: 'login, SSH, your applications',
    short: 'Login',
    job: 'A login prompt on the console, sshd listening on port 22, a graphical login screen on a desktop.',
    details: [
      'On a cloud VM, cloud-init also runs at the first boot to apply your settings (Lesson 8.3).',
      'A container skips every stage of this chain: it is a process started on the host’s already-running kernel. A VM boots through all of them.',
    ],
    limit: null,
    handsOff: null,
    story: 'The sign on the door flips to OPEN.',
    inspect: [{ cmd: 'uname -r', what: 'The running kernel (a new kernel only runs after a reboot)' }],
    timing: null,
  },
]

export const STAGE_ORDER: StageId[] = STAGES.map((s) => s.id)
export const stageById = (id: StageId): Stage => STAGES.find((s) => s.id === id)!
export const stageIndex = (id: StageId) => STAGE_ORDER.indexOf(id)

export interface Failure {
  id: string
  /** The chain node where it breaks */
  stage: StageId
  /** The stage column of the lesson's table, as written there */
  lessonStageLabel: string
  /** "What you see", from the lesson */
  symptom: string
  /** Lines for the simulated screen; quoted from the lesson (wording varies between versions) */
  screen: string[]
  cause: string
  firstMove: string
  /** 'stop' breaks the chain; 'slow' reaches the end, late */
  kind: 'stop' | 'slow'
}

export const FAILURES: Failure[] = [
  {
    id: 'no-boot-device',
    stage: 'firmware',
    lessonStageLabel: '1. Firmware',
    symptom: 'Nothing, or “No bootable device”',
    screen: ['No bootable device'],
    cause: 'Wrong boot order, or the disk is not detected.',
    firstMove: 'Check the boot order in firmware setup.',
    kind: 'stop',
  },
  {
    id: 'grub-prompt',
    stage: 'bootloader',
    lessonStageLabel: '2. Bootloader',
    symptom: 'A grub> or grub rescue> prompt',
    screen: ['grub rescue>'],
    cause: 'GRUB cannot find its files or config.',
    firstMove: 'Boot a live USB and reinstall or repair GRUB.',
    kind: 'stop',
  },
  {
    id: 'vfs-panic',
    stage: 'kernel',
    lessonStageLabel: '3 to 4. Kernel',
    symptom: 'Kernel panic: unable to mount root fs',
    screen: ['Kernel panic - not syncing: VFS: Unable to mount root fs'],
    cause: 'The initramfs lacks a driver, or root= is wrong.',
    firstMove: 'Boot an older kernel, then rebuild with update-initramfs -u.',
    kind: 'stop',
  },
  {
    id: 'bad-kernel-update',
    stage: 'kernel',
    lessonStageLabel: '3. Kernel (section 6)',
    symptom: 'After a kernel update, a driver stops working or it will not boot',
    screen: [],
    cause: 'GRUB starts the newest kernel by default, and the new one breaks something.',
    firstMove:
      'At the GRUB menu open Advanced options for Ubuntu and pick the older kernel that worked. Then remove or hold the faulty one.',
    kind: 'stop',
  },
  {
    id: 'initramfs-shell',
    stage: 'initramfs',
    lessonStageLabel: '4. initramfs',
    symptom: 'An (initramfs) prompt: the root device does not exist',
    screen: ['ALERT! ... does not exist. Dropping to a shell!', '', '(initramfs)'],
    cause: 'It could not find the root disk: wrong UUID, missing driver, or the disk is not detected.',
    firstMove: 'Check the root= UUID and the disk.',
    kind: 'stop',
  },
  {
    id: 'start-job',
    stage: 'target',
    lessonStageLabel: '5. systemd',
    symptom: '“A start job is running for ...” (waits about 90 seconds)',
    screen: ['A start job is running for ...'],
    cause: 'A unit is waiting, often for a missing disk in /etc/fstab.',
    firstMove: 'Fix the fstab entry.',
    kind: 'stop',
  },
  {
    id: 'emergency',
    stage: 'target',
    lessonStageLabel: '5. systemd',
    symptom: '“You are in emergency mode”',
    screen: ['You are in emergency mode'],
    cause: 'A required unit failed, often a bad fstab line.',
    firstMove: 'Run journalctl -xb.',
    kind: 'stop',
  },
  {
    id: 'slow',
    stage: 'target',
    lessonStageLabel: '5. systemd',
    symptom: 'It boots, but slowly',
    screen: [],
    cause: 'Some units are slow.',
    firstMove: 'Run systemd-analyze blame.',
    kind: 'slow',
  },
]

export const failureById = (id: string) => FAILURES.find((f) => f.id === id)
export const failuresAt = (stage: StageId) => FAILURES.filter((f) => f.stage === stage)

/** How far a boot gets. With no failure, it reaches every stage. */
export function bootUntil(failureId: string | null): {
  reached: StageId[]
  brokenAt: StageId | null
  slowAt: StageId | null
} {
  const f = failureId ? failureById(failureId) : undefined
  if (!f) return { reached: [...STAGE_ORDER], brokenAt: null, slowAt: null }
  if (f.kind === 'slow') return { reached: [...STAGE_ORDER], brokenAt: null, slowAt: f.stage }
  return { reached: STAGE_ORDER.slice(0, stageIndex(f.stage) + 1), brokenAt: f.stage, slowAt: null }
}

/**
 * The illustrative systemd-analyze output of Lesson 1.2, section 4. On Ubuntu the initramfs runs
 * shell scripts, not systemd, so its time is counted inside "(kernel)"; there is no "(initrd)" part.
 */
export const ANALYZE: Record<TimingPart, number> = {
  firmware: 2.1,
  loader: 3.4,
  kernel: 6.3,
  userspace: 9.7,
}
export const TIMING_PARTS: TimingPart[] = ['firmware', 'loader', 'kernel', 'userspace']
export const ANALYZE_TOTAL = 21.5
export const ANALYZE_LINES = [
  'Startup finished in 2.1s (firmware) + 3.4s (loader) + 6.3s (kernel) + 9.7s (userspace) = 21.5s',
]
