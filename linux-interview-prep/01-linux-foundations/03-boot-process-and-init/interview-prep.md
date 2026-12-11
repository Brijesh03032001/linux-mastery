# Interview Prep: Boot Process and Init (supports Q8, Q14)

## Likely questions and answers

**Q. Walk me through what happens when a Linux machine boots.**
Firmware (UEFI or BIOS) tests hardware and finds a boot device. It starts the bootloader (GRUB), which loads a kernel and an initramfs into memory. The kernel initialises, and the initramfs loads drivers needed to mount the real root filesystem. The kernel then starts `/sbin/init`, which is systemd as PID 1, and it starts services until it reaches the default target.

**Q. What is initramfs and why is it needed?**
A small temporary root filesystem loaded into RAM, holding drivers and tools to reach the real root: RAID, LVM, encrypted disks, network storage, NVMe or virtio. The kernel cannot mount a root that needs modules it does not have built in.

**Q. What is GRUB?**
The bootloader on most Linux systems. It presents a menu, loads the kernel and initramfs, and passes kernel parameters. Its configuration is generated: change `/etc/default/grub` and run `update-grub`.

**Q. A kernel update broke the system. How do you recover?**
Reboot, open GRUB's Advanced options for Ubuntu, boot an older working kernel, then remove or hold the faulty one.

**Q. What is the difference between installing a kernel and booting it?**
Installing places files in `/boot` and modules under `/lib/modules`. Booting runs it. `uname -r` shows the running kernel and changes only after a reboot.

**Q. What is PID 1?**
The first user-space process, started by the kernel (`/sbin/init`, systemd on Ubuntu). It is the ancestor of all processes, adopts orphans and reaps zombies. If it exits, the kernel panics.

**Q. How is boot different in a container?**
There is no firmware, bootloader, kernel or full init. The runtime starts a process in new namespaces on the host's kernel.

**Q. How do you see what happened during boot?**
`journalctl -b`, `dmesg`, `systemd-analyze blame` and `critical-chain`.

**Q. What is the EFI System Partition?**
A small FAT partition, mounted at `/boot/efi`, holding the UEFI bootloader files.

**Q. What does Secure Boot do?**
UEFI verifies cryptographic signatures on the bootloader and kernel so unsigned code does not run. Ubuntu uses a signed shim and signed kernels.

**Q. What is rescue mode and emergency mode?**
systemd targets giving a minimal shell: rescue mounts filesystems and starts basic services, emergency gives just a root shell with the root filesystem read-only.

## Traps
| Trap | Say |
|---|---|
| "The kernel starts the bootloader." | "The bootloader starts the kernel." |
| "Installed kernel is running kernel." | "Only after reboot." |
| "Containers boot quickly." | "They do not boot, they start a process." |

## Narration (50 seconds)
See the lesson, section 6.
